import { useSyncExternalStore } from "react";

// T005 (004): instalar TitanCoach como app. Chrome, Edge y Android avisan con beforeinstallprompt
// que se puede instalar; en iPhone y iPad no existe ese aviso y se instala a mano.

interface EventoInstalar extends Event {
	prompt: () => Promise<unknown>;
}

export type Instalacion = "no" | "directa" | "iphone";

let evento: EventoInstalar | null = null;
const oyentes = new Set<() => void>();
const avisar = () => {
	for (const o of oyentes) o();
};

const esIphone = () =>
	/iPhone|iPad|iPod/.test(navigator.userAgent) ||
	// El iPad se presenta como Mac, pero con pantalla táctil.
	(/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

const yaEsApp = () =>
	matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;

function estado(): Instalacion {
	if (yaEsApp()) return "no";
	if (evento) return "directa";
	return esIphone() ? "iphone" : "no";
}

function suscribir(oyente: () => void) {
	oyentes.add(oyente);
	return () => {
		oyentes.delete(oyente);
	};
}

export const useInstalacion = () => useSyncExternalStore(suscribir, estado);

/** Abre la confirmación del navegador. Cada aviso sirve una sola vez. */
export async function instalar() {
	const e = evento;
	evento = null;
	try {
		await e?.prompt();
	} finally {
		avisar();
	}
}

/** Se llama una vez al arrancar: el aviso puede llegar antes de que se pinte la pantalla. */
export function prepararInstalacion() {
	window.addEventListener("beforeinstallprompt", (e) => {
		e.preventDefault();
		evento = e as EventoInstalar;
		avisar();
	});
	window.addEventListener("appinstalled", () => {
		evento = null;
		avisar();
	});
	if ("serviceWorker" in navigator) {
		window.addEventListener("load", () => {
			navigator.serviceWorker.register("/app/sw.js").catch((e) => console.warn("service worker", e));
		});
	}
}
