import { env } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fechaLocal } from "@shared/horario";
import { progresoDe } from "../../src/worker/servicios/mediciones";
import { api, crearUsuario, ingresar, limpiarBase, simularTurnstile } from "../ayuda";

// T038: progreso corporal (FR-022 a FR-025; US3-1 a 5).

let entrenador: string;
let socio: string;
let socioId: number;
let otroId: number;

const codigo = async (res: Response) => ((await res.json()) as { error: { codigo: string } }).error.codigo;
const medir = (json: unknown, id = socioId, cookie = entrenador) => api(`/socios/${id}/mediciones`, { method: "POST", cookie, json });
const pesar = (pesoKg: unknown, cookie = socio) => api("/mi/peso", { method: "POST", cookie, json: { pesoKg } });

/** Medición del entrenador con fecha pasada (directo en la base). */
async function medicionAntigua(fecha: string, pesoKg: number, tallaM = 1.72, id = socioId) {
	await env.DB.prepare("INSERT INTO medicion (socio_id, fecha, peso_kg, talla_m, imc, origen) VALUES (?, ?, ?, ?, ?, 'entrenador')")
		.bind(id, fecha, pesoKg, tallaM, Math.round((pesoKg / (tallaM * tallaM)) * 10) / 10)
		.run();
}

beforeEach(async () => {
	simularTurnstile(true);
	await limpiarBase();
	await crearUsuario({ dni: "10000002", rol: "entrenador", clave: "clave-entrena-1" });
	socioId = await crearUsuario({ dni: "45678912", rol: "socio", clave: "482913" });
	otroId = await crearUsuario({ dni: "47123456", rol: "socio", clave: "730415" });
	entrenador = (await ingresar("10000002", "clave-entrena-1")).cookie!;
	socio = (await ingresar("45678912", "482913")).cookie!;
});
afterEach(() => vi.restoreAllMocks());

describe("POST /socios/:id/mediciones (entrenador)", () => {
	it("77,2 kg y 1,72 m guarda IMC 26,1 y Sobrepeso", async () => {
		const res = await medir({ pesoKg: 77.2, tallaM: 1.72, cinturaCm: 88, grasaPct: 22 });
		expect(res.status).toBe(201);
		const datos = (await res.json()) as any;
		expect(datos).toMatchObject({ imc: 26.1, categoria: "sobrepeso" });
		expect(datos.medicion).toMatchObject({ pesoKg: 77.2, tallaM: 1.72, cinturaCm: 88, grasaPct: 22, origen: "entrenador", fecha: fechaLocal(new Date()) });
	});

	it("rechaza peso o talla fuera de rango", async () => {
		expect((await medir({ pesoKg: 29.9, tallaM: 1.7 })).status).toBe(400);
		expect((await medir({ pesoKg: 250.1, tallaM: 1.7 })).status).toBe(400);
		expect((await medir({ pesoKg: 70, tallaM: 0.99 })).status).toBe(400);
		expect((await medir({ pesoKg: 70, tallaM: 2.31 })).status).toBe(400);
	});

	it("la talla es obligatoria para el entrenador", async () => {
		expect((await medir({ pesoKg: 70 })).status).toBe(400);
	});

	it("un id que no es socio da 404", async () => {
		expect((await medir({ pesoKg: 70, tallaM: 1.7 }, 99999)).status).toBe(404);
	});

	it("el socio no puede registrar mediciones completas", async () => {
		expect((await medir({ pesoKg: 70, tallaM: 1.7 }, socioId, socio)).status).toBe(403);
	});
});

describe("POST /mi/peso (socio)", () => {
	it("usa la última talla del entrenador para el IMC y queda con origen socio", async () => {
		await medicionAntigua("2026-10-01", 80, 1.6);
		await medicionAntigua("2026-11-01", 79, 1.72);
		const res = await pesar(77.2);
		expect(res.status).toBe(201);
		expect(await res.json()).toMatchObject({ medicion: { pesoKg: 77.2, origen: "socio", tallaM: null }, imc: 26.1, categoria: "sobrepeso" });
	});

	it("solo uno por día: ya_registro_hoy", async () => {
		await medicionAntigua("2026-11-01", 79);
		await pesar(78);
		const res = await pesar(77.5);
		expect(res.status).toBe(409);
		expect(await codigo(res)).toBe("ya_registro_hoy");
	});

	it("sin talla del entrenador no se puede calcular el IMC: sin_talla", async () => {
		const res = await pesar(70);
		expect(res.status).toBe(409);
		expect(await codigo(res)).toBe("sin_talla");
	});

	it("rechaza un peso fuera de 30–250 kg", async () => {
		await medicionAntigua("2026-11-01", 79);
		expect((await pesar(25)).status).toBe(400);
		expect((await pesar(251)).status).toBe(400);
		expect((await pesar("70")).status).toBe(400);
	});
});

describe("progreso", () => {
	it("el socio ve sus mediciones en orden, su peso actual, el cambio y su IMC", async () => {
		const hace = (dias: number) => fechaLocal(new Date(Date.now() - dias * 86_400_000));
		await medicionAntigua(hace(60), 83.6);
		await medicionAntigua(hace(30), 80.2);
		await medicionAntigua(hace(10), 78.8);
		await pesar(77.2);
		const p = (await (await api("/mi/progreso", { cookie: socio })).json()) as any;
		expect(p.mediciones.map((m: any) => [m.pesoKg, m.origen])).toEqual([
			[83.6, "entrenador"],
			[80.2, "entrenador"],
			[78.8, "entrenador"],
			[77.2, "socio"],
		]);
		expect(p).toMatchObject({ semanas: 12, actual: 77.2, cambioKg: -6.4, imc: 26.1, categoria: "sobrepeso", tallaM: 1.72 });
	});

	it("la vista de 4 semanas deja fuera lo anterior", async () => {
		const hace = (dias: number) => fechaLocal(new Date(Date.now() - dias * 86_400_000));
		await medicionAntigua(hace(60), 83.6);
		await medicionAntigua(hace(20), 80);
		await medicionAntigua(hace(5), 79);
		const p = (await (await api("/mi/progreso?semanas=4", { cookie: socio })).json()) as any;
		expect(p.mediciones.map((m: any) => m.pesoKg)).toEqual([80, 79]);
		expect(p).toMatchObject({ semanas: 4, cambioKg: -1 });
		expect((await api("/mi/progreso?semanas=6", { cookie: socio })).status).toBe(400);
	});

	it("sin mediciones responde vacío", async () => {
		expect(await (await api("/mi/progreso", { cookie: socio })).json()).toMatchObject({
			mediciones: [],
			actual: null,
			cambioKg: null,
			imc: null,
			categoria: null,
		});
	});

	it("cuenta las asistencias del periodo", async () => {
		const ahora = new Date("2026-12-08T17:00:00Z");
		const visita = (iso: string) =>
			env.DB.prepare("INSERT INTO visita (socio_id, entrada, salida) VALUES (?, ?, ?)")
				.bind(socioId, iso, new Date(new Date(iso).getTime() + 3_600_000).toISOString())
				.run();
		await visita("2026-12-01T23:00:00Z");
		await visita("2026-11-20T23:00:00Z");
		await visita("2026-08-01T23:00:00Z");
		expect((await progresoDe(env.DB, socioId, 4, ahora)).asistencias).toBe(2);
	});

	it("el entrenador ve el progreso de un socio; el socio no ve el de otro", async () => {
		await medicionAntigua("2026-11-01", 70, 1.7, otroId);
		const res = await api(`/socios/${otroId}/progreso`, { cookie: entrenador });
		expect(res.status).toBe(200);
		expect(((await res.json()) as any).mediciones).toHaveLength(1);
		expect((await api(`/socios/${otroId}/progreso`, { cookie: socio })).status).toBe(403);
		const mio = (await (await api("/mi/progreso", { cookie: socio })).json()) as any;
		expect(mio.mediciones).toHaveLength(0);
	});
});
