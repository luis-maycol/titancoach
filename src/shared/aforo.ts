// RN01: nivel de aforo. Única fuente de la regla; la usan la API, la SPA y la página pública.
export type NivelAforo = "bajo" | "moderado" | "lleno";

export interface EstadoAforo {
	/** Porcentaje entero de 0 a 100 (lo que pasa de 100 se muestra como 100). */
	pct: number;
	nivel: NivelAforo;
}

export function nivelAforo(dentro: number, max: number): EstadoAforo {
	if (max <= 0) return { pct: 100, nivel: "lleno" };
	const proporcion = dentro / max;
	const nivel: NivelAforo = proporcion >= 0.8 ? "lleno" : proporcion >= 0.5 ? "moderado" : "bajo";
	return { pct: Math.min(100, Math.round(proporcion * 100)), nivel };
}

export const ETIQUETA_NIVEL: Record<NivelAforo, string> = {
	bajo: "Bajo",
	moderado: "Moderado",
	lleno: "Lleno",
};
