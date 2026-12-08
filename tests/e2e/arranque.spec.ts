import { expect, test } from "@playwright/test";

// Humo de la Fase 1: página pública en "/", SPA en "/app/" (también en rutas internas) y API.
test("sirve la página pública, la SPA y la API", async ({ page, request }) => {
	await page.goto("/");
	await expect(page).toHaveTitle(/TITÁN GYM/);

	await page.goto("/app/recepcion");
	await expect(page.getByText("TitanCoach")).toBeVisible();

	const res = await request.get("/api/salud");
	expect(res.status()).toBe(200);
});
