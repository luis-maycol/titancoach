import { describe, expect, it } from "vitest";
import { nivelAforo } from "@shared/aforo";

// RN01: bajo < 50 %, moderado 50–79 %, lleno ≥ 80 %.
describe("nivelAforo", () => {
	it.each([
		[19, 40, 48, "bajo"],
		[20, 40, 50, "moderado"],
		[31, 40, 78, "moderado"],
		[32, 40, 80, "lleno"],
		[40, 40, 100, "lleno"],
		[0, 40, 0, "bajo"],
	] as const)("%i de %i → %i %% %s", (dentro, max, pct, nivel) => {
		expect(nivelAforo(dentro, max)).toEqual({ pct, nivel });
	});

	it("sobre el máximo se muestra como 100 % y lleno", () => {
		expect(nivelAforo(45, 40)).toEqual({ pct: 100, nivel: "lleno" });
	});

	it("con máximo 0 no hay cupo: lleno", () => {
		expect(nivelAforo(0, 0)).toEqual({ pct: 100, nivel: "lleno" });
	});
});
