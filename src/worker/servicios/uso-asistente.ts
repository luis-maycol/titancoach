import { CUPO_ASISTENTE, TOPE_ASISTENTE } from "@shared/ia";
import { fechaLocal } from "@shared/horario";
import { ErrorApi } from "../middleware/errores";
import { sha256Hex } from "../seguridad/base64url";

// 003 T004: cupo de preguntas libres de la portada (FR-012, FR-013, data-model.md).
// El visitante se cuenta por una huella que cambia cada día y no se puede invertir sin el
// secreto del servidor (research.md §3); no se guarda la IP ni el texto.

export function huella(ip: string, dia: string, sal: string) {
	return sha256Hex(`asistente:${ip}:${dia}:${sal}`);
}

/** Reserva una pregunta si quedan en la huella y en el sitio hoy. Devuelve id y cuántas quedan. */
export async function reservarAsistente(db: D1Database, ip: string, sal: string, ahora = new Date()) {
	const dia = fechaLocal(ahora);
	const h = await huella(ip, dia, sal);
	const fila = await db
		.prepare(
			`INSERT INTO uso_asistente (huella, dia, en, estado)
			 SELECT ?1, ?2, ?3, 'pendiente'
			 WHERE (SELECT COUNT(*) FROM uso_asistente WHERE dia = ?2 AND huella = ?1) < ?4
			   AND (SELECT COUNT(*) FROM uso_asistente WHERE dia = ?2) < ?5
			 RETURNING id`,
		)
		.bind(h, dia, ahora.toISOString(), CUPO_ASISTENTE, TOPE_ASISTENTE)
		.first<{ id: number }>();
	if (!fila) throw new ErrorApi(429, "cupo_agotado", "Por hoy ya no puedo responder más preguntas. Escríbenos por WhatsApp y te atendemos.");
	const usadas = await db
		.prepare("SELECT COUNT(*) AS n FROM uso_asistente WHERE dia = ? AND huella = ?")
		.bind(dia, h)
		.first<{ n: number }>();
	return { id: fila.id, quedan: Math.max(0, CUPO_ASISTENTE - (usadas?.n ?? 0)) };
}

export async function marcarAsistente(db: D1Database, id: number, estado: "valido" | "invalido") {
	await db.prepare("UPDATE uso_asistente SET estado = ? WHERE id = ?").bind(estado, id).run();
}

/** La IA falló o tardó: la pregunta no cuenta (FR-013). */
export async function liberarAsistente(db: D1Database, id: number) {
	await db.prepare("DELETE FROM uso_asistente WHERE id = ?").bind(id).run();
}
