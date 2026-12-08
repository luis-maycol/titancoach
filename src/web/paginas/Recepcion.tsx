import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { ETIQUETA_NIVEL, type NivelAforo } from "@shared/aforo";
import { ErrorDeApi, pedir } from "../lib/api";

// T028: Recepción según el prototipo de Claude Design: DNI grande, mensaje del resultado,
// casillas del aforo, "Dentro ahora" con el tiempo que llevan y movimientos de hoy (FR-009 a FR-015).

interface Aforo {
	dentro: number;
	max: number;
	pct: number;
	nivel: NivelAforo;
	abierto: boolean;
}
interface Dentro {
	visitaId: number;
	socio: string;
	dni: string;
	rutina: string | null;
	entrada: string;
}
interface Movimiento {
	hora: string;
	nombre: string;
	tipo: "entrada" | "salida";
}
interface Mensaje {
	ok: boolean;
	titulo: string;
	texto: string;
}

const COLOR_NIVEL: Record<NivelAforo, string> = { bajo: "#7FCB98", moderado: "#E0A030", lleno: "#E07A6A" };
const hora = (iso: string) => new Date(iso).toLocaleTimeString("es-PE", { hour: "numeric", minute: "2-digit", timeZone: "America/Lima" });
const primerNombre = (nombre: string) => nombre.split(" ")[0];
const iniciales = (nombre: string) =>
	nombre
		.split(" ")
		.slice(0, 2)
		.map((p) => p[0])
		.join("");

function tiempoDentro(entrada: string, ahora: number) {
	const min = Math.floor((ahora - new Date(entrada).getTime()) / 60_000);
	if (min < 1) return "recién";
	if (min < 60) return `${min} min`;
	return `${Math.floor(min / 60)} h ${min % 60} min`;
}

export function Recepcion() {
	const [dni, ponerDni] = useState("");
	const [mensaje, ponerMensaje] = useState<Mensaje | null>(null);
	const [aforo, ponerAforo] = useState<Aforo | null>(null);
	const [dentro, ponerDentro] = useState<Dentro[]>([]);
	const [movimientos, ponerMovimientos] = useState<Movimiento[]>([]);
	const [ahora, ponerAhora] = useState(Date.now());
	const [ocupado, ponerOcupado] = useState(false);
	const campo = useRef<HTMLInputElement>(null);

	const cargar = useCallback(async () => {
		try {
			const [a, d, m] = await Promise.all([
				pedir<Aforo>("/aforo"),
				pedir<Dentro[]>("/visitas/dentro"),
				pedir<Movimiento[]>("/visitas/hoy"),
			]);
			ponerAforo(a);
			ponerDentro(d);
			ponerMovimientos(m);
		} catch {
			// Si falla una actualización periódica se reintenta en la siguiente.
		}
	}, []);

	useEffect(() => {
		cargar();
		const datos = setInterval(cargar, 15_000);
		const reloj = setInterval(() => ponerAhora(Date.now()), 30_000);
		return () => {
			clearInterval(datos);
			clearInterval(reloj);
		};
	}, [cargar]);

	async function marcarEntrada(e: FormEvent) {
		e.preventDefault();
		if (ocupado) return;
		if (dni.length !== 8) {
			ponerMensaje({ ok: false, titulo: "DNI incompleto", texto: "El DNI tiene 8 dígitos." });
			return;
		}
		ponerOcupado(true);
		try {
			const r = await pedir<{
				visita: { entrada: string };
				socio: { nombre: string; rutinaHoy: string | null };
				aforo: Aforo;
				aviso?: "fuera_de_horario";
			}>("/visitas/entrada", { metodo: "POST", cuerpo: { dni } });
			const partes = [
				r.socio.rutinaHoy ? `Rutina: ${r.socio.rutinaHoy}.` : "Aún no tiene rutina asignada.",
				`Entrada a las ${hora(r.visita.entrada)}.`,
			];
			if (r.aviso === "fuera_de_horario") partes.push("Ojo: el gimnasio está fuera de horario.");
			ponerMensaje({ ok: true, titulo: `Bienvenido, ${primerNombre(r.socio.nombre)}`, texto: partes.join(" ") });
			ponerAforo(r.aforo);
			ponerDni("");
			await cargar();
		} catch (err) {
			const titulos: Record<string, string> = {
				ya_dentro: "Ya está dentro",
				inactivo: "Socio desactivado",
				dni_no_existe: "No encontramos ese DNI",
				aforo_completo: "Aforo completo",
			};
			const codigo = err instanceof ErrorDeApi ? err.codigo : "";
			ponerMensaje({
				ok: false,
				titulo: titulos[codigo] ?? "No se pudo registrar",
				texto: err instanceof Error ? err.message : "Inténtalo de nuevo.",
			});
		} finally {
			ponerOcupado(false);
			campo.current?.focus();
		}
	}

	async function marcarSalida(p: Dentro) {
		try {
			const r = await pedir<{ minutos: number; aforo: Aforo }>(`/visitas/${p.visitaId}/salida`, { metodo: "POST" });
			const tiempo = r.minutos < 1 ? "menos de un minuto" : r.minutos === 1 ? "1 minuto" : `${r.minutos} minutos`;
			ponerMensaje({ ok: true, titulo: "Salida registrada", texto: `${p.socio} estuvo ${tiempo}.` });
			ponerAforo(r.aforo);
			await cargar();
		} catch (err) {
			ponerMensaje({ ok: false, titulo: "No se pudo marcar la salida", texto: err instanceof Error ? err.message : "" });
			await cargar();
		}
	}

	const color = aforo ? COLOR_NIVEL[aforo.nivel] : "rgba(255,255,255,.3)";
	const max = aforo?.max ?? 40;
	const limiteModerado = Math.ceil(max * 0.5);
	const limiteLleno = Math.ceil(max * 0.8);

	return (
		<div className="flex flex-wrap content-start gap-10">
			<section aria-labelledby="t-reg" className="flex min-w-0 flex-[1_1_380px] flex-col gap-5">
				<div>
					<div className="flex items-center gap-3 text-xs tracking-[0.26em] text-cobre uppercase">
						<span className="h-px w-8 bg-cobre" />
						Recepción
					</div>
					<h1 id="t-reg" className="mt-2.5 font-titulo text-[40px] leading-tight">
						Marcar entrada
					</h1>
					<p className="mt-1.5">Escribe el DNI del socio y pulsa Enter.</p>
				</div>

				<form onSubmit={marcarEntrada} className="flex flex-col gap-2.5">
					<label htmlFor="dni-socio" className="etiqueta">
						DNI del socio
					</label>
					<input
						id="dni-socio"
						ref={campo}
						autoFocus
						inputMode="numeric"
						autoComplete="off"
						maxLength={8}
						placeholder="8 dígitos"
						value={dni}
						onChange={(e) => ponerDni(e.target.value.replace(/\D/g, "").slice(0, 8))}
						className="h-[72px] border border-white/20 bg-carbon-2 px-5 font-titular text-[40px] tracking-[0.18em] text-white focus:outline-2 focus:outline-cobre"
					/>
					<button type="submit" disabled={ocupado} className="boton">
						{ocupado ? "Registrando…" : "Registrar entrada"}
					</button>
				</form>

				<div aria-live="polite">
					{mensaje && (
						<div
							key={`${mensaje.titulo}${mensaje.texto}`}
							role="status"
							className={`animar-entrada border px-5 py-4 ${
								mensaje.ok ? "border-bajo-claro/50 bg-bajo-claro/10" : "border-error/60 bg-error/10"
							}`}
						>
							<div className="font-titulo text-[22px] text-white">{mensaje.titulo}</div>
							<div className="text-sm">{mensaje.texto}</div>
						</div>
					)}
				</div>

				<div className="border-t border-white/10 pt-4">
					<h2 className="mb-2.5 font-titulo text-xl">Movimientos de hoy</h2>
					{movimientos.length === 0 ? (
						<p className="text-sm text-white/60">Todavía no hay movimientos hoy.</p>
					) : (
						<ol className="flex flex-col">
							{movimientos.slice(0, 8).map((m) => (
								<li
									key={`${m.hora}-${m.tipo}-${m.nombre}`}
									className="flex gap-3.5 border-b border-dashed border-white/10 py-2 text-sm"
								>
									<span className="w-[70px] text-white/60">{hora(m.hora)}</span>
									<span className="flex-1 text-white">{m.nombre}</span>
									<span className={m.tipo === "entrada" ? "text-bajo-claro" : "text-white/60"}>
										{m.tipo === "entrada" ? "Entrada" : "Salida"}
									</span>
								</li>
							))}
						</ol>
					)}
				</div>
			</section>

			<section aria-labelledby="t-dentro" className="flex min-w-0 flex-[1.3_1_440px] flex-col gap-5">
				<div className="border border-white/10 bg-carbon-3 p-7">
					<div className="flex flex-wrap items-baseline justify-between gap-2.5">
						<div className="flex items-center gap-2.5 text-[13px] tracking-[0.14em] uppercase">
							<span className="size-2.5 rounded-full" style={{ background: color }} />
							Aforo ahora
						</div>
						<div className="font-titulo text-xl" style={{ color }}>
							{aforo ? ETIQUETA_NIVEL[aforo.nivel] : "…"}
						</div>
					</div>
					<div className="mt-1.5 mb-4 flex items-baseline gap-2.5" aria-live="polite">
						<span className="font-titular text-[76px] leading-none text-white" data-testid="aforo-dentro">
							{aforo?.dentro ?? "–"}
						</span>
						<span>de {max} personas</span>
					</div>
					<div aria-hidden="true" className="grid grid-cols-[repeat(20,minmax(0,1fr))] gap-1">
						{Array.from({ length: max }, (_, i) => (
							<span
								key={i}
								className="h-[18px] transition-colors duration-500"
								style={{ background: aforo && i < aforo.dentro ? color : "rgba(255,255,255,.08)" }}
							/>
						))}
					</div>
					<div className="mt-2 flex flex-wrap justify-between gap-2 text-xs text-white/60">
						<span>Bajo hasta {limiteModerado - 1}</span>
						<span>
							Moderado {limiteModerado}–{limiteLleno - 1}
						</span>
						<span>Lleno desde {limiteLleno}</span>
					</div>
				</div>

				<div>
					<h2 id="t-dentro" className="mb-1.5 font-titulo text-2xl">
						Dentro ahora
					</h2>
					<p className="mb-3 text-sm">Pulsa Salida cuando el socio se retire.</p>
					{dentro.length === 0 ? (
						<p className="border-t border-white/10 pt-3 text-sm text-white/60">No hay nadie dentro.</p>
					) : (
						<ul className="border-t border-white/10">
							{dentro.map((p) => (
								<li key={p.visitaId} className="flex items-center gap-4 border-b border-white/10 py-3">
									<span
										aria-hidden="true"
										className="flex size-10 shrink-0 items-center justify-center rounded-full border border-cobre text-[13px] font-semibold text-cobre-2"
									>
										{iniciales(p.socio)}
									</span>
									<span className="min-w-0 flex-1">
										<span className="block truncate text-white">{p.socio}</span>
										<span className="text-[13px]">
											DNI {p.dni}
											{p.rutina ? ` · ${p.rutina}` : ""}
										</span>
									</span>
									<span className="w-[76px] text-right text-[13px]">{tiempoDentro(p.entrada, ahora)}</span>
									<button
										type="button"
										onClick={() => marcarSalida(p)}
										aria-label={`Registrar salida de ${p.socio}`}
										className="min-h-11 border border-cobre/60 px-4 text-xs font-semibold tracking-[0.12em] text-cobre-2 uppercase transition-colors hover:bg-cobre hover:text-carbon-2"
									>
										Salida
									</button>
								</li>
							))}
						</ul>
					)}
				</div>
			</section>
		</div>
	);
}
