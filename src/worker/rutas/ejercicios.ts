import { Hono } from "hono";
import { z } from "zod";
import { zona } from "@shared/esquemas";
import { ErrorApi, leerJson, validar } from "../middleware/errores";
import { requiereRol } from "../middleware/roles";
import { usuarioDe } from "../middleware/sesion";
import type { Entorno } from "../tipos";

// T033: biblioteca de ejercicios (FR-016) con imagen opcional en R2 (≤ 2 MB).

const TIPOS = ["image/jpeg", "image/png", "image/webp"] as const;
const EXTENSION: Record<(typeof TIPOS)[number], string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const MAX_BYTES = 2 * 1024 * 1024;

const nuevo = z.object({
	nombre: z.string().trim().min(3, "El nombre tiene al menos 3 letras").max(80),
	zona,
	descripcion: z.string().trim().max(500).optional(),
});
const cambios = nuevo.partial();
const conId = z.object({ id: z.coerce.number().int().positive() });

interface Fila {
	id: number;
	nombre: string;
	zona: string;
	descripcion: string | null;
	imagen_clave: string | null;
}

const urlImagen = (f: Fila) => (f.imagen_clave ? `/api/ejercicios/${f.id}/imagen?v=${encodeURIComponent(f.imagen_clave.split("-").pop() ?? "")}` : null);
const aJson = (f: Fila) => ({ id: f.id, nombre: f.nombre, zona: f.zona, descripcion: f.descripcion, imagenUrl: urlImagen(f) });
const duplicado = () => new ErrorApi(409, "nombre_duplicado", "Ya existe un ejercicio con ese nombre");

async function buscar(db: D1Database, id: number) {
	const f = await db.prepare("SELECT id, nombre, zona, descripcion, imagen_clave FROM ejercicio WHERE id = ?").bind(id).first<Fila>();
	if (!f) throw new ErrorApi(404, "no_existe", "Ese ejercicio no existe");
	return f;
}

const ejercicios = new Hono<Entorno>();

// La imagen la ve cualquiera con sesión (el socio la ve en su rutina).
ejercicios.get("/:id/imagen", requiereRol("admin", "entrenador", "recepcion", "socio"), async (c) => {
	const { id } = validar(conId, c.req.param());
	const f = await buscar(c.env.DB, id);
	const objeto = f.imagen_clave ? await c.env.MEDIA.get(f.imagen_clave) : null;
	if (!objeto) throw new ErrorApi(404, "no_existe", "Ese ejercicio no tiene imagen");
	return new Response(objeto.body, {
		headers: {
			"Content-Type": objeto.httpMetadata?.contentType ?? "application/octet-stream",
			"Cache-Control": "private, max-age=86400",
		},
	});
});

ejercicios.use(requiereRol("entrenador", "admin"));

ejercicios.get("/", async (c) => {
	const { zona: z1 } = validar(z.object({ zona: zona.optional() }), c.req.query());
	const sql = "SELECT id, nombre, zona, descripcion, imagen_clave FROM ejercicio" + (z1 ? " WHERE zona = ?" : "") + " ORDER BY zona, nombre";
	const consulta = z1 ? c.env.DB.prepare(sql).bind(z1) : c.env.DB.prepare(sql);
	const { results } = await consulta.all<Fila>();
	return c.json(results.map(aJson));
});

ejercicios.post("/", async (c) => {
	const datos = validar(nuevo, await leerJson(c));
	try {
		const f = await c.env.DB.prepare(
			"INSERT INTO ejercicio (nombre, zona, descripcion, creado_por) VALUES (?, ?, ?, ?) RETURNING id, nombre, zona, descripcion, imagen_clave",
		)
			.bind(datos.nombre, datos.zona, datos.descripcion ?? null, usuarioDe(c).id)
			.first<Fila>();
		return c.json(aJson(f!), 201);
	} catch (e) {
		if (String(e).includes("UNIQUE")) throw duplicado();
		throw e;
	}
});

ejercicios.patch("/:id", async (c) => {
	const { id } = validar(conId, c.req.param());
	const datos = validar(cambios, await leerJson(c));
	const actual = await buscar(c.env.DB, id);
	try {
		const f = await c.env.DB.prepare(
			"UPDATE ejercicio SET nombre = ?, zona = ?, descripcion = ? WHERE id = ? RETURNING id, nombre, zona, descripcion, imagen_clave",
		)
			.bind(datos.nombre ?? actual.nombre, datos.zona ?? actual.zona, datos.descripcion ?? actual.descripcion, id)
			.first<Fila>();
		return c.json(aJson(f!));
	} catch (e) {
		if (String(e).includes("UNIQUE")) throw duplicado();
		throw e;
	}
});

ejercicios.put("/:id/imagen", async (c) => {
	const { id } = validar(conId, c.req.param());
	const tipo = (c.req.header("Content-Type") ?? "").split(";")[0]!.trim() as (typeof TIPOS)[number];
	if (!TIPOS.includes(tipo)) throw new ErrorApi(400, "tipo_imagen", "La imagen debe ser JPG, PNG o WEBP");
	if (Number(c.req.header("Content-Length") ?? 0) > MAX_BYTES) throw new ErrorApi(400, "imagen_grande", "La imagen pesa más de 2 MB");
	const bytes = await c.req.arrayBuffer();
	if (bytes.byteLength === 0) throw new ErrorApi(400, "tipo_imagen", "La imagen está vacía");
	if (bytes.byteLength > MAX_BYTES) throw new ErrorApi(400, "imagen_grande", "La imagen pesa más de 2 MB");

	const actual = await buscar(c.env.DB, id);
	const clave = `ejercicios/${id}-${Date.now()}.${EXTENSION[tipo]}`;
	await c.env.MEDIA.put(clave, bytes, { httpMetadata: { contentType: tipo } });
	const f = await c.env.DB.prepare("UPDATE ejercicio SET imagen_clave = ? WHERE id = ? RETURNING id, nombre, zona, descripcion, imagen_clave")
		.bind(clave, id)
		.first<Fila>();
	if (actual.imagen_clave) c.executionCtx.waitUntil(c.env.MEDIA.delete(actual.imagen_clave));
	return c.json({ url: urlImagen(f!) });
});

export default ejercicios;
