import { categoriaImc, ETIQUETA_IMC, type CategoriaImc } from "@shared/imc";

// Piezas del progreso que comparten el socio (Mi progreso) y el entrenador (ficha del socio):
// la gráfica de peso que se dibuja sola y la barra de IMC de la OMS (FR-023, FR-025).

export interface Medicion {
	id: number;
	fecha: string;
	pesoKg: number;
	imc: number;
	origen: "socio" | "entrenador";
}
export interface DatosProgreso {
	semanas: 4 | 12;
	mediciones: Medicion[];
	actual: number | null;
	cambioKg: number | null;
	imc: number | null;
	categoria: CategoriaImc | null;
	tallaM: number | null;
	asistencias: number;
}

/** Número con coma decimal, como en el resto de la interfaz ("77,2"). */
export const decimal = (n: number, dec = 1) => n.toFixed(dec).replace(".", ",");
const fechaCorta = (f: string) => new Date(`${f}T12:00:00-05:00`).toLocaleDateString("es-PE", { day: "numeric", month: "short", timeZone: "America/Lima" });

const ANCHO = 340;
const ALTO = 170;

export function GraficaPeso({ mediciones }: { mediciones: Medicion[] }) {
	if (mediciones.length === 0) {
		return <p className="border border-dashed border-white/15 p-6 text-center text-sm">Todavía no hay mediciones en este periodo.</p>;
	}
	const pesos = mediciones.map((m) => m.pesoKg);
	const min = Math.min(...pesos) - 0.6;
	const max = Math.max(...pesos) + 0.6;
	const x = (i: number) => (mediciones.length === 1 ? ANCHO / 2 : 12 + (i * (ANCHO - 24)) / (mediciones.length - 1));
	const y = (v: number) => 20 + ((max - v) / (max - min)) * 120;
	const linea = mediciones.map((m, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(m.pesoKg).toFixed(1)}`).join(" ");
	const ultimo = mediciones.length - 1;
	const area = `${linea} L${x(ultimo).toFixed(1)} 140 L${x(0).toFixed(1)} 140 Z`;
	const paso = Math.ceil(mediciones.length / 4);
	const primero = mediciones[0]!;
	const final = mediciones[ultimo]!;

	return (
		<figure>
			<svg
				viewBox={`0 0 ${ANCHO} ${ALTO}`}
				width="100%"
				role="img"
				aria-label={`Peso en ${mediciones.length} mediciones, de ${decimal(primero.pesoKg)} a ${decimal(final.pesoKg)} kg`}
			>
				{[20, 80, 140].map((l) => (
					<line key={l} x1="0" y1={l} x2={ANCHO} y2={l} stroke="rgba(255,255,255,.06)" />
				))}
				<path d={area} fill="rgba(196,143,70,.12)" />
				<path
					key={linea}
					d={linea}
					fill="none"
					stroke="#C48F46"
					strokeWidth="2.5"
					strokeLinejoin="round"
					strokeLinecap="round"
					pathLength={1}
					className="trazo"
				/>
				{mediciones.map((m, i) => (
					<circle
						key={m.id}
						cx={x(i)}
						cy={y(m.pesoKg)}
						r={i === ultimo ? 6 : 4.5}
						fill={m.origen === "socio" ? "#fff" : "#24282A"}
						stroke={m.origen === "socio" ? "#fff" : "#C48F46"}
						strokeWidth="2"
						className="punto"
						style={{ animationDelay: `${0.5 + i * 0.07}s` }}
					>
						<title>
							{fechaCorta(m.fecha)}: {decimal(m.pesoKg)} kg ({m.origen === "socio" ? "lo registraste tú" : "lo registró tu entrenador"})
						</title>
					</circle>
				))}
				{mediciones.map((m, i) =>
					i % paso === 0 || i === ultimo ? (
						<text
							key={`t${m.id}`}
							x={x(i)}
							y="164"
							fill="rgba(255,255,255,.5)"
							fontSize="11"
							textAnchor={mediciones.length === 1 ? "middle" : i === 0 ? "start" : i === ultimo ? "end" : "middle"}
						>
							{fechaCorta(m.fecha)}
						</text>
					) : null,
				)}
			</svg>
			<figcaption className="mt-1 flex gap-4 text-xs text-white/60">
				<span className="flex items-center gap-1.5">
					<span className="size-2.5 rounded-full border-2 border-cobre bg-carbon" />
					Entrenador
				</span>
				<span className="flex items-center gap-1.5">
					<span className="size-2.5 rounded-full bg-white" />
					Registrado por el socio
				</span>
			</figcaption>
		</figure>
	);
}

/** Tramos de la OMS sobre una escala de 15 a 40, donde cae casi todo adulto. */
const TRAMOS = [
	{ texto: "Bajo", ancho: 3.5, color: "bg-[rgba(120,160,200,.6)]" },
	{ texto: "Normal", ancho: 6.5, color: "bg-bajo-claro" },
	{ texto: "Sobrepeso", ancho: 5, color: "bg-moderado" },
	{ texto: "Obesidad", ancho: 10, color: "bg-lleno" },
];

/** Barra del IMC con una marca en el valor. */
export function BarraImc({ imc, tallaM }: { imc: number | null; tallaM: number | null }) {
	const pos = imc === null ? 0 : Math.max(0, Math.min(100, ((imc - 15) / 25) * 100));
	return (
		<section aria-labelledby="t-imc">
			<div className="flex items-baseline justify-between">
				<h2 id="t-imc" className="font-titulo text-xl">
					Índice de masa corporal
				</h2>
				<span className="font-titular text-[26px] text-white" data-testid="imc">
					{imc === null ? "–" : decimal(imc)}
				</span>
			</div>
			<div className="relative mt-3">
				<div className="flex h-2 gap-0.5" aria-hidden="true">
					{TRAMOS.map((x) => (
						<span key={x.texto} className={x.color} style={{ flex: x.ancho }} />
					))}
				</div>
				{imc !== null && (
					<span
						aria-hidden="true"
						className="absolute -top-[5px] h-[18px] w-[3px] bg-white transition-[left] duration-700"
						style={{ left: `${pos}%` }}
					/>
				)}
				<div className="mt-1.5 flex gap-0.5 text-[11px] text-white/50" aria-hidden="true">
					{TRAMOS.map((x) => (
						<span key={x.texto} className="min-w-0 truncate" style={{ flex: x.ancho }}>
							{x.texto}
						</span>
					))}
				</div>
			</div>
			<p className="mt-2 text-[13px]">
				{imc === null ? "Sin mediciones todavía" : ETIQUETA_IMC[categoriaImc(imc)]}
				{tallaM ? ` · talla ${decimal(tallaM, 2)} m` : ""}
			</p>
		</section>
	);
}

export function SelectorSemanas({ valor, cambiar }: { valor: 4 | 12; cambiar: (s: 4 | 12) => void }) {
	return (
		<div role="group" aria-label="Periodo" className="flex border border-white/20">
			{([4, 12] as const).map((s) => (
				<button
					key={s}
					type="button"
					aria-pressed={valor === s}
					onClick={() => cambiar(s)}
					className={`h-11 px-3.5 text-xs font-semibold ${valor === s ? "bg-cobre text-carbon-2" : "text-white/70"}`}
				>
					{s} sem
				</button>
			))}
		</div>
	);
}

/** Convierte "77,2" o "77.2" en número; NaN si no es válido. */
export const leerDecimal = (texto: string) => (texto.trim() === "" ? Number.NaN : Number(texto.replace(",", ".")));
