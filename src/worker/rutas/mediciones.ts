import { Hono } from "hono";
import { z } from "zod";
import { medicion, pesoKg } from "@shared/esquemas";
import { leerJson, validar } from "../middleware/errores";
import { requiereRol } from "../middleware/roles";
import { usuarioDe } from "../middleware/sesion";
import { exigirSocio, progresoDe, registrarMedicion, registrarPeso } from "../servicios/mediciones";
import type { Entorno } from "../tipos";

// T040: /mi/progreso y /mi/peso para el socio; /socios/:id/progreso y /socios/:id/mediciones
// para el entrenador (y el admin). Un socio nunca llega a los datos de otro (FR-003).

const periodo = z.object({ semanas: z.enum(["4", "12"]).default("12").transform((s) => Number(s) as 4 | 12) });
const conId = z.object({ id: z.coerce.number().int().positive() });

export const miProgreso = new Hono<Entorno>();
miProgreso.use(requiereRol("socio"));

miProgreso.get("/progreso", async (c) => {
	const { semanas } = validar(periodo, c.req.query());
	return c.json(await progresoDe(c.env.DB, usuarioDe(c).id, semanas));
});

miProgreso.post("/peso", async (c) => {
	const datos = validar(z.object({ pesoKg }), await leerJson(c));
	return c.json(await registrarPeso(c.env.DB, usuarioDe(c).id, datos.pesoKg), 201);
});

export const progresoSocio = new Hono<Entorno>();
progresoSocio.use(requiereRol("entrenador", "admin"));

progresoSocio.get("/:id/progreso", async (c) => {
	const { id } = validar(conId, c.req.param());
	const { semanas } = validar(periodo, c.req.query());
	const socio = await exigirSocio(c.env.DB, id);
	return c.json({ socio, ...(await progresoDe(c.env.DB, id, semanas)) });
});

progresoSocio.post("/:id/mediciones", async (c) => {
	const { id } = validar(conId, c.req.param());
	const datos = validar(medicion, await leerJson(c));
	return c.json(await registrarMedicion(c.env.DB, id, datos, usuarioDe(c).id), 201);
});
