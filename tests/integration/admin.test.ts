import { env } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { abrirVisitas, api, crearSocios, crearUsuario, ingresar, limpiarBase, simularTurnstile } from "../ayuda";

// T048: configuración, socios y personal (US6; FR-006 a FR-008a, FR-028).

let admin: string;
let recepcion: string;
let entrenador: string;

beforeEach(async () => {
	simularTurnstile(true);
	await limpiarBase();
	await crearUsuario({ dni: "10000001", rol: "admin", clave: "clave-admin-1" });
	await crearUsuario({ dni: "10000002", rol: "entrenador", clave: "clave-entrena-1" });
	await crearUsuario({ dni: "10000003", rol: "recepcion", clave: "clave-recep-1" });
	admin = (await ingresar("10000001", "clave-admin-1")).cookie!;
	entrenador = (await ingresar("10000002", "clave-entrena-1")).cookie!;
	recepcion = (await ingresar("10000003", "clave-recep-1")).cookie!;
});
afterEach(() => vi.restoreAllMocks());

const json = async <T = Record<string, unknown>>(res: Response) => (await res.json()) as T;
const codigo = async (res: Response) => (await json<{ error: { codigo: string } }>(res)).error.codigo;

const SOCIO = { dni: "45001122", nombre: "María Rojas Vega", celular: "987654321", fechaNacimiento: "1998-04-12", objetivo: "tonificar" };

describe("configuración (FR-028)", () => {
	it("el administrador la lee y la cambia; el aforo público se recalcula de inmediato", async () => {
		await abrirVisitas(await crearSocios(24));
		expect(await json(await api("/aforo"))).toMatchObject({ dentro: 24, max: 40, nivel: "moderado" });

		const leida = await json(await api("/config", { cookie: admin }));
		expect(leida).toMatchObject({ aforoMax: 40, horario: { "1": ["17:00", "22:00"], "7": null } });

		const horario = { ...(leida.horario as object), "7": ["08:00", "12:00"] };
		const res = await api("/config", { method: "PUT", cookie: admin, json: { aforoMax: 30, horario } });
		expect(res.status).toBe(200);
		// 24 de 30 = 80 %: pasa a Lleno sin esperar a la caché.
		expect(await json(await api("/aforo"))).toMatchObject({ dentro: 24, max: 30, pct: 80, nivel: "lleno", horario: { "7": ["08:00", "12:00"] } });
	});

	it("valida el aforo y que cada franja cierre después de abrir", async () => {
		const horario = { "1": ["17:00", "22:00"], "2": null, "3": null, "4": null, "5": null, "6": null, "7": null };
		expect((await api("/config", { method: "PUT", cookie: admin, json: { aforoMax: 2, horario } })).status).toBe(400);
		const alReves = { ...horario, "1": ["22:00", "17:00"] };
		expect((await api("/config", { method: "PUT", cookie: admin, json: { aforoMax: 40, horario: alReves } })).status).toBe(400);
		const malaHora = { ...horario, "1": ["5pm", "22:00"] };
		expect((await api("/config", { method: "PUT", cookie: admin, json: { aforoMax: 40, horario: malaHora } })).status).toBe(400);
		const sinDia = { "1": ["17:00", "22:00"] };
		expect((await api("/config", { method: "PUT", cookie: admin, json: { aforoMax: 40, horario: sinDia } })).status).toBe(400);
	});

	it("solo el administrador", async () => {
		expect((await api("/config", { cookie: recepcion })).status).toBe(403);
		expect((await api("/config", { cookie: entrenador })).status).toBe(403);
		expect((await api("/config")).status).toBe(401);
	});
});

describe("socios (FR-006, FR-007)", () => {
	it("recepción registra un socio y recibe su PIN inicial una sola vez", async () => {
		const res = await api("/socios", { method: "POST", cookie: recepcion, json: SOCIO });
		expect(res.status).toBe(201);
		const { socio, pinInicial } = await json<{ socio: { id: number; dni: string; nombre: string }; pinInicial: string }>(res);
		expect(socio).toMatchObject({ dni: "45001122", nombre: "María Rojas Vega" });
		expect(pinInicial).toMatch(/^\d{6}$/);
		expect(pinInicial).not.toBe("450011");

		// El socio entra con ese PIN y debe cambiarlo.
		const entrada = await ingresar("45001122", pinInicial);
		expect(entrada.res.status).toBe(200);
		expect(await json(entrada.res)).toMatchObject({ usuario: { rol: "socio", debeCambiarClave: true } });

		// La ficha no vuelve a mostrar el PIN.
		const ficha = await json(await api(`/socios/${socio.id}`, { cookie: recepcion }));
		expect(ficha).toMatchObject({ dni: "45001122", celular: "987654321", fechaNacimiento: "1998-04-12", objetivo: "tonificar", activo: true });
		expect(JSON.stringify(ficha)).not.toContain(pinInicial);
	});

	it("rechaza un DNI que ya existe (también si es del personal)", async () => {
		await api("/socios", { method: "POST", cookie: recepcion, json: SOCIO });
		const otra = await api("/socios", { method: "POST", cookie: recepcion, json: { ...SOCIO, nombre: "Otra persona" } });
		expect(otra.status).toBe(409);
		expect(await codigo(otra)).toBe("dni_duplicado");
		const delPersonal = await api("/socios", { method: "POST", cookie: admin, json: { ...SOCIO, dni: "10000002" } });
		expect(delPersonal.status).toBe(409);
	});

	it("valida los datos", async () => {
		expect((await api("/socios", { method: "POST", cookie: recepcion, json: { ...SOCIO, dni: "123" } })).status).toBe(400);
		expect((await api("/socios", { method: "POST", cookie: recepcion, json: { ...SOCIO, celular: "812345678" } })).status).toBe(400);
		expect((await api("/socios", { method: "POST", cookie: recepcion, json: { ...SOCIO, fechaNacimiento: "2030-01-01" } })).status).toBe(400);
	});

	it("edita y desactiva: el socio desactivado no entra ni conserva su sesión", async () => {
		const { socio, pinInicial } = await json<{ socio: { id: number }; pinInicial: string }>(
			await api("/socios", { method: "POST", cookie: recepcion, json: SOCIO }),
		);
		const sesion = (await ingresar("45001122", pinInicial)).cookie!;

		const editado = await api(`/socios/${socio.id}`, { method: "PATCH", cookie: recepcion, json: { celular: "912345678", objetivo: "fuerza" } });
		expect(editado.status).toBe(200);
		expect(await json(editado)).toMatchObject({ celular: "912345678", objetivo: "fuerza" });

		expect((await api(`/socios/${socio.id}`, { method: "PATCH", cookie: recepcion, json: { activo: false } })).status).toBe(200);
		expect((await api("/auth/yo", { cookie: sesion })).status).toBe(401);
		expect((await ingresar("45001122", pinInicial)).res.status).toBe(401);
		const entrada = await api("/visitas/entrada", { method: "POST", cookie: recepcion, json: { dni: "45001122" } });
		expect(await codigo(entrada)).toBe("inactivo");

		const inactivos = await json<{ id: number }[]>(await api("/socios?activo=0", { cookie: recepcion }));
		expect(inactivos.map((s) => s.id)).toContain(socio.id);
	});

	it("reiniciar el PIN da uno nuevo, invalida el anterior y cierra sus sesiones", async () => {
		const { socio, pinInicial } = await json<{ socio: { id: number }; pinInicial: string }>(
			await api("/socios", { method: "POST", cookie: recepcion, json: SOCIO }),
		);
		const sesion = (await ingresar("45001122", pinInicial)).cookie!;
		const res = await api(`/socios/${socio.id}/reiniciar-pin`, { method: "POST", cookie: recepcion });
		expect(res.status).toBe(200);
		const { pinInicial: nuevo } = await json<{ pinInicial: string }>(res);
		expect(nuevo).toMatch(/^\d{6}$/);
		expect((await api("/auth/yo", { cookie: sesion })).status).toBe(401);
		expect((await ingresar("45001122", nuevo)).res.status).toBe(200);
		if (nuevo !== pinInicial) expect((await ingresar("45001122", pinInicial)).res.status).toBe(401);
	});

	it("el entrenador solo consulta: no registra, edita ni reinicia PIN", async () => {
		const [id] = await crearSocios(1);
		expect((await api("/socios", { method: "POST", cookie: entrenador, json: SOCIO })).status).toBe(403);
		expect((await api(`/socios/${id}`, { method: "PATCH", cookie: entrenador, json: { nombre: "Otro nombre" } })).status).toBe(403);
		expect((await api(`/socios/${id}/reiniciar-pin`, { method: "POST", cookie: entrenador })).status).toBe(403);
		expect((await api("/socios", { cookie: entrenador })).status).toBe(200);
	});

	it("no confunde socios con personal", async () => {
		expect((await api("/socios/2", { method: "PATCH", cookie: admin, json: { nombre: "Cambio indebido" } })).status).toBe(404);
		expect((await api("/socios/99999/reiniciar-pin", { method: "POST", cookie: admin })).status).toBe(404);
	});
});

describe("eliminar datos del socio (FR-008a, Ley 29733)", () => {
	async function socioConHistoria() {
		const { socio } = await json<{ socio: { id: number } }>(await api("/socios", { method: "POST", cookie: recepcion, json: SOCIO }));
		const id = socio.id;
		await env.DB.prepare("INSERT INTO visita (socio_id, entrada, salida) VALUES (?, '2026-12-01T22:00:00.000Z', '2026-12-01T23:30:00.000Z')").bind(id).run();
		await env.DB.prepare("INSERT INTO medicion (socio_id, fecha, peso_kg, talla_m, imc, origen) VALUES (?, '2026-12-01', 70, 1.65, 25.7, 'entrenador')")
			.bind(id)
			.run();
		await env.DB.prepare("INSERT INTO sesion (socio_id, fecha) VALUES (?, '2026-12-01')").bind(id).run();
		return id;
	}

	it("pide la confirmación escrita", async () => {
		const id = await socioConHistoria();
		const sin = await api(`/socios/${id}/datos`, { method: "DELETE", cookie: admin, json: {} });
		expect(sin.status).toBe(400);
		const mal = await api(`/socios/${id}/datos`, { method: "DELETE", cookie: admin, json: { confirmacion: "eliminar" } });
		expect(mal.status).toBe(400);
	});

	it("borra sus datos, conserva las visitas sin identificarlo y libera el DNI", async () => {
		const id = await socioConHistoria();
		const res = await api(`/socios/${id}/datos`, { method: "DELETE", cookie: admin, json: { confirmacion: "ELIMINAR" } });
		expect(res.status).toBe(204);

		const u = await env.DB.prepare("SELECT dni, nombre, clave_hash, activo, anonimizado_en FROM usuario WHERE id = ?").bind(id).first();
		expect(u).toMatchObject({ dni: null, clave_hash: null, activo: 0 });
		expect(u!.nombre).not.toContain("María");
		expect(u!.anonimizado_en).toEqual(expect.any(String));
		const s = await env.DB.prepare("SELECT celular, fecha_nacimiento, objetivo FROM socio WHERE usuario_id = ?").bind(id).first();
		expect(s).toEqual({ celular: null, fecha_nacimiento: null, objetivo: null });
		const cuenta = async (tabla: string) =>
			(await env.DB.prepare(`SELECT COUNT(*) AS n FROM ${tabla} WHERE socio_id = ?`).bind(id).first<{ n: number }>())!.n;
		expect(await cuenta("medicion")).toBe(0);
		expect(await cuenta("sesion")).toBe(0);
		expect(await cuenta("visita")).toBe(1);

		// Ya no puede entrar y su DNI sirve para un registro nuevo.
		expect((await ingresar("45001122", "000000")).res.status).toBe(401);
		expect((await api("/socios", { method: "POST", cookie: recepcion, json: SOCIO })).status).toBe(201);
		// No aparece en la lista ni se puede volver a eliminar.
		const lista = await json<{ id: number }[]>(await api("/socios?activo=0", { cookie: admin }));
		expect(lista.map((x) => x.id)).not.toContain(id);
		expect((await api(`/socios/${id}/datos`, { method: "DELETE", cookie: admin, json: { confirmacion: "ELIMINAR" } })).status).toBe(404);
	});

	it("si estaba dentro, su visita se cierra para que el aforo no lo cuente", async () => {
		const id = await socioConHistoria();
		await abrirVisitas([id]);
		expect(await json(await api("/aforo"))).toMatchObject({ dentro: 1 });
		await api(`/socios/${id}/datos`, { method: "DELETE", cookie: admin, json: { confirmacion: "ELIMINAR" } });
		expect(await json(await api("/aforo"))).toMatchObject({ dentro: 0 });
	});

	it("solo el administrador", async () => {
		const id = await socioConHistoria();
		const res = await api(`/socios/${id}/datos`, { method: "DELETE", cookie: recepcion, json: { confirmacion: "ELIMINAR" } });
		expect(res.status).toBe(403);
	});
});

describe("personal (FR-008)", () => {
	it("el administrador crea una cuenta de recepción que debe cambiar su contraseña", async () => {
		const res = await api("/personal", {
			method: "POST",
			cookie: admin,
			json: { dni: "20000001", nombre: "Rosa Pérez Ccanto", rol: "recepcion", clave: "inicial-123" },
		});
		expect(res.status).toBe(201);
		expect(await json(res)).toMatchObject({ dni: "20000001", rol: "recepcion", activo: true });
		const entrada = await ingresar("20000001", "inicial-123");
		expect(await json(entrada.res)).toMatchObject({ usuario: { rol: "recepcion", debeCambiarClave: true } });

		const lista = await json<{ dni: string; rol: string }[]>(await api("/personal", { cookie: admin }));
		expect(lista.map((p) => p.dni)).toEqual(expect.arrayContaining(["10000001", "10000002", "10000003", "20000001"]));
		expect(JSON.stringify(lista)).not.toContain("clave");
	});

	it("solo crea entrenadores y recepción, con contraseña de 8 o más y DNI libre", async () => {
		const base = { dni: "20000002", nombre: "Pedro Soto Ríos", clave: "inicial-123" };
		expect((await api("/personal", { method: "POST", cookie: admin, json: { ...base, rol: "admin" } })).status).toBe(400);
		expect((await api("/personal", { method: "POST", cookie: admin, json: { ...base, rol: "socio" } })).status).toBe(400);
		expect((await api("/personal", { method: "POST", cookie: admin, json: { ...base, rol: "entrenador", clave: "corta" } })).status).toBe(400);
		const dup = await api("/personal", { method: "POST", cookie: admin, json: { ...base, dni: "10000003", rol: "entrenador" } });
		expect(dup.status).toBe(409);
	});

	it("edita, cambia el rol, reinicia la contraseña y desactiva", async () => {
		const p = await json<{ id: number }>(
			await api("/personal", { method: "POST", cookie: admin, json: { dni: "20000003", nombre: "Luz Quispe", rol: "entrenador", clave: "inicial-123" } }),
		);
		const sesion = (await ingresar("20000003", "inicial-123")).cookie!;
		const cambio = await api(`/personal/${p.id}`, { method: "PATCH", cookie: admin, json: { nombre: "Luz Quispe Mamani", rol: "recepcion" } });
		expect(await json(cambio)).toMatchObject({ nombre: "Luz Quispe Mamani", rol: "recepcion" });
		// Cambiar el rol cierra sus sesiones para que el menú se recalcule.
		expect((await api("/auth/yo", { cookie: sesion })).status).toBe(401);

		await api(`/personal/${p.id}`, { method: "PATCH", cookie: admin, json: { clave: "otra-clave-9" } });
		expect((await ingresar("20000003", "inicial-123")).res.status).toBe(401);
		expect(await json((await ingresar("20000003", "otra-clave-9")).res)).toMatchObject({ usuario: { debeCambiarClave: true } });

		await api(`/personal/${p.id}`, { method: "PATCH", cookie: admin, json: { activo: false } });
		expect((await ingresar("20000003", "otra-clave-9")).res.status).toBe(401);
	});

	it("no toca cuentas de administrador ni socios por esta ruta", async () => {
		const adminId = (await env.DB.prepare("SELECT id FROM usuario WHERE dni = '10000001'").first<{ id: number }>())!.id;
		expect((await api(`/personal/${adminId}`, { method: "PATCH", cookie: admin, json: { activo: false } })).status).toBe(404);
		const [socioId] = await crearSocios(1);
		expect((await api(`/personal/${socioId}`, { method: "PATCH", cookie: admin, json: { nombre: "Socio cambiado" } })).status).toBe(404);
	});

	it("solo el administrador", async () => {
		expect((await api("/personal", { cookie: recepcion })).status).toBe(403);
		expect((await api("/personal", { cookie: entrenador })).status).toBe(403);
	});
});
