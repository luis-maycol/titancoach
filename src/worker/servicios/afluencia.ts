import { aMinutos, diaLocal, fechaLocal, type DiaSemana } from "@shared/horario";
import { leerConfig } from "./config";

// Promedio de personas dentro por hora para un día de la semana, últimos 30 días (FR-029).
// Con ~60 visitas al día son menos de 2 000 filas: se calcula en el Worker.

const DIA_MS = 24 * 60 * 60 * 1000;

export async function aforoPorHora(db: D1Database, dia: DiaSemana, ahora = new Date(), dias = 30) {
	const { horario } = await leerConfig(db);
	const franja = horario[`${dia}`];
	if (!franja) return { dia, franjas: [] };

	const desde = new Date(ahora.getTime() - dias * DIA_MS);
	const { results } = await db
		.prepare("SELECT entrada, salida FROM visita WHERE entrada >= ? AND entrada < ?")
		.bind(desde.toISOString(), ahora.toISOString())
		.all<{ entrada: string; salida: string | null }>();
	const visitas = results.map((v) => ({
		entrada: new Date(v.entrada).getTime(),
		salida: v.salida ? new Date(v.salida).getTime() : ahora.getTime(),
	}));

	// Fechas (locales) de ese día de la semana dentro del periodo.
	const fechas: string[] = [];
	for (let t = desde.getTime(); t < ahora.getTime(); t += DIA_MS) {
		const f = new Date(t);
		if (diaLocal(f) === dia && !fechas.includes(fechaLocal(f))) fechas.push(fechaLocal(f));
	}

	const franjas = [];
	for (let m = aMinutos(franja[0]); m < aMinutos(franja[1]); m += 60) {
		const hora = `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
		let total = 0;
		for (const fecha of fechas) {
			const ini = new Date(`${fecha}T${hora}:00-05:00`).getTime();
			const fin = ini + 60 * 60 * 1000;
			total += visitas.filter((v) => v.entrada < fin && v.salida > ini).length;
		}
		franjas.push({ hora, promedio: fechas.length ? Math.round((total / fechas.length) * 10) / 10 : 0 });
	}
	return { dia, franjas };
}
