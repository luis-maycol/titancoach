import { expect, test, type Page } from "@playwright/test";

// T032: el entrenador arma una rutina para hoy y se la asigna al socio; el socio la marca (US2).
// En el proyecto "celular" todo corre en Pixel 7. Cada proyecto usa su propio socio sembrado.

const SOCIOS = {
	escritorio: { dni: "45678912", pin: "482913", nombre: "Ana Quispe Rojas" },
	celular: { dni: "47123456", pin: "730415", nombre: "Carlos Huamán Soto" },
} as const;

async function ingresar(page: Page, dni: string, clave: string) {
	await page.goto("/app/ingresar");
	await page.getByLabel("DNI").fill(dni);
	await page.getByLabel("PIN o contraseña").fill(clave);
	await expect(page.getByText("Verificado por Cloudflare Turnstile")).toBeVisible({ timeout: 15_000 });
	await page.getByRole("button", { name: "Ingresar" }).click();
}

test("el entrenador asigna una rutina para hoy y el socio la marca", async ({ page }, info) => {
	const socio = SOCIOS[info.project.name as keyof typeof SOCIOS];
	const nombreRutina = `Prueba ${info.project.name} ${Date.now()}`;

	// Entrenador
	await ingresar(page, "10000002", "titan-entrena-local");
	await expect(page).toHaveURL(/\/app\/rutinas$/);
	await page.getByLabel("Nombre de la rutina").fill(nombreRutina);
	await page.getByRole("button", { name: "Añadir Press de banca plano" }).click();
	await page.getByRole("button", { name: "Espalda", exact: true }).click();
	await page.getByRole("button", { name: "Añadir Jalón al pecho" }).click();
	await page.getByRole("button", { name: "Más series de Jalón al pecho" }).click();
	await expect(page.getByText("2 ejercicios · 7 series")).toBeVisible();
	await page.getByRole("checkbox", { name: new RegExp(socio.nombre) }).check();
	await page.getByRole("button", { name: "Guardar y asignar" }).click();
	await expect(page.getByRole("status").filter({ hasText: "Rutina guardada" })).toContainText(socio.nombre.split(" ")[0]!);
	await expect(page.getByRole("button", { name: new RegExp(nombreRutina) })).toBeVisible();
	await page.getByRole("button", { name: "Salir" }).filter({ visible: true }).click();

	// Socio
	await ingresar(page, socio.dni, socio.pin);
	await expect(page).toHaveURL(/\/app\/inicio$/);
	await expect(page.getByText(nombreRutina)).toBeVisible();
	await expect(page.getByTestId("avance")).toHaveText("0 de 2");
	await page.getByRole("checkbox", { name: /Press de banca plano/ }).check();
	await expect(page.getByTestId("avance")).toHaveText("1 de 2");

	// Al volver a entrar sigue marcado
	await page.reload();
	await expect(page.getByRole("checkbox", { name: /Press de banca plano/ })).toBeChecked();
	await expect(page.getByText(/4 × 12/)).toBeVisible();

	await page.getByRole("checkbox", { name: /Jalón al pecho/ }).check();
	await expect(page.getByRole("status").filter({ hasText: "¡Rutina completa!" })).toBeVisible();
});

test("sin ejercicios no deja guardar la rutina", async ({ page }) => {
	await ingresar(page, "10000002", "titan-entrena-local");
	await page.getByRole("button", { name: "Guardar rutina" }).click();
	await expect(page.getByRole("status").filter({ hasText: "al menos un ejercicio" })).toBeVisible();
});
