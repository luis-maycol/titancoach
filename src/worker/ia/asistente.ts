import { PALABRAS_MAX } from "@shared/ia";
import { NOMBRE_DIA, type DiaSemana, type Horario } from "@shared/horario";
import { ETIQUETA_NIVEL, type NivelAforo } from "@shared/aforo";

// 003 T011: Tito, el asistente de la portada (US2). Solo conoce la información pública del
// gimnasio, el horario y el aforo actual; nunca datos de socios (principio I y IV).

export const INFO_GIMNASIO = `- Gimnasio: TITÁN GYM FITNESS, en Av. Perú 177, Satipo (Junín, Perú).
- Contacto: WhatsApp 921 787 527, TikTok @titangym120624, correo contacto@titangymfit.online.
- Servicios: musculación, peso libre, zona de cardio, entrenamiento personalizado, rutina diaria y planes para estudiantes.
- Entrenadores: Jim Alexander Taco Huayhua y Lizbet Nelly Maita Santiago.
- Inscripción: en la recepción del gimnasio o escribiendo por WhatsApp. No hay pagos ni compras en línea.
- App TitanCoach para socios: recepción entrega al socio su DNI como usuario y un PIN; con ellos entra en "Ingresar" y ve su rutina del día que arma su entrenador, su progreso (peso, medidas, IMC) y el aforo en vivo. Recepción marca la entrada y salida con el DNI.
- La portada muestra el aforo en vivo y el horario de cada día.`;

export interface AforoPublico {
	dentro: number;
	max: number;
	nivel: NivelAforo;
	abierto: boolean;
	hoy: DiaSemana;
	horario: Horario;
}

const hora12 = (hhmm: string) => {
	const [h, m] = hhmm.split(":").map(Number) as [number, number];
	const sufijo = h < 12 ? "a. m." : "p. m.";
	return `${((h + 11) % 12) + 1}${m ? `:${String(m).padStart(2, "0")}` : ""} ${sufijo}`;
};

export function textoHorario(horario: Horario) {
	return ([1, 2, 3, 4, 5, 6, 7] as DiaSemana[])
		.map((d) => {
			const f = horario[`${d}`];
			return `${NOMBRE_DIA[d]}: ${f ? `${hora12(f[0])} a ${hora12(f[1])}` : "cerrado"}`;
		})
		.join("; ");
}

export function instruccionesAsistente(a: AforoPublico) {
	return `Eres Tito, el asistente virtual de la portada de TITÁN GYM FITNESS. Hablas con visitantes que quieren conocer el gimnasio.
Responde SIEMPRE en español de Perú, amable y directo, en texto plano, en máximo 60 palabras (dos o tres frases).
Usa SOLO esta información:
${INFO_GIMNASIO}
- Horario de la semana: ${textoHorario(a.horario)}.
- Hoy es ${NOMBRE_DIA[a.hoy]}; ahora el gimnasio está ${a.abierto ? "abierto" : "cerrado"} y hay ${a.dentro} de ${a.max} personas dentro (aforo ${ETIQUETA_NIVEL[a.nivel].toLowerCase()}).
Reglas:
- No conoces precios, montos ni promociones: si preguntan por precios, di que se consultan por WhatsApp al 921 787 527 o en recepción. Nunca escribas cifras de dinero.
- Si no sabes algo o no está en la información, dilo y sugiere escribir por WhatsApp al 921 787 527.
- No des consejos médicos, de lesiones, de dieta ni de suplementos; sugiere consultar con un profesional o con el entrenador en el gimnasio.
- Si la pregunta no es sobre el gimnasio, explica con amabilidad que solo ayudas con dudas de TITÁN GYM FITNESS.
- No pidas ni repitas datos personales (DNI, celular, correo).
- Sin Markdown, sin listas, sin emojis.`;
}

export const RESPUESTA_SEGURA =
	"Esa consulta te la responde mejor nuestro equipo. Escríbenos por WhatsApp al 921 787 527 o acércate a la recepción en Av. Perú 177, Satipo.";

const PALABRAS_ES = /\b(de|la|el|los|las|en|que|con|por|para|se|del|un|una|tu|te|al|es|y|o|nuestro|gimnasio)\b/gi;
const DINERO = /S\/\s?\d|\$\s?\d|\d+([.,]\d+)?\s*(soles?|nuevos soles|d[oó]lares|usd|pen)\b|\bsoles?\b\s*\d/i;

/** Texto plano de la respuesta o null si está vacía, larga, no está en español o menciona dinero. */
export function validarRespuesta(texto: unknown): string | null {
	if (typeof texto !== "string") return null;
	const limpio = texto
		.replace(/\*\*|__|`/g, "")
		.replace(/^#+\s*/gm, "")
		.replace(/^\s*(?:[-*•]|\d+\.)\s+/gm, "")
		.replace(/[ \t]+/g, " ")
		.replace(/\n{2,}/g, "\n")
		.trim();
	if (limpio.length < 10) return null;
	if (limpio.split(/\s+/).length > PALABRAS_MAX) return null;
	if ((limpio.match(PALABRAS_ES) ?? []).length < 3) return null;
	if (DINERO.test(limpio)) return null;
	return limpio;
}
