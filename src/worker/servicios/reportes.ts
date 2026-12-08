import { nivelAforo, type NivelAforo } from "@shared/aforo";
import { aMinutos, diaLocal, fechaLocal, type DiaSemana, type Horario } from "@shared/horario";
import { leerConfig } from "./config";

// T043: reporte de afluencia (FR-026, FR-027) y promedio por franja que también usa la portada.
//
// Cambio frente a research.md §11: el solapamiento de visitas y franjas se calcula en el Worker en
// lugar de un CTE recursivo. Se traen solo las visitas del periodo (unas 60 al día: ≈ 5 400 filas
// en 90 días) agrupadas por fecha, así cada franja revisa solo las visitas de su día y el cálculo
// queda muy por debajo del límite de 10 ms de CPU del plan gratuito.

const DIA_MS = 24 * 60 * 60 * 1000;
const HORA_MS = 60 * 60 * 1000;

export interface Celda {
	dia: DiaSemana;
	hora: string;
	promedio: number;
	pct: number;
	nivel: NivelAforo;
}

const redondear = (n: number) => Math.round(n * 10) / 10;
const textoHora = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

/** Fechas locales del periodo (de `desde` hasta antes de `ahora`), una por día. */
function fechasDelPeriodo(desde: Date, ahora: Date) {
	const fechas: string[] = [];
	for (let t = desde.getTime(); t < ahora.getTime(); t += DIA_MS) {
		const f = fechaLocal(new Date(t));
		if (!fechas.includes(f)) fechas.push(f);
	}
	return fechas;
}

interface Visita {
	socioId: number;
	entrada: number;
	salida: number;
	fecha: string;
}

async function visitasDelPeriodo(db: D1Database, desde: Date, ahora: Date): Promise<Visita[]> {
	const { results } = await db
		.prepare("SELECT socio_id AS socioId, entrada, salida FROM visita WHERE entrada >= ? AND entrada < ?")
		.bind(desde.toISOString(), ahora.toISOString())
		.all<{ socioId: number; entrada: string; salida: string | null }>();
	return results.map((v) => {
		const entrada = new Date(v.entrada);
		return {
			socioId: v.socioId,
			entrada: entrada.getTime(),
			salida: v.salida ? new Date(v.salida).getTime() : ahora.getTime(),
			fecha: fechaLocal(entrada),
		};
	});
}

/** Promedio de personas dentro por (día de semana, hora) en las fechas del periodo. */
function promedios(visitas: Visita[], fechas: string[], horario: Horario, aforoMax: number): Celda[] {
	const porFecha = new Map<string, Visita[]>();
	for (const v of visitas) porFecha.set(v.fecha, [...(porFecha.get(v.fecha) ?? []), v]);

	const celdas: Celda[] = [];
	for (const dia of [1, 2, 3, 4, 5, 6, 7] as DiaSemana[]) {
		const franja = horario[`${dia}`];
		if (!franja) continue;
		const fechasDia = fechas.filter((f) => diaLocal(new Date(`${f}T12:00:00-05:00`)) === dia);
		for (let m = aMinutos(franja[0]); m < aMinutos(franja[1]); m += 60) {
			const hora = textoHora(m);
			let total = 0;
			for (const fecha of fechasDia) {
				const ini = new Date(`${fecha}T${hora}:00-05:00`).getTime();
				const fin = ini + HORA_MS;
				for (const v of porFecha.get(fecha) ?? []) if (v.entrada < fin && v.salida > ini) total++;
			}
			const promedio = fechasDia.length ? redondear(total / fechasDia.length) : 0;
			const { pct, nivel } = nivelAforo(promedio, aforoMax);
			celdas.push({ dia, hora, promedio, pct: Math.round(pct), nivel });
		}
	}
	return celdas;
}

/** Usado por la portada: las franjas de un día de la semana en los últimos `dias` días. */
export async function franjasDelDia(db: D1Database, dia: DiaSemana, ahora: Date, dias: number) {
	const { horario, aforoMax } = await leerConfig(db);
	if (!horario[`${dia}`]) return [];
	const desde = new Date(ahora.getTime() - dias * DIA_MS);
	const celdas = promedios(await visitasDelPeriodo(db, desde, ahora), fechasDelPeriodo(desde, ahora), horario, aforoMax);
	return celdas.filter((c) => c.dia === dia).map(({ hora, promedio }) => ({ hora, promedio }));
}

export async function reporteAfluencia(db: D1Database, dias: 7 | 30 | 90, ahora = new Date()) {
	const desde = new Date(ahora.getTime() - dias * DIA_MS);
	const antes = new Date(desde.getTime() - dias * DIA_MS);
	const [{ horario, aforoMax }, visitas, anterior] = await Promise.all([
		leerConfig(db),
		visitasDelPeriodo(db, desde, ahora),
		db.prepare("SELECT COUNT(*) AS n FROM visita WHERE entrada >= ? AND entrada < ?").bind(antes.toISOString(), desde.toISOString()).first<{ n: number }>(),
	]);
	const fechas = fechasDelPeriodo(desde, ahora);
	const diasAbiertos = fechas.filter((f) => horario[`${diaLocal(new Date(`${f}T12:00:00-05:00`))}`]).length;
	const mapa = promedios(visitas, fechas, horario, aforoMax);

	const conteo = new Map<DiaSemana, number>();
	for (const v of visitas) {
		const d = diaLocal(new Date(v.entrada));
		conteo.set(d, (conteo.get(d) ?? 0) + 1);
	}
	const horaPunta = mapa.reduce<Celda | null>((mejor, c) => (c.promedio > (mejor?.promedio ?? 0) ? c : mejor), null);

	return {
		dias,
		desde: fechaLocal(desde),
		hasta: fechaLocal(ahora),
		aforoMax,
		asistencias: visitas.length,
		asistenciasAnterior: anterior?.n ?? 0,
		sociosDistintos: new Set(visitas.map((v) => v.socioId)).size,
		promedioDia: diasAbiertos ? redondear(visitas.length / diasAbiertos) : 0,
		horaPunta,
		mapa,
		porDia: ([1, 2, 3, 4, 5, 6, 7] as DiaSemana[]).map((dia) => ({ dia, asistencias: conteo.get(dia) ?? 0 })),
	};
}

export type ReporteAfluencia = Awaited<ReturnType<typeof reporteAfluencia>>;

const NOMBRE: Record<DiaSemana, string> = { 1: "Lunes", 2: "Martes", 3: "Miércoles", 4: "Jueves", 5: "Viernes", 6: "Sábado", 7: "Domingo" };
const NIVEL: Record<NivelAforo, string> = { bajo: "Bajo", moderado: "Moderado", lleno: "Lleno" };

/** FR-027: CSV con BOM (Excel lee bien las tildes), separado por comas y punto decimal. */
export function reporteCsv(r: ReporteAfluencia) {
	const campo = (v: string | number) => (/[",\r\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
	const fila = (...vs: (string | number)[]) => vs.map(campo).join(",");
	const lineas = [
		fila("Reporte de afluencia", "TITÁN GYM FITNESS"),
		fila("Periodo", `${r.desde} a ${r.hasta} (${r.dias} días)`),
		fila("Asistencias", r.asistencias),
		fila("Asistencias del periodo anterior", r.asistenciasAnterior),
		fila("Socios distintos", r.sociosDistintos),
		fila("Promedio por día", r.promedioDia),
		fila("Hora punta", r.horaPunta ? `${NOMBRE[r.horaPunta.dia]} ${r.horaPunta.hora}` : "Sin datos"),
		fila("Aforo máximo", r.aforoMax),
		"",
		fila("Día", "Hora", "Promedio de personas", "% del aforo", "Nivel"),
		...r.mapa.map((c) => fila(NOMBRE[c.dia], c.hora, c.promedio, c.pct, NIVEL[c.nivel])),
		"",
		fila("Día", "Asistencias"),
		...r.porDia.map((d) => fila(NOMBRE[d.dia], d.asistencias)),
	];
	return `﻿${lineas.join("\r\n")}\r\n`;
}
