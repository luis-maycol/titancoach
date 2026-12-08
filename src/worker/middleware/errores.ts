import type { Context } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import type { z } from "zod";

// Formato de error del contrato: { error: { codigo, mensaje } }.

export class ErrorApi extends Error {
	constructor(
		readonly status: ContentfulStatusCode,
		readonly codigo: string,
		mensaje: string,
	) {
		super(mensaje);
	}
}

export function responderError(c: Context, status: ContentfulStatusCode, codigo: string, mensaje: string) {
	return c.json({ error: { codigo, mensaje } }, status);
}

export function manejarError(err: Error, c: Context) {
	if (err instanceof ErrorApi) return responderError(c, err.status, err.codigo, err.message);
	// Nunca se registran datos de la petición (pueden traer DNI o claves): solo el tipo de error.
	console.error("error_interno", err.name);
	return responderError(c, 500, "error_interno", "Algo salió mal. Inténtalo de nuevo.");
}

/** Valida con Zod; si falla responde 400 `datos_invalidos` con el primer mensaje. */
export function validar<T extends z.ZodType>(esquema: T, datos: unknown): z.infer<T> {
	const r = esquema.safeParse(datos);
	if (!r.success) {
		throw new ErrorApi(400, "datos_invalidos", r.error.issues[0]?.message ?? "Datos inválidos");
	}
	return r.data;
}

/** Lee el cuerpo JSON; un cuerpo que no es JSON se trata como datos inválidos. */
export async function leerJson(c: Context): Promise<unknown> {
	try {
		return await c.req.json();
	} catch {
		throw new ErrorApi(400, "datos_invalidos", "El cuerpo debe ser JSON");
	}
}
