// 002-asistente-ia: constantes del asistente (data-model.md) y depuración de la nota (FR-011).
// Un solo lugar para cupos y límites (principio II).

export type FuncionIa = "rutina" | "resumen";

/** Pedidos por persona y día de Lima (FR-014). */
export const CUPO: Record<FuncionIa, number> = { rutina: 10, resumen: 3 };
/** Tope para todo el gimnasio por día: ≈ 8 050 neuronas < 10 000 gratis (research.md §4). */
export const TOPE_GLOBAL: Record<FuncionIa, number> = { rutina: 40, resumen: 6 };
/** Tiempo máximo de espera de la IA (edge case de spec.md). */
export const ESPERA_MS = 20_000;
export const NOTA_MAX = 200;
export const MODELO = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";

// 003-asistente-portada: Tito responde a visitantes con un modelo pequeño (research.md §1):
// ≈ 9 neuronas por pregunta; 100 al día ≈ 930, y con el tope de 002 queda bajo las 10 000 gratis.
export const MODELO_ASISTENTE = "@cf/meta/llama-3.1-8b-instruct-fp8-fast";
/** Preguntas libres por visitante (huella anónima) y día de Lima (FR-012). */
export const CUPO_ASISTENTE = 10;
/** Preguntas libres de todo el sitio por día de Lima (FR-012). */
export const TOPE_ASISTENTE = 100;
export const PREGUNTA_MAX = 300;
export const PALABRAS_MAX = 80;

export const NIVELES = ["principiante", "intermedio", "avanzado"] as const;
export type Nivel = (typeof NIVELES)[number];

/**
 * FR-011: quita de la nota los números de 8 o 9 dígitos (DNI y celulares, aunque lleven espacios
 * o guiones) y los correos; junta espacios y recorta a NOTA_MAX.
 */
export function depurarNota(nota: string | null | undefined): string {
	if (!nota) return "";
	return nota
		.replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, " ")
		.replace(/(?<!\d)\d(?:[\s-]?\d){7,8}(?!\d)/g, " ")
		.replace(/\s+/g, " ")
		.trim()
		.slice(0, NOTA_MAX);
}
