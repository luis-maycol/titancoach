import type { z } from "zod";
import { diaLocal, fechaLocal } from "@shared/horario";
import type { rutina as esquemaRutina } from "@shared/esquemas";
import { ErrorApi } from "../middleware/errores";

// T034 y T035: rutinas compartidas del entrenador y rutina del día del socio (FR-017 a FR-021).

export type DatosRutina = z.infer<typeof esquemaRutina>;

interface FilaEjercicio {
	id: number;
	dia: number;
	orden: number;
	ejercicioId: number;
	nombre: string;
	zona: string;
	series: number;
	repeticiones: string;
	descansoS: number;
}

const ahoraIso = () => new Date().toISOString();
const noExiste = () => new ErrorApi(404, "no_existe", "Esa rutina no existe");

/** FR-018 y existencia de los ejercicios: se revisa antes de escribir nada. */
async function revisar(db: D1Database, datos: DatosRutina) {
	const ids = [...new Set(datos.dias.flatMap((d) => d.ejercicios.map((e) => e.ejercicioId)))];
	if (ids.length === 0) {
		throw new ErrorApi(400, "sin_ejercicios", "La rutina necesita al menos un ejercicio. Añade uno desde la lista.");
	}
	const fila = await db
		.prepare(`SELECT COUNT(*) AS n FROM ejercicio WHERE id IN (${ids.map(() => "?").join(",")})`)
		.bind(...ids)
		.first<{ n: number }>();
	if ((fila?.n ?? 0) !== ids.length) throw new ErrorApi(400, "ejercicio_no_existe", "Uno de los ejercicios ya no existe");
}

/** Filas a guardar, ordenadas por día y con el orden 1..n dentro de cada día. */
function filas(datos: DatosRutina) {
	const dias = [...datos.dias].sort((a, b) => a.dia - b.dia);
	return dias.flatMap((d) => d.ejercicios.map((e, i) => ({ dia: d.dia, orden: i + 1, ...e })));
}

function insertarFila(db: D1Database, rutinaId: number, f: ReturnType<typeof filas>[number]) {
	return db
		.prepare(
			"INSERT INTO rutina_ejercicio (rutina_id, dia_semana, orden, ejercicio_id, series, repeticiones, descanso_s) VALUES (?, ?, ?, ?, ?, ?, ?)",
		)
		.bind(rutinaId, f.dia, f.orden, f.ejercicioId, f.series, f.repeticiones, f.descansoS);
}

export async function crearRutina(db: D1Database, datos: DatosRutina, creadoPor: number) {
	await revisar(db, datos);
	const r = await db
		.prepare("INSERT INTO rutina (nombre, objetivo, creado_por, actualizado_en) VALUES (?, ?, ?, ?) RETURNING id")
		.bind(datos.nombre, datos.objetivo ?? null, creadoPor, ahoraIso())
		.first<{ id: number }>();
	await db.batch(filas(datos).map((f) => insertarFila(db, r!.id, f)));
	return { id: r!.id };
}

async function asignados(db: D1Database, rutinaId: number) {
	const f = await db.prepare("SELECT COUNT(*) AS n FROM asignacion WHERE rutina_id = ? AND activa = 1").bind(rutinaId).first<{ n: number }>();
	return f?.n ?? 0;
}

/**
 * FR-019: la rutina es compartida. Las filas existentes se reutilizan por posición (día y orden)
 * para que los ejercicios ya marcados hoy sigan enlazados; las que sobran se borran.
 */
export async function editarRutina(db: D1Database, id: number, datos: DatosRutina) {
	const existe = await db.prepare("SELECT id FROM rutina WHERE id = ?").bind(id).first();
	if (!existe) throw noExiste();
	await revisar(db, datos);

	const { results: actuales } = await db
		.prepare("SELECT id, dia_semana AS dia, orden FROM rutina_ejercicio WHERE rutina_id = ?")
		.bind(id)
		.all<{ id: number; dia: number; orden: number }>();
	const porPosicion = new Map(actuales.map((a) => [`${a.dia}-${a.orden}`, a.id]));
	const nuevas = filas(datos);
	const usadas = new Set<number>();
	const sentencias = nuevas.map((f) => {
		const actual = porPosicion.get(`${f.dia}-${f.orden}`);
		if (actual === undefined) return insertarFila(db, id, f);
		usadas.add(actual);
		return db
			.prepare("UPDATE rutina_ejercicio SET ejercicio_id = ?, series = ?, repeticiones = ?, descanso_s = ? WHERE id = ?")
			.bind(f.ejercicioId, f.series, f.repeticiones, f.descansoS, actual);
	});
	for (const a of actuales) if (!usadas.has(a.id)) sentencias.push(db.prepare("DELETE FROM rutina_ejercicio WHERE id = ?").bind(a.id));
	sentencias.push(
		db.prepare("UPDATE rutina SET nombre = ?, objetivo = ?, actualizado_en = ? WHERE id = ?").bind(datos.nombre, datos.objetivo ?? null, ahoraIso(), id),
	);
	await db.batch(sentencias);
	return { afectados: await asignados(db, id) };
}

async function ejerciciosDe(db: D1Database, rutinaId: number) {
	const { results } = await db
		.prepare(
			`SELECT re.id, re.dia_semana AS dia, re.orden, re.ejercicio_id AS ejercicioId, e.nombre, e.zona,
			        re.series, re.repeticiones, re.descanso_s AS descansoS
			 FROM rutina_ejercicio re JOIN ejercicio e ON e.id = re.ejercicio_id
			 WHERE re.rutina_id = ? ORDER BY re.dia_semana, re.orden`,
		)
		.bind(rutinaId)
		.all<FilaEjercicio>();
	return results;
}

export async function verRutina(db: D1Database, id: number) {
	const r = await db
		.prepare("SELECT id, nombre, objetivo, actualizado_en AS actualizadoEn FROM rutina WHERE id = ?")
		.bind(id)
		.first<{ id: number; nombre: string; objetivo: string | null; actualizadoEn: string }>();
	if (!r) throw noExiste();
	const [ejercicios, socios] = await Promise.all([
		ejerciciosDe(db, id),
		db.prepare("SELECT socio_id AS id FROM asignacion WHERE rutina_id = ? AND activa = 1 ORDER BY socio_id").bind(id).all<{ id: number }>(),
	]);
	const dias = [...new Set(ejercicios.map((e) => e.dia))].map((dia) => ({
		dia,
		ejercicios: ejercicios.filter((e) => e.dia === dia).map(({ dia: _d, orden: _o, ...resto }) => resto),
	}));
	return { ...r, asignados: socios.results.length, socios: socios.results.map((s) => s.id), dias };
}

export async function listarRutinas(db: D1Database) {
	const { results } = await db
		.prepare(
			`SELECT r.id, r.nombre, r.objetivo, r.actualizado_en AS actualizadoEn,
			        (SELECT COUNT(*) FROM rutina_ejercicio WHERE rutina_id = r.id) AS ejercicios,
			        (SELECT COUNT(*) FROM asignacion WHERE rutina_id = r.id AND activa = 1) AS asignados
			 FROM rutina r WHERE r.archivada = 0 ORDER BY r.actualizado_en DESC`,
		)
		.all();
	return results;
}

/** FR-019a: copia independiente (rutina y filas nuevas, sin asignaciones). */
export async function duplicarRutina(db: D1Database, id: number, nombre: string, creadoPor: number) {
	const original = await db.prepare("SELECT objetivo FROM rutina WHERE id = ?").bind(id).first<{ objetivo: string | null }>();
	if (!original) throw noExiste();
	const r = await db
		.prepare("INSERT INTO rutina (nombre, objetivo, creado_por, actualizado_en) VALUES (?, ?, ?, ?) RETURNING id")
		.bind(nombre, original.objetivo, creadoPor, ahoraIso())
		.first<{ id: number }>();
	await db
		.prepare(
			`INSERT INTO rutina_ejercicio (rutina_id, dia_semana, orden, ejercicio_id, series, repeticiones, descanso_s)
			 SELECT ?, dia_semana, orden, ejercicio_id, series, repeticiones, descanso_s FROM rutina_ejercicio WHERE rutina_id = ?`,
		)
		.bind(r!.id, id)
		.run();
	return { id: r!.id };
}

/** FR-019 / RN04: una rutina activa por socio; asignar otra desactiva la anterior. */
export async function asignarRutina(db: D1Database, id: number, socioIds: number[]) {
	if (!(await db.prepare("SELECT id FROM rutina WHERE id = ?").bind(id).first())) throw noExiste();
	const ids = [...new Set(socioIds)];
	if (ids.length === 0) return { asignados: 0, reemplazadas: 0 };
	const marcas = ids.map(() => "?").join(",");
	const socios = await db
		.prepare(`SELECT COUNT(*) AS n FROM usuario WHERE rol = 'socio' AND id IN (${marcas})`)
		.bind(...ids)
		.first<{ n: number }>();
	if ((socios?.n ?? 0) !== ids.length) throw new ErrorApi(400, "socio_no_existe", "Uno de los socios no existe");

	const { results: activas } = await db
		.prepare(`SELECT socio_id AS socioId, rutina_id AS rutinaId FROM asignacion WHERE activa = 1 AND socio_id IN (${marcas})`)
		.bind(...ids)
		.all<{ socioId: number; rutinaId: number }>();
	const yaLaTienen = new Set(activas.filter((a) => a.rutinaId === id).map((a) => a.socioId));
	const reemplazar = activas.filter((a) => a.rutinaId !== id).map((a) => a.socioId);
	const desde = ahoraIso();
	const sentencias = [
		...reemplazar.map((s) => db.prepare("UPDATE asignacion SET activa = 0 WHERE socio_id = ? AND activa = 1").bind(s)),
		...ids.filter((s) => !yaLaTienen.has(s)).map((s) => db.prepare("INSERT INTO asignacion (socio_id, rutina_id, desde) VALUES (?, ?, ?)").bind(s, id, desde)),
	];
	if (sentencias.length) await db.batch(sentencias);
	return { asignados: ids.length, reemplazadas: reemplazar.length };
}

// ——— Socio: rutina del día ———

async function rutinaActiva(db: D1Database, socioId: number) {
	return db
		.prepare(
			`SELECT r.id, r.nombre, COALESCE(u.nombre, '') AS entrenador
			 FROM asignacion a JOIN rutina r ON r.id = a.rutina_id LEFT JOIN usuario u ON u.id = r.creado_por
			 WHERE a.socio_id = ? AND a.activa = 1`,
		)
		.bind(socioId)
		.first<{ id: number; nombre: string; entrenador: string }>();
}

/** FR-020: ejercicios del día de Lima; los ya marcados muestran la copia guardada ese día (FR-019b). */
export async function rutinaDeHoy(db: D1Database, socioId: number, ahora = new Date()) {
	const fecha = fechaLocal(ahora);
	const rutina = await rutinaActiva(db, socioId);
	if (!rutina) return { fecha, rutina: null, descanso: false, ejercicios: [], avance: { hechos: 0, total: 0, pct: 0 } };

	const [{ results: filasHoy }, { results: hechos }] = await Promise.all([
		db
			.prepare(
				`SELECT re.id, e.nombre, re.series, re.repeticiones, re.descanso_s AS descansoS
				 FROM rutina_ejercicio re JOIN ejercicio e ON e.id = re.ejercicio_id
				 WHERE re.rutina_id = ? AND re.dia_semana = ? ORDER BY re.orden`,
			)
			.bind(rutina.id, diaLocal(ahora))
			.all<{ id: number; nombre: string; series: number; repeticiones: string; descansoS: number }>(),
		db
			.prepare(
				`SELECT se.rutina_ejercicio_id AS id, se.nombre, se.series, se.repeticiones
				 FROM sesion_ejercicio se JOIN sesion s ON s.id = se.sesion_id WHERE s.socio_id = ? AND s.fecha = ?`,
			)
			.bind(socioId, fecha)
			.all<{ id: number; nombre: string; series: number; repeticiones: string }>(),
	]);
	const copia = new Map(hechos.map((h) => [h.id, h]));
	const ejercicios = filasHoy.map((f) => {
		const c = copia.get(f.id);
		return {
			rutinaEjercicioId: f.id,
			nombre: c?.nombre ?? f.nombre,
			series: c?.series ?? f.series,
			repeticiones: c?.repeticiones ?? f.repeticiones,
			descansoS: f.descansoS,
			hecho: Boolean(c),
		};
	});
	const n = ejercicios.filter((e) => e.hecho).length;
	return {
		fecha,
		rutina,
		descanso: ejercicios.length === 0,
		ejercicios,
		avance: { hechos: n, total: ejercicios.length, pct: ejercicios.length ? Math.round((n / ejercicios.length) * 100) : 0 },
	};
}

/** FR-021: marcar guarda una copia del ejercicio en la sesión de hoy; desmarcar la borra. */
export async function marcarEjercicio(db: D1Database, socioId: number, rutinaEjercicioId: number, hecho: boolean, ahora = new Date()) {
	const fecha = fechaLocal(ahora);
	const fila = await db
		.prepare(
			`SELECT re.id, re.rutina_id AS rutinaId, e.nombre, re.series, re.repeticiones
			 FROM rutina_ejercicio re
			 JOIN asignacion a ON a.rutina_id = re.rutina_id AND a.socio_id = ? AND a.activa = 1
			 JOIN ejercicio e ON e.id = re.ejercicio_id
			 WHERE re.id = ? AND re.dia_semana = ?`,
		)
		.bind(socioId, rutinaEjercicioId, diaLocal(ahora))
		.first<{ id: number; rutinaId: number; nombre: string; series: number; repeticiones: string }>();
	if (!fila) throw new ErrorApi(404, "no_existe", "Ese ejercicio no está en tu rutina de hoy");

	if (hecho) {
		const sesion = await db
			.prepare(
				`INSERT INTO sesion (socio_id, fecha, rutina_id) VALUES (?, ?, ?)
				 ON CONFLICT (socio_id, fecha) DO UPDATE SET rutina_id = excluded.rutina_id RETURNING id`,
			)
			.bind(socioId, fecha, fila.rutinaId)
			.first<{ id: number }>();
		await db
			.prepare(
				"INSERT OR IGNORE INTO sesion_ejercicio (sesion_id, rutina_ejercicio_id, nombre, series, repeticiones, hecho_en) VALUES (?, ?, ?, ?, ?, ?)",
			)
			.bind(sesion!.id, fila.id, fila.nombre, fila.series, fila.repeticiones, ahora.toISOString())
			.run();
	} else {
		await db
			.prepare("DELETE FROM sesion_ejercicio WHERE rutina_ejercicio_id = ? AND sesion_id IN (SELECT id FROM sesion WHERE socio_id = ? AND fecha = ?)")
			.bind(fila.id, socioId, fecha)
			.run();
	}
	return { avance: (await rutinaDeHoy(db, socioId, ahora)).avance };
}
