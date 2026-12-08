import { env } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { diaLocal, fechaLocal } from "@shared/horario";
import { rutinaDeHoy } from "../../src/worker/servicios/rutinas";
import { api, crearUsuario, ingresar, limpiarBase, simularTurnstile } from "../ayuda";

// T031: rutina del día del socio (FR-019b, FR-020, FR-021; US2-4, 5, 6).

let entrenador: string;
let socio: string;
let socioId: number;
let ej: number[];
const hoy = diaLocal(new Date());
const otroDia = (hoy % 7) + 1;

type Hoy = {
	fecha: string;
	rutina: { id: number; nombre: string; entrenador: string } | null;
	descanso: boolean;
	ejercicios: { rutinaEjercicioId: number; nombre: string; series: number; repeticiones: string; descansoS: number; hecho: boolean }[];
	avance: { hechos: number; total: number; pct: number };
};

const miHoy = async (cookie = socio) => (await (await api("/mi/hoy", { cookie })).json()) as Hoy;
const marcar = (id: number, hecho: boolean, cookie = socio) => api(`/mi/hoy/${id}`, { method: "PUT", cookie, json: { hecho } });

function cuerpo(seriesPrimero = 4) {
	return {
		nombre: "Pecho y tríceps",
		dias: [
			{
				dia: hoy,
				ejercicios: [
					{ ejercicioId: ej[0], series: seriesPrimero, repeticiones: "10", descansoS: 90 },
					{ ejercicioId: ej[1], series: 3, repeticiones: "12", descansoS: 60 },
				],
			},
			{ dia: otroDia, ejercicios: [{ ejercicioId: ej[2], series: 3, repeticiones: "15", descansoS: 45 }] },
		],
	};
}

async function rutinaAsignada(datos: unknown = cuerpo(), aQuien = socioId) {
	const { id } = (await (await api("/rutinas", { method: "POST", cookie: entrenador, json: datos })).json()) as { id: number };
	await api(`/rutinas/${id}/asignar`, { method: "POST", cookie: entrenador, json: { socioIds: [aQuien] } });
	return id;
}

beforeEach(async () => {
	simularTurnstile(true);
	await limpiarBase();
	await crearUsuario({ dni: "10000002", rol: "entrenador", clave: "clave-entrena-1", nombre: "Lic. Jim Taco" });
	socioId = await crearUsuario({ dni: "45678912", rol: "socio", clave: "482913" });
	entrenador = (await ingresar("10000002", "clave-entrena-1")).cookie!;
	socio = (await ingresar("45678912", "482913")).cookie!;
	const { results } = await env.DB.prepare("SELECT id FROM ejercicio ORDER BY id LIMIT 3").all<{ id: number }>();
	ej = results.map((r) => r.id);
});
afterEach(() => vi.restoreAllMocks());

describe("GET /mi/hoy", () => {
	it("sin rutina asignada: rutina null y sin ejercicios", async () => {
		expect(await miHoy()).toMatchObject({ fecha: fechaLocal(new Date()), rutina: null, descanso: false, ejercicios: [] });
	});

	it("muestra solo los ejercicios de hoy, en orden, con series, repeticiones y descanso", async () => {
		await rutinaAsignada();
		const d = await miHoy();
		expect(d.rutina).toMatchObject({ nombre: "Pecho y tríceps", entrenador: "Lic. Jim Taco" });
		expect(d.descanso).toBe(false);
		expect(d.ejercicios).toMatchObject([
			{ series: 4, repeticiones: "10", descansoS: 90, hecho: false },
			{ series: 3, repeticiones: "12", descansoS: 60, hecho: false },
		]);
		expect(d.avance).toEqual({ hechos: 0, total: 2, pct: 0 });
	});

	it("un día sin ejercicios es descanso", async () => {
		await rutinaAsignada({ nombre: "Solo otro día", dias: [{ dia: otroDia, ejercicios: [{ ejercicioId: ej[0], series: 3, repeticiones: "10", descansoS: 60 }] }] });
		expect(await miHoy()).toMatchObject({ descanso: true, ejercicios: [] });
	});

	it("usa el día de Lima: a las 22:00 del lunes en Lima ya es martes en UTC", async () => {
		await rutinaAsignada({
			nombre: "Lunes y martes",
			dias: [
				{ dia: 1, ejercicios: [{ ejercicioId: ej[0], series: 3, repeticiones: "10", descansoS: 60 }] },
				{ dia: 2, ejercicios: [{ ejercicioId: ej[1], series: 3, repeticiones: "10", descansoS: 60 }] },
			],
		});
		const d = await rutinaDeHoy(env.DB, socioId, new Date("2026-12-08T03:00:00Z"));
		expect(d.fecha).toBe("2026-12-07");
		expect(d.ejercicios).toHaveLength(1);
		const lunes = await env.DB.prepare("SELECT nombre FROM ejercicio WHERE id = ?").bind(ej[0]).first<{ nombre: string }>();
		expect(d.ejercicios[0]!.nombre).toBe(lunes!.nombre);
	});
});

describe("PUT /mi/hoy/:id", () => {
	it("marcar sube el avance y queda guardado al volver a entrar", async () => {
		await rutinaAsignada();
		const [primero] = (await miHoy()).ejercicios;
		const res = await marcar(primero!.rutinaEjercicioId, true);
		expect(res.status).toBe(200);
		expect(await res.json()).toEqual({ avance: { hechos: 1, total: 2, pct: 50 } });
		const otra = (await ingresar("45678912", "482913")).cookie!;
		expect((await miHoy(otra)).ejercicios[0]!.hecho).toBe(true);
	});

	it("desmarcar baja el avance; marcar dos veces no cuenta doble", async () => {
		await rutinaAsignada();
		const [primero] = (await miHoy()).ejercicios;
		await marcar(primero!.rutinaEjercicioId, true);
		await marcar(primero!.rutinaEjercicioId, true);
		expect((await miHoy()).avance.hechos).toBe(1);
		expect(await (await marcar(primero!.rutinaEjercicioId, false)).json()).toEqual({ avance: { hechos: 0, total: 2, pct: 0 } });
	});

	it("la sesión conserva el ejercicio como estaba, aunque la rutina se edite", async () => {
		const id = await rutinaAsignada();
		const [primero] = (await miHoy()).ejercicios;
		await marcar(primero!.rutinaEjercicioId, true);
		await api(`/rutinas/${id}`, { method: "PUT", cookie: entrenador, json: cuerpo(6) });
		const d = await miHoy();
		expect(d.ejercicios[0]).toMatchObject({ rutinaEjercicioId: primero!.rutinaEjercicioId, series: 4, hecho: true });
		const copia = await env.DB.prepare("SELECT series FROM sesion_ejercicio WHERE rutina_ejercicio_id = ?")
			.bind(primero!.rutinaEjercicioId)
			.first<{ series: number }>();
		expect(copia!.series).toBe(4);
	});

	it("un ejercicio de otro día o de otra rutina: no_existe", async () => {
		await rutinaAsignada();
		const otro = await env.DB.prepare("SELECT id FROM rutina_ejercicio WHERE dia_semana = ?").bind(otroDia).first<{ id: number }>();
		expect((await marcar(otro!.id, true)).status).toBe(404);
	});

	it("otro socio no puede marcar ejercicios de una rutina que no tiene", async () => {
		await rutinaAsignada();
		const [primero] = (await miHoy()).ejercicios;
		await crearUsuario({ dni: "47123456", rol: "socio", clave: "730415" });
		const otro = (await ingresar("47123456", "730415")).cookie!;
		const res = await marcar(primero!.rutinaEjercicioId, true, otro);
		expect(res.status).toBe(404);
		expect((await miHoy()).ejercicios[0]!.hecho).toBe(false);
	});

	it("el entrenador no usa /mi/hoy", async () => {
		expect((await api("/mi/hoy", { cookie: entrenador })).status).toBe(403);
	});
});
