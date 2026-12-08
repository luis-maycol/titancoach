// RN06 y RNF10: horario del gimnasio en hora de Perú.
// Perú usa UTC−5 todo el año (sin horario de verano), así que el desfase es fijo: no hace
// falta Intl para convertir y el resultado es el mismo en el Worker y en el navegador.
const DESFASE_LIMA_MS = -5 * 60 * 60 * 1000;

/** Día de la semana: 1 = lunes … 7 = domingo. */
export type DiaSemana = 1 | 2 | 3 | 4 | 5 | 6 | 7;
/** Franja de atención ["HH:MM", "HH:MM"] o null si ese día no abre. */
export type Franja = readonly [string, string] | null;
export type Horario = Readonly<Record<`${DiaSemana}`, Franja>>;

export const HORARIO_INICIAL: Horario = {
	"1": ["17:00", "22:00"],
	"2": ["17:00", "22:00"],
	"3": ["17:00", "22:00"],
	"4": ["17:00", "22:00"],
	"5": ["17:00", "22:00"],
	"6": ["06:00", "11:00"],
	"7": null,
};

export const NOMBRE_DIA: Record<DiaSemana, string> = {
	1: "Lunes",
	2: "Martes",
	3: "Miércoles",
	4: "Jueves",
	5: "Viernes",
	6: "Sábado",
	7: "Domingo",
};

/** La misma fecha corrida a la hora de Lima: sus getters UTC dan la hora local. */
function aLima(fecha: Date): Date {
	return new Date(fecha.getTime() + DESFASE_LIMA_MS);
}

export function diaLocal(fecha: Date): DiaSemana {
	const d = aLima(fecha).getUTCDay();
	return (d === 0 ? 7 : d) as DiaSemana;
}

/** Fecha local de Lima en formato YYYY-MM-DD. */
export function fechaLocal(fecha: Date): string {
	return aLima(fecha).toISOString().slice(0, 10);
}

/** Minutos desde la medianoche de Lima. */
export function minutosLocal(fecha: Date): number {
	const l = aLima(fecha);
	return l.getUTCHours() * 60 + l.getUTCMinutes();
}

export function aMinutos(hhmm: string): number {
	const [h, m] = hhmm.split(":").map(Number);
	return (h ?? 0) * 60 + (m ?? 0);
}

export function franjaDelDia(fecha: Date, horario: Horario): Franja {
	return horario[`${diaLocal(fecha)}`] ?? null;
}

/** Abierto en [apertura, cierre): a la hora exacta de cierre ya está cerrado. */
export function abiertoAhora(fecha: Date, horario: Horario): boolean {
	const franja = franjaDelDia(fecha, horario);
	if (!franja) return false;
	const ahora = minutosLocal(fecha);
	return ahora >= aMinutos(franja[0]) && ahora < aMinutos(franja[1]);
}

/** Instante (UTC) de la hora de cierre del día local de `fecha`, o null si ese día no abre. */
export function horaCierre(fecha: Date, horario: Horario): Date | null {
	const franja = franjaDelDia(fecha, horario);
	if (!franja) return null;
	return new Date(`${fechaLocal(fecha)}T${franja[1]}:00-05:00`);
}
