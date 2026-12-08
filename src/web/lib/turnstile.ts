// Carga del widget de Cloudflare Turnstile en modo explícito (research.md §5).

interface OpcionesTurnstile {
	sitekey: string;
	theme?: "light" | "dark" | "auto";
	language?: string;
	callback: (token: string) => void;
	"expired-callback"?: () => void;
	"error-callback"?: () => void;
}

interface ApiTurnstile {
	render(el: HTMLElement, opciones: OpcionesTurnstile): string;
	reset(id?: string): void;
	remove(id: string): void;
}

declare global {
	interface Window {
		turnstile?: ApiTurnstile;
	}
}

const SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let carga: Promise<ApiTurnstile> | null = null;

export function cargarTurnstile(): Promise<ApiTurnstile> {
	if (window.turnstile) return Promise.resolve(window.turnstile);
	carga ??= new Promise((resolver, rechazar) => {
		const s = document.createElement("script");
		s.src = SCRIPT;
		s.async = true;
		s.onload = () => (window.turnstile ? resolver(window.turnstile) : rechazar(new Error("turnstile")));
		s.onerror = () => {
			carga = null;
			rechazar(new Error("turnstile"));
		};
		document.head.appendChild(s);
	});
	return carga;
}
