import { NOMBRE_DIA, type DiaSemana } from "@shared/horario";
import type { ReporteAfluencia } from "../servicios/reportes";

// 002 T024: resumen semanal de afluencia (US2). Solo cifras agregadas (FR-007, FR-010) y una
// validación que atrapa otro idioma o cifras inventadas (FR-008, SC-004, research.md §8).

export const INSTRUCCIONES_RESUMEN = `Eres el asistente del dueño de TITÁN GYM FITNESS (Satipo, Perú).
Escribe en español de Perú un resumen breve (máximo 120 palabras, uno o dos párrafos, texto plano, sin títulos, viñetas ni Markdown) de la afluencia de los últimos 7 días.
- Usa SOLO las cifras de los datos; no inventes ni calcules cifras nuevas salvo "variacion", que ya viene calculada.
- Menciona el periodo, las asistencias y cómo se comparan con la semana anterior, la hora y el día más llenos y el día más flojo.
- Termina con una o dos sugerencias prácticas para el gimnasio (personal en recepción, horarios, promociones).
- Las horas van en formato de 12 horas (por ejemplo 7 p. m.).
- No menciones personas ni des consejos médicos o de dieta.`;

/** Datos que recibe la IA: totales del reporte, sin `socioId` ni nombres. */
export function datosResumen(r: ReporteAfluencia) {
	const mas = [...r.mapa].sort((a, b) => b.promedio - a.promedio).slice(0, 3);
	return {
		tipo: "resumen",
		desde: r.desde,
		hasta: r.hasta,
		aforoMax: r.aforoMax,
		asistencias: r.asistencias,
		asistenciasAnterior: r.asistenciasAnterior,
		variacion: r.asistencias - r.asistenciasAnterior,
		variacionPct: r.asistenciasAnterior ? Math.round(((r.asistencias - r.asistenciasAnterior) / r.asistenciasAnterior) * 100) : null,
		sociosDistintos: r.sociosDistintos,
		promedioPorDia: r.promedioDia,
		horaPunta: r.horaPunta && { dia: NOMBRE_DIA[r.horaPunta.dia], hora: r.horaPunta.hora, promedioPersonas: r.horaPunta.promedio, porcentajeAforo: r.horaPunta.pct },
		porDia: r.porDia.map((d) => ({ dia: NOMBRE_DIA[d.dia as DiaSemana], asistencias: d.asistencias })),
		franjasMasLlenas: mas.map((c) => ({ dia: NOMBRE_DIA[c.dia], hora: c.hora, promedioPersonas: c.promedio, porcentajeAforo: c.pct })),
	};
}

/** Todos los números que aparecen en los datos (incluye partes de fechas y horas). */
function numerosDe(valor: unknown, salida = new Set<number>()): Set<number> {
	if (typeof valor === "number") {
		salida.add(Math.round(valor));
		salida.add(Math.trunc(valor));
	} else if (typeof valor === "string") {
		for (const m of valor.match(/\d+/g) ?? []) salida.add(Number(m));
	} else if (valor && typeof valor === "object") {
		for (const v of Object.values(valor)) numerosDe(v, salida);
	}
	return salida;
}

const PALABRAS_ES = /\b(de|la|el|los|las|en|que|con|por|para|se|del|hubo|semana)\b/gi;

/** Texto plano del resumen o null si no está en español, es muy corto/largo o trae cifras ajenas. */
export function validarResumen(texto: unknown, datos: object): string | null {
	if (typeof texto !== "string") return null;
	const limpio = texto
		.replace(/\*\*|__|`|^#+\s*/gm, "")
		.replace(/^\s*[-*•]\s+/gm, "")
		.replace(/[ \t]+/g, " ")
		.replace(/\n{3,}/g, "\n\n")
		.trim();
	if (limpio.length < 20 || limpio.length > 1200) return null;
	if ((limpio.match(PALABRAS_ES) ?? []).length < 5) return null;
	const permitidos = numerosDe(datos);
	for (const m of limpio.match(/\d+(?:[.,]\d+)?/g) ?? []) {
		const n = Number(m.replace(",", "."));
		if (n >= 25 && !permitidos.has(Math.round(n)) && !permitidos.has(Math.trunc(n))) return null;
	}
	return limpio;
}
