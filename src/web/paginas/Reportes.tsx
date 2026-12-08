import { useEffect, useMemo, useRef, useState } from "react";
import { ETIQUETA_NIVEL, type NivelAforo } from "@shared/aforo";
import { NOMBRE_DIA, type DiaSemana } from "@shared/horario";
import { ResumenIa } from "../componentes/ResumenIa";
import { pedir } from "../lib/api";

// T044: reporte de afluencia según el prototipo de Claude Design: periodo 7/30/90, cifras que
// cuentan hacia arriba, mapa de calor día × hora que se puede tocar, barras por día, lectura del
// periodo y exportar a CSV (FR-026, FR-027).

interface Celda {
	dia: DiaSemana;
	hora: string;
	promedio: number;
	pct: number;
	nivel: NivelAforo;
}
interface Reporte {
	dias: 7 | 30 | 90;
	desde: string;
	hasta: string;
	aforoMax: number;
	asistencias: number;
	asistenciasAnterior: number;
	sociosDistintos: number;
	promedioDia: number;
	horaPunta: Celda | null;
	mapa: Celda[];
	porDia: { dia: DiaSemana; asistencias: number }[];
}
interface Aforo {
	dentro: number;
	max: number;
	nivel: NivelAforo;
}

const COLOR: Record<NivelAforo, string> = { bajo: "#7FCB98", moderado: "#E0A030", lleno: "#E07A6A" };
const CORTO: Record<DiaSemana, string> = { 1: "Lun", 2: "Mar", 3: "Mié", 4: "Jue", 5: "Vie", 6: "Sáb", 7: "Dom" };
const decimal = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1).replace(".", ","));
const miles = (n: number) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
/** "18:00" → "6 p. m." */
function hora12(h: string) {
	const n = Number(h.slice(0, 2));
	return `${n % 12 || 12} ${n < 12 ? "a. m." : "p. m."}`;
}
const sinMovimiento = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Avance 0→1 en 1,3 s cada vez que cambia `clave` (las cifras cuentan hacia arriba). */
function useAvance(clave: unknown) {
	const [k, ponerK] = useState(0);
	const raf = useRef(0);
	useEffect(() => {
		if (sinMovimiento()) {
			ponerK(1);
			return;
		}
		const t0 = performance.now();
		const paso = (t: number) => {
			const p = Math.min((t - t0) / 1300, 1);
			ponerK(1 - (1 - p) ** 3);
			if (p < 1) raf.current = requestAnimationFrame(paso);
		};
		ponerK(0);
		raf.current = requestAnimationFrame(paso);
		return () => cancelAnimationFrame(raf.current);
	}, [clave]);
	return k;
}

function comparacion(r: Reporte) {
	if (r.asistenciasAnterior === 0) return r.asistencias ? "sin datos del periodo anterior" : "aún no hay ingresos";
	const cambio = Math.round(((r.asistencias - r.asistenciasAnterior) / r.asistenciasAnterior) * 100);
	if (cambio === 0) return "igual que el periodo anterior";
	return `${cambio > 0 ? "+" : "−"}${Math.abs(cambio)} % frente al periodo anterior`;
}

function lectura(r: Reporte) {
	const abiertas = r.mapa;
	if (r.asistencias === 0) {
		return { frase: "Todavía no hay ingresos en este periodo.", consejo: "El reporte se llena solo con cada entrada y salida que marca recepción." };
	}
	if (!r.horaPunta || abiertas.length === 0) {
		return {
			frase: "Hubo ingresos, pero ninguno dentro del horario de atención.",
			consejo: "Revisa el horario en Configuración: las entradas fuera de horario no cuentan en el mapa.",
		};
	}
	const p = r.horaPunta;
	const tranquila = abiertas.reduce((a, c) => (c.promedio < a.promedio ? c : a));
	const frase = `“${NOMBRE_DIA[p.dia]} a las ${hora12(p.hora)} hay ${decimal(p.promedio)} personas en promedio: el ${p.pct} % del aforo.”`;
	const consejo =
		p.nivel === "lleno"
			? "Conviene tener a dos entrenadores en sala en esa franja."
			: p.nivel === "moderado"
				? "Hay movimiento en esa franja: que el entrenador esté en sala y atento a las bancas."
				: "Incluso en la hora punta hay espacio de sobra.";
	return { frase, consejo: `${consejo} La hora más tranquila es el ${NOMBRE_DIA[tranquila.dia].toLowerCase()} a las ${hora12(tranquila.hora)}.` };
}

export function Reportes() {
	const [dias, ponerDias] = useState<7 | 30 | 90>(30);
	const [reporte, ponerReporte] = useState<Reporte | null>(null);
	const [error, ponerError] = useState("");
	const [aforo, ponerAforo] = useState<Aforo | null>(null);
	const [sel, ponerSel] = useState<Celda | null>(null);
	// La casilla que tocó la persona se mantiene al cambiar de periodo (aunque toque mientras carga).
	const tocada = useRef<{ dia: number; hora: string } | null>(null);
	const k = useAvance(reporte);

	useEffect(() => {
		let vigente = true;
		ponerError("");
		pedir<Reporte>(`/reportes/afluencia?dias=${dias}`)
			.then((r) => {
				if (!vigente) return;
				ponerReporte(r);
				const previa = tocada.current && r.mapa.find((c) => c.dia === tocada.current?.dia && c.hora === tocada.current?.hora);
				ponerSel(previa || (r.horaPunta ?? r.mapa[0] ?? null));
			})
			.catch((e: Error) => vigente && ponerError(e.message));
		return () => {
			vigente = false;
		};
	}, [dias]);

	useEffect(() => {
		const leer = () => pedir<Aforo>("/aforo").then(ponerAforo).catch(() => {});
		leer();
		const t = setInterval(leer, 20_000);
		return () => clearInterval(t);
	}, []);

	const { horas, filas, escala } = useMemo(() => {
		const mapa = reporte?.mapa ?? [];
		const horas = [...new Set(mapa.map((c) => c.hora))].sort();
		const diasConHorario = [...new Set(mapa.map((c) => c.dia))].sort();
		const escala = Math.max(1, ...mapa.map((c) => c.promedio));
		return {
			horas,
			escala,
			filas: diasConHorario.map((dia) => ({ dia, celdas: horas.map((h) => mapa.find((c) => c.dia === dia && c.hora === h) ?? null) })),
		};
	}, [reporte]);

	const barras = (reporte?.porDia ?? []).filter((d) => d.asistencias > 0 || filas.some((f) => f.dia === d.dia));
	const maxBarra = Math.max(1, ...barras.map((b) => b.asistencias));
	const mejorDia = barras.reduce<(typeof barras)[number] | null>((a, b) => (b.asistencias > (a?.asistencias ?? 0) ? b : a), null);
	const texto = reporte ? lectura(reporte) : null;

	return (
		<div className="flex flex-col gap-9">
			<header className="flex flex-wrap items-end justify-between gap-5">
				<div>
					<div className="flex items-center gap-3 text-xs tracking-[0.26em] text-cobre uppercase">
						<span className="h-px w-8 bg-cobre" />
						Reportes
					</div>
					<h1 className="mt-2.5 font-titulo text-[32px] leading-tight md:text-[40px]">Afluencia de los últimos {dias} días</h1>
				</div>
				<div className="flex flex-wrap items-center gap-3">
					<div role="group" aria-label="Periodo" className="flex border border-white/20">
						{([7, 30, 90] as const).map((d) => (
							<button
								key={d}
								type="button"
								aria-pressed={dias === d}
								onClick={() => ponerDias(d)}
								className={`h-11 px-4 text-[13px] font-semibold ${dias === d ? "bg-cobre text-carbon-2" : "text-white/70 hover:text-white"}`}
							>
								{d} días
							</button>
						))}
					</div>
					<a href={`/api/reportes/afluencia.csv?dias=${dias}`} download className="boton h-11 px-5 no-underline">
						Exportar CSV
					</a>
				</div>
			</header>

			<div className="flex flex-wrap items-center gap-3.5 border border-white/10 bg-carbon-2 px-5 py-3.5">
				<span className="size-2.5 rounded-full" style={{ background: aforo ? COLOR[aforo.nivel] : "rgba(255,255,255,.3)" }} />
				<span aria-live="polite">
					Ahora mismo hay <strong className="text-[17px] text-white">{aforo?.dentro ?? "–"}</strong> de {aforo?.max ?? 40} personas dentro
					{aforo && (
						<>
							{" · "}
							<span style={{ color: COLOR[aforo.nivel] }}>{ETIQUETA_NIVEL[aforo.nivel]}</span>
						</>
					)}
				</span>
				<span className="ml-auto text-[13px] text-white/50">Se actualiza con cada entrada y salida por DNI</span>
			</div>

			<ResumenIa />

			{error && (
				<p role="alert" className="border border-error/60 bg-error/10 px-4 py-3 text-sm text-white">
					{error}
				</p>
			)}

			{reporte && (
				<>
					<section aria-label="Resumen" className="grid grid-cols-2 border-y border-white/10 md:grid-cols-4">
						{[
							{ etiqueta: "Asistencias", valor: miles(reporte.asistencias * k), nota: comparacion(reporte), id: "asistencias" },
							{ etiqueta: "Socios que vinieron", valor: miles(reporte.sociosDistintos * k), nota: "al menos una vez", id: "socios" },
							{ etiqueta: "Promedio por día", valor: decimal(Math.round(reporte.promedioDia * k * 10) / 10), nota: "ingresos por día de atención", id: "promedio" },
							{
								etiqueta: "Hora punta",
								valor: reporte.horaPunta ? `${CORTO[reporte.horaPunta.dia]} ${hora12(reporte.horaPunta.hora)}` : "–",
								nota: "mayor concentración",
								id: "punta",
							},
						].map((c) => (
							<div key={c.id} className="border-white/5 py-5 pr-4 odd:border-r odd:pl-0 even:pl-4 md:mr-6 md:border-r md:py-6 md:pr-6 md:even:pl-0 md:last:border-r-0">
								<div className="text-xs tracking-[0.14em] uppercase">{c.etiqueta}</div>
								<div className="mt-2 font-titular text-[34px] leading-none text-white md:text-[54px]" data-testid={`kpi-${c.id}`}>
									{c.valor}
								</div>
								<div className="mt-1 text-[13px] text-white/55">{c.nota}</div>
							</div>
						))}
					</section>

					<section aria-labelledby="t-mapa" className="flex flex-col gap-4">
						<div className="flex flex-wrap items-baseline justify-between gap-3">
							<div>
								<h2 id="t-mapa" className="font-titulo text-[26px]">
									¿A qué hora se llena el gimnasio?
								</h2>
								<p className="mt-1 text-sm">Promedio de personas dentro, por día y hora. Toca una casilla para ver el detalle.</p>
							</div>
							<div className="flex items-center gap-2 text-xs" aria-hidden="true">
								0
								<span className="h-2 w-36" style={{ background: "linear-gradient(90deg, rgba(196,143,70,.1), #C48F46)" }} />
								{decimal(escala)} personas
							</div>
						</div>
						<div className="overflow-x-auto">
							<div className="grid min-w-[560px] gap-1" style={{ gridTemplateColumns: `48px repeat(${horas.length}, minmax(0, 1fr))` }}>
								<span />
								{horas.map((h) => (
									<span key={h} className="pb-1 text-center text-xs">
										{hora12(h)}
									</span>
								))}
								{filas.map((f) => (
									<div key={f.dia} className="contents">
										<span className="flex items-center text-[13px] text-white">{CORTO[f.dia]}</span>
										{f.celdas.map((c, i) => {
											if (!c) {
												return (
													<span key={i} aria-label={`${NOMBRE_DIA[f.dia]} ${hora12(horas[i]!)}: cerrado`} className="flex h-11 items-center justify-center bg-white/[.03] text-white/25">
														·
													</span>
												);
											}
											const intensidad = (0.1 + (0.9 * c.promedio) / escala) * k;
											const elegida = sel?.dia === c.dia && sel.hora === c.hora;
											return (
												<button
													key={i}
													type="button"
													onClick={() => {
														tocada.current = { dia: c.dia, hora: c.hora };
														ponerSel(c);
													}}
													aria-pressed={elegida}
													aria-label={`${NOMBRE_DIA[c.dia]} ${hora12(c.hora)}: ${decimal(c.promedio)} personas en promedio`}
													className={`celda-mapa h-11 text-[13px] font-semibold ${elegida ? "outline-2 -outline-offset-2 outline-white" : ""}`}
													style={{
														backgroundColor: `rgba(196,143,70,${intensidad.toFixed(2)})`,
														color: intensidad > 0.6 ? "#1C1F21" : "#fff",
													}}
												>
													{decimal(c.promedio)}
												</button>
											);
										})}
									</div>
								))}
							</div>
						</div>
						<p aria-live="polite" data-testid="detalle-celda" className="border border-cobre/35 bg-carbon-2 px-4 py-3.5 text-white">
							{sel
								? `${NOMBRE_DIA[sel.dia]}, ${hora12(sel.hora)}: ${decimal(sel.promedio)} personas en promedio (${sel.pct} % del aforo) · ${ETIQUETA_NIVEL[sel.nivel]}`
								: "No hay horas de atención configuradas."}
						</p>
					</section>

					<div className="flex flex-wrap gap-7">
						<section aria-labelledby="t-dias" className="min-w-0 flex-[3_1_420px] border border-white/10 bg-carbon-3 p-6 md:p-7">
							<h2 id="t-dias" className="font-titulo text-2xl">
								Asistencias por día
							</h2>
							<p className="mt-1 mb-6 text-sm">Ingresos registrados en el periodo, según el día de la semana.</p>
							<div className="flex h-56 items-end gap-3 border-b border-white/15 md:gap-4">
								{barras.map((b) => (
									<div key={b.dia} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
										<span className="text-[13px] text-white">{miles(b.asistencias * k)}</span>
										<div
											className="w-full max-w-16 transition-[height] duration-1000"
											style={{
												height: `${(b.asistencias / maxBarra) * 88 * (k > 0 ? 1 : 0)}%`,
												background: b === mejorDia ? "#D9A863" : "rgba(196,143,70,.55)",
											}}
										/>
									</div>
								))}
							</div>
							<div className="flex gap-3 pt-2.5 md:gap-4">
								{barras.map((b) => (
									<span key={b.dia} className="flex-1 text-center text-[13px]">
										{CORTO[b.dia]}
									</span>
								))}
							</div>
						</section>

						<section aria-labelledby="t-lectura" className="min-w-0 flex-[2_1_300px] pt-2 md:pt-7">
							<div className="flex items-center gap-3 text-xs tracking-[0.26em] text-cobre uppercase">
								<span className="h-px w-8 bg-cobre" />
								Lectura del periodo
							</div>
							<h2 id="t-lectura" className="mt-3 mb-3.5 font-titulo text-[24px] leading-snug italic md:text-[28px]">
								{texto?.frase}
							</h2>
							<p className="mb-4">{texto?.consejo}</p>
							<dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-2 text-sm">
								<dt>Hora punta</dt>
								<dd className="text-white">{reporte.horaPunta ? `${NOMBRE_DIA[reporte.horaPunta.dia]}, ${hora12(reporte.horaPunta.hora)}` : "Sin datos"}</dd>
								<dt>Día con más ingresos</dt>
								<dd className="text-white">{mejorDia ? NOMBRE_DIA[mejorDia.dia] : "Sin datos"}</dd>
								<dt>Periodo</dt>
								<dd className="text-white">
									{reporte.desde} a {reporte.hasta}
								</dd>
							</dl>
						</section>
					</div>
				</>
			)}
		</div>
	);
}
