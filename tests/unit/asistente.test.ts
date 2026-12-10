import { describe, expect, it } from "vitest";
import { RESPUESTA_SEGURA, validarRespuesta } from "../../src/worker/ia/asistente";
import { huella } from "../../src/worker/servicios/uso-asistente";

// 003 T010: validación de las respuestas de Tito (FR-008, SC-003) y huella anónima (FR-012).

describe("validarRespuesta", () => {
	it("acepta una respuesta breve en español", () => {
		const r = validarRespuesta("Sí, tenemos planes para estudiantes. Para conocer los detalles escríbenos por WhatsApp al 921 787 527 o acércate a recepción.");
		expect(r).toContain("planes para estudiantes");
	});

	it("quita Markdown y viñetas", () => {
		expect(validarRespuesta("**Hola**, en el gimnasio tenemos:\n- musculación\n- zona de cardio y peso libre para todos")).toBe(
			"Hola, en el gimnasio tenemos:\nmusculación\nzona de cardio y peso libre para todos",
		);
	});

	it.each([
		["vacía", ""],
		["no es texto", 42],
		["en inglés", "Yes, we have student plans. Please contact us on WhatsApp for more information about the gym."],
		["con precio en soles", "La mensualidad cuesta S/ 80 y la inscripción es gratis para los nuevos socios del gimnasio."],
		["con soles escritos", "El plan para estudiantes es de 50 soles al mes en el gimnasio de la avenida."],
		["con dólares", "El plan cuesta $20 al mes y lo puedes pagar en la recepción del gimnasio."],
	])("rechaza una respuesta %s", (_n, texto) => {
		expect(validarRespuesta(texto)).toBeNull();
	});

	it("rechaza más de 80 palabras", () => {
		expect(validarRespuesta(Array.from({ length: 85 }, () => "de la casa").join(" "))).toBeNull();
	});

	it("la respuesta segura deriva a WhatsApp y pasa su propia validación", () => {
		expect(RESPUESTA_SEGURA).toMatch(/WhatsApp/);
		expect(validarRespuesta(RESPUESTA_SEGURA)).toBe(RESPUESTA_SEGURA);
	});
});

describe("huella", () => {
	it("no contiene la IP, cambia con el día y con el secreto", async () => {
		const a = await huella("190.12.34.56", "2026-12-09", "sal");
		expect(a).toMatch(/^[0-9a-f]{64}$/);
		expect(a).not.toContain("190");
		expect(await huella("190.12.34.56", "2026-12-10", "sal")).not.toBe(a);
		expect(await huella("190.12.34.56", "2026-12-09", "otra")).not.toBe(a);
		expect(await huella("190.12.34.56", "2026-12-09", "sal")).toBe(a);
	});
});
