import { Hono } from "hono";
import { z } from "zod";
import { diaLocal, type DiaSemana } from "@shared/horario";
import { cacheBorde, claveAforo } from "../cache";
import { validar } from "../middleware/errores";
import { aforoPorHora } from "../servicios/afluencia";
import { estadoAforo } from "../servicios/visitas";
import type { Entorno } from "../tipos";

// T026: aforo público (FR-012, FR-013). Se guarda 10 s en la caché del borde (research.md §8)
// y recepción la borra en cada entrada o salida para que el cambio se vea de inmediato.

const aforo = new Hono<Entorno>();

aforo.get("/", async (c) => {
	const cache = cacheBorde();
	const clave = claveAforo(c.req.url);
	const guardada = await cache.match(clave);
	if (guardada) return guardada;

	const res = c.json(await estadoAforo(c.env.DB), 200, { "Cache-Control": "public, max-age=10" });
	c.executionCtx.waitUntil(cache.put(clave, res.clone()));
	return res;
});

const consultaPorHora = z.object({ dia: z.coerce.number().int().min(1).max(7).optional() });

aforo.get("/por-hora", async (c) => {
	const { dia } = validar(consultaPorHora, c.req.query());
	const datos = await aforoPorHora(c.env.DB, (dia ?? diaLocal(new Date())) as DiaSemana);
	return c.json(datos, 200, { "Cache-Control": "public, max-age=300" });
});

export default aforo;
