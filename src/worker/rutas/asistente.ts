import { Hono } from "hono";
import { z } from "zod";
import { depurarNota, MODELO_ASISTENTE, PREGUNTA_MAX } from "@shared/ia";
import { ErrorApi, leerJson, validar } from "../middleware/errores";
import { instruccionesAsistente, RESPUESTA_SEGURA, validarRespuesta } from "../ia/asistente";
import { conEspera, elegirIa } from "../ia/cliente";
import { estadoAforo } from "../servicios/visitas";
import { liberarAsistente, marcarAsistente, reservarAsistente } from "../servicios/uso-asistente";
import type { Entorno } from "../tipos";

// 003 T014: pregunta libre a Tito desde la portada (specs/003-asistente-portada/contracts/api.md).
// Público como /api/aforo: no expone datos personales. Secuencia: origen → validar → depurar →
// reservar cupo → IA (≤ 20 s) → validar respuesta → marcar (cuenta) o liberar si la IA falló.

const pedido = z.object({
	pregunta: z
		.string({ error: "Escribe tu pregunta" })
		.trim()
		.min(1, "Escribe tu pregunta")
		.max(PREGUNTA_MAX, `La pregunta puede tener hasta ${PREGUNTA_MAX} caracteres`),
});

const asistente = new Hono<Entorno>();
asistente.use(async (c, next) => {
	await next();
	c.header("Cache-Control", "no-store");
});

asistente.post("/", async (c) => {
	const origen = c.req.header("Origin");
	if (origen && origen !== new URL(c.req.url).origin) {
		throw new ErrorApi(403, "origen_no_permitido", "Este asistente solo responde desde la página del gimnasio");
	}
	const { pregunta } = validar(pedido, await leerJson(c));
	// FR-010: sin DNI, celulares ni correos (misma depuración que la nota de 002), hasta 300 caracteres.
	const limpia = depurarNota(pregunta.slice(0, PREGUNTA_MAX)) || "Hola";
	const aforo = await estadoAforo(c.env.DB);

	const ip = c.req.header("CF-Connecting-IP") ?? "sin-ip";
	const reserva = await reservarAsistente(c.env.DB, ip, c.env.TURNSTILE_SECRET);
	let texto: string;
	try {
		texto = await conEspera(elegirIa(c.env, MODELO_ASISTENTE).texto(instruccionesAsistente(aforo), limpia));
	} catch (e) {
		await liberarAsistente(c.env.DB, reserva.id);
		throw e;
	}
	const respuesta = validarRespuesta(texto);
	await marcarAsistente(c.env.DB, reserva.id, respuesta ? "valido" : "invalido");
	return c.json({ respuesta: respuesta ?? RESPUESTA_SEGURA, conIa: Boolean(respuesta), quedan: reserva.quedan });
});

export default asistente;
