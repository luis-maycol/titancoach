import { describe, expect, it } from "vitest";
import { categoriaImc, imc } from "@shared/imc";

describe("IMC (RN05)", () => {
	it("77,2 kg y 1,72 m → 26,1 sobrepeso", () => {
		expect(imc(77.2, 1.72)).toBe(26.1);
		expect(categoriaImc(26.1)).toBe("sobrepeso");
	});

	it.each([
		[18.4, "bajo"],
		[18.5, "normal"],
		[24.9, "normal"],
		[25, "sobrepeso"],
		[29.9, "sobrepeso"],
		[30, "obesidad"],
	] as const)("%f → %s", (valor, categoria) => {
		expect(categoriaImc(valor)).toBe(categoria);
	});
});
