import { bindings, defineConfig, triggers } from "cf/config";
import * as entrypoint from "./src/worker/index.ts" with { type: "cf-worker" };

// Configuración única del Worker (research.md: cloudflare.config.ts es la única fuente).
// Recursos creados en T003 con el MCP de Cloudflare (ver docs/evidencias/registro-mcp.md).
// `npm run deploy` usa --no-provision para que nunca cree recursos sin permiso (principio VI).
export default defineConfig({
	worker: {
		name: "titancoach",
		compatibilityDate: "2026-11-04",
		compatibilityFlags: ["nodejs_compat"],
		entrypoint,
		env: {
			DB: bindings.d1({ name: "titancoach-db", id: "c3b9a745-a93b-43df-b10a-07c9553c4d2b" }),
			MEDIA: bindings.r2({ name: "titancoach-media" }),
			ASSETS: bindings.assets(),
			// Clave pública del widget "TitanCoach - ingreso" (T004). En local, .dev.vars la cambia
			// por la clave de prueba oficial de Cloudflare que siempre pasa.
			TURNSTILE_SITE_KEY: bindings.text("0x4AAAAAAGlkhy5e3zpv7ldi"),
			// Clave secreta: local en .dev.vars; en producción sale de secretos-turnstile.json
			// (ignorado por git) con `cf deploy --secrets-file`.
			TURNSTILE_SECRET: bindings.secret(),
		},
		assets: {
			// "/" sirve la página pública; la SPA y la API pasan primero por el Worker,
			// que devuelve app/index.html para las rutas de React.
			notFoundHandling: "none",
			runWorkerFirst: ["/api/*", "/app/*", "!/app/assets/*"],
		},
		triggers: [
			// Cierra las visitas que quedaron abiertas después del horario (FR, cron.ts).
			triggers.scheduled({ schedule: "*/30 * * * *" }),
		],
		domains: ["coach.titangymfit.online"],
		observability: { enabled: true },
	},
});
