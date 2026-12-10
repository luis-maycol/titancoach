import { fechaLocal, horaCierre } from "@shared/horario";
import { leerConfig } from "./servicios/config";

// Tareas del Cron Trigger (cada 30 min, cloudflare.config.ts).

/**
 * T027 (FR-014, SC-006): cierra las visitas abiertas cuyo día ya terminó su horario, con la
 * hora de cierre de ese día. Si la entrada fue fuera de horario (después del cierre o un día
 * sin atención), se cierra al terminar ese día en Lima.
 */
export async function cerrarVisitasVencidas(db: D1Database, ahora = new Date()) {
	const { horario } = await leerConfig(db);
	const { results } = await db
		.prepare("SELECT id, entrada FROM visita WHERE salida IS NULL")
		.all<{ id: number; entrada: string }>();

	const cierres = [];
	for (const v of results) {
		const entrada = new Date(v.entrada);
		const cierreDelDia = horaCierre(entrada, horario);
		const momento =
			cierreDelDia && cierreDelDia > entrada ? cierreDelDia : new Date(`${fechaLocal(entrada)}T23:59:59-05:00`);
		if (ahora >= momento) {
			cierres.push(
				db
					.prepare("UPDATE visita SET salida = ?, cerrada_por_sistema = 1 WHERE id = ? AND salida IS NULL")
					.bind(momento.toISOString(), v.id),
			);
		}
	}
	if (cierres.length) await db.batch(cierres);
	return cierres.length;
}

export async function tareasProgramadas(env: Cloudflare.Env, ahora = new Date()) {
	await cerrarVisitasVencidas(env.DB, ahora);
	// Purga de datos de seguridad vencidos.
	const haceUnDia = new Date(ahora.getTime() - 24 * 60 * 60 * 1000).toISOString();
	// 002 T032: el registro de IA se guarda 90 días (data-model.md).
	const hace90 = fechaLocal(new Date(ahora.getTime() - 90 * 24 * 60 * 60 * 1000));
	await env.DB.batch([
		env.DB.prepare("DELETE FROM uso_ia WHERE dia < ?").bind(hace90),
		// 003: las huellas del asistente de la portada solo sirven para el cupo del día.
		env.DB.prepare("DELETE FROM uso_asistente WHERE dia < ?").bind(fechaLocal(new Date(ahora.getTime() - 7 * 24 * 60 * 60 * 1000))),
		env.DB.prepare("DELETE FROM intento_ingreso WHERE en < ?").bind(haceUnDia),
		env.DB.prepare("DELETE FROM sesion_web WHERE vence < ?").bind(ahora.toISOString()),
	]);
}
