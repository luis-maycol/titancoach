import { Hono } from "hono";
import { z } from "zod";
import { leerJson, validar } from "../middleware/errores";
import { requiereRol } from "../middleware/roles";
import { usuarioDe } from "../middleware/sesion";
import { marcarEjercicio, rutinaDeHoy } from "../servicios/rutinas";
import type { Entorno } from "../tipos";

// T035: lo del socio con sesión (FR-020, FR-021). Solo ve y marca lo suyo.

const mi = new Hono<Entorno>();
mi.use(requiereRol("socio"));

mi.get("/hoy", async (c) => c.json(await rutinaDeHoy(c.env.DB, usuarioDe(c).id)));

mi.put("/hoy/:id", async (c) => {
	const { id } = validar(z.object({ id: z.coerce.number().int().positive() }), c.req.param());
	const { hecho } = validar(z.object({ hecho: z.boolean() }), await leerJson(c));
	return c.json(await marcarEjercicio(c.env.DB, usuarioDe(c).id, id, hecho));
});

export default mi;
