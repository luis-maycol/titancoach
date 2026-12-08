import type { Context, MiddlewareHandler } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import type { Rol } from "@shared/esquemas";
import { sha256Hex, tokenAleatorio } from "../seguridad/base64url";
import type { Entorno, UsuarioSesion } from "../tipos";
import { ErrorApi } from "./errores";

// research.md §4: token aleatorio en la cookie __Host-tc_sesion (HttpOnly, Secure, Lax, Path=/);
// en D1 solo se guarda su SHA-256. 12 h para el personal y 30 días para el socio, deslizante.
const COOKIE = "tc_sesion";
const HORA = 60 * 60 * 1000;
export const DURACION_MS: Record<Rol, number> = {
	admin: 12 * HORA,
	entrenador: 12 * HORA,
	recepcion: 12 * HORA,
	socio: 30 * 24 * HORA,
};

interface FilaSesion {
	id: number;
	dni: string;
	nombre: string;
	rol: Rol;
	debe_cambiar_clave: number;
	vence: string;
}

function ponerCookie(c: Context, token: string, rol: Rol) {
	setCookie(c, COOKIE, token, {
		prefix: "host",
		httpOnly: true,
		secure: true,
		sameSite: "Lax",
		path: "/",
		maxAge: Math.floor(DURACION_MS[rol] / 1000),
	});
}

/** Carga el usuario de la cookie, si la sesión existe, no venció y la cuenta sigue activa. */
export const cargarSesion: MiddlewareHandler<Entorno> = async (c, next) => {
	c.set("usuario", null);
	c.set("tokenHash", null);
	const token = getCookie(c, COOKIE, "host");
	if (token) {
		const tokenHash = await sha256Hex(token);
		const ahora = new Date();
		const fila = await c.env.DB.prepare(
			`SELECT u.id, u.dni, u.nombre, u.rol, u.debe_cambiar_clave, s.vence
			 FROM sesion_web s JOIN usuario u ON u.id = s.usuario_id
			 WHERE s.token_hash = ? AND s.vence > ? AND u.activo = 1 AND u.dni IS NOT NULL`,
		)
			.bind(tokenHash, ahora.toISOString())
			.first<FilaSesion>();
		if (fila) {
			c.set("tokenHash", tokenHash);
			c.set("usuario", {
				id: fila.id,
				dni: fila.dni,
				nombre: fila.nombre,
				rol: fila.rol,
				debeCambiarClave: fila.debe_cambiar_clave === 1,
			});
			// Renovación deslizante: si ya pasó la mitad de la duración, se extiende.
			const duracion = DURACION_MS[fila.rol];
			if (new Date(fila.vence).getTime() - ahora.getTime() < duracion / 2) {
				const vence = new Date(ahora.getTime() + duracion).toISOString();
				await c.env.DB.prepare("UPDATE sesion_web SET vence = ? WHERE token_hash = ?").bind(vence, tokenHash).run();
				ponerCookie(c, token, fila.rol);
			}
		}
	}
	await next();
};

export async function crearSesion(c: Context<Entorno>, usuarioId: number, rol: Rol) {
	const token = tokenAleatorio();
	const vence = new Date(Date.now() + DURACION_MS[rol]).toISOString();
	await c.env.DB.prepare("INSERT INTO sesion_web (token_hash, usuario_id, vence) VALUES (?, ?, ?)")
		.bind(await sha256Hex(token), usuarioId, vence)
		.run();
	ponerCookie(c, token, rol);
}

export async function cerrarSesion(c: Context<Entorno>) {
	const tokenHash = c.get("tokenHash");
	if (tokenHash) await c.env.DB.prepare("DELETE FROM sesion_web WHERE token_hash = ?").bind(tokenHash).run();
	deleteCookie(c, COOKIE, { prefix: "host", path: "/", secure: true });
}

/** Exige sesión; devuelve el usuario. */
export function usuarioDe(c: Context<Entorno>): UsuarioSesion {
	const usuario = c.get("usuario");
	if (!usuario) throw new ErrorApi(401, "sin_sesion", "Inicia sesión para continuar");
	return usuario;
}
