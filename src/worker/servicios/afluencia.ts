import type { DiaSemana } from "@shared/horario";
import { franjasDelDia } from "./reportes";

// Promedio de personas dentro por hora para un día de la semana, últimos 30 días (FR-029).
// El cálculo es el mismo del reporte de afluencia (servicios/reportes.ts).

export async function aforoPorHora(db: D1Database, dia: DiaSemana, ahora = new Date(), dias = 30) {
	return { dia, franjas: await franjasDelDia(db, dia, ahora, dias) };
}
