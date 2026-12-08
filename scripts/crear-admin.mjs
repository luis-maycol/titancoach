// Crea el PRIMER administrador en la D1 de producción. Lo ejecuta el dueño, no un asistente:
// la contraseña se escribe aquí, se convierte en hash PBKDF2 y nunca se guarda en texto plano.
// Uso: npm run admin:crear
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";

const BASE = "c3b9a745-a93b-43df-b10a-07c9553c4d2b"; // titancoach-db
const ITERACIONES = 100_000; // igual que src/worker/seguridad/pbkdf2.ts
const b64url = (b) => Buffer.from(b).toString("base64url");

async function hash(clave) {
	const sal = crypto.getRandomValues(new Uint8Array(16));
	const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(clave), "PBKDF2", false, ["deriveBits"]);
	const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: sal, iterations: ITERACIONES }, k, 256);
	return `pbkdf2$${ITERACIONES}$${b64url(sal)}$${b64url(new Uint8Array(bits))}`;
}

function preguntar(texto, oculto = false) {
	return new Promise((listo) => {
		const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
		if (oculto) rl._writeToOutput = (s) => rl.output.write(s.startsWith(texto) ? s : "");
		rl.question(texto, (r) => {
			if (oculto) process.stdout.write("\n");
			rl.close();
			listo(r.trim());
		});
	});
}

const dni = await preguntar("DNI del administrador (8 dígitos): ");
if (!/^\d{8}$/.test(dni)) throw new Error("El DNI debe tener 8 dígitos.");
const nombre = await preguntar("Nombre completo: ");
if (nombre.length < 3 || nombre.length > 80) throw new Error("El nombre debe tener entre 3 y 80 caracteres.");
const clave = await preguntar("Contraseña (mínimo 8 caracteres, no se muestra): ", true);
if (clave.length < 8) throw new Error("La contraseña debe tener al menos 8 caracteres.");
if ((await preguntar("Repite la contraseña: ", true)) !== clave) throw new Error("Las contraseñas no coinciden.");

const lote = [
	{
		sql: "INSERT INTO usuario (dni, nombre, rol, clave_hash, debe_cambiar_clave) VALUES (?, ?, 'admin', ?, 0)",
		params: [dni, nombre, await hash(clave)],
	},
];
const dir = mkdtempSync(join(tmpdir(), "titancoach-"));
const archivo = join(dir, "admin.json");
try {
	writeFileSync(archivo, JSON.stringify(lote));
	const r = spawnSync("cf", ["d1", "raw", BASE, "--batch", `@${archivo}`, "--quiet"], { stdio: "inherit", shell: true });
	if (r.status !== 0) throw new Error("cf d1 raw falló (¿el DNI ya existe o falta iniciar sesión con `cf auth login`?).");
	console.log(`Administrador ${dni} creado. Ingresa en https://coach.titangymfit.online/app/ingresar`);
} finally {
	rmSync(dir, { recursive: true, force: true });
}
