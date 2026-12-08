import { expect, test, type Page } from "@playwright/test";

// T053a (SC-005): con una red 4G simulada y sin caché, la página pública y el Inicio del socio
// están listos para usarse en menos de 2 s. "Listo" = el contenido principal se ve y ya tiene los
// datos de la API (el aforo en la portada; la rutina de hoy en Inicio).
// 4G simulada: 150 ms de ida y vuelta, 9 Mbit/s de bajada y 1,5 Mbit/s de subida, CPU 4× más lenta.
// Se carga 3 veces sin caché y se compara la mediana: una sola carga en un equipo local tiene ruido.

const LIMITE_MS = 2000;

async function red4g(page: Page) {
	const cdp = await page.context().newCDPSession(page);
	await cdp.send("Network.enable");
	await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
	await cdp.send("Network.emulateNetworkConditions", {
		offline: false,
		latency: 150,
		downloadThroughput: (9 * 1024 * 1024) / 8,
		uploadThroughput: (1.5 * 1024 * 1024) / 8,
	});
	await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
}

async function medir(page: Page, ruta: string, listo: () => Promise<void>) {
	const tiempos: number[] = [];
	for (let i = 0; i < 3; i++) {
		const inicio = Date.now();
		await page.goto(ruta, { waitUntil: "commit" });
		await listo();
		tiempos.push(Date.now() - inicio);
	}
	const ms = [...tiempos].sort((a, b) => a - b)[1]!;
	const lcp = await page.evaluate(
		() =>
			new Promise<number>((r) => {
				new PerformanceObserver((l) => r(l.getEntries().at(-1)?.startTime ?? 0)).observe({ type: "largest-contentful-paint", buffered: true });
				setTimeout(() => r(0), 500);
			}),
	);
	console.log(`${ruta}: listo en ${ms} ms de mediana (${tiempos.join(", ")} ms; último LCP ${Math.round(lcp)} ms)`);
	test.info().annotations.push({ type: "rendimiento", description: `${ruta}: mediana ${ms} ms (${tiempos.join(", ")})` });
	return ms;
}

test("la página pública está lista en menos de 2 s con 4G", async ({ page }) => {
	await red4g(page);
	const ms = await medir(page, "/", async () => {
		await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
		await expect(page.locator("#pillN")).not.toHaveText("–");
		await expect(page.getByLabel("Tu DNI")).toBeEditable();
	});
	expect(ms).toBeLessThan(LIMITE_MS);
});

test("el Inicio del socio está listo en menos de 2 s con 4G", async ({ page }) => {
	// La versión compilada usa la clave secreta de prueba de .dev.vars: el ingreso por la API pasa.
	const res = await page.request.post("/api/auth/ingresar", { data: { dni: "45678912", clave: "482913", turnstile: "prueba" } });
	expect(res.status()).toBe(200);
	await red4g(page);
	const ms = await medir(page, "/app/inicio", async () => {
		await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
		await expect(page.getByRole("heading", { name: "Tu rutina de hoy" })).toBeVisible();
		await expect(page.getByText("Cargando tu rutina…")).toHaveCount(0);
	});
	expect(ms).toBeLessThan(LIMITE_MS);
});
