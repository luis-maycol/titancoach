import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router";
import { pedir } from "../lib/api";
import { useSesion } from "../lib/sesion";

// T050: socios (FR-006 a FR-008a). Recepción y administrador registran (el PIN inicial se ve una
// sola vez), editan, desactivan y reinician el PIN; el administrador además elimina los datos a
// pedido del socio. El entrenador solo busca y abre la ficha con su progreso (US3).

interface Socio {
	id: number;
	dni: string;
	nombre: string;
	rutina: string | null;
}
interface Ficha extends Socio {
	celular: string | null;
	fechaNacimiento: string | null;
	objetivo: string | null;
	activo: boolean;
}
interface Mensaje {
	ok: boolean;
	texto: string;
}

const OBJETIVOS: Record<string, string> = {
	bajar_peso: "Bajar de peso",
	ganar_masa: "Ganar masa muscular",
	tonificar: "Tonificar",
	fuerza: "Fuerza",
	salud: "Salud",
};

type Datos = { dni: string; nombre: string; celular: string; fechaNacimiento: string; objetivo: string };
const VACIO: Datos = { dni: "", nombre: "", celular: "", fechaNacimiento: "", objetivo: "" };
const deFicha = (f: Ficha): Datos => ({
	dni: f.dni,
	nombre: f.nombre,
	celular: f.celular ?? "",
	fechaNacimiento: f.fechaNacimiento ?? "",
	objetivo: f.objetivo ?? "",
});
const aCuerpo = (d: Datos) => ({
	dni: d.dni,
	nombre: d.nombre.trim(),
	celular: d.celular || null,
	fechaNacimiento: d.fechaNacimiento || null,
	objetivo: d.objetivo || null,
});
const pinLegible = (pin: string) => `${pin.slice(0, 3)} ${pin.slice(3)}`;

function Aviso({ mensaje }: { mensaje: Mensaje | null }) {
	return (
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
	);
}

/** Tarjeta del PIN inicial: se muestra una vez y no se puede volver a pedir. */
function TarjetaPin({ nombre, pin, cerrar }: { nombre: string; pin: string; cerrar: () => void }) {
	return (
		<section aria-labelledby="t-pin" className="animar-entrada flex flex-col gap-3 border border-cobre bg-carbon-2 p-5">
			<h2 id="t-pin" className="text-xs tracking-[0.18em] text-cobre uppercase">
				PIN inicial de {nombre}
			</h2>
			<p className="font-titular text-[52px] leading-none tracking-[0.12em] text-white" data-testid="pin-inicial">
				{pinLegible(pin)}
			</p>
			<p className="text-sm">
				Entrégaselo ahora: no se vuelve a mostrar. Al ingresar con su DNI y este PIN, el sistema le pedirá uno nuevo.
			</p>
			<button type="button" className="boton boton-linea self-start" onClick={cerrar}>
				Ya lo entregué
			</button>
		</section>
	);
}

function CamposSocio({ datos, cambiar }: { datos: Datos; cambiar: (d: Datos) => void }) {
	const poner = (k: keyof Datos) => (e: { target: { value: string } }) => cambiar({ ...datos, [k]: e.target.value });
	return (
		<div className="grid gap-4 sm:grid-cols-2">
			<div>
				<label htmlFor="s-dni" className="etiqueta">
					DNI
				</label>
				<input
					id="s-dni"
					inputMode="numeric"
					autoComplete="off"
					required
					pattern="\d{8}"
					maxLength={8}
					value={datos.dni}
					onChange={(e) => cambiar({ ...datos, dni: e.target.value.replace(/\D/g, "").slice(0, 8) })}
					className="campo"
				/>
			</div>
			<div>
				<label htmlFor="s-nombre" className="etiqueta">
					Nombre completo
				</label>
				<input id="s-nombre" autoComplete="off" required minLength={3} maxLength={80} value={datos.nombre} onChange={poner("nombre")} className="campo" />
			</div>
			<div>
				<label htmlFor="s-celular" className="etiqueta">
					Celular
				</label>
				<input
					id="s-celular"
					inputMode="tel"
					autoComplete="off"
					pattern="9\d{8}"
					placeholder="9xxxxxxxx"
					value={datos.celular}
					onChange={(e) => cambiar({ ...datos, celular: e.target.value.replace(/\D/g, "").slice(0, 9) })}
					className="campo"
				/>
			</div>
			<div>
				<label htmlFor="s-nacimiento" className="etiqueta">
					Fecha de nacimiento
				</label>
				<input id="s-nacimiento" type="date" max={new Date().toISOString().slice(0, 10)} value={datos.fechaNacimiento} onChange={poner("fechaNacimiento")} className="campo" />
			</div>
			<div className="sm:col-span-2">
				<label htmlFor="s-objetivo" className="etiqueta">
					Objetivo
				</label>
				<select id="s-objetivo" value={datos.objetivo} onChange={poner("objetivo")} className="campo">
					<option value="">Sin indicar</option>
					{Object.entries(OBJETIVOS).map(([v, t]) => (
						<option key={v} value={v}>
							{t}
						</option>
					))}
				</select>
			</div>
		</div>
	);
}

function NuevoSocio({ listo, cancelar }: { listo: () => void; cancelar: () => void }) {
	const [datos, ponerDatos] = useState(VACIO);
	const [mensaje, ponerMensaje] = useState<Mensaje | null>(null);
	const [enviando, ponerEnviando] = useState(false);
	const [pin, ponerPin] = useState<{ nombre: string; pin: string } | null>(null);

	async function guardar(e: FormEvent) {
		e.preventDefault();
		ponerEnviando(true);
		ponerMensaje(null);
		try {
			const r = await pedir<{ socio: Ficha; pinInicial: string }>("/socios", { metodo: "POST", cuerpo: aCuerpo(datos) });
			ponerPin({ nombre: r.socio.nombre, pin: r.pinInicial });
			listo();
		} catch (err) {
			ponerMensaje({ ok: false, texto: err instanceof Error ? err.message : "No se pudo registrar" });
		} finally {
			ponerEnviando(false);
		}
	}

	if (pin) return <TarjetaPin nombre={pin.nombre} pin={pin.pin} cerrar={cancelar} />;
	return (
		<form onSubmit={guardar} aria-labelledby="t-nuevo" className="animar-entrada flex flex-col gap-4 border border-white/10 bg-carbon-2 p-5">
			<h2 id="t-nuevo" className="font-titulo text-[24px]">
				Registrar socio
			</h2>
			<CamposSocio datos={datos} cambiar={ponerDatos} />
			<Aviso mensaje={mensaje} />
			<div className="flex flex-wrap gap-3">
				<button type="submit" disabled={enviando} className="boton">
					{enviando ? "Registrando…" : "Registrar y ver PIN"}
				</button>
				<button type="button" className="boton boton-linea" onClick={cancelar}>
					Cancelar
				</button>
			</div>
		</form>
	);
}

function EditarSocio({ id, esAdmin, listo, cerrar }: { id: number; esAdmin: boolean; listo: () => void; cerrar: (aviso?: string) => void }) {
	const [ficha, ponerFicha] = useState<Ficha | null>(null);
	const [datos, ponerDatos] = useState(VACIO);
	const [mensaje, ponerMensaje] = useState<Mensaje | null>(null);
	const [enviando, ponerEnviando] = useState(false);
	const [pin, ponerPin] = useState<string | null>(null);
	const [confirmarPin, ponerConfirmarPin] = useState(false);
	const [borrar, ponerBorrar] = useState(false);
	const [palabra, ponerPalabra] = useState("");

	useEffect(() => {
		pedir<Ficha>(`/socios/${id}`)
			.then((f) => {
				ponerFicha(f);
				ponerDatos(deFicha(f));
			})
			.catch((e: Error) => ponerMensaje({ ok: false, texto: e.message }));
	}, [id]);

	async function accion(hacer: () => Promise<void>) {
		ponerEnviando(true);
		ponerMensaje(null);
		try {
			await hacer();
		} catch (err) {
			ponerMensaje({ ok: false, texto: err instanceof Error ? err.message : "No se pudo completar" });
		} finally {
			ponerEnviando(false);
		}
	}

	const guardar = (e: FormEvent) => {
		e.preventDefault();
		return accion(async () => {
			const f = await pedir<Ficha>(`/socios/${id}`, { metodo: "PATCH", cuerpo: aCuerpo(datos) });
			ponerFicha(f);
			ponerMensaje({ ok: true, texto: "Cambios guardados." });
			listo();
		});
	};
	const alternarActivo = () =>
		accion(async () => {
			const f = await pedir<Ficha>(`/socios/${id}`, { metodo: "PATCH", cuerpo: { activo: !ficha!.activo } });
			ponerFicha(f);
			ponerMensaje({ ok: true, texto: f.activo ? "Socio reactivado: ya puede ingresar." : "Socio desactivado: no podrá ingresar ni marcar entrada." });
			listo();
		});
	const nuevoPin = () =>
		accion(async () => {
			const r = await pedir<{ pinInicial: string }>(`/socios/${id}/reiniciar-pin`, { metodo: "POST" });
			ponerConfirmarPin(false);
			ponerPin(r.pinInicial);
		});
	const eliminar = () =>
		accion(async () => {
			await pedir(`/socios/${id}/datos`, { metodo: "DELETE", cuerpo: { confirmacion: palabra } });
			listo();
			cerrar("Datos personales eliminados. Sus visitas siguen contando en los reportes, sin su nombre ni su DNI.");
		});

	if (pin && ficha) return <TarjetaPin nombre={ficha.nombre} pin={pin} cerrar={() => ponerPin(null)} />;
	if (!ficha) return <Aviso mensaje={mensaje} />;

	return (
		<div className="animar-entrada flex flex-col gap-5 border border-white/10 bg-carbon-2 p-5">
			<div className="flex flex-wrap items-start justify-between gap-3">
				<div>
					<h2 className="font-titulo text-[24px] leading-tight">{ficha.nombre}</h2>
					<p className="text-sm">
						{ficha.activo ? "Activo" : "Desactivado"} · {ficha.rutina ?? "Sin rutina"}
					</p>
				</div>
				<div className="flex gap-4">
					{esAdmin && (
						<Link to={`/socios/${id}`} className="text-sm text-cobre-2 hover:text-white">
							Ver progreso →
						</Link>
					)}
					<button type="button" onClick={() => cerrar()} className="text-sm text-white/70 hover:text-white">
						Cerrar
					</button>
				</div>
			</div>

			<form onSubmit={guardar} aria-label="Datos del socio" className="flex flex-col gap-4">
				<CamposSocio datos={datos} cambiar={ponerDatos} />
				<button type="submit" disabled={enviando} className="boton self-start">
					Guardar cambios
				</button>
			</form>

			<Aviso mensaje={mensaje} />

			<div className="flex flex-wrap gap-3 border-t border-white/10 pt-5">
				{confirmarPin ? (
					<div className="flex flex-wrap items-center gap-3">
						<span className="text-sm">El PIN actual dejará de funcionar.</span>
						<button type="button" disabled={enviando} className="boton" onClick={nuevoPin}>
							Sí, dar PIN nuevo
						</button>
						<button type="button" className="boton boton-linea" onClick={() => ponerConfirmarPin(false)}>
							No
						</button>
					</div>
				) : (
					<>
						<button type="button" className="boton boton-linea" onClick={() => ponerConfirmarPin(true)}>
							Reiniciar PIN
						</button>
						<button type="button" disabled={enviando} className="boton boton-linea" onClick={alternarActivo}>
							{ficha.activo ? "Desactivar" : "Reactivar"}
						</button>
					</>
				)}
			</div>

			{esAdmin && (
				<section aria-labelledby="t-borrar" className="flex flex-col gap-3 border border-error/40 p-4">
					<h3 id="t-borrar" className="text-xs tracking-[0.18em] text-error uppercase">
						Eliminar datos personales
					</h3>
					<p className="text-sm">
						Solo a pedido del socio (Ley 29733). Se borran su nombre, DNI, celular, fecha de nacimiento, PIN, mediciones y rutinas
						marcadas. Sus visitas quedan sin datos que lo identifiquen, para que los reportes no cambien. No se puede deshacer.
					</p>
					{borrar ? (
						<div className="flex flex-col gap-3">
							<label htmlFor="s-confirmar" className="etiqueta">
								Escribe ELIMINAR para confirmar
							</label>
							<input id="s-confirmar" autoComplete="off" value={palabra} onChange={(e) => ponerPalabra(e.target.value)} className="campo" />
							<div className="flex flex-wrap gap-3">
								<button
									type="button"
									disabled={palabra !== "ELIMINAR" || enviando}
									onClick={eliminar}
									className="boton border-error bg-error text-carbon-2 hover:text-error"
								>
									Eliminar para siempre
								</button>
								<button type="button" className="boton boton-linea" onClick={() => (ponerBorrar(false), ponerPalabra(""))}>
									Cancelar
								</button>
							</div>
						</div>
					) : (
						<button type="button" className="boton boton-linea self-start border-error/60" onClick={() => ponerBorrar(true)}>
							Eliminar datos…
						</button>
					)}
				</section>
			)}
		</div>
	);
}

export function Socios() {
	const { usuario } = useSesion();
	const gestiona = usuario?.rol === "recepcion" || usuario?.rol === "admin";
	const esAdmin = usuario?.rol === "admin";
	const [q, ponerQ] = useState("");
	const [activos, ponerActivos] = useState(true);
	const [socios, ponerSocios] = useState<Socio[] | null>(null);
	const [panel, ponerPanel] = useState<"nuevo" | number | null>(null);
	const [aviso, ponerAviso] = useState<Mensaje | null>(null);

	const buscar = useCallback(() => {
		const p = new URLSearchParams({ activo: activos ? "1" : "0" });
		if (q.trim()) p.set("q", q.trim());
		return pedir<Socio[]>(`/socios?${p}`)
			.then(ponerSocios)
			.catch(() => ponerSocios([]));
	}, [q, activos]);

	useEffect(() => {
		const t = setTimeout(buscar, 250);
		return () => clearTimeout(t);
	}, [buscar]);

	return (
		<div className="flex max-w-3xl flex-col gap-5">
			<header className="flex flex-wrap items-end justify-between gap-4">
				<div>
					<div className="flex items-center gap-3 text-xs tracking-[0.26em] text-cobre uppercase">
						<span className="h-px w-8 bg-cobre" />
						Socios
					</div>
					<h1 className="mt-2 font-titulo text-[36px] leading-tight">{gestiona ? "Socios del gimnasio" : "Buscar socio"}</h1>
				</div>
				{gestiona && panel !== "nuevo" && (
					<button type="button" className="boton" onClick={() => (ponerPanel("nuevo"), ponerAviso(null))}>
						Registrar socio
					</button>
				)}
			</header>

			{panel === "nuevo" && <NuevoSocio listo={buscar} cancelar={() => ponerPanel(null)} />}
			{typeof panel === "number" && (
				<EditarSocio
					key={panel}
					id={panel}
					esAdmin={esAdmin}
					listo={buscar}
					cerrar={(texto) => {
						ponerPanel(null);
						ponerAviso(texto ? { ok: true, texto } : null);
					}}
				/>
			)}
			<Aviso mensaje={aviso} />

			<div className="flex flex-wrap items-end gap-3">
				<div className="min-w-0 flex-1">
					<label htmlFor="buscar" className="etiqueta">
						Nombre o DNI
					</label>
					<input id="buscar" type="search" value={q} onChange={(e) => ponerQ(e.target.value)} className="campo" autoComplete="off" />
				</div>
				{gestiona && (
					<div role="group" aria-label="Estado" className="flex">
						<button type="button" aria-pressed={activos} className={`chip h-[52px] ${activos ? "chip-on" : ""}`} onClick={() => ponerActivos(true)}>
							Activos
						</button>
						<button type="button" aria-pressed={!activos} className={`chip h-[52px] ${!activos ? "chip-on" : ""}`} onClick={() => ponerActivos(false)}>
							Desactivados
						</button>
					</div>
				)}
			</div>

			{socios === null ? (
				<p className="text-sm">Cargando…</p>
			) : socios.length === 0 ? (
				<p className="text-sm text-white/60">No encontramos socios con esa búsqueda.</p>
			) : (
				<ul className="border-t border-white/10">
					{socios.map((s) => {
						const contenido = (
							<>
								<span className="min-w-0 flex-1">
									<span className="block truncate text-white">{s.nombre}</span>
									<span className="text-[13px]">
										DNI {s.dni} · {s.rutina ?? "Sin rutina"}
									</span>
								</span>
								<span className="text-sm text-cobre-2">{gestiona ? "Editar →" : "Ver progreso →"}</span>
							</>
						);
						return (
							<li key={s.id} className="border-b border-white/10">
								{gestiona ? (
									<button
										type="button"
										onClick={() => {
											ponerPanel(s.id);
											ponerAviso(null);
											window.scrollTo({ top: 0, behavior: "smooth" });
										}}
										aria-current={panel === s.id}
										className="flex min-h-14 w-full items-center gap-4 py-2 text-left hover:bg-white/5 aria-[current=true]:bg-white/5"
									>
										{contenido}
									</button>
								) : (
									<Link to={`/socios/${s.id}`} className="flex min-h-14 items-center gap-4 py-2 hover:bg-white/5">
										{contenido}
									</Link>
								)}
							</li>
						);
					})}
				</ul>
			)}
		</div>
	);
}
