import { bindings, defineConfig, triggers } from "cf/config";
import * as entrypoint from "./src/worker/index.ts" with { type: "cf-worker" };

// Configuración única del Worker (research.md: cloudflare.config.ts es la única fuente).
// Recursos creados en T003 con el MCP de Cloudflare (ver docs/evidencias/registro-mcp.md).
// `npm run deploy` usa --no-provision para que nunca cree recursos sin permiso (principio VI).

// Turnstile: en desarrollo, la clave de prueba oficial de Cloudflare que siempre pasa (va con
// la clave secreta de prueba de .dev.vars); fuera de desarrollo, el widget "TitanCoach - ingreso" (T004).
const TURNSTILE_PRUEBA = "1x00000000000000000000AA";
const TURNSTILE_REAL = "0x4AAAAAAGlkhy5e3zpv7ldi";

export default defineConfig(({ mode }) => ({
	worker: {
		name: "titancoach",
		compatibilityDate: "2026-11-04",
		compatibilityFlags: ["nodejs_compat"],
		entrypoint,
		env: {
			DB: bindings.d1({ name: "titancoach-db", id: "c3b9a745-a93b-43df-b10a-07c9553c4d2b" }),
			MEDIA: bindings.r2({ name: "titancoach-media" }),
			ASSETS: bindings.assets(),
			// Modo de la configuración: en "development" no va la CSP de la SPA (Vite usa scripts en línea).
			MODO: bindings.text(mode ?? "production"),
			TURNSTILE_SITE_KEY: bindings.text(mode === "development" ? TURNSTILE_PRUEBA : TURNSTILE_REAL),
			// Clave secreta: local en .dev.vars; en producción sale de secretos-turnstile.json
			// (ignorado por git) con `cf deploy --secrets-file`.
			TURNSTILE_SECRET: bindings.secret(),
			// 002: asistente de IA. Sin `dev.remote`: en desarrollo y pruebas se usa la IA simulada
			// (src/worker/ia/cliente.ts) para no gastar la cuota gratuita (research.md §5).
			AI: bindings.ai(),
		},
		assets: {
			// "/" sirve la página pública; la SPA y la API pasan primero por el Worker,
			// que devuelve app/index.html para las rutas de React.
			notFoundHandling: "none",
			runWorkerFirst: ["/api/*", "/app/*", "!/app/assets/*"],
		},
		triggers: [
			// Cierra las visitas que quedaron abiertas después del horario (FR-014, cron.ts).
			triggers.scheduled({ schedule: "*/30 * * * *" }),
		],
		domains: ["coach.titangymfit.online"],
		observability: { enabled: true },
	},
}));
