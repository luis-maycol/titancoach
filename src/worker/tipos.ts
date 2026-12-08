import type { Rol } from "@shared/esquemas";

export interface UsuarioSesion {
	id: number;
	dni: string;
	nombre: string;
	rol: Rol;
	debeCambiarClave: boolean;
}

/** Tipos de Hono para toda la API: bindings de cloudflare.config.ts y variables por petición. */
export interface Entorno {
	Bindings: Cloudflare.Env;
	Variables: {
		usuario: UsuarioSesion | null;
		tokenHash: string | null;
	};
}
