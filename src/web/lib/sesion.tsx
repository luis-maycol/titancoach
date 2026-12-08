import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import type { Rol } from "@shared/esquemas";
import { ErrorDeApi, pedir } from "./api";

export interface Usuario {
	id: number;
	nombre: string;
	rol: Rol;
	debeCambiarClave: boolean;
}

interface ContextoSesion {
	usuario: Usuario | null;
	cargando: boolean;
	ponerUsuario: (u: Usuario | null) => void;
	salir: () => Promise<void>;
}

const Contexto = createContext<ContextoSesion | null>(null);

export function ProveedorSesion({ children }: { children: ReactNode }) {
	const [usuario, ponerUsuario] = useState<Usuario | null>(null);
	const [cargando, ponerCargando] = useState(true);

	useEffect(() => {
		pedir<{ usuario: Usuario }>("/auth/yo")
			.then((r) => ponerUsuario(r.usuario))
			.catch((e) => {
				if (!(e instanceof ErrorDeApi) || e.status !== 401) console.warn("sesion", e);
			})
			.finally(() => ponerCargando(false));
	}, []);

	const salir = useCallback(async () => {
		await pedir("/auth/salir", { metodo: "POST" }).catch(() => undefined);
		ponerUsuario(null);
	}, []);

	return <Contexto.Provider value={{ usuario, cargando, ponerUsuario, salir }}>{children}</Contexto.Provider>;
}

export function useSesion(): ContextoSesion {
	const c = useContext(Contexto);
	if (!c) throw new Error("useSesion fuera de ProveedorSesion");
	return c;
}

/** Pantalla de inicio de cada rol. */
export const INICIO_POR_ROL: Record<Rol, string> = {
	socio: "/inicio",
	recepcion: "/recepcion",
	entrenador: "/rutinas",
	admin: "/reportes",
};
