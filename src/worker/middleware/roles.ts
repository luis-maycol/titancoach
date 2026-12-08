import type { MiddlewareHandler } from "hono";
import type { Rol } from "@shared/esquemas";
import type { Entorno } from "../tipos";
import { ErrorApi } from "./errores";
import { usuarioDe } from "./sesion";

/**
 * FR-003: deja pasar solo a los roles indicados. Mientras la persona no cambie su clave
 * inicial (FR-007) no puede usar nada más que /auth/*.
 */
export function requiereRol(...roles: Rol[]): MiddlewareHandler<Entorno> {
	return async (c, next) => {
		const usuario = usuarioDe(c);
		if (usuario.debeCambiarClave) {
			throw new ErrorApi(403, "debe_cambiar_clave", "Primero cambia tu clave inicial");
		}
		if (!roles.includes(usuario.rol)) {
			throw new ErrorApi(403, "rol", "No tienes permiso para esta acción");
		}
		await next();
	};
}
