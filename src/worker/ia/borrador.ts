import { rutina, type pedidoBorrador } from "@shared/esquemas";
import { NOMBRE_DIA, type DiaSemana } from "@shared/horario";
import { depurarNota, type Nivel } from "@shared/ia";
import type { z } from "zod";

// 002 T016: borrador de rutina (US1). Instrucciones, mensaje con datos mínimos (FR-010) y
// validación de la respuesta como una rutina hecha a mano + catálogo y días (FR-002, FR-003).

export interface EjercicioCatalogo {
	id: number;
	nombre: string;
	zona: string;
}
type Pedido = z.infer<typeof pedidoBorrador>;
type Objetivo = Pedido["objetivo"];
export type Borrador = z.infer<typeof rutina>;

const OBJETIVO: Record<Objetivo, string> = {
	bajar_peso: "Bajar de peso",
	ganar_masa: "Ganar masa",
	tonificar: "Tonificar",
	fuerza: "Fuerza",
	salud: "Salud",
};

export const INSTRUCCIONES_RUTINA = `Eres el asistente de los entrenadores de TITÁN GYM FITNESS (Satipo, Perú).
Propones un BORRADOR de rutina de gimnasio que un entrenador revisará antes de dárselo a un socio.
Reglas obligatorias:
- Usa SOLO ejercicios de "catalogo", copiando su "id" exacto en "ejercicioId". No inventes ejercicios.
- Pon ejercicios SOLO en los días de "dias" (número 1 = lunes … 7 = domingo) y en TODOS ellos.
- No repitas un ejercicio en el mismo día. Máximo 8 ejercicios por día.
- "series": entero de 1 a 10. "repeticiones": texto como "12", "8-10" o "30 s". "descansoS": segundos de 15 a 300.
- Nivel principiante: 4 o 5 ejercicios por día, 2–3 series, descansos largos. Intermedio: 5–6 ejercicios, 3–4 series. Avanzado: 6–8 ejercicios, 4–5 series.
- Ajusta repeticiones y descanso al objetivo: fuerza = pocas repeticiones y descanso largo; bajar de peso o tonificar = más repeticiones y descanso corto; ganar masa = 8-12 repeticiones.
- Reparte las zonas del cuerpo entre los días para que se recuperen.
- Respeta la "nota" del entrenador si pide evitar algo (por ejemplo saltos o una lesión), eligiendo ejercicios que no lo incluyan.
- No des consejos médicos, de dieta ni de suplementos. No escribas explicaciones.
- "nombre": corto, en español, sin nombres de personas.
Responde solo con el JSON pedido.`;

export const ESQUEMA_RUTINA = {
	type: "object",
	properties: {
		nombre: { type: "string" },
		dias: {
			type: "array",
			items: {
				type: "object",
				properties: {
					dia: { type: "integer" },
					ejercicios: {
						type: "array",
						items: {
							type: "object",
							properties: {
								ejercicioId: { type: "integer" },
								series: { type: "integer" },
								repeticiones: { type: "string" },
								descansoS: { type: "integer" },
							},
							required: ["ejercicioId", "series", "repeticiones", "descansoS"],
						},
					},
				},
				required: ["dia", "ejercicios"],
			},
		},
	},
	required: ["nombre", "dias"],
};

/** Mensaje para la IA: solo objetivo, nivel, días, nota depurada y catálogo (nunca datos de personas). */
export function mensajeRutina(p: Pedido, catalogo: EjercicioCatalogo[]) {
	return JSON.stringify({
		tipo: "rutina",
		objetivo: OBJETIVO[p.objetivo],
		nivel: p.nivel,
		dias: [...p.dias].sort().map((dia) => ({ dia, nombre: NOMBRE_DIA[dia as DiaSemana] })),
		nota: depurarNota(p.nota),
		catalogo: catalogo.map(({ id, nombre, zona }) => ({ id, nombre, zona })),
	});
}

/** Devuelve la rutina lista para el editor o null si la respuesta no cumple todas las reglas. */
export function validarBorrador(
	respuesta: unknown,
	catalogo: EjercicioCatalogo[],
	diasElegidos: number[],
	objetivo: Objetivo,
	nivel: Nivel,
): Borrador | null {
	if (!respuesta || typeof respuesta !== "object" || Array.isArray(respuesta)) return null;
	const r = respuesta as { nombre?: unknown };
	const nombrePropio = typeof r.nombre === "string" ? r.nombre.trim() : "";
	const nombre =
		nombrePropio.length >= 3 && nombrePropio.length <= 80 ? nombrePropio : `${OBJETIVO[objetivo]} · ${nivel} · ${diasElegidos.length} días`;
	const v = rutina.safeParse({ ...respuesta, nombre, objetivo });
	if (!v.success) return null;

	const ids = new Set(catalogo.map((e) => e.id));
	const elegidos = new Set(diasElegidos);
	const vistos = new Set<number>();
	for (const d of v.data.dias) {
		if (!elegidos.has(d.dia) || vistos.has(d.dia) || d.ejercicios.length === 0) return null;
		vistos.add(d.dia);
		const delDia = new Set<number>();
		for (const e of d.ejercicios) {
			if (!ids.has(e.ejercicioId) || delDia.has(e.ejercicioId)) return null;
			delDia.add(e.ejercicioId);
		}
	}
	if (vistos.size !== elegidos.size) return null;
	return { ...v.data, dias: [...v.data.dias].sort((a, b) => a.dia - b.dia) };
}
