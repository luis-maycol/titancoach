import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router";
import { categoriaImc, ETIQUETA_IMC, imc } from "@shared/imc";
import { BarraImc, decimal, GraficaPeso, leerDecimal, SelectorSemanas, type DatosProgreso } from "../componentes/Progreso";
import { pedir } from "../lib/api";

// T041a: ficha del socio para el entrenador: medición completa con el IMC calculado al escribir
// y la gráfica del socio (FR-022, FR-023, FR-025).

interface Ficha extends DatosProgreso {
	socio: { id: number; nombre: string; dni: string };
}
interface Mensaje {
	ok: boolean;
	texto: string;
}

const CAMPOS = [
	{ id: "pesoKg", texto: "Peso (kg)", ejemplo: "77,2", requerido: true },
	{ id: "tallaM", texto: "Talla (m)", ejemplo: "1,72", requerido: true },
	{ id: "cinturaCm", texto: "Cintura (cm)", ejemplo: "88", requerido: false },
	{ id: "pechoCm", texto: "Pecho (cm)", ejemplo: "100", requerido: false },
	{ id: "brazoCm", texto: "Brazo (cm)", ejemplo: "34", requerido: false },
	{ id: "grasaPct", texto: "Grasa (%)", ejemplo: "22", requerido: false },
] as const;
type Campo = (typeof CAMPOS)[number]["id"];
const vacio = (): Record<Campo, string> => ({ pesoKg: "", tallaM: "", cinturaCm: "", pechoCm: "", brazoCm: "", grasaPct: "" });

export function FichaSocio() {
	const { id } = useParams();
	const [semanas, ponerSemanas] = useState<4 | 12>(12);
	const [ficha, ponerFicha] = useState<Ficha | null>(null);
	const [valores, ponerValores] = useState(vacio);
	const [mensaje, ponerMensaje] = useState<Mensaje | null>(null);
	const [enviando, ponerEnviando] = useState(false);

	const cargar = useCallback(
		async (s: 4 | 12) => {
			const f = await pedir<Ficha>(`/socios/${id}/progreso?semanas=${s}`);
			ponerFicha(f);
			// La talla casi no cambia: se propone la última.
			ponerValores((v) => (v.tallaM || !f.tallaM ? v : { ...v, tallaM: decimal(f.tallaM, 2) }));
		},
		[id],
	);

	useEffect(() => {
		cargar(semanas).catch((e: Error) => ponerMensaje({ ok: false, texto: e.message }));
	}, [cargar, semanas]);

	const peso = leerDecimal(valores.pesoKg);
	const talla = leerDecimal(valores.tallaM);
	const imcVivo = peso >= 30 && peso <= 250 && talla >= 1 && talla <= 2.3 ? imc(peso, talla) : null;

	async function guardar(e: FormEvent) {
		e.preventDefault();
		if (imcVivo === null) {
			ponerMensaje({ ok: false, texto: "Revisa el peso (30–250 kg) y la talla (1,00–2,30 m)." });
			return;
		}
		const cuerpo: Record<string, number> = {};
		for (const c of CAMPOS) {
			const n = leerDecimal(valores[c.id]);
			if (!Number.isNaN(n)) cuerpo[c.id] = n;
		}
		ponerEnviando(true);
		try {
			const r = await pedir<{ imc: number }>(`/socios/${id}/mediciones`, { metodo: "POST", cuerpo });
			ponerMensaje({ ok: true, texto: `Medición guardada. IMC ${decimal(r.imc)}: ${ETIQUETA_IMC[categoriaImc(r.imc)]}.` });
			ponerValores((v) => ({ ...vacio(), tallaM: v.tallaM }));
			await cargar(semanas);
		} catch (err) {
			ponerMensaje({ ok: false, texto: err instanceof Error ? err.message : "No se pudo guardar" });
		} finally {
			ponerEnviando(false);
		}
	}

	return (
		<div className="flex flex-col gap-7">
			<header>
				<Link to="/socios" className="text-sm text-cobre-2 hover:text-white">
					← Socios
				</Link>
				<h1 className="mt-2 font-titulo text-[34px] leading-tight">{ficha?.socio.nombre ?? "Cargando…"}</h1>
				{ficha && (
					<p className="text-sm">
						DNI {ficha.socio.dni} · {ficha.asistencias} asistencias en {ficha.semanas} semanas
					</p>
				)}
			</header>

			<div className="flex flex-wrap items-start gap-8">
				<form onSubmit={guardar} aria-labelledby="t-medir" className="flex min-w-0 flex-[1_1_300px] flex-col gap-4">
					<h2 id="t-medir" className="font-titulo text-[22px]">
						Nueva medición
					</h2>
					<div className="grid grid-cols-2 gap-3">
						{CAMPOS.map((c) => (
							<div key={c.id}>
								<label htmlFor={c.id} className="etiqueta">
									{c.texto}
									{!c.requerido && <span className="tracking-normal normal-case"> (opcional)</span>}
								</label>
								<input
									id={c.id}
									inputMode="decimal"
									autoComplete="off"
									placeholder={c.ejemplo}
									required={c.requerido}
									value={valores[c.id]}
									onChange={(e) => ponerValores((v) => ({ ...v, [c.id]: e.target.value.replace(/[^\d.,]/g, "").slice(0, 6) }))}
									className="campo h-12"
								/>
							</div>
						))}
					</div>
					<p aria-live="polite" className="border border-white/10 bg-carbon-2 px-4 py-3 text-sm" data-testid="imc-vivo">
						{imcVivo === null ? (
							"El IMC aparece al escribir el peso y la talla."
						) : (
							<>
								IMC <b className="font-titular text-xl text-white">{decimal(imcVivo)}</b> · {ETIQUETA_IMC[categoriaImc(imcVivo)]}
							</>
						)}
					</p>
					<button type="submit" disabled={enviando} className="boton">
						{enviando ? "Guardando…" : "Guardar medición"}
					</button>
					<div aria-live="polite">
						{mensaje && (
							<p
								role="status"
								className={`animar-entrada border px-4 py-3 text-sm text-white ${mensaje.ok ? "border-bajo-claro/50 bg-bajo-claro/10" : "border-error/60 bg-error/10"}`}
							>
								{mensaje.texto}
							</p>
						)}
					</div>
				</form>

				<div className="flex min-w-0 flex-[1.4_1_360px] flex-col gap-6">
					<section aria-label="Peso" className="border border-white/10 bg-carbon-2 px-4 pt-4 pb-3">
						<div className="mb-1.5 flex items-center justify-between gap-3">
							<span className="font-titular text-[34px] leading-none text-white">
								{ficha?.actual != null ? decimal(ficha.actual) : "–"} <span className="font-texto text-[13px] text-white/60">kg</span>
							</span>
							<SelectorSemanas valor={semanas} cambiar={ponerSemanas} />
						</div>
						{ficha && <GraficaPeso mediciones={ficha.mediciones} />}
						{ficha?.cambioKg != null && (
							<p className="mt-2 text-[13px]">
								Cambio en {ficha.semanas} semanas: {ficha.cambioKg > 0 ? "+" : ""}
								{decimal(ficha.cambioKg)} kg
							</p>
						)}
					</section>
					{ficha && <BarraImc imc={ficha.imc} tallaM={ficha.tallaM} />}
				</div>
			</div>
		</div>
	);
}
