import { expect, test, type Page } from "@playwright/test";

// T050: recepción registra un socio (PIN visible una vez) y el administrador maneja configuración,
// personal y la eliminación de datos (US6). No cambia el aforo ni el horario guardados: los demás
// e2e dependen de ellos.

const dniAlAzar = () => `6${String(Math.floor(Math.random() * 10_000_000)).padStart(7, "0")}`;

async function ingresar(page: Page, dni: string, clave: string) {
	await page.goto("/app/ingresar");
	await page.getByLabel("DNI", { exact: true }).fill(dni);
	await page.getByLabel("PIN o contraseña").fill(clave);
	await expect(page.getByText("Verificado por Cloudflare Turnstile")).toBeVisible({ timeout: 15_000 });
	await page.getByRole("button", { name: "Ingresar" }).click();
	await page.waitForURL((u) => !u.pathname.endsWith("/ingresar"));
}

test("recepción registra un socio y el socio entra con su PIN inicial", async ({ page, browser }) => {
	const dni = dniAlAzar();
	await ingresar(page, "10000003", "titan-recep-local");
	await expect(page).toHaveURL(/\/app\/recepcion$/);
	await page.goto("/app/socios");
	await page.getByRole("button", { name: "Registrar socio" }).click();
	await page.getByLabel("DNI", { exact: true }).fill(dni);
	await page.getByLabel("Nombre completo").fill("Socia de Prueba E2E");
	await page.getByLabel("Celular").fill("987654321");
	await page.getByLabel("Objetivo").selectOption("tonificar");
	await page.getByRole("button", { name: "Registrar y ver PIN" }).click();

	const pin = (await page.getByTestId("pin-inicial").textContent())!.replace(/\s/g, "");
	expect(pin).toMatch(/^\d{6}$/);
	await page.getByRole("button", { name: "Ya lo entregué" }).click();
	await expect(page.getByTestId("pin-inicial")).toHaveCount(0);

	await page.getByLabel("Nombre o DNI").fill(dni);
	await expect(page.getByRole("button", { name: new RegExp(`DNI ${dni}`) })).toBeVisible();

	const otro = await browser.newContext();
	const socio = await otro.newPage();
	await ingresar(socio, dni, pin);
	await expect(socio).toHaveURL(/\/app\/cambiar-clave$/);
	await otro.close();
});

test("el administrador ve el nivel recalculado al cambiar el aforo y guarda la configuración", async ({ page }) => {
	await ingresar(page, "10000001", "titan-admin-local");
	await page.getByRole("link", { name: "Configuración" }).first().click();
	await expect(page.getByRole("heading", { name: "Ajustes del gimnasio" })).toBeVisible();
	const campo = page.getByLabel("Aforo máximo");
	await expect(campo).toHaveValue("40");
	const vista = page.getByTestId("aforo-vista");
	await expect(vista).toContainText("personas dentro");

	await campo.fill("5");
	await expect(vista).toContainText(/sería el \d+ %/);
	await campo.fill("2");
	await expect(vista).toContainText("de 5 a 500");
	await expect(page.getByRole("button", { name: "Guardar aforo y horario" })).toBeDisabled();
	await campo.fill("40");

	await expect(page.getByRole("checkbox", { name: "Domingo" })).not.toBeChecked();
	await expect(page.getByLabel("Lunes: abre")).toHaveValue("17:00");
	await page.getByRole("button", { name: "Guardar aforo y horario" }).click();
	await expect(page.getByText("Configuración guardada")).toBeVisible();
});

test("el administrador crea una cuenta del personal y la desactiva", async ({ page }) => {
	const dni = dniAlAzar();
	await ingresar(page, "10000001", "titan-admin-local");
	await page.goto("/app/configuracion");
	await page.getByRole("button", { name: "Agregar persona" }).click();
	const form = page.getByRole("form", { name: "Nueva cuenta del personal" });
	await form.getByLabel("DNI", { exact: true }).fill(dni);
	await form.getByLabel("Nombre completo").fill(`Entrenador Prueba ${dni}`);
	await form.getByLabel("Rol").selectOption("entrenador");
	await form.getByLabel("Contraseña inicial").fill("inicial-e2e-1");
	await form.getByRole("button", { name: "Crear cuenta" }).click();
	await expect(page.getByText(`Entrenador Prueba ${dni} ya puede ingresar`)).toBeVisible();

	await page.getByRole("button", { name: `Desactivar a Entrenador Prueba ${dni}` }).click();
	await expect(page.getByText(`Entrenador Prueba ${dni} ya no puede ingresar.`)).toBeVisible();
	await expect(page.getByRole("button", { name: `Reactivar a Entrenador Prueba ${dni}` })).toBeVisible();
});

test("el administrador elimina los datos de un socio con confirmación escrita", async ({ page }) => {
	const dni = dniAlAzar();
	await ingresar(page, "10000001", "titan-admin-local");
	await page.goto("/app/socios");
	await page.getByRole("button", { name: "Registrar socio" }).click();
	await page.getByLabel("DNI", { exact: true }).fill(dni);
	await page.getByLabel("Nombre completo").fill("Socio Para Eliminar");
	await page.getByRole("button", { name: "Registrar y ver PIN" }).click();
	await page.getByRole("button", { name: "Ya lo entregué" }).click();

	await page.getByLabel("Nombre o DNI").fill(dni);
	await page.getByRole("button", { name: new RegExp(`DNI ${dni}`) }).click();
	await page.getByRole("button", { name: "Eliminar datos…" }).click();
	const borrar = page.getByRole("button", { name: "Eliminar para siempre" });
	await expect(borrar).toBeDisabled();
	await page.getByLabel("Escribe ELIMINAR para confirmar").fill("ELIMINAR");
	await borrar.click();
	await expect(page.getByText("Datos personales eliminados")).toBeVisible();
	await expect(page.getByText("No encontramos socios con esa búsqueda.")).toBeVisible();
});
