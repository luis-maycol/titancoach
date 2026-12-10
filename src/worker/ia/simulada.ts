// IA simulada para desarrollo y e2e (research.md §5): responde siempre lo mismo para los mismos
// datos, sin red ni costo. Arma respuestas válidas con los datos que recibe.

interface DatosRutina {
	tipo: "rutina";
	objetivo: string;
	nivel: "principiante" | "intermedio" | "avanzado";
	dias: { dia: number }[];
	catalogo: { id: number; zona: string }[];
}

const POR_NIVEL = { principiante: [4, 3], intermedio: [5, 4], avanzado: [6, 4] } as const;

function rutinaSimulada(d: DatosRutina) {
	const [cantidad, series] = POR_NIVEL[d.nivel];
	const fuerza = d.objetivo === "Fuerza";
	const masa = d.objetivo === "Ganar masa";
	// Ejercicios ordenados alternando zonas, para que cada día toque varias.
	const zonas = [...new Set(d.catalogo.map((e) => e.zona))];
	const porZona = zonas.map((z) => d.catalogo.filter((e) => e.zona === z));
	const alternados: { id: number }[] = [];
	for (let i = 0; alternados.length < d.catalogo.length; i++) for (const lista of porZona) if (lista[i]) alternados.push(lista[i]!);
	return {
		nombre: `${d.objetivo} · ${d.nivel} (borrador)`,
		dias: d.dias.map((x, n) => ({
			dia: x.dia,
			ejercicios: Array.from({ length: Math.min(cantidad, alternados.length) }, (_, i) => ({
				ejercicioId: alternados[(n * cantidad + i) % alternados.length]!.id,
				series,
				repeticiones: fuerza ? "5-6" : masa ? "8-10" : "12",
				descansoS: fuerza ? 150 : masa ? 90 : 60,
			})).filter((e, i, todos) => todos.findIndex((o) => o.ejercicioId === e.ejercicioId) === i),
		})),
	};
}

interface DatosResumen {
	tipo: "resumen";
	asistencias: number;
	asistenciasAnterior: number;
	horaPunta: { dia: string; hora: string } | null;
}

function resumenSimulado(d: DatosResumen) {
	const punta = d.horaPunta ? ` La franja más llena fue el ${d.horaPunta.dia.toLowerCase()} a las ${d.horaPunta.hora}.` : "";
	return (
		`En los últimos 7 días hubo ${d.asistencias} asistencias, frente a ${d.asistenciasAnterior} de la semana anterior.${punta}` +
		" Conviene reforzar la recepción en las horas más llenas y promover las horas tranquilas. (Resumen de prueba: IA simulada.)"
	);
}

export function simularRespuesta(datos: { tipo?: string }): unknown {
	if (datos.tipo === "rutina") return rutinaSimulada(datos as DatosRutina);
	if (datos.tipo === "resumen") return resumenSimulado(datos as DatosResumen);
	if (datos.tipo === "asistente") {
		// 003: respuesta fija de Tito para desarrollo y e2e (sin red ni costo).
		return "¡Hola! Soy Tito en modo de prueba. En TITÁN GYM FITNESS tenemos musculación, peso libre, cardio y planes para estudiantes. Para más detalles escríbenos por WhatsApp.";
	}
	return { error: `tipo no simulado: ${datos.tipo}` };
}
