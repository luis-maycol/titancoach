import { env } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { reporteAfluencia } from "../../src/worker/servicios/reportes";
import { api, crearSocios, crearUsuario, ingresar, limpiarBase, simularTurnstile } from "../ayuda";

// T042: reporte de afluencia del administrador (FR-026, FR-027; US4-1 a 4).

const lima = (iso: string) => new Date(`${iso}-05:00`);
// Martes 8 de diciembre de 2026, 12:00 en Lima.
const AHORA = lima("2026-12-08T12:00:00");

let admin: string;
let recepcion: string;
let entrenador: string;
let socios: number[];

async function visita(socioId: number, entrada: string, salida: string) {
	await env.DB.prepare("INSERT INTO visita (socio_id, entrada, salida) VALUES (?, ?, ?)")
		.bind(socioId, lima(entrada).toISOString(), lima(salida).toISOString())
		.run();
}

/** Lunes 7: A y B de 18:10 a 19:30. Martes 1: A de 18:00 a 18:45. Sábado 5: C de 7:00 a 8:30. Viernes 20/11: A. */
async function sembrar() {
	const [a, b, c] = socios;
	await visita(a!, "2026-12-07T18:10:00", "2026-12-07T19:30:00");
	await visita(b!, "2026-12-07T18:10:00", "2026-12-07T19:30:00");
	await visita(a!, "2026-12-01T18:00:00", "2026-12-01T18:45:00");
	await visita(c!, "2026-12-05T07:00:00", "2026-12-05T08:30:00");
	await visita(a!, "2026-11-20T18:00:00", "2026-11-20T19:00:00");
}

beforeEach(async () => {
	simularTurnstile(true);
	await limpiarBase();
	await crearUsuario({ dni: "10000001", rol: "admin", clave: "clave-admin-1" });
	await crearUsuario({ dni: "10000002", rol: "entrenador", clave: "clave-entrena-1" });
	await crearUsuario({ dni: "10000003", rol: "recepcion", clave: "clave-recep-1" });
	admin = (await ingresar("10000001", "clave-admin-1")).cookie!;
	entrenador = (await ingresar("10000002", "clave-entrena-1")).cookie!;
	recepcion = (await ingresar("10000003", "clave-recep-1")).cookie!;
	socios = await crearSocios(3);
});
afterEach(() => vi.restoreAllMocks());

describe("reporteAfluencia", () => {
	it("7 días: totales, socios distintos y promedio por día abierto", async () => {
		await sembrar();
		const r = await reporteAfluencia(env.DB, 7, AHORA);
		expect(r).toMatchObject({ dias: 7, aforoMax: 40, asistencias: 4, sociosDistintos: 3, asistenciasAnterior: 0 });
		// Del martes 1 al lunes 7 hay 6 días con atención (el domingo cierra): 4 / 6.
		expect(r.promedioDia).toBe(0.7);
	});

	it("el mapa da el promedio de personas dentro por día y hora del horario", async () => {
		await sembrar();
		const r = await reporteAfluencia(env.DB, 7, AHORA);
		const celda = (dia: number, hora: string) => r.mapa.find((m) => m.dia === dia && m.hora === hora);
		expect(celda(1, "18:00")).toEqual({ dia: 1, hora: "18:00", promedio: 2, pct: 5, nivel: "bajo" });
		expect(celda(1, "19:00")?.promedio).toBe(2);
		expect(celda(1, "20:00")?.promedio).toBe(0);
		expect(celda(2, "18:00")?.promedio).toBe(1);
		expect(celda(6, "07:00")?.promedio).toBe(1);
		expect(celda(6, "08:00")?.promedio).toBe(1);
		// Solo hay casillas para las horas de atención: el domingo no aparece.
		expect(r.mapa.some((m) => m.dia === 7)).toBe(false);
		expect(r.mapa.filter((m) => m.dia === 1).map((m) => m.hora)).toEqual(["17:00", "18:00", "19:00", "20:00", "21:00"]);
	});

	it("la hora punta es la casilla con más personas en promedio", async () => {
		await sembrar();
		const r = await reporteAfluencia(env.DB, 7, AHORA);
		expect(r.horaPunta).toMatchObject({ dia: 1, hora: "18:00", promedio: 2 });
	});

	it("asistencias por día de la semana", async () => {
		await sembrar();
		const r = await reporteAfluencia(env.DB, 7, AHORA);
		expect(r.porDia).toEqual([
			{ dia: 1, asistencias: 2 },
			{ dia: 2, asistencias: 1 },
			{ dia: 3, asistencias: 0 },
			{ dia: 4, asistencias: 0 },
			{ dia: 5, asistencias: 0 },
			{ dia: 6, asistencias: 1 },
			{ dia: 7, asistencias: 0 },
		]);
	});

	it("30 días suma la visita del 20/11 y compara con el periodo anterior", async () => {
		await sembrar();
		const r30 = await reporteAfluencia(env.DB, 30, AHORA);
		expect(r30).toMatchObject({ asistencias: 5, sociosDistintos: 3 });
		const r7 = await reporteAfluencia(env.DB, 7, lima("2026-11-27T12:00:00"));
		expect(r7).toMatchObject({ asistencias: 1, asistenciasAnterior: 0 });
		const siguiente = await reporteAfluencia(env.DB, 7, lima("2026-12-04T12:00:00"));
		expect(siguiente).toMatchObject({ asistencias: 1, asistenciasAnterior: 1 });
	});

	it("sin visitas: todo en cero y sin hora punta", async () => {
		const r = await reporteAfluencia(env.DB, 90, AHORA);
		expect(r).toMatchObject({ asistencias: 0, sociosDistintos: 0, promedioDia: 0, horaPunta: null });
		expect(r.mapa.every((m) => m.promedio === 0)).toBe(true);
	});
});

describe("GET /reportes/afluencia", () => {
	it("el administrador lo ve; 30 días por defecto", async () => {
		const res = await api("/reportes/afluencia", { cookie: admin });
		expect(res.status).toBe(200);
		expect(await res.json()).toMatchObject({ dias: 30, mapa: expect.any(Array), porDia: expect.any(Array) });
	});

	it("solo acepta 7, 30 o 90 días", async () => {
		expect((await api("/reportes/afluencia?dias=90", { cookie: admin })).status).toBe(200);
		expect((await api("/reportes/afluencia?dias=15", { cookie: admin })).status).toBe(400);
	});

	it("recepción y entrenador no tienen acceso", async () => {
		expect((await api("/reportes/afluencia", { cookie: recepcion })).status).toBe(403);
		expect((await api("/reportes/afluencia", { cookie: entrenador })).status).toBe(403);
		expect((await api("/reportes/afluencia.csv", { cookie: recepcion })).status).toBe(403);
	});

	it("exporta CSV con el resumen y el mapa", async () => {
		await sembrar();
		const res = await api("/reportes/afluencia.csv?dias=90", { cookie: admin });
		expect(res.status).toBe(200);
		expect(res.headers.get("Content-Type")).toContain("text/csv");
		expect(res.headers.get("Content-Disposition")).toMatch(/attachment; filename="afluencia-90-dias-\d{4}-\d{2}-\d{2}\.csv"/);
		const bytes = new Uint8Array(await res.arrayBuffer());
		expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]); // BOM UTF-8 para Excel
		const texto = new TextDecoder().decode(bytes);
		expect(texto).toContain("Asistencias,5");
		expect(texto).toContain("Día,Hora,Promedio de personas,% del aforo,Nivel");
		expect(texto).toMatch(/\r\nLunes,18:00,[\d.]+,\d+,(Bajo|Moderado|Lleno)\r\n/);
	});
});
