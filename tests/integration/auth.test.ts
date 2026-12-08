import { env } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, cookieDe, crearUsuario, ingresar, simularTurnstile } from "../ayuda";

// T018: ingreso, Turnstile, bloqueo por intentos, salir, cambiar clave y PIN trivial (FR-001…007).

const SOCIO = { dni: "45678912", rol: "socio", clave: "482913" } as const;
const ADMIN = { dni: "10000001", rol: "admin", clave: "clave-admin-1" } as const;

beforeEach(async () => {
	simularTurnstile(true);
	await env.DB.prepare("DELETE FROM sesion_web").run();
	await env.DB.prepare("DELETE FROM intento_ingreso").run();
	await env.DB.prepare("DELETE FROM socio").run();
	await env.DB.prepare("DELETE FROM usuario").run();
});
afterEach(() => vi.restoreAllMocks());

describe("POST /auth/ingresar", () => {
	it("con DNI y PIN correctos devuelve el usuario y una cookie segura", async () => {
		await crearUsuario({ ...SOCIO, nombre: "Ana Quispe" });
		const { res } = await ingresar(SOCIO.dni, SOCIO.clave);
		expect(res.status).toBe(200);
		expect(await res.json()).toEqual({
			usuario: { id: expect.any(Number), nombre: "Ana Quispe", rol: "socio", debeCambiarClave: false },
		});
		const cookie = res.headers.getSetCookie().find((c) => c.startsWith("__Host-tc_sesion="))!;
		expect(cookie).toMatch(/HttpOnly/i);
		expect(cookie).toMatch(/Secure/i);
		expect(cookie).toMatch(/SameSite=Lax/i);
		expect(cookie).toMatch(/Path=\//);
	});

	it("guarda solo el hash del token, no el token", async () => {
		await crearUsuario(SOCIO);
		const { cookie } = await ingresar(SOCIO.dni, SOCIO.clave);
		const token = cookie!.split("=")[1]!;
		const fila = await env.DB.prepare("SELECT token_hash FROM sesion_web").first<{ token_hash: string }>();
		expect(fila!.token_hash).not.toBe(token);
		expect(fila!.token_hash).toMatch(/^[0-9a-f]{64}$/);
	});

	it("con clave errada responde 401 credenciales", async () => {
		await crearUsuario(SOCIO);
		const { res, cookie } = await ingresar(SOCIO.dni, "999888");
		expect(res.status).toBe(401);
		expect(((await res.json()) as any).error.codigo).toBe("credenciales");
		expect(cookie).toBeNull();
	});

	it("con un DNI que no existe responde igual que con clave errada", async () => {
		const { res } = await ingresar("87654321", "482913");
		expect(res.status).toBe(401);
		expect(((await res.json()) as any).error.codigo).toBe("credenciales");
	});

	it("una cuenta desactivada no puede ingresar", async () => {
		await crearUsuario({ ...SOCIO, activo: false });
		const { res } = await ingresar(SOCIO.dni, SOCIO.clave);
		expect(res.status).toBe(401);
	});

	it("si Turnstile falla responde 403 turnstile y no mira la clave", async () => {
		vi.restoreAllMocks();
		simularTurnstile(false);
		await crearUsuario(SOCIO);
		const { res } = await ingresar(SOCIO.dni, SOCIO.clave);
		expect(res.status).toBe(403);
		expect(((await res.json()) as any).error.codigo).toBe("turnstile");
	});

	it("con datos mal formados responde 400", async () => {
		const res = await api("/auth/ingresar", { method: "POST", json: { dni: "123", clave: "x", turnstile: "t" } });
		expect(res.status).toBe(400);
		expect(((await res.json()) as any).error.codigo).toBe("datos_invalidos");
	});

	it("tras 5 fallos bloquea el DNI con 429, aunque la clave sea correcta", async () => {
		await crearUsuario(SOCIO);
		for (let i = 0; i < 5; i++) expect((await ingresar(SOCIO.dni, "999888")).res.status).toBe(401);
		const { res } = await ingresar(SOCIO.dni, SOCIO.clave);
		expect(res.status).toBe(429);
		expect(((await res.json()) as any).error.codigo).toBe("bloqueado");
	});

	it("los intentos guardan el DNI con hash, nunca en claro", async () => {
		await ingresar(SOCIO.dni, "999888");
		const fila = await env.DB.prepare("SELECT dni_hash FROM intento_ingreso").first<{ dni_hash: string }>();
		expect(fila!.dni_hash).not.toContain(SOCIO.dni);
	});

	it("un ingreso correcto antes del bloqueo limpia los fallos", async () => {
		await crearUsuario(SOCIO);
		for (let i = 0; i < 4; i++) await ingresar(SOCIO.dni, "999888");
		expect((await ingresar(SOCIO.dni, SOCIO.clave)).res.status).toBe(200);
		const fila = await env.DB.prepare("SELECT COUNT(*) AS n FROM intento_ingreso").first<{ n: number }>();
		expect(fila!.n).toBe(0);
	});
});

describe("sesión", () => {
	it("GET /auth/yo devuelve el usuario con la cookie y 401 sin ella", async () => {
		await crearUsuario(ADMIN);
		const { cookie } = await ingresar(ADMIN.dni, ADMIN.clave);
		const yo = await api("/auth/yo", { cookie: cookie! });
		expect(yo.status).toBe(200);
		expect(((await yo.json()) as any).usuario.rol).toBe("admin");
		expect((await api("/auth/yo")).status).toBe(401);
	});

	it("POST /auth/salir cierra la sesión de verdad", async () => {
		await crearUsuario(ADMIN);
		const { cookie } = await ingresar(ADMIN.dni, ADMIN.clave);
		const salir = await api("/auth/salir", { method: "POST", cookie: cookie! });
		expect(salir.status).toBe(204);
		expect(cookieDe(salir)).toBeNull();
		expect((await api("/auth/yo", { cookie: cookie! })).status).toBe(401);
	});

	it("desactivar la cuenta corta la sesión abierta", async () => {
		const id = await crearUsuario(ADMIN);
		const { cookie } = await ingresar(ADMIN.dni, ADMIN.clave);
		await env.DB.prepare("UPDATE usuario SET activo = 0 WHERE id = ?").bind(id).run();
		expect((await api("/auth/yo", { cookie: cookie! })).status).toBe(401);
	});
});

describe("POST /auth/cambiar-clave", () => {
	it("el socio cambia su PIN inicial y deja de estar obligado a cambiarlo", async () => {
		await crearUsuario({ ...SOCIO, debeCambiarClave: true });
		const { res, cookie } = await ingresar(SOCIO.dni, SOCIO.clave);
		expect(((await res.json()) as any).usuario.debeCambiarClave).toBe(true);

		const cambio = await api("/auth/cambiar-clave", { method: "POST", cookie: cookie!, json: { actual: SOCIO.clave, nueva: "730415" } });
		expect(cambio.status).toBe(204);
		expect(((await (await api("/auth/yo", { cookie: cookie! })).json()) as any).usuario.debeCambiarClave).toBe(false);
		expect((await ingresar(SOCIO.dni, "730415")).res.status).toBe(200);
		expect((await ingresar(SOCIO.dni, SOCIO.clave)).res.status).toBe(401);
	});

	it.each(["123456", "111111", "456789"])("rechaza el PIN trivial %s con 400 pin_trivial", async (nueva) => {
		await crearUsuario(SOCIO);
		const { cookie } = await ingresar(SOCIO.dni, SOCIO.clave);
		const res = await api("/auth/cambiar-clave", { method: "POST", cookie: cookie!, json: { actual: SOCIO.clave, nueva } });
		expect(res.status).toBe(400);
		expect(((await res.json()) as any).error.codigo).toBe("pin_trivial");
	});

	it("rechaza una contraseña del personal de menos de 8 caracteres", async () => {
		await crearUsuario(ADMIN);
		const { cookie } = await ingresar(ADMIN.dni, ADMIN.clave);
		const res = await api("/auth/cambiar-clave", { method: "POST", cookie: cookie!, json: { actual: ADMIN.clave, nueva: "corta" } });
		expect(res.status).toBe(400);
		expect(((await res.json()) as any).error.codigo).toBe("clave_corta");
	});

	it("con la clave actual errada responde 401", async () => {
		await crearUsuario(ADMIN);
		const { cookie } = await ingresar(ADMIN.dni, ADMIN.clave);
		const res = await api("/auth/cambiar-clave", { method: "POST", cookie: cookie!, json: { actual: "otra-cosa-1", nueva: "nueva-clave-2" } });
		expect(res.status).toBe(401);
	});

	it("cierra las otras sesiones del usuario y mantiene la actual", async () => {
		await crearUsuario(ADMIN);
		const otra = await ingresar(ADMIN.dni, ADMIN.clave);
		const actual = await ingresar(ADMIN.dni, ADMIN.clave);
		await api("/auth/cambiar-clave", { method: "POST", cookie: actual.cookie!, json: { actual: ADMIN.clave, nueva: "nueva-clave-2" } });
		expect((await api("/auth/yo", { cookie: actual.cookie! })).status).toBe(200);
		expect((await api("/auth/yo", { cookie: otra.cookie! })).status).toBe(401);
	});
});
