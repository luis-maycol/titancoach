import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { Rol } from "@shared/esquemas";
import { ErrorDeApi, EVENTO_REVISAR_SESION, pedir } from "./api";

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

	// Todas las pestañas comparten la cookie: si en otra ingresó otra persona o se cerró la sesión,
	// esta pestaña se pone al día al volver a ella o cuando la API responde 401 / 403 de rol.
	const idActual = useRef<number | null>(null);
	idActual.current = usuario?.id ?? null;
	useEffect(() => {
		let revisando = false;
		const revisar = async () => {
			if (revisando || idActual.current === null) return;
			revisando = true;
			try {
				const r = await pedir<{ usuario: Usuario }>("/auth/yo");
				if (r.usuario.id !== idActual.current) window.location.assign(`/app${INICIO_POR_ROL[r.usuario.rol]}`);
			} catch (e) {
				if (e instanceof ErrorDeApi && e.status === 401) ponerUsuario(null);
			} finally {
				revisando = false;
			}
		};
		const alVolver = () => {
			if (document.visibilityState === "visible") void revisar();
		};
		window.addEventListener(EVENTO_REVISAR_SESION, revisar);
		document.addEventListener("visibilitychange", alVolver);
		window.addEventListener("focus", revisar);
		return () => {
			window.removeEventListener(EVENTO_REVISAR_SESION, revisar);
			document.removeEventListener("visibilitychange", alVolver);
			window.removeEventListener("focus", revisar);
		};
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
