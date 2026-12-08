import { bindings, defineConfig, triggers } from "cf/config";
import * as entrypoint from "./src/worker/index.ts" with { type: "cf-worker" };

// Configuración única del Worker (research.md: cloudflare.config.ts es la única fuente).
// Los ids de D1 se completan en T003; sin id, `cf` busca el recurso por nombre.
// `npm run deploy` usa --no-provision para que nunca cree recursos sin permiso (principio VI).
export default defineConfig({
	worker: {
		name: "titancoach",
		compatibilityDate: "2026-11-04",
		compatibilityFlags: ["nodejs_compat"],
		entrypoint,
		env: {
			DB: bindings.d1({ name: "titancoach-db" }),
			MEDIA: bindings.r2({ name: "titancoach-media" }),
			ASSETS: bindings.assets(),
			// Clave pública de Turnstile. Hasta T004 se usa la clave de prueba oficial
			// de Cloudflare que siempre pasa (1x00000000000000000000AA).
			TURNSTILE_SITE_KEY: bindings.text("1x00000000000000000000AA"),
			// Clave secreta: local en .dev.vars, en producción con --secrets-file (nunca en git).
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
