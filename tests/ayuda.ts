import { HORARIO_INICIAL } from "@shared/horario";
import { env, exports } from "cloudflare:workers";
import { vi } from "vitest";
import type { Rol } from "@shared/esquemas";
import { cacheBorde } from "../src/worker/cache";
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

/** Socios sin clave (rápido, para llenar el aforo). Devuelve sus ids; DNI 7000000N. */
export async function crearSocios(cantidad: number, desde = 0): Promise<number[]> {
	const ids: number[] = [];
	for (let i = 0; i < cantidad; i++) {
		const dni = String(70_000_000 + desde + i);
		const r = await env.DB.prepare("INSERT INTO usuario (dni, nombre, rol, debe_cambiar_clave) VALUES (?, ?, 'socio', 0) RETURNING id")
			.bind(dni, `Socio ${dni}`)
			.first<{ id: number }>();
		await env.DB.prepare("INSERT INTO socio (usuario_id) VALUES (?)").bind(r!.id).run();
		ids.push(r!.id);
	}
	return ids;
}

/** Abre visitas directamente en la base (sin pasar por la API). */
export async function abrirVisitas(socioIds: number[], entrada = new Date(Date.now() - 30 * 60_000)) {
	for (const id of socioIds) {
		await env.DB.prepare("INSERT INTO visita (socio_id, entrada) VALUES (?, ?)").bind(id, entrada.toISOString()).run();
	}
}

/** Deja la base como recién migrada (cada archivo de prueba comparte su D1 entre pruebas). */
export async function limpiarBase() {
	await env.DB.batch(
		[
			"DELETE FROM uso_ia",
			"DELETE FROM uso_asistente",
			"DELETE FROM sesion_web",
			"DELETE FROM intento_ingreso",
			"DELETE FROM visita",
			"DELETE FROM sesion_ejercicio",
			"DELETE FROM sesion",
			"DELETE FROM asignacion",
			"DELETE FROM rutina_ejercicio",
			"DELETE FROM rutina",
			"DELETE FROM ejercicio WHERE creado_por IS NOT NULL",
			"UPDATE ejercicio SET imagen_clave = NULL",
			"DELETE FROM medicion",
			"DELETE FROM socio",
		].map((sql) => env.DB.prepare(sql)),
	);
	await env.DB.prepare("DELETE FROM usuario").run();
	await env.DB.prepare("UPDATE configuracion SET aforo_max = 40, horario_json = ? WHERE id = 1")
		.bind(JSON.stringify(HORARIO_INICIAL))
		.run();
	await cacheBorde().delete("https://coach.test/api/aforo");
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
