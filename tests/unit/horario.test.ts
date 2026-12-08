import { describe, expect, it } from "vitest";
import {
	HORARIO_INICIAL,
	abiertoAhora,
	diaLocal,
	fechaLocal,
	horaCierre,
} from "@shared/horario";

// Lima es UTC−5 todo el año: 21:59 de Lima = 02:59 UTC del día siguiente.
const lima = (iso: string) => new Date(`${iso}-05:00`);

describe("horario (RN06, hora de Perú)", () => {
	it("lunes 21:59 está abierto y 22:00 cerrado", () => {
		expect(abiertoAhora(lima("2026-12-07T21:59:00"), HORARIO_INICIAL)).toBe(true);
		expect(abiertoAhora(lima("2026-12-07T22:00:00"), HORARIO_INICIAL)).toBe(false);
	});

	it("lunes 16:59 cerrado y 17:00 abierto", () => {
		expect(abiertoAhora(lima("2026-12-07T16:59:00"), HORARIO_INICIAL)).toBe(false);
		expect(abiertoAhora(lima("2026-12-07T17:00:00"), HORARIO_INICIAL)).toBe(true);
	});

	it("sábado 06:00 abierto y 11:00 cerrado", () => {
		expect(abiertoAhora(lima("2026-12-12T06:00:00"), HORARIO_INICIAL)).toBe(true);
		expect(abiertoAhora(lima("2026-12-12T11:00:00"), HORARIO_INICIAL)).toBe(false);
	});

	it("domingo está cerrado todo el día", () => {
		expect(abiertoAhora(lima("2026-12-13T10:00:00"), HORARIO_INICIAL)).toBe(false);
		expect(horaCierre(lima("2026-12-13T10:00:00"), HORARIO_INICIAL)).toBeNull();
	});

	it("usa el día de Lima aunque en UTC ya sea el día siguiente", () => {
		const lunesNoche = lima("2026-12-07T21:30:00"); // martes 02:30 UTC
		expect(lunesNoche.getUTCDay()).toBe(2);
		expect(diaLocal(lunesNoche)).toBe(1);
		expect(fechaLocal(lunesNoche)).toBe("2026-12-07");
	});

	it("domingo es el día 7", () => {
		expect(diaLocal(lima("2026-12-13T08:00:00"))).toBe(7);
	});

	it("la hora de cierre del lunes es 22:00 de Lima", () => {
		const cierre = horaCierre(lima("2026-12-07T18:00:00"), HORARIO_INICIAL);
		expect(cierre?.toISOString()).toBe("2026-12-08T03:00:00.000Z");
	});
});
