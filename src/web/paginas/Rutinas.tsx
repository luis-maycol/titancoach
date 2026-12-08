import { useCallback, useEffect, useMemo, useState } from "react";
import { diaLocal, type DiaSemana } from "@shared/horario";
import { AsistenteRutina, type BorradorIa } from "../componentes/AsistenteRutina";
import { ErrorDeApi, pedir } from "../lib/api";

// T036: el entrenador arma rutinas por día según el prototipo de Claude Design: biblioteca por zona,
// orden de la sesión con series ±, duración estimada y asignación. Si la rutina ya la tienen
// socios, avisa cuántos antes de guardar (FR-016 a FR-019a).

type Zona = "pecho" | "espalda" | "pierna" | "hombro" | "brazos" | "core" | "cardio";
type Objetivo = "bajar_peso" | "ganar_masa" | "tonificar" | "fuerza" | "salud";

interface Ejercicio {
	id: number;
	nombre: string;
	zona: Zona;
}
interface Socio {
	id: number;
	dni: string;
	nombre: string;
	rutina: string | null;
}
interface Resumen {
	id: number;
	nombre: string;
	ejercicios: number;
	asignados: number;
}
interface Detalle {
	id: number;
	nombre: string;
	objetivo: Objetivo | null;
	asignados: number;
	socios: number[];
	dias: { dia: DiaSemana; ejercicios: { ejercicioId: number; nombre: string; zona: Zona; series: number; repeticiones: string; descansoS: number }[] }[];
}
interface Item {
	clave: number;
	ejercicioId: number;
	nombre: string;
	zona: Zona;
	series: number;
	repeticiones: string;
	descansoS: number;
}
interface Mensaje {
	ok: boolean;
	texto: string;
}

const ZONAS: Zona[] = ["pecho", "espalda", "pierna", "hombro", "brazos", "core", "cardio"];
const DIAS: DiaSemana[] = [1, 2, 3, 4, 5, 6, 7];
const CORTO: Record<DiaSemana, string> = { 1: "LUN", 2: "MAR", 3: "MIÉ", 4: "JUE", 5: "VIE", 6: "SÁB", 7: "DOM" };
const OBJETIVOS: Record<Objetivo, string> = {
	bajar_peso: "Bajar de peso",
	ganar_masa: "Ganar masa",
	tonificar: "Tonificar",
	fuerza: "Fuerza",
	salud: "Salud",
};
const DESCANSOS = [30, 45, 60, 90, 120, 180];
const titulo = (z: string) => z[0]!.toUpperCase() + z.slice(1);
const vacio = (): Record<DiaSemana, Item[]> => ({ 1: [], 2: [], 3: [], 4: [], 5: [], 6: [], 7: [] });
let siguienteClave = 1;

/** Minutos estimados de un día: cada serie ~40 s de trabajo más su descanso, y 5 min de calentamiento. */
function minutosDe(items: Item[]) {
	if (items.length === 0) return 0;
	return Math.round(items.reduce((s, i) => s + i.series * (40 + i.descansoS), 0) / 60 + 5);
}

export function Rutinas() {
	const [biblioteca, ponerBiblioteca] = useState<Ejercicio[]>([]);
	const [socios, ponerSocios] = useState<Socio[]>([]);
	const [rutinas, ponerRutinas] = useState<Resumen[]>([]);
	const [editando, ponerEditando] = useState<Detalle | null>(null);
	const [nombre, ponerNombre] = useState("Nueva rutina");
	const [objetivo, ponerObjetivo] = useState<Objetivo | "">("");
	const [dias, ponerDias] = useState(vacio);
	const [dia, ponerDia] = useState<DiaSemana>(() => diaLocal(new Date()));
	const [zona, ponerZona] = useState<Zona>("pecho");
	const [elegidos, ponerElegidos] = useState<Set<number>>(new Set());
	const [confirmar, ponerConfirmar] = useState(false);
	const [guardando, ponerGuardando] = useState(false);
	const [mensaje, ponerMensaje] = useState<Mensaje | null>(null);

	const cargarListas = useCallback(async () => {
		const [r, s] = await Promise.all([pedir<Resumen[]>("/rutinas"), pedir<Socio[]>("/socios")]);
		ponerRutinas(r);
		ponerSocios(s);
	}, []);

	useEffect(() => {
		pedir<Ejercicio[]>("/ejercicios").then(ponerBiblioteca).catch(() => {});
		cargarListas().catch(() => {});
	}, [cargarListas]);

	function nueva() {
		ponerEditando(null);
		ponerNombre("Nueva rutina");
		ponerObjetivo("");
		ponerDias(vacio());
		ponerElegidos(new Set());
		ponerConfirmar(false);
		ponerMensaje(null);
	}

	/** 002: carga el borrador de la IA como rutina nueva, sin guardar (FR-004). */
	function cargarBorrador(b: BorradorIa) {
		const porId = new Map(biblioteca.map((e) => [e.id, e]));
		const nuevos = vacio();
		for (const d of b.dias) {
			nuevos[d.dia] = d.ejercicios.flatMap((e) => {
				const ej = porId.get(e.ejercicioId);
				return ej ? [{ ...e, nombre: ej.nombre, zona: ej.zona, clave: siguienteClave++ }] : [];
			});
		}
		ponerEditando(null);
		ponerNombre(b.nombre);
		ponerObjetivo(b.objetivo);
		ponerDias(nuevos);
		ponerElegidos(new Set());
		ponerConfirmar(false);
		if (b.dias[0]) ponerDia(b.dias[0].dia);
		ponerMensaje({ ok: true, texto: "Borrador generado con IA: revísalo antes de guardar. Todavía no está guardado." });
	}

	async function abrir(id: number) {
		const d = await pedir<Detalle>(`/rutinas/${id}`);
		const nuevos = vacio();
		for (const x of d.dias) nuevos[x.dia] = x.ejercicios.map((e) => ({ ...e, clave: siguienteClave++ }));
		ponerEditando(d);
		ponerNombre(d.nombre);
		ponerObjetivo(d.objetivo ?? "");
		ponerDias(nuevos);
		ponerElegidos(new Set());
		ponerConfirmar(false);
		ponerMensaje(null);
		const conEjercicios = d.dias.find((x) => x.dia === dia) ?? d.dias[0];
		if (conEjercicios) ponerDia(conEjercicios.dia);
	}

	const cambiarDia = (f: (items: Item[]) => Item[]) => {
		ponerDias((d) => ({ ...d, [dia]: f(d[dia]) }));
		ponerConfirmar(false);
		ponerMensaje(null);
	};
	const cambiarItem = (clave: number, cambio: Partial<Item>) => cambiarDia((items) => items.map((i) => (i.clave === clave ? { ...i, ...cambio } : i)));
	const mover = (indice: number, paso: -1 | 1) =>
		cambiarDia((items) => {
			const copia = [...items];
			const [x] = copia.splice(indice, 1);
			copia.splice(indice + paso, 0, x!);
			return copia;
		});

	const plan = dias[dia];
	const usados = new Set(plan.map((i) => i.ejercicioId));
	const libreria = biblioteca.filter((e) => e.zona === zona && !usados.has(e.id));
	const totalEjercicios = DIAS.reduce((s, d) => s + dias[d].length, 0);
	const series = plan.reduce((s, i) => s + i.series, 0);
	const minutos = minutosDe(plan);
	const yaLaTienen = useMemo(() => new Set(editando?.socios ?? []), [editando]);
	const nuevosAsignados = [...elegidos].filter((id) => !yaLaTienen.has(id));

	async function guardar() {
		if (guardando) return;
		if (totalEjercicios === 0) {
			ponerMensaje({ ok: false, texto: "La rutina necesita al menos un ejercicio. Añade uno desde la lista." });
			return;
		}
		if (editando && editando.asignados > 0 && !confirmar) {
			ponerConfirmar(true);
			return;
		}
		ponerGuardando(true);
		ponerMensaje(null);
		const cuerpo = {
			nombre: nombre.trim(),
			...(objetivo ? { objetivo } : {}),
			dias: DIAS.filter((d) => dias[d].length > 0).map((d) => ({
				dia: d,
				ejercicios: dias[d].map(({ ejercicioId, series, repeticiones, descansoS }) => ({ ejercicioId, series, repeticiones, descansoS })),
			})),
		};
		try {
			const id = editando
				? (await pedir<{ afectados: number }>(`/rutinas/${editando.id}`, { metodo: "PUT", cuerpo }), editando.id)
				: (await pedir<{ id: number }>("/rutinas", { metodo: "POST", cuerpo })).id;
			if (nuevosAsignados.length) await pedir(`/rutinas/${id}/asignar`, { metodo: "POST", cuerpo: { socioIds: nuevosAsignados } });
			const nombres = socios.filter((s) => nuevosAsignados.includes(s.id)).map((s) => s.nombre.split(" ")[0]);
			const afectados = editando?.asignados ?? 0;
			const texto =
					"Rutina guardada." +
					(nombres.length ? ` ${nombres.join(" y ")} la ${nombres.length > 1 ? "verán" : "verá"} hoy en su Inicio.` : "") +
				(afectados ? ` ${afectados === 1 ? "El socio que ya la tenía ve" : `Los ${afectados} socios que ya la tenían ven`} el cambio desde ahora.` : "");
			await Promise.all([cargarListas(), abrir(id)]);
			ponerMensaje({ ok: true, texto });
		} catch (e) {
			ponerMensaje({ ok: false, texto: e instanceof ErrorDeApi ? e.message : "No se pudo guardar. Inténtalo de nuevo." });
		} finally {
			ponerGuardando(false);
			ponerConfirmar(false);
		}
	}

	async function duplicar() {
		if (!editando) return;
		try {
			const { id } = await pedir<{ id: number }>(`/rutinas/${editando.id}/duplicar`, {
				metodo: "POST",
				cuerpo: { nombre: `${editando.nombre} (copia)`.slice(0, 80) },
			});
			await cargarListas();
			await abrir(id);
			ponerMensaje({ ok: true, texto: "Copia creada. Los cambios en esta copia no tocan la original." });
		} catch (e) {
			ponerMensaje({ ok: false, texto: e instanceof Error ? e.message : "No se pudo duplicar" });
		}
	}

	return (
		<div className="flex flex-col gap-7">
			<nav aria-label="Tus rutinas" className="flex flex-wrap items-center gap-2">
				<button type="button" onClick={nueva} aria-pressed={!editando} className={`chip ${!editando ? "chip-on" : ""}`}>
					+ Nueva rutina
				</button>
				{rutinas.map((r) => (
					<button
						key={r.id}
						type="button"
						onClick={() => abrir(r.id)}
						aria-pressed={editando?.id === r.id}
						className={`chip ${editando?.id === r.id ? "chip-on" : ""}`}
					>
						{r.nombre}
						<span className="ml-2 opacity-70">· {r.asignados} socios</span>
					</button>
				))}
			</nav>

			<header>
				<div className="flex flex-wrap items-center justify-between gap-3">
					<div className="flex items-center gap-3 text-xs tracking-[0.26em] text-cobre uppercase">
						<span className="h-px w-8 bg-cobre" />
						{editando ? "Editar rutina" : "Nueva rutina"}
					</div>
					{editando && (
						<button type="button" onClick={duplicar} className="min-h-11 border border-white/20 px-4 text-xs font-semibold tracking-[0.12em] uppercase hover:border-cobre">
							Duplicar
						</button>
					)}
				</div>
				<div className="mt-3 flex">
					<AsistenteRutina hayCambios={Boolean(editando) || totalEjercicios > 0} alRecibir={cargarBorrador} />
				</div>
				<label htmlFor="nombre-rutina" className="sr-only">
					Nombre de la rutina
				</label>
				<input
					id="nombre-rutina"
					value={nombre}
					maxLength={80}
					onChange={(e) => ponerNombre(e.target.value)}
					className="mt-2 w-full border-0 border-b border-white/15 bg-transparent py-1 font-titulo text-[32px] text-white focus:outline-2 focus:outline-cobre md:text-[40px]"
				/>
				<div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
					<label htmlFor="objetivo-rutina">Objetivo</label>
					<select
						id="objetivo-rutina"
						value={objetivo}
						onChange={(e) => ponerObjetivo(e.target.value as Objetivo | "")}
						className="h-11 border border-white/20 bg-carbon-2 px-3 text-white"
					>
						<option value="">Sin objetivo</option>
						{Object.entries(OBJETIVOS).map(([v, t]) => (
							<option key={v} value={v}>
								{t}
							</option>
						))}
					</select>
				</div>
			</header>

			<div className="flex flex-wrap items-start gap-8">
				<section aria-labelledby="t-lib" className="min-w-0 flex-[1_1_260px]">
					<h2 id="t-lib" className="mb-3 font-titulo text-[22px]">
						Ejercicios
					</h2>
					<div role="group" aria-label="Zona del cuerpo" className="mb-3.5 flex flex-wrap gap-1.5">
						{ZONAS.map((z) => (
							<button key={z} type="button" onClick={() => ponerZona(z)} aria-pressed={zona === z} className={`chip ${zona === z ? "chip-on" : ""}`}>
								{titulo(z)}
							</button>
						))}
					</div>
					<ul className="flex flex-col gap-1.5">
						{libreria.map((e) => (
							<li key={e.id} className="flex items-center gap-2.5 border border-white/10 py-2 pr-2 pl-3.5 transition-colors hover:border-cobre">
								<span className="flex-1 text-sm text-white">{e.nombre}</span>
								<button
									type="button"
									aria-label={`Añadir ${e.nombre}`}
									onClick={() =>
										cambiarDia((items) => [
											...items,
											{ clave: siguienteClave++, ejercicioId: e.id, nombre: e.nombre, zona: e.zona, series: 3, repeticiones: e.zona === "cardio" ? "10" : "12", descansoS: 60 },
										])
									}
									className="size-11 border border-cobre/60 text-xl text-cobre-2 transition-colors hover:bg-cobre hover:text-carbon-2"
								>
									+
								</button>
							</li>
						))}
						{libreria.length === 0 && <li className="text-sm text-white/60">Ya añadiste todos los de esta zona.</li>}
					</ul>
				</section>

				<section aria-labelledby="t-plan" className="min-w-0 flex-[2_1_420px] border border-white/10 bg-carbon-3 p-5 md:p-6">
					<div role="group" aria-label="Día de la semana" className="mb-4 flex flex-wrap gap-1.5">
						{DIAS.map((d) => (
							<button key={d} type="button" onClick={() => ponerDia(d)} aria-pressed={dia === d} className={`chip ${dia === d ? "chip-on" : ""}`}>
								{CORTO[d]}
								{dias[d].length > 0 && <span className="ml-1.5 opacity-70">{dias[d].length}</span>}
							</button>
						))}
					</div>
					<div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
						<h2 id="t-plan" className="font-titulo text-[22px]">
							Orden de la sesión
						</h2>
						<span className="text-sm">
							{plan.length} ejercicios · {series} series
						</span>
					</div>
					{plan.length === 0 ? (
						<p className="border border-dashed border-white/15 p-7 text-center text-sm">
							Añade ejercicios desde la lista. Un día sin ejercicios es día de descanso.
						</p>
					) : (
						<ol>
							{plan.map((p, i) => (
								<li key={p.clave} className="animar-entrada flex flex-wrap items-center gap-x-3.5 gap-y-2 border-b border-white/10 py-3">
									<span className="w-8 font-titular text-[26px] text-cobre">{String(i + 1).padStart(2, "0")}</span>
									<span className="min-w-[150px] flex-1">
										<span className="block text-white">{p.nombre}</span>
										<span className="text-[13px]">
											{titulo(p.zona)} ·{" "}
											<label className="sr-only" htmlFor={`desc-${p.clave}`}>
												Descanso de {p.nombre}
											</label>
											<select
												id={`desc-${p.clave}`}
												value={p.descansoS}
												onChange={(e) => cambiarItem(p.clave, { descansoS: Number(e.target.value) })}
												className="bg-transparent text-[13px] text-white"
											>
												{DESCANSOS.map((s) => (
													<option key={s} value={s} className="bg-carbon-2">
														descanso {s} s
													</option>
												))}
											</select>
										</span>
									</span>
									<span className="flex items-center gap-1.5 text-[13px]">
										<button type="button" aria-label={`Menos series de ${p.nombre}`} onClick={() => cambiarItem(p.clave, { series: Math.max(1, p.series - 1) })} className="mini">
											−
										</button>
										<span className="min-w-[58px] text-center text-white">{p.series} series</span>
										<button type="button" aria-label={`Más series de ${p.nombre}`} onClick={() => cambiarItem(p.clave, { series: Math.min(10, p.series + 1) })} className="mini">
											+
										</button>
									</span>
									<span className="flex items-center gap-1 text-sm text-white">
										×
										<label className="sr-only" htmlFor={`reps-${p.clave}`}>
											Repeticiones de {p.nombre}
										</label>
										<input
											id={`reps-${p.clave}`}
											value={p.repeticiones}
											maxLength={7}
											onChange={(e) => cambiarItem(p.clave, { repeticiones: e.target.value })}
											className="h-8 w-16 border border-white/15 bg-carbon-2 px-2 text-center"
										/>
									</span>
									<span className="flex">
										<button type="button" aria-label={`Subir ${p.nombre}`} disabled={i === 0} onClick={() => mover(i, -1)} className="size-11 text-white/60 hover:text-white disabled:opacity-25">
											↑
										</button>
										<button
											type="button"
											aria-label={`Bajar ${p.nombre}`}
											disabled={i === plan.length - 1}
											onClick={() => mover(i, 1)}
											className="size-11 text-white/60 hover:text-white disabled:opacity-25"
										>
											↓
										</button>
										<button
											type="button"
											aria-label={`Quitar ${p.nombre}`}
											onClick={() => cambiarDia((items) => items.filter((x) => x.clave !== p.clave))}
											className="size-11 text-[22px] text-white/45 hover:text-white"
										>
											×
										</button>
									</span>
								</li>
							))}
						</ol>
					)}
					<div className="mt-5">
						<div className="mb-1.5 flex justify-between text-[13px]">
							<span>Duración estimada</span>
							<span className="text-white">{minutos} min de 60</span>
						</div>
						<div className="h-1.5 bg-white/10">
							<div className="h-1.5 bg-cobre transition-[width] duration-500" style={{ width: `${Math.min(100, (minutos / 60) * 100)}%` }} />
						</div>
					</div>
				</section>

				<section aria-labelledby="t-asig" className="min-w-0 flex-[1_1_260px]">
					<h2 id="t-asig" className="mb-1 font-titulo text-[22px]">
						Asignar a
					</h2>
					<p className="mb-3 text-sm">
						{nuevosAsignados.length === 0
							? editando?.asignados
								? `La tienen ${editando.asignados} socios. Elige a quién más se la das.`
								: "Elige a quién se la das."
							: `${nuevosAsignados.length} ${nuevosAsignados.length === 1 ? "socio la verá" : "socios la verán"} en su celular.`}
					</p>
					<ul className="max-h-[420px] overflow-y-auto">
						{socios.map((s) => {
							const tiene = yaLaTienen.has(s.id);
							return (
								<li key={s.id} className="border-b border-white/10">
									<label className="flex min-h-12 cursor-pointer items-center gap-3">
										<input
											type="checkbox"
											checked={tiene || elegidos.has(s.id)}
											disabled={tiene}
											onChange={() =>
												ponerElegidos((e) => {
													const n = new Set(e);
													if (n.has(s.id)) n.delete(s.id);
													else n.add(s.id);
													return n;
												})
											}
											className="size-[18px] accent-cobre"
										/>
										<span className="flex-1">
											<span className="block text-sm text-white">{s.nombre}</span>
											<span className="text-xs">{tiene ? "Ya tiene esta rutina" : s.rutina ? `Ahora: ${s.rutina}` : "Sin rutina"}</span>
										</span>
									</label>
								</li>
							);
						})}
						{socios.length === 0 && <li className="text-sm text-white/60">Todavía no hay socios registrados.</li>}
					</ul>

					<div aria-live="polite">
						{confirmar && editando && (
							<div role="alert" className="animar-entrada mt-4 border border-moderado/60 bg-moderado/10 px-4 py-3.5 text-sm text-white">
								Esta rutina la tienen {editando.asignados} {editando.asignados === 1 ? "socio" : "socios"}. Si la guardas,{" "}
								{editando.asignados === 1 ? "verá" : "verán"} el cambio desde ahora. Lo que ya marcaron hoy se queda como estaba.
								<div className="mt-3 flex gap-2">
									<button type="button" onClick={guardar} className="boton h-11 flex-1">
										Sí, guardar
									</button>
									<button type="button" onClick={() => ponerConfirmar(false)} className="boton boton-linea h-11 flex-1">
										Cancelar
									</button>
								</div>
							</div>
						)}
					</div>
					{!confirmar && (
						<button type="button" onClick={guardar} disabled={guardando} className="boton mt-5 w-full">
							{guardando ? "Guardando…" : nuevosAsignados.length ? "Guardar y asignar" : "Guardar rutina"}
						</button>
					)}
					<div aria-live="polite">
						{mensaje && (
							<p
								role="status"
								className={`animar-entrada mt-3 border px-4 py-3.5 text-sm text-white ${mensaje.ok ? "border-bajo-claro/50 bg-bajo-claro/10" : "border-error/60 bg-error/10"}`}
							>
								{mensaje.texto}
							</p>
						)}
					</div>
				</section>
			</div>
		</div>
	);
}
