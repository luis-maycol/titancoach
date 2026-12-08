import { env } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { registrarEntrada } from "../../src/worker/servicios/visitas";
import { abrirVisitas, api, crearSocios, crearUsuario, ingresar, limpiarBase, simularTurnstile } from "../ayuda";

// T021: entradas y salidas por DNI (FR-009, FR-010, FR-011, FR-015; US1-1, 2, 3, 6, 7).

const SOCIO = { dni: "45678912", rol: "socio", clave: "482913", nombre: "Ana Quispe Rojas" } as const;
let recepcion: string;
let socioId: number;

const entrada = (dni: string, cookie = recepcion) => api("/visitas/entrada", { method: "POST", cookie, json: { dni } });
const codigo = async (res: Response) => ((await res.json()) as { error: { codigo: string } }).error.codigo;

beforeEach(async () => {
	simularTurnstile(true);
	await limpiarBase();
	await crearUsuario({ dni: "10000003", rol: "recepcion", clave: "clave-recep-1" });
	socioId = await crearUsuario(SOCIO);
	recepcion = (await ingresar("10000003", "clave-recep-1")).cookie!;
});
afterEach(() => vi.restoreAllMocks());

describe("POST /visitas/entrada", () => {
	it("registra la entrada de un socio activo y el aforo sube en 1", async () => {
		const res = await entrada(SOCIO.dni);
		expect(res.status).toBe(201);
		const datos = (await res.json()) as any;
		expect(datos.visita).toMatchObject({ id: expect.any(Number), entrada: expect.any(String) });
		expect(datos.socio.nombre).toBe("Ana Quispe Rojas");
		expect(datos.aforo).toMatchObject({ dentro: 1, max: 40, nivel: "bajo" });
	});

	it("rechaza una segunda entrada: ya_dentro, y el aforo no cambia", async () => {
		await entrada(SOCIO.dni);
		const res = await entrada(SOCIO.dni);
		expect(res.status).toBe(409);
		expect(await codigo(res)).toBe("ya_dentro");
		const aforo = (await (await api("/aforo")).json()) as any;
		expect(aforo.dentro).toBe(1);
	});

	it("rechaza a un socio desactivado: inactivo", async () => {
		await env.DB.prepare("UPDATE usuario SET activo = 0 WHERE id = ?").bind(socioId).run();
		const res = await entrada(SOCIO.dni);
		expect(res.status).toBe(409);
		expect(await codigo(res)).toBe("inactivo");
	});

	it("rechaza un DNI que no existe: dni_no_existe", async () => {
		const res = await entrada("87654321");
		expect(res.status).toBe(404);
		expect(await codigo(res)).toBe("dni_no_existe");
	});

	it("el DNI de un miembro del personal no cuenta como socio", async () => {
		const res = await entrada("10000003");
		expect(res.status).toBe(404);
	});

	it("con el aforo completo no registra la entrada: aforo_completo", async () => {
		await env.DB.prepare("UPDATE configuracion SET aforo_max = 5 WHERE id = 1").run();
		await abrirVisitas(await crearSocios(5));
		const res = await entrada(SOCIO.dni);
		expect(res.status).toBe(409);
		expect(await codigo(res)).toBe("aforo_completo");
	});

	it("de dos entradas simultáneas del mismo socio solo pasa una", async () => {
		const [a, b] = await Promise.all([entrada(SOCIO.dni), entrada(SOCIO.dni)]);
		expect([a.status, b.status].sort()).toEqual([201, 409]);
		const fila = await env.DB.prepare("SELECT COUNT(*) AS n FROM visita WHERE salida IS NULL").first<{ n: number }>();
		expect(fila!.n).toBe(1);
	});

	it("con DNI mal escrito responde 400", async () => {
		expect((await entrada("1234")).status).toBe(400);
	});

	it("fuera del horario la registra igual pero avisa", async () => {
		const domingo = new Date("2026-12-13T10:00:00-05:00");
		const rec = await env.DB.prepare("SELECT id FROM usuario WHERE dni = '10000003'").first<{ id: number }>();
		const r = await registrarEntrada(env.DB, SOCIO.dni, rec!.id, domingo);
		expect(r.aviso).toBe("fuera_de_horario");
	});
});

describe("POST /visitas/:id/salida", () => {
	it("marca la salida, da los minutos de permanencia y el aforo baja", async () => {
		const { visita } = (await (await entrada(SOCIO.dni)).json()) as any;
		await env.DB.prepare("UPDATE visita SET entrada = ? WHERE id = ?")
			.bind(new Date(Date.now() - 47 * 60_000).toISOString(), visita.id)
			.run();
		const res = await api(`/visitas/${visita.id}/salida`, { method: "POST", cookie: recepcion });
		expect(res.status).toBe(200);
		const datos = (await res.json()) as any;
		expect(datos.minutos).toBe(47);
		expect(datos.visita.salida).toEqual(expect.any(String));
		expect(datos.aforo.dentro).toBe(0);
	});

	it("una salida inmediata también se guarda (salida posterior a la entrada)", async () => {
		const { visita } = (await (await entrada(SOCIO.dni)).json()) as any;
		const res = await api(`/visitas/${visita.id}/salida`, { method: "POST", cookie: recepcion });
		expect(res.status).toBe(200);
		expect(((await res.json()) as any).minutos).toBe(0);
	});

	it("no se puede marcar dos veces: ya_salio", async () => {
		const { visita } = (await (await entrada(SOCIO.dni)).json()) as any;
		await api(`/visitas/${visita.id}/salida`, { method: "POST", cookie: recepcion });
		const res = await api(`/visitas/${visita.id}/salida`, { method: "POST", cookie: recepcion });
		expect(res.status).toBe(409);
		expect(await codigo(res)).toBe("ya_salio");
	});

	it("una visita que no existe responde 404", async () => {
		expect((await api("/visitas/99999/salida", { method: "POST", cookie: recepcion })).status).toBe(404);
	});
});

describe("listas de recepción", () => {
	it("GET /visitas/dentro lista a quienes están dentro con su entrada", async () => {
		await entrada(SOCIO.dni);
		const res = await api("/visitas/dentro", { cookie: recepcion });
		expect(res.status).toBe(200);
		expect(await res.json()).toEqual([
			{ visitaId: expect.any(Number), socio: "Ana Quispe Rojas", dni: SOCIO.dni, rutina: null, entrada: expect.any(String) },
		]);
	});

	it("GET /visitas/hoy lista entradas y salidas, la más reciente primero", async () => {
		const { visita } = (await (await entrada(SOCIO.dni)).json()) as any;
		await api(`/visitas/${visita.id}/salida`, { method: "POST", cookie: recepcion });
		const lista = (await (await api("/visitas/hoy", { cookie: recepcion })).json()) as any[];
		expect(lista.map((m) => m.tipo)).toEqual(["salida", "entrada"]);
		expect(lista[0]).toEqual({ hora: expect.any(String), nombre: "Ana Quispe Rojas", tipo: "salida" });
	});
});

describe("permisos", () => {
	it("un socio no puede marcar entradas (403) y sin sesión es 401", async () => {
		const socio = (await ingresar(SOCIO.dni, SOCIO.clave)).cookie!;
		expect((await entrada(SOCIO.dni, socio)).status).toBe(403);
		expect((await api("/visitas/dentro", { cookie: socio })).status).toBe(403);
		expect((await api("/visitas/entrada", { method: "POST", json: { dni: SOCIO.dni } })).status).toBe(401);
	});

	it("el administrador sí puede marcar entradas", async () => {
		await crearUsuario({ dni: "10000001", rol: "admin", clave: "clave-admin-1" });
		const admin = (await ingresar("10000001", "clave-admin-1")).cookie!;
		expect((await entrada(SOCIO.dni, admin)).status).toBe(201);
	});

	it("quien no cambió su clave inicial no puede marcar entradas", async () => {
		await crearUsuario({ dni: "10000004", rol: "recepcion", clave: "clave-recep-2", debeCambiarClave: true });
		const nueva = (await ingresar("10000004", "clave-recep-2")).cookie!;
		const res = await entrada(SOCIO.dni, nueva);
		expect(res.status).toBe(403);
		expect(await codigo(res)).toBe("debe_cambiar_clave");
	});
});
