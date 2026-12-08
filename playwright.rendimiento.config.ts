import { defineConfig, devices } from "@playwright/test";

// T053a: rendimiento sobre la versión compilada (cf build + vite preview), no sobre el servidor de
// desarrollo, que sirve los módulos sin empaquetar. Usa la misma D1 local que `npm run dev`.
const URL_BASE = "http://localhost:8790";

export default defineConfig({
	testDir: "tests/rendimiento",
	retries: 0,
	reporter: [["list"]],
	use: { baseURL: URL_BASE, locale: "es-PE", timezoneId: "America/Lima", ...devices["Pixel 7"] },
	webServer: {
		command: "npx cf build && npx vite preview --port 8790 --strictPort",
		url: `${URL_BASE}/api/salud`,
		reuseExistingServer: false,
		timeout: 180_000,
	},
});
