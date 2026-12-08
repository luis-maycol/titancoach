import { expect, test } from "@playwright/test";

// T045: página pública (US5, FR-029, FR-030). Secciones, aforo igual al de la API, horario de hoy
// resaltado y, si el dispositivo pide menos movimiento, los carruseles no avanzan solos.

const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

test("muestra todas las secciones con fotos reales", async ({ page }) => {
	await page.goto("/");
	for (const id of ["inicio", "app", "nosotros", "vivo", "galeria", "entrenadores", "horario"]) {
		await expect(page.locator(`#${id}`)).toBeAttached();
	}
	await expect(page.getByRole("heading", { level: 1 })).toContainText("Entrena con");
	await expect(page.getByRole("img", { name: "Lic. Jim Alexander Taco Huayhua" })).toBeAttached();
	// Las fotos van en WebP y, fuera de la portada, cargan al acercarse (T047).
	const fotos = page.locator("main img, section img");
	expect(await fotos.count()).toBeGreaterThan(5);
	for (const src of await fotos.evaluateAll((els) => els.map((e) => (e as HTMLImageElement).getAttribute("src")))) {
		expect(src).toMatch(/\.webp$/);
	}
	await expect(page.locator("#galeria img").first()).toHaveAttribute("loading", "lazy");
});

test("el aforo coincide con la API y el horario resalta el día de hoy", async ({ page, request }) => {
	// Se recarga en cada intento: el otro proyecto de Playwright puede mover el aforo entretanto.
	await expect
		.poll(
			async () => {
				await page.goto("/");
				await expect(page.locator("#pillN")).not.toHaveText("–");
				const api = await (await request.get("/api/aforo")).json();
				return (await page.locator("#pillN").textContent()) === String(api.dentro);
			},
			{ timeout: 30_000 },
		)
		.toBe(true);

	const api = await (await request.get("/api/aforo")).json();
	await expect(page.locator("#pillMax")).toHaveText(String(api.max));
	const hoy = page.locator("#filas .fila.hoy");
	await expect(hoy).toHaveCount(1);
	await expect(hoy).toContainText(`${DIAS[api.hoy - 1]} · hoy`);
	await expect(page.locator("#filas .fila")).toHaveCount(7);
	if (api.horario["7"] === null) await expect(page.locator("#filas .fila").nth(6)).toContainText("Cerrado");
	await expect(page.locator("#abierto")).toHaveClass(api.abierto ? /\bsi\b/ : /^(?!.*\bsi\b)/);
});

test("sin preferencia el carrusel de portada avanza", async ({ page }) => {
	await page.clock.install();
	await page.goto("/");
	await expect(page.locator(".hero .slide").nth(0)).toHaveClass(/\bon\b/);
	await page.clock.runFor(6_500);
	await expect(page.locator(".hero .slide").nth(1)).toHaveClass(/\bon\b/);
});

test("con menos movimiento los carruseles no avanzan solos", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.clock.install();
	await page.goto("/");
	const galeria = page.locator("#galTrack");
	const inicio = await galeria.evaluate((el) => el.style.transform);
	await page.clock.runFor(20_000);
	await expect(page.locator(".hero .slide").nth(0)).toHaveClass(/\bon\b/);
	await expect(page.locator(".hero .slide").nth(1)).not.toHaveClass(/\bon\b/);
	expect(await galeria.evaluate((el) => el.style.transform)).toBe(inicio);
	await expect(page.locator("#rot")).toHaveText("progreso");
	// Las animaciones de CSS quedan apagadas.
	const anim = await page.locator(".hero .slide.on").evaluate((el) => getComputedStyle(el).animationName);
	expect(anim).toBe("none");
	// Las flechas siguen funcionando a mano.
	await page.locator("#galNext").click();
	expect(await galeria.evaluate((el) => el.style.transform)).not.toBe(inicio);
});
