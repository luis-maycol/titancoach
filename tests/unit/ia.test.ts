import { describe, expect, it } from "vitest";
import { depurarNota, NOTA_MAX } from "@shared/ia";
import { conEspera } from "../../src/worker/ia/cliente";
import { ErrorApi } from "../../src/worker/middleware/errores";

// T006: depuración de la nota (FR-011) y tiempo máximo de la IA.

describe("depurarNota", () => {
	it("quita DNI, celulares y correos", () => {
		const n = depurarNota("Ana 45678912 cel 987 654 321, escribe a ana.q@correo.pe; sin saltos");
		expect(n).not.toMatch(/45678912|987|654|321|correo/);
		expect(n).toContain("sin saltos");
	});
	it("quita números con guiones y deja números cortos", () => {
		expect(depurarNota("dni 4567-8912, 3 series de 12")).toBe("dni , 3 series de 12");
	});
	it("no toca números de más de 9 dígitos ni de menos de 8", () => {
		expect(depurarNota("1234567 y 1234567890")).toBe("1234567 y 1234567890");
	});
	it("recorta a NOTA_MAX y tolera vacío", () => {
		expect(depurarNota("a".repeat(300))).toHaveLength(NOTA_MAX);
		expect(depurarNota(undefined)).toBe("");
		expect(depurarNota("   ")).toBe("");
	});
});

describe("conEspera", () => {
	it("devuelve el resultado si llega a tiempo", async () => {
		await expect(conEspera(Promise.resolve(5), 50)).resolves.toBe(5);
	});
	it("da ia_no_disponible si pasa el tiempo", async () => {
		const lenta = new Promise((r) => setTimeout(r, 200));
		const e = await conEspera(lenta, 10).catch((x) => x);
		expect(e).toBeInstanceOf(ErrorApi);
		expect((e as ErrorApi).status).toBe(503);
		expect((e as ErrorApi).codigo).toBe("ia_no_disponible");
	});
	it("convierte el error del servicio en ia_no_disponible", async () => {
		const e = await conEspera(Promise.reject(new Error("3040 capacidad")), 50).catch((x) => x);
		expect((e as ErrorApi).codigo).toBe("ia_no_disponible");
	});
});
