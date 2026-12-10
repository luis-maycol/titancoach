import { ESPERA_MS, MODELO } from "@shared/ia";
import { ErrorApi } from "../middleware/errores";
import { simularRespuesta } from "./simulada";

// 002 T009: cliente de IA intercambiable (research.md §5). La IA real (Workers AI) solo se usa
// fuera de desarrollo; en `npm run dev` y en e2e responde una IA simulada y determinista, y las
// pruebas de integración inyectan una falsa con `usarIaDePrueba`.
//
// El mensaje para la IA siempre es un JSON con los datos ya depurados (FR-010): así el modelo los
// lee sin ambigüedad y la IA simulada puede armar su respuesta con ellos.

export interface Ia {
	/** Pide una respuesta JSON que siga `esquema` (JSON Mode). Devuelve lo que llegue, sin validar. */
	json(instrucciones: string, mensaje: string, esquema: object): Promise<unknown>;
	/** Pide texto libre. */
	texto(instrucciones: string, mensaje: string): Promise<string>;
}

const PRUEBA = Symbol.for("titancoach.iaDePrueba");
type ConPrueba = typeof globalThis & { [PRUEBA]?: Ia | null };

/** Solo para pruebas: reemplaza la IA en todo el isolate (null la quita). */
export function usarIaDePrueba(ia: Ia | null) {
	(globalThis as ConPrueba)[PRUEBA] = ia;
}

export function elegirIa(env: Cloudflare.Env, modelo: string = MODELO): Ia {
	const prueba = (globalThis as ConPrueba)[PRUEBA];
	if (prueba) return prueba;
	if (env.MODO === "development") return iaSimulada();
	return iaReal(env.AI, modelo);
}

/** Las rutas envuelven cada llamada a la IA (real, simulada o de prueba) con esto.
 * Corre `promesa` con tiempo máximo; los fallos del servicio pasan a 503 `ia_no_disponible`. */
export async function conEspera<T>(promesa: Promise<T>, ms = ESPERA_MS): Promise<T> {
	let reloj: ReturnType<typeof setTimeout> | undefined;
	const limite = new Promise<never>((_, rechazar) => {
		reloj = setTimeout(() => rechazar(new Error("tiempo")), ms);
	});
	try {
		return await Promise.race([promesa, limite]);
	} catch (e) {
		if (e instanceof ErrorApi) throw e;
		// Sin detalles del pedido en el registro (pueden incluir la nota).
		console.error("ia_no_disponible", (e as Error).message?.slice(0, 80));
		throw new ErrorApi(503, "ia_no_disponible", "El asistente no está disponible ahora; inténtalo en unos minutos");
	} finally {
		clearTimeout(reloj);
	}
}

interface Salida {
	response?: unknown;
}

export function iaReal(ai: Ai, modelo: string = MODELO): Ia {
	const mensajes = (instrucciones: string, mensaje: string) => [
		{ role: "system", content: instrucciones },
		{ role: "user", content: mensaje },
	];
	return {
		async json(instrucciones, mensaje, esquema) {
			const r = (await ai.run(modelo as never, {
				messages: mensajes(instrucciones, mensaje),
				response_format: { type: "json_schema", json_schema: esquema },
				max_tokens: 1500,
				temperature: 0.4,
			} as never)) as Salida;
			// Con JSON Mode suele llegar ya como objeto; si llega como texto se intenta leer.
			if (typeof r?.response !== "string") return r?.response;
			try {
				return JSON.parse(r.response);
			} catch {
				return r.response;
			}
		},
		async texto(instrucciones, mensaje) {
			const r = (await ai.run(modelo as never, { messages: mensajes(instrucciones, mensaje), max_tokens: 400, temperature: 0.5 } as never)) as Salida;
			return typeof r?.response === "string" ? r.response : "";
		},
	};
}

export function iaSimulada(): Ia {
	return {
		json: async (_i, mensaje) => simularRespuesta(JSON.parse(mensaje)),
		texto: async (_i, mensaje) => {
			// 003: la pregunta de Tito llega como texto plano, no como JSON.
			let datos: { tipo?: string };
			try {
				datos = JSON.parse(mensaje);
			} catch {
				datos = { tipo: "asistente", pregunta: mensaje } as { tipo: string };
			}
			return String(simularRespuesta(datos));
		},
	};
}
