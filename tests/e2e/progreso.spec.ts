import { expect, test, type Page } from "@playwright/test";

// T039: el entrenador mide al socio (IMC al escribir) y el socio registra su peso y lo ve en la gráfica (US3).
// El socio solo registra un peso por día: en una segunda corrida del mismo día el aviso es
// "Ya registraste tu peso hoy" y su punto sigue en la gráfica.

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

test("el entrenador mide al socio y el socio registra su peso en la gráfica", async ({ page }, info) => {
	const socio = SOCIOS[info.project.name as keyof typeof SOCIOS];

	// Entrenador: busca al socio y registra una medición completa
	await ingresar(page, "10000002", "titan-entrena-local");
	await expect(page).toHaveURL(/\/app\/rutinas$/);
	await page.getByRole("link", { name: "Socios" }).filter({ visible: true }).click();
	await page.getByLabel("Nombre o DNI").fill(socio.dni);
	await page.getByRole("link", { name: new RegExp(socio.nombre) }).click();
	await expect(page.getByRole("heading", { name: socio.nombre })).toBeVisible();
	await page.getByLabel("Peso (kg)").fill("77,2");
	await page.getByLabel("Talla (m)").fill("1,72");
	await expect(page.getByTestId("imc-vivo")).toContainText("26,1");
	await expect(page.getByTestId("imc-vivo")).toContainText("Sobrepeso");
	await page.getByRole("button", { name: "Guardar medición" }).click();
	await expect(page.getByRole("status").filter({ hasText: "Medición guardada" })).toBeVisible();
	await page.getByRole("button", { name: "Salir" }).filter({ visible: true }).click();

	// Socio: registra su peso de hoy
	await ingresar(page, socio.dni, socio.pin);
	await page.getByRole("link", { name: "Mi progreso" }).filter({ visible: true }).click();
	await expect(page.getByRole("img", { name: /Peso en \d+ mediciones/ })).toBeVisible();
	await page.getByLabel("Peso de hoy (kg)").fill("76,8");
	await page.getByRole("button", { name: "Registrar" }).click();
	await expect(page.getByRole("status")).toContainText(/Peso registrado|Ya registraste tu peso hoy/);
	await expect(page.locator("svg circle title", { hasText: "lo registraste tú" }).first()).toBeAttached();
	await expect(page.getByTestId("imc")).not.toHaveText("–");

	// La vista de 4 semanas también funciona
	await page.getByRole("button", { name: "4 sem" }).click();
	await expect(page.getByRole("button", { name: "4 sem" })).toHaveAttribute("aria-pressed", "true");
});

test("un peso fuera de rango no se registra", async ({ page }, info) => {
	const socio = SOCIOS[info.project.name as keyof typeof SOCIOS];
	await ingresar(page, socio.dni, socio.pin);
	await expect(page).toHaveURL(/\/app\/inicio$/);
	await page.goto("/app/progreso");
	await page.getByLabel("Peso de hoy (kg)").fill("25");
	await page.getByRole("button", { name: "Registrar" }).click();
	await expect(page.getByRole("status")).toContainText("entre 30 y 250");
});
