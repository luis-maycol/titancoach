import { expect, test, type Page } from "@playwright/test";

// T024: recepción marca entrada y salida por DNI y la portada muestra el aforo nuevo (US1).
// Usa la D1 local sembrada (npm run db:semilla:local). Cada proyecto de Playwright usa su propio
// socio para que escritorio y celular no choquen si corren a la vez.

const SOCIOS = {
	escritorio: { dni: "45678912", nombre: "Ana Quispe Rojas", saludo: "Bienvenido, Ana" },
	celular: { dni: "47123456", nombre: "Carlos Huamán Soto", saludo: "Bienvenido, Carlos" },
} as const;

async function ingresarRecepcion(page: Page) {
	await page.goto("/app/ingresar");
	await page.getByLabel("DNI").fill("10000003");
	await page.getByLabel("PIN o contraseña").fill("titan-recep-local");
	await expect(page.getByText("Verificado por Cloudflare Turnstile")).toBeVisible({ timeout: 15_000 });
	await page.getByRole("button", { name: "Ingresar" }).click();
	await expect(page).toHaveURL(/\/app\/recepcion$/);
}

test("recepción marca entrada y salida, y la portada lo refleja", async ({ page, context, request }, info) => {
	const socio = SOCIOS[info.project.name as keyof typeof SOCIOS];
	const salida = page.getByRole("button", { name: `Registrar salida de ${socio.nombre}` });

	await ingresarRecepcion(page);
	await expect(page.getByTestId("aforo-dentro")).not.toHaveText("–");
	// Si una corrida anterior lo dejó dentro, primero se marca su salida.
	if (await salida.isVisible()) {
		await salida.click();
		await expect(salida).toBeHidden();
	}

	// Entrada
	await page.getByLabel("DNI del socio").fill(socio.dni);
	await page.keyboard.press("Enter");
	await expect(page.getByRole("status").filter({ hasText: socio.saludo })).toBeVisible();
	await expect(page.getByLabel("DNI del socio")).toHaveValue("");
	await expect(salida).toBeVisible();

	// Marcar otra vez al mismo socio avisa que ya está dentro
	await page.getByLabel("DNI del socio").fill(socio.dni);
	await page.getByRole("button", { name: "Registrar entrada" }).click();
	await expect(page.getByRole("status").filter({ hasText: "Ya está dentro" })).toBeVisible();

	// La portada pública muestra el mismo aforo que la API, sin sesión
	// (la portada relee cada 20 s; se recarga en cada intento porque el otro proyecto puede mover el aforo)
	const portada = await context.newPage();
	await expect
		.poll(async () => {
			await portada.goto("/");
			await expect(portada.locator("#pillN")).not.toHaveText("–");
			const enPortada = await portada.locator("#pillN").textContent();
			const api = (await (await request.get("/api/aforo")).json()) as { dentro: number };
			return api.dentro >= 1 && enPortada === String(api.dentro);
		}, { timeout: 20_000 })
		.toBe(true);
	await portada.close();

	// Salida
	await salida.click();
	await expect(page.getByRole("status").filter({ hasText: "Salida registrada" })).toContainText(`${socio.nombre} estuvo`);
	await expect(salida).toBeHidden();
});

test("un DNI que no existe muestra el mensaje", async ({ page }) => {
	await ingresarRecepcion(page);
	await page.getByLabel("DNI del socio").fill("99999999");
	await page.keyboard.press("Enter");
	await expect(page.getByRole("status").filter({ hasText: "No encontramos ese DNI" })).toBeVisible();
});

test("la portada lleva el DNI a Ingresar", async ({ page }) => {
	await page.goto("/");
	await page.getByLabel("Tu DNI").fill("45678912");
	await page.getByRole("button", { name: "Ver mi rutina" }).click();
	await expect(page).toHaveURL(/\/app\/ingresar\?dni=45678912$/);
	await expect(page.getByLabel("DNI")).toHaveValue("45678912");
});
