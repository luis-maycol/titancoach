import { cloudflare } from "@cloudflare/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Un solo Worker sirve tres cosas (plan.md):
//   /        → página pública estática (public/index.html)
//   /app/*   → SPA de React (app/index.html → dist/client/app/)
//   /api/*   → API en Hono (src/worker/index.ts, declarado en cloudflare.config.ts)
export default defineConfig({
	plugins: [react(), tailwindcss(), cloudflare()],
	// Toma el alias @shared/* de tsconfig.json para la API y la SPA.
	resolve: { tsconfigPaths: true },
	build: {
		// La SPA y sus archivos viven bajo /app/ para no chocar con la página pública.
		assetsDir: "app/assets",
		rolldownOptions: {
			input: "app/index.html",
		},
	},
});
