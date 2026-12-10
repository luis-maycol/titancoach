// Cliente de la API: misma dirección (la cookie de sesión viaja sola) y errores del contrato.

export class ErrorDeApi extends Error {
	constructor(
		readonly status: number,
		readonly codigo: string,
		mensaje: string,
	) {
		super(mensaje);
	}
}

/** Se emite cuando una respuesta indica que la sesión ya no es la que muestra la app. */
export const EVENTO_REVISAR_SESION = "tc:revisar-sesion";

export async function pedir<T>(ruta: string, opciones: { metodo?: string; cuerpo?: unknown } = {}): Promise<T> {
	let res: Response;
	try {
		res = await fetch(`/api${ruta}`, {
			method: opciones.metodo ?? "GET",
			credentials: "same-origin",
			headers: opciones.cuerpo === undefined ? undefined : { "Content-Type": "application/json" },
			body: opciones.cuerpo === undefined ? undefined : JSON.stringify(opciones.cuerpo),
		});
	} catch {
		throw new ErrorDeApi(0, "sin_conexion", "No hay conexión. Revisa tu internet e inténtalo de nuevo.");
	}
	if (res.status === 204) return undefined as T;
	const datos = (await res.json().catch(() => null)) as { error?: { codigo: string; mensaje: string } } | null;
	if (!res.ok) {
		// La cookie pudo cambiar en otra pestaña (otra persona ingresó o se salió): el proveedor de
		// sesión vuelve a preguntar quién es y, si cambió, recarga la app con el usuario real.
		const codigo = datos?.error?.codigo;
		if (!ruta.startsWith("/auth/") && (res.status === 401 || (res.status === 403 && codigo === "rol"))) {
			window.dispatchEvent(new Event(EVENTO_REVISAR_SESION));
		}
		throw new ErrorDeApi(
			res.status,
			datos?.error?.codigo ?? "error",
			datos?.error?.mensaje ?? "Algo salió mal. Inténtalo de nuevo.",
		);
	}
	return datos as T;
}
