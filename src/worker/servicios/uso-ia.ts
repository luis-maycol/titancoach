import { CUPO, TOPE_GLOBAL, type FuncionIa } from "@shared/ia";
import { fechaLocal } from "@shared/horario";
import type { Rol } from "@shared/esquemas";
import { ErrorApi } from "../middleware/errores";

// 002 T010: cupo diario de la IA (FR-014, FR-016, FR-018, data-model.md). Cada pedido reserva su
// lugar con una sola sentencia (atómica en D1) antes de llamar a la IA.

/** Reserva un pedido si hay cupo personal y global hoy (día de Lima). Devuelve el id de la reserva. */
export async function reservar(db: D1Database, usuarioId: number, funcion: FuncionIa, ahora = new Date()) {
	const dia = fechaLocal(ahora);
	const fila = await db
		.prepare(
			`INSERT INTO uso_ia (usuario_id, funcion, dia, en, estado)
			 SELECT ?1, ?2, ?3, ?4, 'pendiente'
			 WHERE (SELECT COUNT(*) FROM uso_ia WHERE dia = ?3 AND funcion = ?2 AND usuario_id = ?1) < ?5
			   AND (SELECT COUNT(*) FROM uso_ia WHERE dia = ?3 AND funcion = ?2) < ?6
			 RETURNING id`,
		)
		.bind(usuarioId, funcion, dia, ahora.toISOString(), CUPO[funcion], TOPE_GLOBAL[funcion])
		.first<{ id: number }>();
	if (!fila) throw new ErrorApi(429, "cupo_agotado", "Llegaste al límite de hoy; vuelve mañana");
	return fila.id;
}

/** La IA respondió: válida o inválida, el pedido cuenta en el cupo. */
export async function marcar(db: D1Database, id: number, estado: "valido" | "invalido") {
	await db.prepare("UPDATE uso_ia SET estado = ? WHERE id = ?").bind(estado, id).run();
}

/** La IA falló o tardó demasiado: el pedido no cuenta (FR-016). */
export async function liberar(db: D1Database, id: number) {
	await db.prepare("DELETE FROM uso_ia WHERE id = ?").bind(id).run();
}

export interface Cupo {
	usados: number;
	cupo: number;
	quedan: number;
}

/** Cupo de hoy para la persona; el resumen solo existe para el administrador (FR-015). */
export async function cupoDe(db: D1Database, usuarioId: number, rol: Rol, ahora = new Date()) {
	const dia = fechaLocal(ahora);
	const { results } = await db
		.prepare(
			`SELECT funcion, SUM(usuario_id = ?) AS mios, COUNT(*) AS todos
			 FROM uso_ia WHERE dia = ? GROUP BY funcion`,
		)
		.bind(usuarioId, dia)
		.all<{ funcion: FuncionIa; mios: number; todos: number }>();
	const de = (funcion: FuncionIa): Cupo => {
		const f = results.find((r) => r.funcion === funcion);
		const usados = f?.mios ?? 0;
		const quedan = Math.max(0, Math.min(CUPO[funcion] - usados, TOPE_GLOBAL[funcion] - (f?.todos ?? 0)));
		return { usados, cupo: CUPO[funcion], quedan };
	};
	return rol === "admin" ? { rutina: de("rutina"), resumen: de("resumen") } : { rutina: de("rutina") };
}
