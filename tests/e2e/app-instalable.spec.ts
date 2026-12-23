import { expect, test, type Page } from "@playwright/test";
import { auditar } from "./ayuda/auditoria";

// 004: TitanCoach como app instalable (T007, T009, T010).

const boton = (page: Page) => page.getByRole("button", { name: "Instalar app" });

async function conServiceWorker(page: Page) {
	await page.goto("/app/ingresar");
	await page.evaluate(async () => {
		await navigator.serviceWorker.ready;
		if (!navigator.serviceWorker.controller) {
			await new Promise((r) => navigator.serviceWorker.addEventListener("controllerchange", r, { once: true }));
		}
	});
}

/** El navegador de pruebas puede no ofrecer la instalación: se simula su aviso. */
const ofrecerInstalar = (page: Page) =>
	page.evaluate(() => {
		const e = new Event("beforeinstallprompt", { cancelable: true });
		Object.assign(e, {
			prompt: async () => {
				document.body.dataset.pidio = "si";
			},
		});
		window.dispatchEvent(e);
	});

/** Revisa la pantalla cuando ya terminaron las animaciones de entrada (si no, mide texto a medio aparecer). */
async function hallazgos(page: Page) {
	await page.waitForTimeout(1200);
	return (await auditar(page)).map((h) => `${h.regla}: ${h.detalle}`);
}

test("el navegador lee el manifiesto sin errores y descarga sus íconos (SC-001)", async ({ page, context, request }) => {
	await conServiceWorker(page);
	const cdp = await context.newCDPSession(page);
	const m = await cdp.send("Page.getAppManifest");
	expect(m.url).toMatch(/\/app\/manifest\.webmanifest$/);
	expect(m.errors).toEqual([]);
	const { installabilityErrors } = await cdp.send("Page.getInstallabilityErrors");
	// Playwright abre ventanas de incógnito, donde no se instala nada: es lo único admitido.
	expect(installabilityErrors.map((e) => e.errorId).filter((id) => id !== "in-incognito")).toEqual([]);
	for (const { src } of JSON.parse(m.data!).icons) {
		const r = await request.get(src);
		expect(r.status()).toBe(200);
		expect(r.headers()["content-type"]).toBe("image/png");
	}
});

test("«Instalar app» abre la confirmación del navegador y luego se oculta", async ({ page }) => {
	await page.goto("/app/ingresar");
	await expect(page.getByRole("button", { name: "Ingresar" })).toBeVisible();
	await ofrecerInstalar(page);
	await expect(boton(page)).toBeVisible();
	expect(await hallazgos(page)).toEqual([]);
	await boton(page).click();
	await expect(page.locator("body")).toHaveAttribute("data-pidio", "si");
	await expect(boton(page)).toHaveCount(0);
});

test("no aparece si ya se usa como app", async ({ page }) => {
	await page.addInitScript(() => Object.defineProperty(navigator, "standalone", { value: true }));
	await page.goto("/app/ingresar");
	await expect(page.getByRole("button", { name: "Ingresar" })).toBeVisible();
	await ofrecerInstalar(page);
	await expect(boton(page)).toHaveCount(0);
});

test.describe("en iPhone", () => {
	test.use({
		userAgent:
			"Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
	});
	test("el botón muestra los pasos", async ({ page }) => {
		await page.goto("/app/ingresar");
		await expect(page.getByText("Agregar a inicio")).toBeHidden();
		await boton(page).click();
		await expect(page.getByText("Agregar a inicio")).toBeVisible();
		await expect(boton(page)).toHaveAttribute("aria-expanded", "true");
		expect(await hallazgos(page)).toEqual([]);
	});
});

test("sin internet muestra el aviso y al volver la red entra", async ({ page, context }) => {
	await conServiceWorker(page);
	await context.setOffline(true);
	await page.goto("/app/");
	await expect(page.getByRole("heading", { name: "Sin conexión" })).toBeVisible();
	expect(await hallazgos(page)).toEqual([]);
	await context.setOffline(false);
	await page.getByRole("link", { name: "Reintentar" }).click();
	await expect(page).toHaveURL(/\/app\/ingresar$/);
	await expect(page.getByRole("button", { name: "Ingresar" })).toBeVisible();
});

test("no guarda respuestas de la API (SC-004)", async ({ page }) => {
	await conServiceWorker(page);
	await page.getByLabel("DNI", { exact: true }).fill("45678912");
	await page.getByLabel("PIN o contraseña").fill("482913");
	await expect(page.getByText("Verificado por Cloudflare Turnstile")).toBeVisible({ timeout: 15_000 });
	await page.getByRole("button", { name: "Ingresar" }).click();
	await expect(page).toHaveURL(/\/app\/inicio$/);
	await page.getByRole("link", { name: "Mi progreso" }).click();
	await page.waitForLoadState("networkidle");
	const guardado = await page.evaluate(async () => {
		const urls: string[] = [];
		for (const n of await caches.keys()) for (const r of await (await caches.open(n)).keys()) urls.push(new URL(r.url).pathname);
		return urls;
	});
	expect(guardado.filter((u) => !u.startsWith("/app/assets/"))).toEqual([]);
});
