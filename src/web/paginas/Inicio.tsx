import { useCallback, useEffect, useState } from "react";
import { ETIQUETA_NIVEL, type NivelAforo } from "@shared/aforo";
import { pedir } from "../lib/api";
import { useSesion } from "../lib/sesion";

// T037: inicio del socio según el prototipo: anillo de aforo, rutina de hoy con casillas,
// avance del día y su entrenador (FR-013, FR-020, FR-021). Pensado para el celular.

interface Aforo {
	dentro: number;
	max: number;
	nivel: NivelAforo;
	abierto: boolean;
}
interface Ejercicio {
	rutinaEjercicioId: number;
	nombre: string;
	series: number;
	repeticiones: string;
	descansoS: number;
	hecho: boolean;
}
interface Avance {
	hechos: number;
	total: number;
	pct: number;
}
interface Hoy {
	fecha: string;
	rutina: { id: number; nombre: string; entrenador: string } | null;
	descanso: boolean;
	ejercicios: Ejercicio[];
	avance: Avance;
}

const COLOR: Record<NivelAforo, string> = { bajo: "#7FCB98", moderado: "#E0A030", lleno: "#E07A6A" };
const CONSEJO: Record<NivelAforo, string> = {
	bajo: "Buen momento para ir.",
	moderado: "Hay espacio, algo de espera en bancas.",
	lleno: "Mejor ve más tarde.",
};
const ARCO = 2 * Math.PI * 40;
const iniciales = (n: string) =>
	n
		.split(" ")
		.filter(Boolean)
		.slice(0, 2)
		.map((p) => p[0])
		.join("");

export function Inicio() {
	const { usuario } = useSesion();
	const [aforo, ponerAforo] = useState<Aforo | null>(null);
	const [hoy, ponerHoy] = useState<Hoy | null>(null);
	const [error, ponerError] = useState("");

	const leerAforo = useCallback(() => {
		pedir<Aforo>("/aforo").then(ponerAforo).catch(() => {});
	}, []);

	useEffect(() => {
		leerAforo();
		const t = setInterval(leerAforo, 30_000);
		pedir<Hoy>("/mi/hoy")
			.then(ponerHoy)
			.catch((e: Error) => ponerError(e.message));
		return () => clearInterval(t);
	}, [leerAforo]);

	async function alternar(e: Ejercicio) {
		if (!hoy) return;
		const hecho = !e.hecho;
		const cambiar = (h: boolean) => (x: Ejercicio) => (x.rutinaEjercicioId === e.rutinaEjercicioId ? { ...x, hecho: h } : x);
		// Se marca al instante y se corrige si el servidor dice otra cosa.
		ponerHoy({ ...hoy, ejercicios: hoy.ejercicios.map(cambiar(hecho)) });
		ponerError("");
		try {
			const r = await pedir<{ avance: Avance }>(`/mi/hoy/${e.rutinaEjercicioId}`, { metodo: "PUT", cuerpo: { hecho } });
			ponerHoy((h) => (h ? { ...h, avance: r.avance } : h));
		} catch (err) {
			ponerHoy((h) => (h ? { ...h, ejercicios: h.ejercicios.map(cambiar(!hecho)) } : h));
			ponerError(err instanceof Error ? err.message : "No se pudo guardar");
		}
	}

	const nombre = usuario?.nombre ?? "";
	const fecha = new Date().toLocaleDateString("es-PE", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Lima" });
	const color = aforo ? COLOR[aforo.nivel] : "rgba(255,255,255,.3)";
	const hechos = hoy?.ejercicios.filter((e) => e.hecho).length ?? 0;
	const total = hoy?.ejercicios.length ?? 0;

	return (
		<div className="mx-auto flex max-w-xl flex-col gap-6">
			<header className="animar-entrada flex items-start justify-between gap-4">
				<div>
					<div className="text-xs tracking-[0.22em] text-cobre uppercase">{fecha}</div>
					<h1 className="mt-1 font-titulo text-[30px] leading-tight">Hola, {nombre.split(" ")[0]}</h1>
				</div>
				<span
					aria-hidden="true"
					className="flex size-11 shrink-0 items-center justify-center rounded-full border border-cobre text-sm font-semibold text-cobre-2"
				>
					{iniciales(nombre)}
				</span>
			</header>

			<section aria-label="Aforo" className="animar-entrada flex items-center gap-5 border border-white/10 bg-carbon-2 p-5">
				<div className="relative size-24 shrink-0">
					<svg width="96" height="96" viewBox="0 0 96 96" aria-hidden="true" className="-rotate-90">
						<circle cx="48" cy="48" r="40" fill="none" stroke="rgba(255,255,255,.08)" strokeWidth="8" />
						<circle
							cx="48"
							cy="48"
							r="40"
							fill="none"
							stroke={color}
							strokeWidth="8"
							strokeLinecap="round"
							strokeDasharray={ARCO}
							strokeDashoffset={ARCO * (1 - Math.min((aforo?.dentro ?? 0) / (aforo?.max || 40), 1))}
							style={{ transition: "stroke-dashoffset 1.1s cubic-bezier(.2,.8,.2,1), stroke .5s" }}
						/>
					</svg>
					<div className="absolute inset-0 flex flex-col items-center justify-center">
						<span className="font-titular text-[34px] leading-none text-white">{aforo?.dentro ?? "–"}</span>
						<span className="text-[11px]">de {aforo?.max ?? 40}</span>
					</div>
				</div>
				<div aria-live="polite">
					<div className="flex items-center gap-2 text-xs tracking-[0.14em] uppercase">
						<span className="size-2 rounded-full" style={{ background: color }} />
						En el gym ahora
					</div>
					<div className="mt-0.5 font-titulo text-[22px]" style={{ color }}>
						{aforo ? ETIQUETA_NIVEL[aforo.nivel] : "…"}
					</div>
					<div className="text-[13px]">{aforo ? (aforo.abierto ? CONSEJO[aforo.nivel] : "El gimnasio está cerrado ahora.") : ""}</div>
				</div>
			</section>

			<section aria-labelledby="t-hoy" className="animar-entrada">
				<div className="flex items-baseline justify-between gap-3">
					<h2 id="t-hoy" className="font-titulo text-[22px]">
						Tu rutina de hoy
					</h2>
					{total > 0 && (
						<span className="text-[13px] text-cobre-2" data-testid="avance">
							{hechos} de {total}
						</span>
					)}
				</div>

				{!hoy && !error && <p className="mt-2 text-sm">Cargando tu rutina…</p>}
				{hoy && !hoy.rutina && (
					<p className="mt-3 border border-dashed border-white/15 p-5 text-sm">
						Tu entrenador aún no te asignó una rutina. Pídesela en tu próxima visita.
					</p>
				)}
				{hoy?.rutina && (
					<p className="mt-0.5 mb-2.5 text-[13px]">
						{hoy.rutina.nombre}
						{hoy.rutina.entrenador ? ` · de ${hoy.rutina.entrenador}` : ""}
					</p>
				)}
				{hoy?.rutina && hoy.descanso && (
					<p className="border border-dashed border-white/15 p-5 text-sm">
						Hoy es día de descanso. Recupérate: dormir bien y comer bien también es entrenar.
					</p>
				)}

				{total > 0 && (
					<>
						<div
							className="mb-1.5 h-1 bg-white/10"
							role="progressbar"
							aria-label="Avance del día"
							aria-valuemin={0}
							aria-valuemax={100}
							aria-valuenow={Math.round((hechos / total) * 100)}
						>
							<div className="h-1 bg-cobre transition-[width] duration-500" style={{ width: `${(hechos / total) * 100}%` }} />
						</div>
						<ul>
							{hoy!.ejercicios.map((e, i) => (
								<li key={e.rutinaEjercicioId} className="border-b border-white/10">
									<label className="relative flex min-h-14 cursor-pointer items-center gap-3.5">
										<input type="checkbox" checked={e.hecho} onChange={() => alternar(e)} className="peer absolute inset-0 z-10 size-full cursor-pointer opacity-0" />
										<span
											aria-hidden="true"
											className={`flex size-8 shrink-0 items-center justify-center border text-[13px] font-semibold transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-cobre ${
												e.hecho ? "border-cobre bg-cobre text-carbon-2" : "border-white/25 text-white"
											}`}
										>
											{e.hecho ? "✓" : i + 1}
										</span>
										<span className="min-w-0 flex-1">
											<span className={`block ${e.hecho ? "text-white/50 line-through" : "text-white"}`}>{e.nombre}</span>
											<span className="block text-[13px]">
												{e.series} × {e.repeticiones} · descanso {e.descansoS} s
											</span>
										</span>
									</label>
								</li>
							))}
						</ul>
					</>
				)}

				<div aria-live="polite">
					{total > 0 && hechos === total && (
						<p role="status" className="animar-entrada mt-3 border border-bajo-claro/50 bg-bajo-claro/10 px-3.5 py-3 text-sm text-white">
							¡Rutina completa! Registra tu peso en Mi progreso cuando puedas.
						</p>
					)}
					{error && (
						<p role="alert" className="mt-3 border border-error/60 bg-error/10 px-3.5 py-3 text-sm text-white">
							{error}
						</p>
					)}
				</div>
			</section>
		</div>
	);
}
