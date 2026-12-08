import { Hono, type Context } from "hono";
import { z } from "zod";
import { dni } from "@shared/esquemas";
import { cacheBorde, claveAforo } from "../cache";
import { leerJson, validar } from "../middleware/errores";
import { requiereRol } from "../middleware/roles";
import { usuarioDe } from "../middleware/sesion";
import { dentroAhora, movimientosHoy, registrarEntrada, registrarSalida } from "../servicios/visitas";
import type { Entorno } from "../tipos";

// T026: recepción marca entradas y salidas (FR-009 a FR-011, FR-015). Solo recepción y admin.

const visitas = new Hono<Entorno>();
visitas.use(requiereRol("recepcion", "admin"));

/** Tras cada entrada o salida se borra el aforo guardado en caché. */
function refrescarAforo(c: Context<Entorno>) {
	c.executionCtx.waitUntil(cacheBorde().delete(claveAforo(c.req.url)));
}

visitas.post("/entrada", async (c) => {
	const cuerpo = validar(z.object({ dni }), await leerJson(c));
	const resultado = await registrarEntrada(c.env.DB, cuerpo.dni, usuarioDe(c).id);
	refrescarAforo(c);
	return c.json(resultado, 201);
});

visitas.post("/:id/salida", async (c) => {
	const { id } = validar(z.object({ id: z.coerce.number().int().positive() }), c.req.param());
	const resultado = await registrarSalida(c.env.DB, id);
	refrescarAforo(c);
	return c.json(resultado);
});

visitas.get("/dentro", async (c) => c.json(await dentroAhora(c.env.DB)));
visitas.get("/hoy", async (c) => c.json(await movimientosHoy(c.env.DB)));

export default visitas;
