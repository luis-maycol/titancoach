import { expect, test } from "@playwright/test";

// 003 T009, T016, T018: Tito en la portada (US1, US2, US3). En e2e la IA es la simulada.

const DIAS = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];

async function abrirTito(page: import("@playwright/test").Page) {
	await page.goto("/");
	const tito = page.getByRole("button", { name: "Abrir el asistente Tito" });
	await expect(tito).toBeVisible();
	await tito.click();
	const chat = page.getByRole("dialog", { name: "Tito" });
	await expect(chat).toBeVisible();
	return chat;
}

test("Tito saluda, avisa de la privacidad y ofrece las preguntas rápidas", async ({ page }) => {
	const chat = await abrirTito(page);
	await expect(chat).toContainText("Soy Tito");
	await expect(chat).toContainText("No escribas tu DNI");
	for (const p of ["¿Cómo me inscribo?", "¿Qué horario tienen hoy?", "¿Dónde quedan?", "¿Hay mucha gente ahora?", "¿Cómo veo mi rutina?"]) {
		await expect(chat.getByRole("button", { name: p })).toBeVisible();
	}
	await expect(chat.getByRole("textbox", { name: "Tu pregunta para Tito" })).toBeFocused();
});

test("horario y aforo salen de los mismos datos que la portada", async ({ page, request }) => {
	const chat = await abrirTito(page);
	const a = await (await request.get("/api/aforo")).json();
	await chat.getByRole("button", { name: "¿Qué horario tienen hoy?" }).click();
	await expect(chat.getByRole("log")).toContainText(`Hoy ${DIAS[a.hoy - 1]}`);
	await chat.getByRole("button", { name: "¿Hay mucha gente ahora?" }).click();
	const log = chat.getByRole("log");
	if (a.abierto) await expect(log).toContainText(/Ahora hay \d+ de \d+ personas/);
	else await expect(log).toContainText("Ahora el gimnasio está cerrado");
});

test("inscripción por WhatsApp con mensaje listo y rutina en Ingresar", async ({ page }) => {
	const chat = await abrirTito(page);
	await chat.getByRole("button", { name: "¿Cómo me inscribo?" }).click();
	const wa = chat.getByRole("link", { name: "Quiero inscribirme por WhatsApp" });
	await expect(wa).toHaveAttribute("href", /^https:\/\/wa\.me\/51921787527\?text=Hola/);
	await expect(chat.getByRole("log")).toContainText("No hay pagos en línea");
	await chat.getByRole("button", { name: "¿Cómo veo mi rutina?" }).click();
	await expect(chat.getByRole("link", { name: "Ingresar" })).toHaveAttribute("href", "/app/ingresar");
});

test("pregunta libre: responde la IA y lo indica", async ({ page }) => {
	const chat = await abrirTito(page);
	const campo = chat.getByRole("textbox", { name: "Tu pregunta para Tito" });
	await campo.fill("¿Tienen planes para estudiantes?");
	await chat.getByRole("button", { name: "Enviar" }).click();
	const log = chat.getByRole("log");
	await expect(log).toContainText("¿Tienen planes para estudiantes?");
	await expect(log).toContainText("planes para estudiantes", { timeout: 10_000 });
	await expect(log).toContainText("Respuesta con IA");
	await expect(campo).toHaveValue("");
});

test("cupo agotado: avisa y ofrece WhatsApp", async ({ page }) => {
	await page.route("**/api/asistente", (r) =>
		r.fulfill({ status: 429, contentType: "application/json", body: JSON.stringify({ error: { codigo: "cupo_agotado", mensaje: "x" } }) }),
	);
	const chat = await abrirTito(page);
	await chat.getByRole("textbox", { name: "Tu pregunta para Tito" }).fill("Hola");
	await chat.getByRole("textbox", { name: "Tu pregunta para Tito" }).press("Enter");
	await expect(chat.getByRole("log")).toContainText("Por hoy ya respondí");
	await expect(chat.getByRole("link", { name: "WhatsApp" }).last()).toHaveAttribute("href", "https://wa.me/51921787527");
});

test("Escape cierra la ventanita, devuelve el foco a Tito y conserva la conversación", async ({ page }) => {
	const chat = await abrirTito(page);
	await chat.getByRole("button", { name: "¿Dónde quedan?" }).click();
	await expect(chat.getByRole("log")).toContainText("Av. Perú 177");
	await page.keyboard.press("Escape");
	await expect(chat).toBeHidden();
	const tito = page.getByRole("button", { name: "Abrir el asistente Tito" });
	await expect(tito).toBeFocused();
	await page.keyboard.press("Enter");
	await expect(chat).toBeVisible();
	await expect(chat.getByRole("log")).toContainText("Av. Perú 177");
	await chat.getByRole("button", { name: "Cerrar el asistente" }).click();
	await expect(chat).toBeHidden();
});
