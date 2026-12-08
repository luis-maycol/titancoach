import { Hono } from "hono";
import type { Rol } from "@shared/esquemas";
import { cambioClave, contrasena, ingreso } from "@shared/esquemas";
import { ErrorApi, leerJson, validar } from "../middleware/errores";
import { cerrarSesion, crearSesion, usuarioDe } from "../middleware/sesion";
import { estaBloqueado, limpiarFallos, registrarFallo } from "../seguridad/limite";
import { HASH_SEÑUELO, hashClave, verificarClave } from "../seguridad/pbkdf2";
import { pinValido } from "../seguridad/pin";
import { verificarTurnstile } from "../seguridad/turnstile";
import type { Entorno } from "../tipos";

// Contrato §Acceso: /auth/ingresar, /auth/salir, /auth/yo, /auth/cambiar-clave (FR-001…007).

interface FilaUsuario {
	id: number;
	nombre: string;
	rol: Rol;
	clave_hash: string | null;
	debe_cambiar_clave: number;
}

const auth = new Hono<Entorno>();

auth.post("/ingresar", async (c) => {
	const { dni, clave, turnstile } = validar(ingreso, await leerJson(c));

	// 1) Bloqueo por intentos: se responde sin mirar Turnstile ni la clave (research.md §6).
	if (await estaBloqueado(c.env.DB, dni)) {
		throw new ErrorApi(429, "bloqueado", "Demasiados intentos. Espera 15 minutos e inténtalo otra vez.");
	}

	// 2) Turnstile antes de comparar la clave (FR-001).
	if (!(await verificarTurnstile(turnstile, c.env.TURNSTILE_SECRET, c.req.header("CF-Connecting-IP") ?? null))) {
		throw new ErrorApi(403, "turnstile", "No pudimos verificar que no eres un robot. Inténtalo de nuevo.");
	}

	// 3) Clave. Si el DNI no existe igual se calcula un hash, para no revelar qué DNI existen.
	const usuario = await c.env.DB.prepare(
		"SELECT id, nombre, rol, clave_hash, debe_cambiar_clave FROM usuario WHERE dni = ? AND activo = 1",
	)
		.bind(dni)
		.first<FilaUsuario>();
	const correcta = await verificarClave(clave, usuario?.clave_hash ?? HASH_SEÑUELO);
	if (!usuario || !correcta) {
		await registrarFallo(c.env.DB, dni);
		throw new ErrorApi(401, "credenciales", "DNI o clave incorrectos");
	}

	await limpiarFallos(c.env.DB, dni);
	await crearSesion(c, usuario.id, usuario.rol);
	return c.json({
		usuario: {
			id: usuario.id,
			nombre: usuario.nombre,
			rol: usuario.rol,
			debeCambiarClave: usuario.debe_cambiar_clave === 1,
		},
	});
});

auth.post("/salir", async (c) => {
	await cerrarSesion(c);
	return c.body(null, 204);
});

auth.get("/yo", (c) => {
	const { id, nombre, rol, debeCambiarClave } = usuarioDe(c);
	return c.json({ usuario: { id, nombre, rol, debeCambiarClave } });
});

auth.post("/cambiar-clave", async (c) => {
	const usuario = usuarioDe(c);
	const { actual, nueva } = validar(cambioClave, await leerJson(c));

	const fila = await c.env.DB.prepare("SELECT clave_hash FROM usuario WHERE id = ?")
		.bind(usuario.id)
		.first<{ clave_hash: string | null }>();
	if (!(await verificarClave(actual, fila?.clave_hash))) {
		throw new ErrorApi(401, "credenciales", "Tu clave actual no es correcta");
	}

	if (usuario.rol === "socio") {
		if (!pinValido(nueva, usuario.dni)) {
			throw new ErrorApi(
				400,
				"pin_trivial",
				"Elige un PIN de 6 dígitos que no sea una secuencia (123456, 111111) ni el inicio de tu DNI",
			);
		}
	} else if (!contrasena.safeParse(nueva).success) {
		throw new ErrorApi(400, "clave_corta", "La contraseña debe tener al menos 8 caracteres");
	}
	if (nueva === actual) throw new ErrorApi(400, "clave_igual", "La nueva clave debe ser distinta de la actual");

	// Se cambia la clave y se cierran las demás sesiones abiertas del usuario.
	await c.env.DB.batch([
		c.env.DB.prepare("UPDATE usuario SET clave_hash = ?, debe_cambiar_clave = 0 WHERE id = ?").bind(
			await hashClave(nueva),
			usuario.id,
		),
		c.env.DB.prepare("DELETE FROM sesion_web WHERE usuario_id = ? AND token_hash <> ?").bind(
			usuario.id,
			c.get("tokenHash"),
		),
	]);
	return c.body(null, 204);
});

export default auth;
