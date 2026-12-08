import { Hono } from "hono";
import { z } from "zod";
import { personalCambios, personalNuevo } from "@shared/esquemas";
import { ErrorApi, leerJson, validar } from "../middleware/errores";
import { requiereRol } from "../middleware/roles";
import { hashClave } from "../seguridad/pbkdf2";
import { exigirDniLibre } from "../servicios/socios";
import type { Entorno } from "../tipos";

// T049: cuentas del personal (FR-008). Solo el administrador; crea y edita entrenadores y recepción.

interface FilaPersonal {
	id: number;
	dni: string;
	nombre: string;
	rol: string;
	activo: number;
	debe_cambiar_clave: number;
}

const publico = (p: FilaPersonal) => ({
	id: p.id,
	dni: p.dni,
	nombre: p.nombre,
	rol: p.rol,
	activo: p.activo === 1,
	debeCambiarClave: p.debe_cambiar_clave === 1,
});

const COLUMNAS = "id, dni, nombre, rol, activo, debe_cambiar_clave";

const personal = new Hono<Entorno>();
personal.use(requiereRol("admin"));

personal.get("/", async (c) => {
	const { results } = await c.env.DB.prepare(
		`SELECT ${COLUMNAS} FROM usuario WHERE rol IN ('admin', 'entrenador', 'recepcion')
		 ORDER BY CASE rol WHEN 'admin' THEN 0 WHEN 'entrenador' THEN 1 ELSE 2 END, activo DESC, nombre`,
	).all<FilaPersonal>();
	return c.json(results.map(publico));
});

personal.post("/", async (c) => {
	const d = validar(personalNuevo, await leerJson(c));
	await exigirDniLibre(c.env.DB, d.dni);
	const fila = await c.env.DB.prepare(
		`INSERT INTO usuario (dni, nombre, rol, clave_hash, debe_cambiar_clave) VALUES (?, ?, ?, ?, 1) RETURNING ${COLUMNAS}`,
	)
		.bind(d.dni, d.nombre, d.rol, await hashClave(d.clave))
		.first<FilaPersonal>();
	return c.json(publico(fila!), 201);
});

personal.patch("/:id{[0-9]+}", async (c) => {
	const id = Number(c.req.param("id"));
	const cambios = validar(personalCambios, await leerJson(c));
	const actual = await c.env.DB.prepare("SELECT id FROM usuario WHERE id = ? AND rol IN ('entrenador', 'recepcion')")
		.bind(id)
		.first();
	if (!actual) throw new ErrorApi(404, "no_existe", "Esa cuenta del personal no existe");

	const sets: string[] = [];
	const valores: unknown[] = [];
	if (cambios.nombre !== undefined) (sets.push("nombre = ?"), valores.push(cambios.nombre));
	if (cambios.rol !== undefined) (sets.push("rol = ?"), valores.push(cambios.rol));
	if (cambios.activo !== undefined) (sets.push("activo = ?"), valores.push(cambios.activo ? 1 : 0));
	if (cambios.clave !== undefined) (sets.push("clave_hash = ?, debe_cambiar_clave = 1"), valores.push(await hashClave(cambios.clave)));
	const sentencias: D1PreparedStatement[] = [];
	if (sets.length) sentencias.push(c.env.DB.prepare(`UPDATE usuario SET ${sets.join(", ")} WHERE id = ?`).bind(...valores, id));
	// Otro rol, otra clave o cuenta desactivada: sus sesiones abiertas dejan de valer.
	if (cambios.rol !== undefined || cambios.clave !== undefined || cambios.activo === false) {
		sentencias.push(c.env.DB.prepare("DELETE FROM sesion_web WHERE usuario_id = ?").bind(id));
	}
	if (sentencias.length) await c.env.DB.batch(sentencias);
	const fila = await c.env.DB.prepare(`SELECT ${COLUMNAS} FROM usuario WHERE id = ?`).bind(id).first<FilaPersonal>();
	return c.json(publico(fila!));
});

export default personal;
