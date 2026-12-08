import { Hono } from "hono";
import { pedidoBorrador } from "@shared/esquemas";
import { ErrorApi, leerJson, validar } from "../middleware/errores";
import { requiereRol } from "../middleware/roles";
import { usuarioDe } from "../middleware/sesion";
import { ESQUEMA_RUTINA, INSTRUCCIONES_RUTINA, mensajeRutina, validarBorrador, type EjercicioCatalogo } from "../ia/borrador";
import { conEspera, elegirIa } from "../ia/cliente";
import { datosResumen, INSTRUCCIONES_RESUMEN, validarResumen } from "../ia/resumen";
import { reporteAfluencia } from "../servicios/reportes";
import { cupoDe, liberar, marcar, reservar } from "../servicios/uso-ia";
import type { Entorno } from "../tipos";

// 002: asistente de IA (specs/002-asistente-ia/contracts/api.md).
// Secuencia de cada pedido: validar → reservar cupo → IA (≤ 20 s) → validar respuesta →
// marcar válido/inválido (cuenta) o liberar si la IA falló (no cuenta, FR-016).

const ia = new Hono<Entorno>();
ia.use(async (c, next) => {
	await next();
	c.header("Cache-Control", "no-store");
});

/** FR-015: pedidos que quedan hoy. */
ia.get("/cupo", requiereRol("entrenador", "admin"), async (c) => {
	const u = usuarioDe(c);
	return c.json(await cupoDe(c.env.DB, u.id, u.rol));
});

/** US1: borrador de rutina listo para el editor, sin guardar (FR-001 a FR-004). */
ia.post("/rutina", requiereRol("entrenador", "admin"), async (c) => {
	const u = usuarioDe(c);
	const pedido = validar(pedidoBorrador, await leerJson(c));
	const { results: catalogo } = await c.env.DB.prepare("SELECT id, nombre, zona FROM ejercicio ORDER BY zona, nombre").all<EjercicioCatalogo>();

	const reserva = await reservar(c.env.DB, u.id, "rutina");
	let respuesta: unknown;
	try {
		respuesta = await conEspera(elegirIa(c.env).json(INSTRUCCIONES_RUTINA, mensajeRutina(pedido, catalogo), ESQUEMA_RUTINA));
	} catch (e) {
		await liberar(c.env.DB, reserva);
		throw e;
	}
	const borrador = validarBorrador(respuesta, catalogo, pedido.dias, pedido.objetivo, pedido.nivel);
	await marcar(c.env.DB, reserva, borrador ? "valido" : "invalido");
	if (!borrador) {
		throw new ErrorApi(422, "ia_respuesta_invalida", "El asistente propuso algo que no cumple las reglas de una rutina. Inténtalo de nuevo.");
	}
	const cupo = await cupoDe(c.env.DB, u.id, u.rol);
	return c.json({ borrador, quedan: cupo.rutina.quedan });
});

/** US2: resumen de los últimos 7 días solo con cifras agregadas (FR-006 a FR-009). */
ia.post("/resumen", requiereRol("admin"), async (c) => {
	const u = usuarioDe(c);
	const reporte = await reporteAfluencia(c.env.DB, 7);
	const cifras = { asistencias: reporte.asistencias, asistenciasAnterior: reporte.asistenciasAnterior, horaPunta: reporte.horaPunta };
	const base = { desde: reporte.desde, hasta: reporte.hasta, cifras };
	if (reporte.asistencias === 0) {
		// FR-009: sin visitas no se consulta a la IA ni se gasta cupo.
		const cupo = await cupoDe(c.env.DB, u.id, u.rol);
		return c.json({ ...base, texto: "No hubo ingresos en estos 7 días.", generadoConIa: false, quedan: cupo.resumen!.quedan });
	}
	const datos = datosResumen(reporte);
	const reserva = await reservar(c.env.DB, u.id, "resumen");
	let respuesta: unknown;
	try {
		respuesta = await conEspera(elegirIa(c.env).texto(INSTRUCCIONES_RESUMEN, JSON.stringify(datos)));
	} catch (e) {
		await liberar(c.env.DB, reserva);
		throw e;
	}
	const texto = validarResumen(respuesta, datos);
	await marcar(c.env.DB, reserva, texto ? "valido" : "invalido");
	if (!texto) throw new ErrorApi(422, "ia_respuesta_invalida", "El resumen no salió bien. Inténtalo de nuevo.");
	const cupo = await cupoDe(c.env.DB, u.id, u.rol);
	return c.json({ ...base, texto, generadoConIa: true, quedan: cupo.resumen!.quedan });
});

export default ia;
