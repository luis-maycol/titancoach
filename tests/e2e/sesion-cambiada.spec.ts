import { expect, test, type Page } from "@playwright/test";

// Todas las pestañas comparten la cookie de sesión. Si en otra pestaña ingresa otra persona, la
// pestaña vieja no debe seguir mostrando al socio anterior con un error de permiso: se pone al día.

async function ingresar(page: Page, dni: string, clave: string) {
	await page.goto("/app/ingresar");
	await page.getByLabel("DNI", { exact: true }).fill(dni);
	await page.getByLabel("PIN o contraseña").fill(clave);
	await expect(page.getByText("Verificado por Cloudflare Turnstile")).toBeVisible({ timeout: 15_000 });
	await page.getByRole("button", { name: "Ingresar" }).click();
	await page.waitForURL((u) => !u.pathname.endsWith("/ingresar"));
}

test("si en otra pestaña ingresa el administrador, la pestaña del socio se pone al día", async ({ context }) => {
	const socio = await context.newPage();
	await ingresar(socio, "45678912", "482913");
	await expect(socio).toHaveURL(/\/app\/inicio$/);

	// Otra pestaña ingresa como administrador (misma cookie): se hace por la API para no depender
	// de la pantalla, que ya redirige a quien tiene sesión.
	const r = await context.request.post("/api/auth/ingresar", {
		data: { dni: "10000001", clave: "titan-admin-local", turnstile: "XXXX.DUMMY.TOKEN.XXXX" },
	});
	expect(r.ok()).toBe(true);

	// El socio vuelve a su pestaña.
	await socio.bringToFront();
	await socio.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
	await expect(socio).toHaveURL(/\/app\/reportes$/);
	await expect(socio.getByText("No tienes permiso")).toHaveCount(0);
});

test("si en otra pestaña se cierra la sesión, la pestaña vuelve a Ingresar", async ({ context }) => {
	const socio = await context.newPage();
	await ingresar(socio, "45678912", "482913");
	const otra = await context.newPage();
	await otra.goto("/app/inicio");
	await otra.getByRole("button", { name: "Salir" }).click();
	// Se espera a que el cierre de sesión termine antes de volver a la otra pestaña.
	await expect(otra).toHaveURL(/\/app\/ingresar$/);
	await socio.bringToFront();
	await socio.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
	await expect(socio).toHaveURL(/\/app\/ingresar$/);
});
