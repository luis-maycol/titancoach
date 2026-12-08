import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

// Unit e integración corren dentro del runtime de Workers con la configuración real
// (cloudflare.config.ts). Cada archivo de prueba recibe una D1 local aislada; las
// migraciones se pasan como TEST_MIGRATIONS y se aplican en tests/aplicar-migraciones.ts.
export default defineConfig(async () => {
	const migraciones = await readD1Migrations("migrations");
	return {
		plugins: [
			cloudflareTest({
				config: true,
				// 002: la IA nunca se llama en pruebas (se inyecta una falsa); sin conexión remota.
				remoteBindings: false,
				miniflare: {
					bindings: {
						TEST_MIGRATIONS: migraciones,
						TURNSTILE_SITE_KEY: "1x00000000000000000000AA",
						TURNSTILE_SECRET: "1x0000000000000000000000000000000AA",
					},
				},
			}),
		],
		resolve: { tsconfigPaths: true },
		test: {
			include: ["tests/unit/**/*.test.ts", "tests/integration/**/*.test.ts"],
			setupFiles: ["tests/aplicar-migraciones.ts"],
		},
	};
});
