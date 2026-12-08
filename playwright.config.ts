import { defineConfig, devices } from "@playwright/test";

// e2e contra el servidor local (`npm run dev`, Vite + workerd con D1 local).
const URL_BASE = "http://localhost:8788";

export default defineConfig({
	testDir: "tests/e2e",
	globalSetup: "./tests/e2e/preparar.mjs",
	fullyParallel: false,
	retries: process.env.CI ? 2 : 0,
	reporter: [["list"], ["html", { open: "never" }]],
	use: {
		baseURL: URL_BASE,
		locale: "es-PE",
		timezoneId: "America/Lima",
		trace: "retain-on-failure",
	},
	projects: [
		{ name: "escritorio", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } } },
		{ name: "celular", use: { ...devices["Pixel 7"] } },
	],
	webServer: {
		command: "npm run dev -- --strictPort",
		url: `${URL_BASE}/api/salud`,
		reuseExistingServer: !process.env.CI,
		timeout: 120_000,
	},
});
