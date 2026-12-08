// Genera scripts/semilla-local.sql: usuarios de PRUEBA solo para la D1 local (nunca producción).
// Uso: npm run db:semilla:local
import { writeFileSync } from "node:fs";

const ITERACIONES = 100_000; // igual que src/worker/seguridad/pbkdf2.ts
const b64url = (b) => Buffer.from(b).toString("base64url");

async function hash(clave) {
	const sal = crypto.getRandomValues(new Uint8Array(16));
	const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(clave), "PBKDF2", false, ["deriveBits"]);
	const bits = await crypto.subtle.deriveBits(
		{ name: "PBKDF2", hash: "SHA-256", salt: sal, iterations: ITERACIONES },
		k,
		256,
	);
	return `pbkdf2$${ITERACIONES}$${b64url(sal)}$${b64url(new Uint8Array(bits))}`;
}

// Credenciales de prueba (solo local). El personal usa contraseña; el socio, PIN de 6 dígitos.
const usuarios = [
	{ dni: "10000001", nombre: "Dueño de Prueba", rol: "admin", clave: "titan-admin-local" },
	{ dni: "10000002", nombre: "Entrenador de Prueba", rol: "entrenador", clave: "titan-entrena-local" },
	{ dni: "10000003", nombre: "Recepción de Prueba", rol: "recepcion", clave: "titan-recep-local" },
	{ dni: "45678912", nombre: "Ana Quispe Rojas", rol: "socio", clave: "482913", celular: "987654321", objetivo: "bajar_peso" },
	{ dni: "47123456", nombre: "Carlos Huamán Soto", rol: "socio", clave: "730415", celular: "912345678", objetivo: "ganar_masa" },
];

// Una sentencia por elemento, para `cf d1 raw --local --batch @scripts/semilla-local.json`.
const dnis = usuarios.map((u) => u.dni);
const lote = [
	{ sql: "DELETE FROM sesion_web" },
	{ sql: `DELETE FROM socio WHERE usuario_id IN (SELECT id FROM usuario WHERE dni IN (${dnis.map(() => "?").join(", ")}))`, params: dnis },
	{ sql: `DELETE FROM usuario WHERE dni IN (${dnis.map(() => "?").join(", ")})`, params: dnis },
];
for (const u of usuarios) {
	lote.push({
		sql: "INSERT INTO usuario (dni, nombre, rol, clave_hash, debe_cambiar_clave) VALUES (?, ?, ?, ?, 0)",
		params: [u.dni, u.nombre, u.rol, await hash(u.clave)],
	});
	if (u.rol === "socio") {
		lote.push({
			sql: "INSERT INTO socio (usuario_id, celular, objetivo, entrenador_id) VALUES ((SELECT id FROM usuario WHERE dni = ?), ?, ?, (SELECT id FROM usuario WHERE dni = '10000002'))",
			params: [u.dni, u.celular, u.objetivo],
		});
	}
}
writeFileSync(new URL("./semilla-local.json", import.meta.url), JSON.stringify(lote, null, 2) + "\n");
console.log(`semilla-local.json: ${usuarios.length} usuarios de prueba`);
