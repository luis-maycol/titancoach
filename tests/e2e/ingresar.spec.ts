import { expect, test, type Page } from "@playwright/test";

// T020: ingreso real contra `npm run dev` con la D1 local sembrada (npm run db:semilla:local)
// y la clave de prueba de Turnstile que siempre pasa. Credenciales: scripts/generar-semilla-local.mjs.

async function ingresar(page: Page, dni: string, clave: string) {
	await page.goto("/app/ingresar");
	await page.getByLabel("DNI").fill(dni);
	await page.getByLabel("PIN o contraseña").fill(clave);
	await expect(page.getByText("Verificado por Cloudflare Turnstile")).toBeVisible({ timeout: 15_000 });
	await page.getByRole("button", { name: "Ingresar" }).click();
}

test("recepción ingresa, ve su pantalla y sale", async ({ page }) => {
	await ingresar(page, "10000003", "titan-recep-local");
	await expect(page).toHaveURL(/\/app\/recepcion$/);
	await expect(page.getByRole("heading", { name: "Marcar entrada" })).toBeVisible();
	await page.getByRole("button", { name: "Salir" }).filter({ visible: true }).click();
	await expect(page).toHaveURL(/\/app\/ingresar$/);
});

test("el socio ingresa con su PIN y llega a su inicio", async ({ page }) => {
	await ingresar(page, "45678912", "482913");
	await expect(page).toHaveURL(/\/app\/inicio$/);
	await expect(page.getByRole("link", { name: "Mi progreso" })).toBeVisible();
});

test("con clave errada muestra el error y no entra", async ({ page }) => {
	// DNI al azar que no existe: la respuesta es la misma y el límite de intentos no se acumula entre corridas.
	await ingresar(page, String(80_000_000 + Math.floor(Math.random() * 9_999_999)), "999888");
	await expect(page.getByText("DNI o clave incorrectos")).toBeVisible();
	await expect(page).toHaveURL(/\/app\/ingresar$/);
});

test("una pantalla protegida sin sesión lleva a Ingresar", async ({ page }) => {
	await page.goto("/app/reportes");
	await expect(page).toHaveURL(/\/app\/ingresar$/);
});

test("el DNI de la portada llega prellenado sin pasar por la URL", async ({ page }) => {
	await page.goto("/");
	await page.getByLabel("Tu DNI").fill("45678912");
	await page.getByRole("button", { name: "Ver mi rutina" }).click();
	await expect(page).toHaveURL(/\/app\/ingresar$/);
	await expect(page.getByLabel("DNI")).toHaveValue("45678912");
	// Al recargar ya no está: se usa una sola vez.
	await page.reload();
	await expect(page.getByLabel("DNI")).toHaveValue("");
});
