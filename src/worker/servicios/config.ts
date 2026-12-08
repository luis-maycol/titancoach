import { HORARIO_INICIAL, type Horario } from "@shared/horario";

export interface ConfigGimnasio {
	aforoMax: number;
	horario: Horario;
}

/** Configuración de la fila única (aforo máximo y horario, FR-028). */
export async function leerConfig(db: D1Database): Promise<ConfigGimnasio> {
	const fila = await db
		.prepare("SELECT aforo_max, horario_json FROM configuracion WHERE id = 1")
		.first<{ aforo_max: number; horario_json: string }>();
	if (!fila) return { aforoMax: 40, horario: HORARIO_INICIAL };
	return { aforoMax: fila.aforo_max, horario: JSON.parse(fila.horario_json) as Horario };
}
