import { useCallback, useEffect, useState, type FormEvent } from "react";
import { BarraImc, decimal, GraficaPeso, leerDecimal, SelectorSemanas, type DatosProgreso } from "../componentes/Progreso";
import { pedir } from "../lib/api";

// T041: Mi progreso del socio según el prototipo: gráfica que se dibuja, 4/12 semanas, origen de
// cada registro, barra de IMC y registrar el peso de hoy (FR-022 a FR-025).

interface Mensaje {
	ok: boolean;
	texto: string;
}

function titular(p: DatosProgreso) {
	if (p.cambioKg === null) return "Aún no tienes mediciones";
	if (p.cambioKg < 0) return `Llevas ${decimal(-p.cambioKg)} kg menos`;
	if (p.cambioKg > 0) return `Subiste ${decimal(p.cambioKg)} kg`;
	return "Mantienes tu peso";
}

export function Progreso() {
	const [semanas, ponerSemanas] = useState<4 | 12>(12);
	const [datos, ponerDatos] = useState<DatosProgreso | null>(null);
	const [peso, ponerPeso] = useState("");
	const [mensaje, ponerMensaje] = useState<Mensaje | null>(null);
	const [enviando, ponerEnviando] = useState(false);

	const cargar = useCallback(async (s: 4 | 12) => {
		ponerDatos(await pedir<DatosProgreso>(`/mi/progreso?semanas=${s}`));
	}, []);

	useEffect(() => {
		cargar(semanas).catch((e: Error) => ponerMensaje({ ok: false, texto: e.message }));
	}, [cargar, semanas]);

	async function registrar(e: FormEvent) {
		e.preventDefault();
		const valor = leerDecimal(peso);
		if (!(valor >= 30 && valor <= 250)) {
			ponerMensaje({ ok: false, texto: "Escribe tu peso en kilos, entre 30 y 250 (por ejemplo 77,5)." });
			return;
		}
		ponerEnviando(true);
		try {
			const r = await pedir<{ imc: number }>("/mi/peso", { metodo: "POST", cuerpo: { pesoKg: valor } });
			ponerPeso("");
			ponerMensaje({ ok: true, texto: `Peso registrado: ${decimal(valor)} kg. Tu IMC es ${decimal(r.imc)}.` });
			await cargar(semanas);
		} catch (err) {
			ponerMensaje({ ok: false, texto: err instanceof Error ? err.message : "No se pudo registrar" });
		} finally {
			ponerEnviando(false);
		}
	}

	return (
		<div className="mx-auto flex max-w-xl flex-col gap-5">
			<header className="animar-entrada">
				<div className="text-xs tracking-[0.22em] text-cobre uppercase">Mi progreso</div>
				<h1 className="mt-1 font-titulo text-[28px] leading-tight">{datos ? titular(datos) : "Cargando…"}</h1>
				{datos && datos.cambioKg !== null && <p className="mt-0.5 text-[13px]">en las últimas {datos.semanas} semanas.</p>}
			</header>

			<section aria-label="Peso" className="animar-entrada border border-white/10 bg-carbon-2 px-3.5 pt-4 pb-3">
				<div className="mb-1.5 flex items-center justify-between gap-3">
					<span className="font-titular text-[34px] leading-none text-white">
						{datos?.actual != null ? decimal(datos.actual) : "–"} <span className="font-texto text-[13px] text-white/60">kg</span>
					</span>
					<SelectorSemanas valor={semanas} cambiar={ponerSemanas} />
				</div>
				{datos && <GraficaPeso mediciones={datos.mediciones} />}
			</section>

			{datos && <BarraImc imc={datos.imc} tallaM={datos.tallaM} />}

			<form onSubmit={registrar} className="flex items-end gap-2">
				<div className="flex-1">
					<label htmlFor="peso-hoy" className="etiqueta">
						Peso de hoy (kg)
					</label>
					<input
						id="peso-hoy"
						inputMode="decimal"
						autoComplete="off"
						placeholder="77,5"
						value={peso}
						onChange={(e) => ponerPeso(e.target.value.replace(/[^\d.,]/g, "").slice(0, 5))}
						className="campo h-12"
					/>
				</div>
				<button type="submit" disabled={enviando} className="boton h-12 px-5">
					{enviando ? "…" : "Registrar"}
				</button>
			</form>
			<div aria-live="polite">
				{mensaje && (
					<p
						role="status"
						className={`animar-entrada border px-3.5 py-3 text-sm text-white ${mensaje.ok ? "border-bajo-claro/50 bg-bajo-claro/10" : "border-error/60 bg-error/10"}`}
					>
						{mensaje.texto}
					</p>
				)}
			</div>

			{datos && (
				<dl className="grid grid-cols-3 border-t border-white/10 pt-3.5">
					<div>
						<dt className="text-[11px] tracking-widest uppercase">Asistencias</dt>
						<dd className="font-titular text-[28px] text-white">{datos.asistencias}</dd>
					</div>
					<div>
						<dt className="text-[11px] tracking-widest uppercase">Mediciones</dt>
						<dd className="font-titular text-[28px] text-white">{datos.mediciones.length}</dd>
					</div>
					<div>
						<dt className="text-[11px] tracking-widest uppercase">Periodo</dt>
						<dd className="font-titular text-[28px] text-white">{datos.semanas} sem</dd>
					</div>
				</dl>
			)}
		</div>
	);
}
