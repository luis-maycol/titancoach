import { useEffect, useState } from "react";
import type { DiaSemana } from "@shared/horario";
import { NOTA_MAX, type Nivel } from "@shared/ia";
import { ErrorDeApi, pedir } from "../lib/api";

// 002 T019/T031: panel «Generar con IA» del editor de Rutinas. Pide un borrador al servidor y se lo
// entrega al editor sin guardarlo (FR-004). Si el editor tiene cambios, pide confirmar (FR-005).

type Objetivo = "bajar_peso" | "ganar_masa" | "tonificar" | "fuerza" | "salud";

export interface BorradorIa {
	nombre: string;
	objetivo: Objetivo;
	dias: { dia: DiaSemana; ejercicios: { ejercicioId: number; series: number; repeticiones: string; descansoS: number }[] }[];
}

const OBJETIVOS: [Objetivo, string][] = [
	["bajar_peso", "Bajar de peso"],
	["ganar_masa", "Ganar masa"],
	["tonificar", "Tonificar"],
	["fuerza", "Fuerza"],
	["salud", "Salud"],
];
const NIVELES: [Nivel, string][] = [
	["principiante", "Principiante"],
	["intermedio", "Intermedio"],
	["avanzado", "Avanzado"],
];
const DIAS: DiaSemana[] = [1, 2, 3, 4, 5, 6, 7];
const CORTO: Record<DiaSemana, string> = { 1: "LUN", 2: "MAR", 3: "MIÉ", 4: "JUE", 5: "VIE", 6: "SÁB", 7: "DOM" };
const LARGO: Record<DiaSemana, string> = { 1: "Lunes", 2: "Martes", 3: "Miércoles", 4: "Jueves", 5: "Viernes", 6: "Sábado", 7: "Domingo" };

interface Props {
	/** El editor tiene ejercicios o una rutina abierta: el borrador los reemplazaría. */
	hayCambios: boolean;
	alRecibir: (b: BorradorIa) => void;
}

export function AsistenteRutina({ hayCambios, alRecibir }: Props) {
	const [abierto, ponerAbierto] = useState(false);
	const [objetivo, ponerObjetivo] = useState<Objetivo>("ganar_masa");
	const [dias, ponerDias] = useState<DiaSemana[]>([1, 3, 5]);
	const [nivel, ponerNivel] = useState<Nivel>("principiante");
	const [nota, ponerNota] = useState("");
	const [quedan, ponerQuedan] = useState<number | null>(null);
	const [confirmar, ponerConfirmar] = useState(false);
	const [pidiendo, ponerPidiendo] = useState(false);
	const [error, ponerError] = useState<string | null>(null);

	useEffect(() => {
		if (!abierto) return;
		pedir<{ rutina: { quedan: number } }>("/ia/cupo")
			.then((c) => ponerQuedan(c.rutina.quedan))
			.catch(() => {});
	}, [abierto]);

	const alternarDia = (d: DiaSemana) =>
		ponerDias((actual) => (actual.includes(d) ? actual.filter((x) => x !== d) : actual.length >= 6 ? actual : [...actual, d].sort()));

	async function generar() {
		if (pidiendo || dias.length === 0 || quedan === 0) return;
		if (hayCambios && !confirmar) {
			ponerConfirmar(true);
			return;
		}
		ponerConfirmar(false);
		ponerPidiendo(true);
		ponerError(null);
		try {
			const r = await pedir<{ borrador: BorradorIa; quedan: number }>("/ia/rutina", {
				metodo: "POST",
				cuerpo: { objetivo, dias, nivel, ...(nota.trim() ? { nota: nota.trim() } : {}) },
			});
			ponerQuedan(r.quedan);
			alRecibir(r.borrador);
			ponerAbierto(false);
		} catch (e) {
			if (e instanceof ErrorDeApi && e.codigo === "cupo_agotado") ponerQuedan(0);
			if (e instanceof ErrorDeApi && e.codigo === "ia_respuesta_invalida") ponerQuedan((q) => (q ? q - 1 : q));
			ponerError(e instanceof ErrorDeApi ? e.message : "No se pudo generar el borrador. Inténtalo de nuevo.");
		} finally {
			ponerPidiendo(false);
		}
	}

	if (!abierto) {
		return (
			<button type="button" onClick={() => ponerAbierto(true)} className="min-h-11 border border-cobre/70 px-4 text-xs font-semibold tracking-[0.12em] text-cobre-2 uppercase hover:bg-cobre hover:text-carbon-2">
				Generar con IA
			</button>
		);
	}

	return (
		<section aria-labelledby="t-asistente" className="animar-entrada w-full border border-cobre/50 bg-carbon-3 p-5 md:p-6">
			<div className="flex flex-wrap items-baseline justify-between gap-2">
				<h2 id="t-asistente" className="font-titulo text-[22px]">
					Borrador con IA
				</h2>
				<span className="text-[13px] text-white/70" data-testid="cupo-rutina">
					{quedan === null ? "" : quedan === 0 ? "Llegaste al límite de hoy; vuelve mañana" : `Te quedan ${quedan} hoy`}
				</span>
			</div>
			<p className="mt-1 text-sm">Propone una rutina con los ejercicios del gimnasio. Tú la revisas antes de guardarla.</p>

			<div className="mt-4 flex flex-col gap-4">
				<div className="flex flex-wrap items-center gap-3 text-sm">
					<label htmlFor="ia-objetivo">Objetivo</label>
					<select id="ia-objetivo" value={objetivo} onChange={(e) => ponerObjetivo(e.target.value as Objetivo)} className="h-11 border border-white/20 bg-carbon-2 px-3 text-white">
						{OBJETIVOS.map(([v, t]) => (
							<option key={v} value={v}>
								{t}
							</option>
						))}
					</select>
				</div>
				<div>
					<div id="ia-dias" className="mb-2 text-sm">
						Días que entrena <span className="text-white/55">(hasta 6)</span>
					</div>
					<div role="group" aria-labelledby="ia-dias" className="flex flex-wrap gap-1.5">
						{DIAS.map((d) => (
							<button key={d} type="button" aria-label={LARGO[d]} aria-pressed={dias.includes(d)} onClick={() => alternarDia(d)} className={`chip ${dias.includes(d) ? "chip-on" : ""}`}>
								{CORTO[d]}
							</button>
						))}
					</div>
				</div>
				<div>
					<div id="ia-nivel" className="mb-2 text-sm">
						Nivel
					</div>
					<div role="group" aria-labelledby="ia-nivel" className="flex flex-wrap gap-1.5">
						{NIVELES.map(([v, t]) => (
							<button key={v} type="button" aria-pressed={nivel === v} onClick={() => ponerNivel(v)} className={`chip ${nivel === v ? "chip-on" : ""}`}>
								{t}
							</button>
						))}
					</div>
				</div>
				<div>
					<label htmlFor="ia-nota" className="mb-2 block text-sm">
						Nota para el asistente <span className="text-white/55">(opcional)</span>
					</label>
					<textarea
						id="ia-nota"
						value={nota}
						maxLength={NOTA_MAX}
						rows={2}
						onChange={(e) => ponerNota(e.target.value)}
						placeholder="Por ejemplo: sin saltos, molestia en la rodilla"
						aria-describedby="ia-nota-aviso"
						className="w-full border border-white/20 bg-carbon-2 px-3 py-2 text-white"
					/>
					<p id="ia-nota-aviso" className="mt-1 text-[13px] text-white/60">
						No escribas nombres, DNI ni datos de salud del socio. {nota.length}/{NOTA_MAX}
					</p>
				</div>
			</div>

			<div aria-live="polite">
				{confirmar && (
					<div role="alert" className="animar-entrada mt-4 border border-moderado/60 bg-moderado/10 px-4 py-3.5 text-sm text-white">
						El borrador reemplazará lo que tienes en el editor (sin tocar las rutinas guardadas).
						<div className="mt-3 flex gap-2">
							<button type="button" onClick={generar} className="boton h-11 flex-1">
								Sí, reemplazar
							</button>
							<button type="button" onClick={() => ponerConfirmar(false)} className="boton boton-linea h-11 flex-1">
								Cancelar
							</button>
						</div>
					</div>
				)}
				{error && (
					<p role="alert" className="mt-4 border border-error/60 bg-error/10 px-4 py-3 text-sm text-white">
						{error}
					</p>
				)}
			</div>

			{!confirmar && (
				<div className="mt-5 flex gap-2">
					<button type="button" onClick={generar} disabled={pidiendo || dias.length === 0 || quedan === 0} className="boton h-11 flex-1">
						{pidiendo ? <span className="ia-pensando">Armando el borrador…</span> : "Generar borrador"}
					</button>
					<button type="button" onClick={() => ponerAbierto(false)} className="boton boton-linea h-11 px-5">
						Cerrar
					</button>
				</div>
			)}
		</section>
	);
}
