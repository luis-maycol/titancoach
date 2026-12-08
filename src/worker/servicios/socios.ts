import type { z } from "zod";
import type { socioCambios, socioNuevo } from "@shared/esquemas";
import { ErrorApi } from "../middleware/errores";
import { hashClave } from "../seguridad/pbkdf2";
import { generarPin } from "../seguridad/pin";

// T049: alta, edición, PIN y eliminación de datos del socio (FR-006, FR-007, FR-008a).

export interface FichaSocio {
	id: number;
	dni: string;
	nombre: string;
	celular: string | null;
	fechaNacimiento: string | null;
	objetivo: string | null;
	activo: boolean;
	rutina: string | null;
}

/** El DNI es único en toda la tabla usuario: socios y personal comparten el inicio de sesión. */
export async function exigirDniLibre(db: D1Database, dni: string, salvoId?: number) {
	const otro = await db.prepare("SELECT id FROM usuario WHERE dni = ?").bind(dni).first<{ id: number }>();
	if (otro && otro.id !== salvoId) throw new ErrorApi(409, "dni_duplicado", "Ya hay una persona registrada con ese DNI");
}

export async function fichaSocio(db: D1Database, id: number): Promise<FichaSocio> {
	const f = await db
		.prepare(
			`SELECT u.id, u.dni, u.nombre, u.activo, s.celular, s.fecha_nacimiento, s.objetivo, r.nombre AS rutina
			 FROM usuario u JOIN socio s ON s.usuario_id = u.id
			 LEFT JOIN asignacion a ON a.socio_id = u.id AND a.activa = 1
			 LEFT JOIN rutina r ON r.id = a.rutina_id
			 WHERE u.id = ? AND u.rol = 'socio' AND u.anonimizado_en IS NULL`,
		)
		.bind(id)
		.first<{ id: number; dni: string; nombre: string; activo: number; celular: string | null; fecha_nacimiento: string | null; objetivo: string | null; rutina: string | null }>();
	if (!f) throw new ErrorApi(404, "no_existe", "Ese socio no existe");
	return {
		id: f.id,
		dni: f.dni,
		nombre: f.nombre,
		celular: f.celular,
		fechaNacimiento: f.fecha_nacimiento,
		objetivo: f.objetivo,
		activo: f.activo === 1,
		rutina: f.rutina,
	};
}

/** Registra al socio con un PIN inicial que se devuelve solo esta vez. */
export async function registrarSocio(db: D1Database, datos: z.infer<typeof socioNuevo>) {
	await exigirDniLibre(db, datos.dni);
	const pinInicial = generarPin(datos.dni);
	const hash = await hashClave(pinInicial);
	const [usuario] = await db.batch<{ id: number }>([
		db
			.prepare("INSERT INTO usuario (dni, nombre, rol, clave_hash, debe_cambiar_clave) VALUES (?, ?, 'socio', ?, 1) RETURNING id")
			.bind(datos.dni, datos.nombre, hash),
		db
			.prepare("INSERT INTO socio (usuario_id, celular, fecha_nacimiento, objetivo) VALUES (last_insert_rowid(), ?, ?, ?)")
			.bind(datos.celular ?? null, datos.fechaNacimiento ?? null, datos.objetivo ?? null),
	]);
	const id = usuario!.results[0]!.id;
	return { socio: await fichaSocio(db, id), pinInicial };
}

export async function editarSocio(db: D1Database, id: number, cambios: z.infer<typeof socioCambios>) {
	await fichaSocio(db, id);
	if (cambios.dni) await exigirDniLibre(db, cambios.dni, id);
	const sentencias: D1PreparedStatement[] = [];
	const u: string[] = [];
	const vu: unknown[] = [];
	if (cambios.dni !== undefined) (u.push("dni = ?"), vu.push(cambios.dni));
	if (cambios.nombre !== undefined) (u.push("nombre = ?"), vu.push(cambios.nombre));
	if (cambios.activo !== undefined) (u.push("activo = ?"), vu.push(cambios.activo ? 1 : 0));
	if (u.length) sentencias.push(db.prepare(`UPDATE usuario SET ${u.join(", ")} WHERE id = ?`).bind(...vu, id));
	const s: string[] = [];
	const vs: unknown[] = [];
	if (cambios.celular !== undefined) (s.push("celular = ?"), vs.push(cambios.celular));
	if (cambios.fechaNacimiento !== undefined) (s.push("fecha_nacimiento = ?"), vs.push(cambios.fechaNacimiento));
	if (cambios.objetivo !== undefined) (s.push("objetivo = ?"), vs.push(cambios.objetivo));
	if (s.length) sentencias.push(db.prepare(`UPDATE socio SET ${s.join(", ")} WHERE usuario_id = ?`).bind(...vs, id));
	// Desactivado o con otro DNI: sus sesiones abiertas dejan de valer.
	if (cambios.activo === false || cambios.dni !== undefined) {
		sentencias.push(db.prepare("DELETE FROM sesion_web WHERE usuario_id = ?").bind(id));
	}
	if (sentencias.length) await db.batch(sentencias);
	return fichaSocio(db, id);
}

export async function reiniciarPin(db: D1Database, id: number) {
	const { dni } = await fichaSocio(db, id);
	const pinInicial = generarPin(dni);
	await db.batch([
		db.prepare("UPDATE usuario SET clave_hash = ?, debe_cambiar_clave = 1 WHERE id = ?").bind(await hashClave(pinInicial), id),
		db.prepare("DELETE FROM sesion_web WHERE usuario_id = ?").bind(id),
	]);
	return { pinInicial };
}

/**
 * FR-008a: borra los datos personales del socio. Las visitas quedan, sin nada que lo identifique,
 * para que los reportes de afluencia no cambien; si estaba dentro, su visita se cierra.
 */
export async function anonimizarSocio(db: D1Database, id: number, ahora = new Date()) {
	await fichaSocio(db, id);
	const en = ahora.toISOString();
	await db.batch([
		db.prepare("UPDATE visita SET salida = ?, cerrada_por_sistema = 1 WHERE socio_id = ? AND salida IS NULL AND entrada < ?").bind(en, id, en),
		db.prepare("DELETE FROM sesion_ejercicio WHERE sesion_id IN (SELECT id FROM sesion WHERE socio_id = ?)").bind(id),
		db.prepare("DELETE FROM sesion WHERE socio_id = ?").bind(id),
		db.prepare("DELETE FROM medicion WHERE socio_id = ?").bind(id),
		db.prepare("UPDATE asignacion SET activa = 0 WHERE socio_id = ?").bind(id),
		db.prepare("DELETE FROM sesion_web WHERE usuario_id = ?").bind(id),
		db.prepare("UPDATE socio SET celular = NULL, fecha_nacimiento = NULL, objetivo = NULL, entrenador_id = NULL WHERE usuario_id = ?").bind(id),
		db
			.prepare("UPDATE usuario SET dni = NULL, nombre = 'Socio eliminado', clave_hash = NULL, activo = 0, anonimizado_en = ? WHERE id = ?")
			.bind(en, id),
	]);
}
