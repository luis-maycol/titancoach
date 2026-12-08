import type { z } from "zod";
import type { medicion as esquemaMedicion } from "@shared/esquemas";
import { fechaLocal } from "@shared/horario";
import { categoriaImc, imc } from "@shared/imc";
import { ErrorApi } from "../middleware/errores";

// T040: mediciones y progreso corporal (FR-022 a FR-025). El IMC se guarda con cada medición.

export type DatosMedicion = z.infer<typeof esquemaMedicion>;

interface Fila {
	id: number;
	fecha: string;
	pesoKg: number;
	tallaM: number | null;
	cinturaCm: number | null;
	pechoCm: number | null;
	brazoCm: number | null;
	grasaPct: number | null;
	imc: number;
	origen: "socio" | "entrenador";
}

const COLUMNAS = `id, fecha, peso_kg AS pesoKg, talla_m AS tallaM, cintura_cm AS cinturaCm, pecho_cm AS pechoCm,
	brazo_cm AS brazoCm, grasa_pct AS grasaPct, imc, origen`;
const redondear = (n: number) => Math.round(n * 10) / 10;

export async function exigirSocio(db: D1Database, id: number) {
	const s = await db
		.prepare("SELECT id, nombre, dni FROM usuario WHERE id = ? AND rol = 'socio'")
		.bind(id)
		.first<{ id: number; nombre: string; dni: string }>();
	if (!s) throw new ErrorApi(404, "no_existe", "Ese socio no existe");
	return s;
}

/** FR-022: medición completa del entrenador (la talla es obligatoria). */
export async function registrarMedicion(db: D1Database, socioId: number, d: DatosMedicion, registradaPor: number, ahora = new Date()) {
	await exigirSocio(db, socioId);
	const valor = imc(d.pesoKg, d.tallaM);
	const medicion = await db
		.prepare(
			`INSERT INTO medicion (socio_id, fecha, peso_kg, talla_m, cintura_cm, pecho_cm, brazo_cm, grasa_pct, imc, origen, registrada_por)
			 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'entrenador', ?) RETURNING ${COLUMNAS}`,
		)
		.bind(socioId, fechaLocal(ahora), d.pesoKg, d.tallaM, d.cinturaCm ?? null, d.pechoCm ?? null, d.brazoCm ?? null, d.grasaPct ?? null, valor, registradaPor)
		.first<Fila>();
	return { medicion: medicion!, imc: valor, categoria: categoriaImc(valor) };
}

async function ultimaTalla(db: D1Database, socioId: number) {
	const f = await db
		.prepare("SELECT talla_m AS t FROM medicion WHERE socio_id = ? AND talla_m IS NOT NULL ORDER BY fecha DESC, id DESC LIMIT 1")
		.bind(socioId)
		.first<{ t: number }>();
	return f?.t ?? null;
}

/** FR-022: el socio registra solo su peso, uno por día, con la última talla del entrenador. */
export async function registrarPeso(db: D1Database, socioId: number, pesoKg: number, ahora = new Date()) {
	const talla = await ultimaTalla(db, socioId);
	if (talla === null) {
		throw new ErrorApi(409, "sin_talla", "Tu entrenador aún no registró tu talla. Pídele que te mida para calcular tu IMC.");
	}
	const valor = imc(pesoKg, talla);
	try {
		const medicion = await db
			.prepare(
				`INSERT INTO medicion (socio_id, fecha, peso_kg, imc, origen, registrada_por)
				 VALUES (?, ?, ?, ?, 'socio', ?) RETURNING ${COLUMNAS}`,
			)
			.bind(socioId, fechaLocal(ahora), pesoKg, valor, socioId)
			.first<Fila>();
		return { medicion: medicion!, imc: valor, categoria: categoriaImc(valor) };
	} catch (e) {
		if (String(e).includes("UNIQUE")) throw new ErrorApi(409, "ya_registro_hoy", "Ya registraste tu peso hoy. Vuelve mañana.");
		throw e;
	}
}

/** FR-025: evolución de las últimas 4 o 12 semanas, más asistencias del mismo periodo. */
export async function progresoDe(db: D1Database, socioId: number, semanas: 4 | 12, ahora = new Date()) {
	const desdeMs = ahora.getTime() - semanas * 7 * 86_400_000;
	const desdeFecha = fechaLocal(new Date(desdeMs));
	const [{ results: mediciones }, talla, visitas] = await Promise.all([
		db.prepare(`SELECT ${COLUMNAS} FROM medicion WHERE socio_id = ? AND fecha >= ? ORDER BY fecha, id`).bind(socioId, desdeFecha).all<Fila>(),
		ultimaTalla(db, socioId),
		db
			.prepare("SELECT COUNT(*) AS n FROM visita WHERE socio_id = ? AND entrada >= ?")
			.bind(socioId, new Date(`${desdeFecha}T00:00:00-05:00`).toISOString())
			.first<{ n: number }>(),
	]);
	const primera = mediciones[0];
	const ultima = mediciones.at(-1);
	return {
		semanas,
		mediciones: mediciones.map((m) => ({ id: m.id, fecha: m.fecha, pesoKg: m.pesoKg, imc: m.imc, origen: m.origen })),
		actual: ultima?.pesoKg ?? null,
		cambioKg: primera && ultima ? redondear(ultima.pesoKg - primera.pesoKg) : null,
		imc: ultima?.imc ?? null,
		categoria: ultima ? categoriaImc(ultima.imc) : null,
		tallaM: talla,
		asistencias: visitas?.n ?? 0,
	};
}
