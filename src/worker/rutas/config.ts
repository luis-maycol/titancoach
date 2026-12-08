import { Hono } from "hono";
import { configuracion } from "@shared/esquemas";
import { cacheBorde, claveAforo } from "../cache";
import { leerJson, validar } from "../middleware/errores";
import { requiereRol } from "../middleware/roles";
import { leerConfig } from "../servicios/config";
import type { Entorno } from "../tipos";

// T049: aforo máximo y horario (FR-028). Los cambios se aplican de inmediato: se borra la caché
// del aforo público, que lleva el máximo, el nivel y el horario de la portada.

const config = new Hono<Entorno>();
config.use(requiereRol("admin"));

config.get("/", async (c) => c.json(await leerConfig(c.env.DB)));

config.put("/", async (c) => {
	const d = validar(configuracion, await leerJson(c));
	await c.env.DB.prepare("UPDATE configuracion SET aforo_max = ?, horario_json = ? WHERE id = 1")
		.bind(d.aforoMax, JSON.stringify(d.horario))
		.run();
	await cacheBorde().delete(claveAforo(c.req.url));
	return c.json(await leerConfig(c.env.DB));
});

export default config;
