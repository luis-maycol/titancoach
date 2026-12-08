import { useEffect, useState, type FormEvent } from "react";
import { ETIQUETA_NIVEL, nivelAforo } from "@shared/aforo";
import { NOMBRE_DIA, type DiaSemana, type Horario } from "@shared/horario";
import { pedir } from "../lib/api";
import { useSesion } from "../lib/sesion";

// T050: configuración del administrador (FR-008, FR-028): aforo máximo con el nivel recalculado al
// momento, horario por día y cuentas del personal (crear, editar, desactivar, nueva contraseña).

type Franja = [string, string] | null;
interface Config {
	aforoMax: number;
	horario: Record<`${DiaSemana}`, Franja>;
}
interface Persona {
	id: number;
	dni: string;
	nombre: string;
	rol: "admin" | "entrenador" | "recepcion";
	activo: boolean;
	debeCambiarClave: boolean;
}
interface Mensaje {
	ok: boolean;
	texto: string;
}

const DIAS: DiaSemana[] = [1, 2, 3, 4, 5, 6, 7];
const ROL: Record<Persona["rol"], string> = { admin: "Administrador", entrenador: "Entrenador", recepcion: "Recepción" };
const COLOR_NIVEL = { bajo: "text-bajo-claro", moderado: "text-moderado", lleno: "text-lleno" } as const;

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

function Titulo({ eyebrow, children, id }: { eyebrow: string; children: string; id: string }) {
	return (
		<div>
			<div className="text-xs tracking-[0.22em] text-cobre uppercase">{eyebrow}</div>
			<h2 id={id} className="mt-1 font-titulo text-[26px]">
				{children}
			</h2>
		</div>
	);
}

function AforoYHorario() {
	const [config, ponerConfig] = useState<Config | null>(null);
	const [dentro, ponerDentro] = useState(0);
	const [mensaje, ponerMensaje] = useState<Mensaje | null>(null);
	const [enviando, ponerEnviando] = useState(false);

	useEffect(() => {
		pedir<Config>("/config")
			.then(ponerConfig)
			.catch((e: Error) => ponerMensaje({ ok: false, texto: e.message }));
		pedir<{ dentro: number }>("/aforo")
			.then((a) => ponerDentro(a.dentro))
			.catch(() => {});
	}, []);

	if (!config) return <Aviso mensaje={mensaje} />;

	const max = config.aforoMax;
	const valido = Number.isInteger(max) && max >= 5 && max <= 500;
	const estado = valido ? nivelAforo(dentro, max) : null;
	const ponerMax = (n: number) => ponerConfig({ ...config, aforoMax: n });
	const ponerFranja = (dia: DiaSemana, f: Franja) => ponerConfig({ ...config, horario: { ...config.horario, [dia]: f } });

	async function guardar(e: FormEvent) {
		e.preventDefault();
		ponerEnviando(true);
		ponerMensaje(null);
		try {
			ponerConfig(await pedir<Config>("/config", { metodo: "PUT", cuerpo: config }));
			ponerMensaje({ ok: true, texto: "Configuración guardada. La portada y recepción ya usan el aforo y el horario nuevos." });
		} catch (err) {
			ponerMensaje({ ok: false, texto: err instanceof Error ? err.message : "No se pudo guardar" });
		} finally {
			ponerEnviando(false);
		}
	}

	return (
		<form onSubmit={guardar} className="flex flex-col gap-8">
			<section aria-labelledby="t-aforo" className="flex flex-col gap-4">
				<Titulo eyebrow="Aforo" id="t-aforo">
					¿Cuántas personas caben?
				</Titulo>
				<div className="flex flex-wrap items-end gap-5">
					<div>
						<label htmlFor="c-aforo" className="etiqueta">
							Aforo máximo
						</label>
						<div className="mt-1.5 flex items-stretch">
							<button type="button" aria-label="Quitar 1" className="mini h-[52px] w-12 text-xl" onClick={() => ponerMax(Math.max(5, max - 1))}>
								−
							</button>
							<input
								id="c-aforo"
								inputMode="numeric"
								value={Number.isNaN(max) ? "" : String(max)}
								onChange={(e) => ponerMax(Number.parseInt(e.target.value.replace(/\D/g, "").slice(0, 3), 10))}
								className="campo mt-0 w-24 text-center font-titular text-2xl"
							/>
							<button type="button" aria-label="Sumar 1" className="mini h-[52px] w-12 text-xl" onClick={() => ponerMax(Math.min(500, (max || 0) + 1))}>
								+
							</button>
						</div>
					</div>
					<p aria-live="polite" className="min-h-[52px] w-full border border-white/10 bg-carbon-2 px-4 py-3 text-sm sm:w-auto sm:flex-1" data-testid="aforo-vista">
						{estado ? (
							<>
								Ahora hay <b className="text-white">{dentro}</b> personas dentro: con este aforo sería el{" "}
								<b className="text-white">{estado.pct} %</b> · <b className={COLOR_NIVEL[estado.nivel]}>{ETIQUETA_NIVEL[estado.nivel]}</b>
							</>
						) : (
							"El aforo va de 5 a 500 personas."
						)}
					</p>
				</div>
			</section>

			<section aria-labelledby="t-horario" className="flex flex-col gap-3">
				<Titulo eyebrow="Horario" id="t-horario">
					Horario de atención
				</Titulo>
				<p className="text-sm">Hora de Perú. Fuera de este horario la portada dice que está cerrado y las visitas abiertas se cierran solas.</p>
				<ul className="border-t border-white/10">
					{DIAS.map((d) => {
						const f = config.horario[d];
						const nombre = NOMBRE_DIA[d];
						return (
							<li key={d} className="flex min-h-16 flex-wrap items-center gap-x-4 gap-y-2 border-b border-white/10 py-2">
								<label className="flex w-36 cursor-pointer items-center gap-3">
									<input
										type="checkbox"
										checked={!!f}
										onChange={(e) => ponerFranja(d, e.target.checked ? (d === 6 ? ["06:00", "11:00"] : ["17:00", "22:00"]) : null)}
										className="size-5 accent-[#c48f46]"
									/>
									<span className="text-white">{nombre}</span>
								</label>
								{f ? (
									<div className="flex items-center gap-2">
										<input
											type="time"
											aria-label={`${nombre}: abre`}
											value={f[0]}
											onChange={(e) => ponerFranja(d, [e.target.value, f[1]])}
											className="campo mt-0 h-11 w-32 text-base"
										/>
										<span aria-hidden="true">a</span>
										<input
											type="time"
											aria-label={`${nombre}: cierra`}
											value={f[1]}
											onChange={(e) => ponerFranja(d, [f[0], e.target.value])}
											className="campo mt-0 h-11 w-32 text-base"
										/>
										{f[0] >= f[1] && <span className="text-sm text-error">Cierra antes de abrir</span>}
									</div>
								) : (
									<span className="text-sm text-white/55">Cerrado</span>
								)}
							</li>
						);
					})}
				</ul>
			</section>

			<Aviso mensaje={mensaje} />
			<button type="submit" disabled={enviando || !valido} className="boton self-start">
				{enviando ? "Guardando…" : "Guardar aforo y horario"}
			</button>
		</form>
	);
}

const NUEVA = { dni: "", nombre: "", rol: "recepcion" as "entrenador" | "recepcion", clave: "" };

function Personal() {
	const { usuario } = useSesion();
	const [lista, ponerLista] = useState<Persona[] | null>(null);
	const [nueva, ponerNueva] = useState<typeof NUEVA | null>(null);
	const [editando, ponerEditando] = useState<{ id: number; nombre: string; rol: "entrenador" | "recepcion"; clave: string } | null>(null);
	const [mensaje, ponerMensaje] = useState<Mensaje | null>(null);
	const [enviando, ponerEnviando] = useState(false);

	const cargar = () => pedir<Persona[]>("/personal").then(ponerLista);
	useEffect(() => {
		cargar().catch((e: Error) => ponerMensaje({ ok: false, texto: e.message }));
	}, []);

	async function accion(hacer: () => Promise<string>) {
		ponerEnviando(true);
		ponerMensaje(null);
		try {
			const texto = await hacer();
			await cargar();
			ponerMensaje({ ok: true, texto });
		} catch (err) {
			ponerMensaje({ ok: false, texto: err instanceof Error ? err.message : "No se pudo completar" });
		} finally {
			ponerEnviando(false);
		}
	}

	const crear = (e: FormEvent) => {
		e.preventDefault();
		return accion(async () => {
			const p = await pedir<Persona>("/personal", { metodo: "POST", cuerpo: nueva });
			ponerNueva(null);
			return `${p.nombre} ya puede ingresar con su DNI y la contraseña inicial; al entrar la cambiará.`;
		});
	};
	const guardar = (e: FormEvent) => {
		e.preventDefault();
		const ed = editando!;
		return accion(async () => {
			await pedir(`/personal/${ed.id}`, { metodo: "PATCH", cuerpo: { nombre: ed.nombre, rol: ed.rol, ...(ed.clave ? { clave: ed.clave } : {}) } });
			ponerEditando(null);
			return ed.clave ? "Cambios guardados. Entrégale la contraseña nueva; deberá cambiarla al entrar." : "Cambios guardados.";
		});
	};
	const alternar = (p: Persona) =>
		accion(async () => {
			await pedir(`/personal/${p.id}`, { metodo: "PATCH", cuerpo: { activo: !p.activo } });
			return p.activo ? `${p.nombre} ya no puede ingresar.` : `${p.nombre} puede volver a ingresar.`;
		});

	return (
		<section aria-labelledby="t-personal" className="flex flex-col gap-4">
			<div className="flex flex-wrap items-end justify-between gap-3">
				<Titulo eyebrow="Personal" id="t-personal">
					Cuentas del equipo
				</Titulo>
				{!nueva && (
					<button type="button" className="boton boton-linea" onClick={() => (ponerNueva({ ...NUEVA }), ponerEditando(null))}>
						Agregar persona
					</button>
				)}
			</div>

			{nueva && (
				<form onSubmit={crear} aria-label="Nueva cuenta del personal" className="animar-entrada grid gap-4 border border-white/10 bg-carbon-2 p-5 sm:grid-cols-2">
					<div>
						<label htmlFor="p-dni" className="etiqueta">
							DNI
						</label>
						<input
							id="p-dni"
							inputMode="numeric"
							required
							pattern="\d{8}"
							value={nueva.dni}
							onChange={(e) => ponerNueva({ ...nueva, dni: e.target.value.replace(/\D/g, "").slice(0, 8) })}
							className="campo"
							autoComplete="off"
						/>
					</div>
					<div>
						<label htmlFor="p-nombre" className="etiqueta">
							Nombre completo
						</label>
						<input id="p-nombre" required minLength={3} maxLength={80} value={nueva.nombre} onChange={(e) => ponerNueva({ ...nueva, nombre: e.target.value })} className="campo" autoComplete="off" />
					</div>
					<div>
						<label htmlFor="p-rol" className="etiqueta">
							Rol
						</label>
						<select id="p-rol" value={nueva.rol} onChange={(e) => ponerNueva({ ...nueva, rol: e.target.value as "entrenador" | "recepcion" })} className="campo">
							<option value="recepcion">Recepción</option>
							<option value="entrenador">Entrenador</option>
						</select>
					</div>
					<div>
						<label htmlFor="p-clave" className="etiqueta">
							Contraseña inicial
						</label>
						<input id="p-clave" type="text" required minLength={8} maxLength={128} value={nueva.clave} onChange={(e) => ponerNueva({ ...nueva, clave: e.target.value })} className="campo" autoComplete="new-password" />
					</div>
					<div className="flex flex-wrap gap-3 sm:col-span-2">
						<button type="submit" disabled={enviando} className="boton">
							Crear cuenta
						</button>
						<button type="button" className="boton boton-linea" onClick={() => ponerNueva(null)}>
							Cancelar
						</button>
					</div>
				</form>
			)}

			<Aviso mensaje={mensaje} />

			{lista && (
				<ul className="border-t border-white/10">
					{lista.map((p) => (
						<li key={p.id} className="border-b border-white/10 py-3">
							{editando?.id === p.id ? (
								<form onSubmit={guardar} aria-label={`Editar a ${p.nombre}`} className="animar-entrada grid gap-3 sm:grid-cols-3">
									<div>
										<label htmlFor="e-nombre" className="etiqueta">
											Nombre
										</label>
										<input id="e-nombre" required minLength={3} value={editando.nombre} onChange={(e) => ponerEditando({ ...editando, nombre: e.target.value })} className="campo h-12" />
									</div>
									<div>
										<label htmlFor="e-rol" className="etiqueta">
											Rol
										</label>
										<select id="e-rol" value={editando.rol} onChange={(e) => ponerEditando({ ...editando, rol: e.target.value as "entrenador" | "recepcion" })} className="campo h-12">
											<option value="recepcion">Recepción</option>
											<option value="entrenador">Entrenador</option>
										</select>
									</div>
									<div>
										<label htmlFor="e-clave" className="etiqueta">
											Contraseña nueva <span className="tracking-normal normal-case">(opcional)</span>
										</label>
										<input id="e-clave" minLength={8} value={editando.clave} onChange={(e) => ponerEditando({ ...editando, clave: e.target.value })} className="campo h-12" autoComplete="new-password" />
									</div>
									<div className="flex flex-wrap gap-3 sm:col-span-3">
										<button type="submit" disabled={enviando} className="boton">
											Guardar
										</button>
										<button type="button" className="boton boton-linea" onClick={() => ponerEditando(null)}>
											Cancelar
										</button>
									</div>
								</form>
							) : (
								<div className="flex flex-wrap items-center gap-x-4 gap-y-2">
									<div className="min-w-48 flex-1">
										<div className={`break-words ${p.activo ? "text-white" : "text-white/50 line-through"}`}>{p.nombre}</div>
										<div className="text-[13px]">
											{ROL[p.rol]} · DNI {p.dni}
											{!p.activo && " · desactivada"}
											{p.activo && p.debeCambiarClave && " · aún no cambia su contraseña"}
										</div>
									</div>
									{p.rol === "admin" ? (
										<span className="text-[13px] text-white/50">{p.id === usuario?.id ? "Tu cuenta" : "Administrador"}</span>
									) : (
										<div className="flex gap-2">
											<button
												type="button"
												className="chip"
												aria-label={`Editar a ${p.nombre}`}
												onClick={() => (ponerEditando({ id: p.id, nombre: p.nombre, rol: p.rol as "entrenador" | "recepcion", clave: "" }), ponerNueva(null))}
											>
												Editar
											</button>
											<button type="button" className="chip" disabled={enviando} aria-label={`${p.activo ? "Desactivar" : "Reactivar"} a ${p.nombre}`} onClick={() => alternar(p)}>
												{p.activo ? "Desactivar" : "Reactivar"}
											</button>
										</div>
									)}
								</div>
							)}
						</li>
					))}
				</ul>
			)}
		</section>
	);
}

export function Configuracion() {
	return (
		<div className="flex max-w-3xl flex-col gap-10">
			<header>
				<div className="flex items-center gap-3 text-xs tracking-[0.26em] text-cobre uppercase">
					<span className="h-px w-8 bg-cobre" />
					Configuración
				</div>
				<h1 className="mt-2 font-titulo text-[36px] leading-tight">Ajustes del gimnasio</h1>
			</header>
			<AforoYHorario />
			<div className="h-px bg-white/10" />
			<Personal />
		</div>
	);
}
