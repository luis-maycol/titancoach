import { nivelAforo, type NivelAforo } from "@shared/aforo";
import { abiertoAhora, diaLocal, fechaLocal, type DiaSemana, type Horario } from "@shared/horario";
import { ErrorApi } from "../middleware/errores";
import { leerConfig } from "./config";

// T025: asistencia y aforo (FR-009 a FR-015). Toda la lógica que toca D1 vive aquí.

export interface Aforo {
	dentro: number;
	max: number;
	pct: number;
	nivel: NivelAforo;
	abierto: boolean;
	/** Día de hoy en Lima (1 = lunes) y horario configurado: la portada los muestra (US5, FR-029). */
	hoy: DiaSemana;
	horario: Horario;
	actualizado: string;
}

export async function estadoAforo(db: D1Database, ahora = new Date()): Promise<Aforo> {
	const [config, fila] = await Promise.all([
		leerConfig(db),
		db.prepare("SELECT COUNT(*) AS n FROM visita WHERE salida IS NULL").first<{ n: number }>(),
	]);
	const dentro = fila?.n ?? 0;
	return {
		dentro,
		max: config.aforoMax,
		...nivelAforo(dentro, config.aforoMax),
		abierto: abiertoAhora(ahora, config.horario),
		hoy: diaLocal(ahora),
		horario: config.horario,
		actualizado: ahora.toISOString(),
	};
}

/** Rutina activa del socio (nombre), si tiene una asignada (US2). */
async function rutinaActiva(db: D1Database, socioId: number): Promise<string | null> {
	const fila = await db
		.prepare(
			"SELECT r.nombre FROM asignacion a JOIN rutina r ON r.id = a.rutina_id WHERE a.socio_id = ? AND a.activa = 1",
		)
		.bind(socioId)
		.first<{ nombre: string }>();
	return fila?.nombre ?? null;
}

export async function registrarEntrada(db: D1Database, dni: string, registradaPor: number, ahora = new Date()) {
	const socio = await db
		.prepare("SELECT id, nombre, activo FROM usuario WHERE dni = ? AND rol = 'socio'")
		.bind(dni)
		.first<{ id: number; nombre: string; activo: number }>();
	if (!socio) throw new ErrorApi(404, "dni_no_existe", "No encontramos un socio con ese DNI. Revisa el número o regístralo en Socios.");
	if (socio.activo !== 1) throw new ErrorApi(409, "inactivo", `${socio.nombre} está desactivado. Actívalo en Socios para marcar su entrada.`);

	const yaDentro = await db.prepare("SELECT 1 FROM visita WHERE socio_id = ? AND salida IS NULL").bind(socio.id).first();
	if (yaDentro) throw new ErrorApi(409, "ya_dentro", `${socio.nombre} ya está dentro. Primero marca su salida.`);

	// Una sola sentencia: solo inserta si hay cupo (research.md §7). Si dos recepcionistas
	// marcan al mismo socio a la vez, el índice único ux_visita_abierta frena a la segunda.
	let visita: { id: number; entrada: string } | null;
	try {
		visita = await db
			.prepare(
				`INSERT INTO visita (socio_id, entrada, registrada_por)
				 SELECT ?, ?, ?
				 WHERE (SELECT COUNT(*) FROM visita WHERE salida IS NULL) < (SELECT aforo_max FROM configuracion WHERE id = 1)
				 RETURNING id, entrada`,
			)
			.bind(socio.id, ahora.toISOString(), registradaPor)
			.first<{ id: number; entrada: string }>();
	} catch (e) {
		if (String(e).includes("UNIQUE")) {
			throw new ErrorApi(409, "ya_dentro", `${socio.nombre} ya está dentro. Primero marca su salida.`);
		}
		throw e;
	}
	if (!visita) throw new ErrorApi(409, "aforo_completo", "El aforo está completo. Espera a que alguien salga.");

	const config = await leerConfig(db);
	return {
		visita,
		socio: { nombre: socio.nombre, rutinaHoy: await rutinaActiva(db, socio.id) },
		aforo: await estadoAforo(db, ahora),
		...(abiertoAhora(ahora, config.horario) ? {} : { aviso: "fuera_de_horario" as const }),
	};
}

export async function registrarSalida(db: D1Database, visitaId: number, ahora = new Date()) {
	const fila = await db
		.prepare("SELECT id, entrada, salida FROM visita WHERE id = ?")
		.bind(visitaId)
		.first<{ id: number; entrada: string; salida: string | null }>();
	if (!fila) throw new ErrorApi(404, "no_existe", "Esa visita no existe");
	if (fila.salida) throw new ErrorApi(409, "ya_salio", "Esa salida ya estaba marcada");

	// La salida debe ser posterior a la entrada (CHECK): una salida en el mismo instante suma 1 ms.
	const entrada = new Date(fila.entrada).getTime();
	const salida = new Date(Math.max(ahora.getTime(), entrada + 1)).toISOString();
	const actualizada = await db
		.prepare("UPDATE visita SET salida = ? WHERE id = ? AND salida IS NULL RETURNING id, entrada, salida")
		.bind(salida, visitaId)
		.first<{ id: number; entrada: string; salida: string }>();
	if (!actualizada) throw new ErrorApi(409, "ya_salio", "Esa salida ya estaba marcada");

	return {
		visita: actualizada,
		minutos: Math.floor((new Date(salida).getTime() - entrada) / 60_000),
		aforo: await estadoAforo(db, ahora),
	};
}

export async function dentroAhora(db: D1Database) {
	const { results } = await db
		.prepare(
			`SELECT v.id AS visitaId, u.nombre AS socio, u.dni, r.nombre AS rutina, v.entrada
			 FROM visita v
			 JOIN usuario u ON u.id = v.socio_id
			 LEFT JOIN asignacion a ON a.socio_id = v.socio_id AND a.activa = 1
			 LEFT JOIN rutina r ON r.id = a.rutina_id
			 WHERE v.salida IS NULL
			 ORDER BY v.entrada DESC`,
		)
		.all<{ visitaId: number; socio: string; dni: string; rutina: string | null; entrada: string }>();
	return results;
}

/** Entradas y salidas desde la medianoche de Lima, la más reciente primero (FR-015). */
export async function movimientosHoy(db: D1Database, ahora = new Date(), limite = 30) {
	const inicioDia = new Date(`${fechaLocal(ahora)}T00:00:00-05:00`).toISOString();
	const { results } = await db
		.prepare(
			`SELECT hora, nombre, tipo FROM (
				SELECT v.entrada AS hora, u.nombre, 'entrada' AS tipo FROM visita v JOIN usuario u ON u.id = v.socio_id WHERE v.entrada >= ?1
				UNION ALL
				SELECT v.salida, u.nombre, 'salida' FROM visita v JOIN usuario u ON u.id = v.socio_id WHERE v.salida >= ?1
			 ) ORDER BY hora DESC LIMIT ?2`,
		)
		.bind(inicioDia, limite)
		.all<{ hora: string; nombre: string; tipo: "entrada" | "salida" }>();
	return results;
}
