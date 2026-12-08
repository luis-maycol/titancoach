import { useEffect, useState } from "react";
import { ErrorDeApi, pedir } from "../lib/api";

// 002 T027/T031: tarjeta «Resumen de la semana» en Reportes (solo admin). El texto lo escribe la IA;
// las cifras clave de al lado las calcula el sistema (research.md §8).

interface Resumen {
	texto: string;
	desde: string;
	hasta: string;
	generadoConIa: boolean;
	cifras: { asistencias: number; asistenciasAnterior: number };
	quedan: number;
}

const fecha = (iso: string) => new Date(`${iso}T12:00:00-05:00`).toLocaleDateString("es-PE", { day: "numeric", month: "short", timeZone: "America/Lima" });

export function ResumenIa() {
	const [resumen, ponerResumen] = useState<Resumen | null>(null);
	const [quedan, ponerQuedan] = useState<number | null>(null);
	const [pidiendo, ponerPidiendo] = useState(false);
	const [error, ponerError] = useState<string | null>(null);

	useEffect(() => {
		pedir<{ resumen?: { quedan: number } }>("/ia/cupo")
			.then((c) => ponerQuedan(c.resumen?.quedan ?? null))
			.catch(() => {});
	}, []);

	async function pedirResumen() {
		if (pidiendo || quedan === 0) return;
		ponerPidiendo(true);
		ponerError(null);
		try {
			const r = await pedir<Resumen>("/ia/resumen", { metodo: "POST" });
			ponerResumen(r);
			ponerQuedan(r.quedan);
		} catch (e) {
			if (e instanceof ErrorDeApi && e.codigo === "cupo_agotado") ponerQuedan(0);
			if (e instanceof ErrorDeApi && e.codigo === "ia_respuesta_invalida") ponerQuedan((q) => (q ? q - 1 : q));
			ponerError(e instanceof ErrorDeApi ? e.message : "No se pudo preparar el resumen.");
		} finally {
			ponerPidiendo(false);
		}
	}

	return (
		<section aria-labelledby="t-resumen-ia" className="border border-white/10 bg-carbon-2 px-5 py-5 md:px-6">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<div>
					<h2 id="t-resumen-ia" className="font-titulo text-[22px]">
						Resumen de la semana
					</h2>
					<p className="text-[13px] text-white/60" data-testid="cupo-resumen">
						{quedan === null ? "Últimos 7 días, contado por el asistente" : quedan === 0 ? "Llegaste al límite de hoy; vuelve mañana" : `Últimos 7 días · te quedan ${quedan} hoy`}
					</p>
				</div>
				<button type="button" onClick={pedirResumen} disabled={pidiendo || quedan === 0} className="boton h-11 px-5">
					{pidiendo ? <span className="ia-pensando">Leyendo la semana…</span> : resumen ? "Otro resumen" : "Resumen con IA"}
				</button>
			</div>
			<div aria-live="polite">
				{error && (
					<p role="alert" className="mt-4 border border-error/60 bg-error/10 px-4 py-3 text-sm text-white">
						{error}
					</p>
				)}
				{resumen && (
					<div className="animar-entrada mt-4 flex flex-wrap gap-6">
						<p className="min-w-0 flex-[3_1_320px] text-[15px] leading-relaxed whitespace-pre-line text-white" data-testid="texto-resumen">
							{resumen.texto}
						</p>
						<dl className="flex flex-[1_1_160px] flex-col gap-2 border-l border-cobre/40 pl-4 text-sm">
							<dt className="text-xs tracking-[0.14em] uppercase">Asistencias</dt>
							<dd className="font-titular text-[28px] leading-none text-white">{resumen.cifras.asistencias}</dd>
							<dt className="text-xs tracking-[0.14em] uppercase">Semana anterior</dt>
							<dd className="font-titular text-[28px] leading-none text-white">{resumen.cifras.asistenciasAnterior}</dd>
						</dl>
						<p className="w-full text-xs tracking-[0.12em] text-cobre uppercase">
							{resumen.generadoConIa ? "Generado con IA" : "Sin datos para resumir"} · {fecha(resumen.desde)} – {fecha(resumen.hasta)}
						</p>
					</div>
				)}
			</div>
		</section>
	);
}
