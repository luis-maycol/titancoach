import { Hono } from "hono";
import { z } from "zod";
import { rutina } from "@shared/esquemas";
import { leerJson, validar } from "../middleware/errores";
import { requiereRol } from "../middleware/roles";
import { usuarioDe } from "../middleware/sesion";
import { asignarRutina, crearRutina, duplicarRutina, editarRutina, listarRutinas, verRutina } from "../servicios/rutinas";
import type { Entorno } from "../tipos";

// T034: rutinas compartidas del entrenador (FR-017 a FR-019a). El admin también puede verlas y editarlas.

const conId = z.object({ id: z.coerce.number().int().positive() });
const rutinas = new Hono<Entorno>();
rutinas.use(requiereRol("entrenador", "admin"));

rutinas.get("/", async (c) => c.json(await listarRutinas(c.env.DB)));

rutinas.get("/:id", async (c) => {
	const { id } = validar(conId, c.req.param());
	return c.json(await verRutina(c.env.DB, id));
});

rutinas.post("/", async (c) => {
	const datos = validar(rutina, await leerJson(c));
	return c.json(await crearRutina(c.env.DB, datos, usuarioDe(c).id), 201);
});

rutinas.put("/:id", async (c) => {
	const { id } = validar(conId, c.req.param());
	const datos = validar(rutina, await leerJson(c));
	return c.json(await editarRutina(c.env.DB, id, datos));
});

rutinas.post("/:id/duplicar", async (c) => {
	const { id } = validar(conId, c.req.param());
	const { nombre } = validar(z.object({ nombre: rutina.shape.nombre }), await leerJson(c));
	return c.json(await duplicarRutina(c.env.DB, id, nombre, usuarioDe(c).id), 201);
});

rutinas.post("/:id/asignar", async (c) => {
	const { id } = validar(conId, c.req.param());
	const { socioIds } = validar(z.object({ socioIds: z.array(z.number().int().positive()).max(200) }), await leerJson(c));
	return c.json(await asignarRutina(c.env.DB, id, socioIds));
});

export default rutinas;
