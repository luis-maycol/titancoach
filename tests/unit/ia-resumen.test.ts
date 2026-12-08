import { describe, expect, it } from "vitest";
import { validarResumen } from "../../src/worker/ia/resumen";

// T022: el resumen debe estar en español, tener largo razonable y no inventar cifras (FR-008, SC-004).

const DATOS = { desde: "2026-12-01", hasta: "2026-12-08", asistencias: 312, asistenciasAnterior: 290, variacion: 22, aforoMax: 40, horaPunta: { promedio: 31.5, pct: 79 } };
const BUENO =
	"Entre el 1 y el 8 de diciembre de 2026 hubo 312 asistencias, 22 más que la semana anterior. La hora más llena fue el martes a las 7 p. m. Conviene reforzar la recepción en esa franja.";

describe("validarResumen", () => {
	it("acepta un texto correcto y le quita el formato Markdown", () => {
		expect(validarResumen(`**Resumen**\n- ${BUENO}`, DATOS)).toBe(`Resumen\n${BUENO}`);
	});
	it("rechaza cifras que no están en los datos", () => {
		expect(validarResumen(BUENO.replace("312", "350"), DATOS)).toBeNull();
	});
	it("acepta números pequeños (días, horas, porcentajes cortos)", () => {
		expect(validarResumen(`${BUENO} Los sábados a las 6 a. m. vino un 10 % menos.`, DATOS)).not.toBeNull();
	});
	it("rechaza otro idioma, vacío o demasiado largo", () => {
		expect(validarResumen("Last week there were 312 visits and the busiest hour was 7 pm.", DATOS)).toBeNull();
		expect(validarResumen("", DATOS)).toBeNull();
		expect(validarResumen(`${BUENO} `.repeat(10), DATOS)).toBeNull();
	});
});
