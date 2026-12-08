import { expect, test, type Page } from "@playwright/test";

// 002 T015/T028: el asistente con la IA simulada de desarrollo (sin red ni costo).

async function ingresar(page: Page, dni: string, clave: string, destino: RegExp) {
	await page.goto("/app/ingresar");
	await page.getByLabel("DNI").fill(dni);
	await page.getByLabel("PIN o contraseña").fill(clave);
	await expect(page.getByText("Verificado por Cloudflare Turnstile")).toBeVisible({ timeout: 15_000 });
	await page.getByRole("button", { name: "Ingresar" }).click();
	await expect(page).toHaveURL(destino);
}

test("el entrenador genera un borrador con IA, lo ajusta y lo guarda", async ({ page }, info) => {
	await ingresar(page, "10000002", "titan-entrena-local", /\/app\/rutinas$/);

	await page.getByRole("button", { name: "Generar con IA" }).click();
	await expect(page.getByTestId("cupo-rutina")).toContainText(/Te quedan \d+ hoy/);
	await page.getByLabel("Objetivo", { exact: true }).last().selectOption("fuerza");
	await page.getByRole("button", { name: "Miércoles" }).click(); // quedan lunes y viernes
	await page.getByRole("button", { name: "Intermedio" }).click();
	await page.getByLabel("Nota para el asistente (opcional)").fill("sin saltos");
	await page.getByRole("button", { name: "Generar borrador" }).click();

	await expect(page.getByRole("status")).toContainText("Borrador generado con IA: revísalo antes de guardar");
	await expect(page.getByRole("button", { name: /^LUN ?\d/ })).toBeVisible();
	await expect(page.getByRole("button", { name: /^VIE ?\d/ })).toBeVisible();
	await expect(page.getByRole("button", { name: /^MIÉ ?\d/ })).toHaveCount(0);

	// Ajustar: quitar el primer ejercicio del lunes y guardar con nombre propio.
	await page.getByRole("button", { name: /^LUN/ }).click();
	await page.getByRole("button", { name: /^Quitar / }).first().click();
	const nombre = `IA ${info.project.name} ${Date.now()}`;
	await page.getByLabel("Nombre de la rutina").fill(nombre);
	await page.getByRole("button", { name: "Guardar rutina" }).click();
	await expect(page.getByRole("status").filter({ hasText: "Rutina guardada" })).toBeVisible();
	await expect(page.getByRole("button", { name: new RegExp(nombre) })).toBeVisible();

	// Con una rutina abierta, el asistente pide confirmar antes de reemplazarla (FR-005).
	await page.getByRole("button", { name: "Generar con IA" }).click();
	await page.getByRole("button", { name: "Generar borrador" }).click();
	await expect(page.getByRole("alert").filter({ hasText: "El borrador reemplazará" })).toBeVisible();
	await page.getByRole("button", { name: "Cancelar" }).click();
	await expect(page.getByLabel("Nombre de la rutina")).toHaveValue(nombre);
});

test("el administrador pide el resumen de la semana", async ({ page }) => {
	await ingresar(page, "10000001", "titan-admin-local", /\/app\/reportes$/);
	await expect(page.getByTestId("cupo-resumen")).toContainText(/te quedan \d+ hoy/);
	await page.getByRole("button", { name: "Resumen con IA" }).click();
	await expect(page.getByTestId("texto-resumen")).toBeVisible();
	await expect(page.getByText(/Generado con IA|Sin datos para resumir/)).toBeVisible();
});
