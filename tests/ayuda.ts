import { env, exports } from "cloudflare:workers";
import { vi } from "vitest";
import type { Rol } from "@shared/esquemas";
import { hashClave } from "../src/worker/seguridad/pbkdf2";

// Utilidades para las pruebas de integración: llaman al Worker real (exports.default.fetch)
// con la D1 local aislada de cada archivo de prueba.

const BASE = "https://coach.test";

export interface OpcionesUsuario {
	dni: string;
	nombre?: string;
	rol: Rol;
	clave: string;
	debeCambiarClave?: boolean;
	activo?: boolean;
}

export async function crearUsuario(o: OpcionesUsuario): Promise<number> {
	const r = await env.DB.prepare(
		"INSERT INTO usuario (dni, nombre, rol, clave_hash, debe_cambiar_clave, activo) VALUES (?, ?, ?, ?, ?, ?) RETURNING id",
	)
		.bind(o.dni, o.nombre ?? `Prueba ${o.rol}`, o.rol, await hashClave(o.clave), o.debeCambiarClave ? 1 : 0, o.activo === false ? 0 : 1)
		.first<{ id: number }>();
	if (o.rol === "socio") await env.DB.prepare("INSERT INTO socio (usuario_id) VALUES (?)").bind(r!.id).run();
	return r!.id;
}

/** Simula la respuesta de Turnstile siteverify (las pruebas no salen a internet). */
export function simularTurnstile(exito: boolean) {
	const original = globalThis.fetch;
	return vi.spyOn(globalThis, "fetch").mockImplementation(async (entrada, init) => {
		const url = entrada instanceof Request ? entrada.url : String(entrada);
		if (url.includes("challenges.cloudflare.com")) {
			return Response.json({ success: exito, "error-codes": exito ? [] : ["invalid-input-response"] });
		}
		return original(entrada, init);
	});
}

export async function api(ruta: string, init: RequestInit & { cookie?: string; json?: unknown } = {}) {
	const headers = new Headers(init.headers);
	if (init.cookie) headers.set("Cookie", init.cookie);
	let body = init.body;
	if (init.json !== undefined) {
		headers.set("Content-Type", "application/json");
		body = JSON.stringify(init.json);
	}
	return exports.default.fetch(new Request(`${BASE}/api${ruta}`, { ...init, headers, body }));
}

/** Devuelve "nombre=valor" de la cookie de sesión de una respuesta, o null. */
export function cookieDe(res: Response): string | null {
	const linea = res.headers.getSetCookie().find((c) => c.startsWith("__Host-tc_sesion="));
	if (!linea) return null;
	const par = linea.split(";")[0]!;
	return par.endsWith("=") ? null : par;
}

export async function ingresar(dni: string, clave: string) {
	const res = await api("/auth/ingresar", { method: "POST", json: { dni, clave, turnstile: "token-de-prueba" } });
	return { res, cookie: cookieDe(res) };
}
