import { expect, test, type Page } from "@playwright/test";
import { auditar } from "./ayuda/auditoria";

// T051: cada pantalla pasa la revisión de accesibilidad (contraste AA, objetivos ≥ 44 px,
// etiquetas, nombres, alt e idioma) en escritorio y en celular.

async function ingresar(page: Page, dni: string, clave: string) {
	await page.goto("/app/ingresar");
	await page.getByLabel("DNI", { exact: true }).fill(dni);
	await page.getByLabel("PIN o contraseña").fill(clave);
	await expect(page.getByText("Verificado por Cloudflare Turnstile")).toBeVisible({ timeout: 15_000 });
	await page.getByRole("button", { name: "Ingresar" }).click();
	await page.waitForURL((u) => !u.pathname.endsWith("/ingresar"));
}

async function revisar(page: Page, ruta: string) {
	await page.goto(ruta);
	// La portada y Turnstile siguen pidiendo datos: se espera la carga y un momento más.
	await page.waitForLoadState("load");
	await page.waitForTimeout(800);
	// Lo que aparece al bajar (página pública) se muestra antes de medir.
	await page.evaluate(async () => {
		for (let y = 0; y < document.body.scrollHeight; y += 600) {
			scrollTo(0, y);
			await new Promise((r) => setTimeout(r, 60));
		}
		scrollTo(0, 0);
	});
	await page.waitForTimeout(1200);
	return (await auditar(page)).map((h) => `${ruta} · ${h.regla}: ${h.detalle}`);
}

test("página pública e ingreso", async ({ page }) => {
	const hallazgos = [...(await revisar(page, "/")), ...(await revisar(page, "/app/ingresar"))];
	expect(hallazgos).toEqual([]);
});

test("pantallas del administrador", async ({ page }) => {
	await ingresar(page, "10000001", "titan-admin-local");
	const hallazgos: string[] = [];
	for (const r of ["/app/reportes", "/app/recepcion", "/app/socios", "/app/rutinas", "/app/configuracion"]) hallazgos.push(...(await revisar(page, r)));
	expect(hallazgos).toEqual([]);
});

test("pantallas del socio", async ({ page }) => {
	await ingresar(page, "45678912", "482913");
	const hallazgos: string[] = [];
	for (const r of ["/app/inicio", "/app/progreso"]) hallazgos.push(...(await revisar(page, r)));
	expect(hallazgos).toEqual([]);
});

test("asistente de IA abierto (002)", async ({ page }) => {
	await ingresar(page, "10000001", "titan-admin-local");
	const hallazgos = await revisar(page, "/app/rutinas");
	await page.getByRole("button", { name: "Generar con IA" }).click();
	await expect(page.getByRole("heading", { name: "Borrador con IA" })).toBeVisible();
	await page.waitForTimeout(800);
	hallazgos.push(...(await auditar(page)).map((h) => `panel IA · ${h.regla}: ${h.detalle}`));
	expect(hallazgos).toEqual([]);
});

test("Tito abierto en la portada (003)", async ({ page }) => {
	await page.goto("/");
	await page.waitForLoadState("load");
	await page.getByRole("button", { name: "Abrir el asistente Tito" }).click();
	const chat = page.getByRole("dialog", { name: "Tito" });
	await chat.getByRole("button", { name: "¿Dónde quedan?" }).click();
	await chat.getByRole("button", { name: "¿Cómo me inscribo?" }).click();
	await page.waitForTimeout(600);
	const hallazgos = (await auditar(page)).map((h) => `Tito · ${h.regla}: ${h.detalle}`);
	expect(hallazgos).toEqual([]);
});
