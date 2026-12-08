import { expect, test } from "@playwright/test";

// US4: el administrador ve el reporte de afluencia, cambia el periodo, toca una casilla del mapa
// y exporta el CSV. Usa los datos que hay en la D1 local (las visitas de los otros e2e).

test("el administrador revisa la afluencia y exporta el CSV", async ({ page }) => {
	await page.goto("/app/ingresar");
	await page.getByLabel("DNI").fill("10000001");
	await page.getByLabel("PIN o contraseña").fill("titan-admin-local");
	await expect(page.getByText("Verificado por Cloudflare Turnstile")).toBeVisible({ timeout: 15_000 });
	await page.getByRole("button", { name: "Ingresar" }).click();
	await expect(page).toHaveURL(/\/app\/reportes$/);
	await expect(page.getByRole("heading", { name: "Afluencia de los últimos 30 días" })).toBeVisible();
	await expect(page.getByRole("heading", { name: "¿A qué hora se llena el gimnasio?" })).toBeVisible();

	await page.getByRole("button", { name: "7 días" }).click();
	await expect(page.getByRole("heading", { name: "Afluencia de los últimos 7 días" })).toBeVisible();

	const celda = page.getByRole("button", { name: /^Sábado 8 a\. m\.: / });
	await celda.click();
	await expect(celda).toHaveAttribute("aria-pressed", "true");
	await expect(page.getByTestId("detalle-celda")).toContainText("Sábado, 8 a. m.:");
	await expect(page.getByTestId("detalle-celda")).toContainText("% del aforo");

	const [descarga] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Exportar CSV" }).click()]);
	expect(descarga.suggestedFilename()).toMatch(/^afluencia-7-dias-\d{4}-\d{2}-\d{2}\.csv$/);
});

test("recepción no puede abrir Reportes", async ({ page }) => {
	await page.goto("/app/ingresar");
	await page.getByLabel("DNI").fill("10000003");
	await page.getByLabel("PIN o contraseña").fill("titan-recep-local");
	await expect(page.getByText("Verificado por Cloudflare Turnstile")).toBeVisible({ timeout: 15_000 });
	await page.getByRole("button", { name: "Ingresar" }).click();
	await expect(page).toHaveURL(/\/app\/recepcion$/);
	await page.goto("/app/reportes");
	await expect(page).toHaveURL(/\/app\/recepcion$/);
});
