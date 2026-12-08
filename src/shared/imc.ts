// RN05: índice de masa corporal y categoría de la OMS.
export type CategoriaImc = "bajo" | "normal" | "sobrepeso" | "obesidad";

/** peso / talla², redondeado a 1 decimal. */
export function imc(pesoKg: number, tallaM: number): number {
	return Math.round((pesoKg / (tallaM * tallaM)) * 10) / 10;
}

export function categoriaImc(valor: number): CategoriaImc {
	if (valor < 18.5) return "bajo";
	if (valor < 25) return "normal";
	if (valor < 30) return "sobrepeso";
	return "obesidad";
}

export const ETIQUETA_IMC: Record<CategoriaImc, string> = {
	bajo: "Bajo peso",
	normal: "Normal",
	sobrepeso: "Sobrepeso",
	obesidad: "Obesidad",
};
