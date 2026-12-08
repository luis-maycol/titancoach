import { describe, expect, it } from "vitest";
import { validarBorrador } from "../../src/worker/ia/borrador";

// T012: la respuesta de la IA se valida como una rutina hecha a mano + catálogo y días (FR-002, FR-003).

const CATALOGO = [
	{ id: 1, nombre: "Press de banca plano", zona: "pecho" },
	{ id: 2, nombre: "Remo con barra", zona: "espalda" },
	{ id: 3, nombre: "Sentadilla libre", zona: "pierna" },
];
const ej = (ejercicioId: number, extra: Record<string, unknown> = {}) => ({ ejercicioId, series: 3, repeticiones: "10-12", descansoS: 90, ...extra });
const buena = () => ({
	nombre: "Masa · principiante",
	dias: [
		{ dia: 1, ejercicios: [ej(1), ej(2)] },
		{ dia: 3, ejercicios: [ej(3)] },
	],
});
const validar = (r: unknown, dias = [1, 3]) => validarBorrador(r, CATALOGO, dias, "ganar_masa", "principiante");

describe("validarBorrador", () => {
	it("acepta un borrador correcto y pone el objetivo del pedido", () => {
		const b = validar({ ...buena(), objetivo: "salud" });
		expect(b?.objetivo).toBe("ganar_masa");
		expect(b?.dias.map((d) => d.dia)).toEqual([1, 3]);
	});

	it("pone un nombre por defecto si el de la IA no sirve", () => {
		expect(validar({ ...buena(), nombre: "x" })?.nombre).toBe("Ganar masa · principiante · 2 días");
	});

	it.each([
		["un ejercicio que no está en el catálogo", { ...buena(), dias: [{ dia: 1, ejercicios: [ej(99)] }, { dia: 3, ejercicios: [ej(3)] }] }],
		["un día que no se eligió", { ...buena(), dias: [...buena().dias, { dia: 5, ejercicios: [ej(1)] }] }],
		["un día elegido sin ejercicios", { ...buena(), dias: [{ dia: 1, ejercicios: [ej(1)] }] }],
		["un ejercicio repetido en el mismo día", { ...buena(), dias: [{ dia: 1, ejercicios: [ej(1), ej(1)] }, { dia: 3, ejercicios: [ej(3)] }] }],
		["series fuera de 1–10", { ...buena(), dias: [{ dia: 1, ejercicios: [ej(1, { series: 12 })] }, { dia: 3, ejercicios: [ej(3)] }] }],
		["repeticiones con otro formato", { ...buena(), dias: [{ dia: 1, ejercicios: [ej(1, { repeticiones: "al fallo" })] }, { dia: 3, ejercicios: [ej(3)] }] }],
		["descanso fuera de 15–300", { ...buena(), dias: [{ dia: 1, ejercicios: [ej(1, { descansoS: 600 })] }, { dia: 3, ejercicios: [ej(3)] }] }],
		["más de 20 ejercicios en un día", { ...buena(), dias: [{ dia: 1, ejercicios: Array.from({ length: 21 }, () => ej(1)) }, { dia: 3, ejercicios: [ej(3)] }] }],
		["texto en lugar de JSON", "Aquí tienes tu rutina: ..."],
		["nada", null],
	])("rechaza %s", (_, respuesta) => {
		expect(validar(respuesta)).toBeNull();
	});
});
