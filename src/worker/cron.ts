// Tareas del Cron Trigger (cada 30 min, cloudflare.config.ts).
// Fase 2: purga de datos de seguridad vencidos. T027 suma el cierre automático de visitas (FR-014).

export async function tareasProgramadas(env: Cloudflare.Env, ahora = new Date()) {
	const haceUnDia = new Date(ahora.getTime() - 24 * 60 * 60 * 1000).toISOString();
	await env.DB.batch([
		env.DB.prepare("DELETE FROM intento_ingreso WHERE en < ?").bind(haceUnDia),
		env.DB.prepare("DELETE FROM sesion_web WHERE vence < ?").bind(ahora.toISOString()),
	]);
}
