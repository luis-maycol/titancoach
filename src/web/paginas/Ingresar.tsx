import { useEffect, useRef, useState, type FormEvent } from "react";
import { Navigate, useNavigate } from "react-router";
import { InstalarApp } from "../componentes/InstalarApp";
import { ErrorDeApi, pedir } from "../lib/api";
import { INICIO_POR_ROL, useSesion, type Usuario } from "../lib/sesion";
import { cargarTurnstile } from "../lib/turnstile";

// T020: pantalla Ingresar según el prototipo de Claude Design (FR-001, FR-005, FR-007).

type EstadoVerificacion = "cargando" | "listo" | "error";

function dniDeLaPortada(): string {
	try {
		const dni = sessionStorage.getItem("tc_dni") ?? "";
		sessionStorage.removeItem("tc_dni");
		return dni.replace(/\D/g, "").slice(0, 8);
	} catch {
		return "";
	}
}

export function Ingresar() {
	const { usuario, ponerUsuario } = useSesion();
	const navegar = useNavigate();
	// El DNI que se escribió en la portada llega por sessionStorage, no en la URL: así no queda en
	// el historial ni en los registros de Cloudflare (T052).
	const [dni, ponerDni] = useState(dniDeLaPortada);
	const [clave, ponerClave] = useState("");
	const [token, ponerToken] = useState<string | null>(null);
	const [verificacion, ponerVerificacion] = useState<EstadoVerificacion>("cargando");
	const [error, ponerError] = useState<string | null>(null);
	const [enviando, ponerEnviando] = useState(false);
	const cajaWidget = useRef<HTMLDivElement>(null);
	const idWidget = useRef<string | null>(null);

	useEffect(() => {
		let vivo = true;
		(async () => {
			try {
				const [{ turnstileSiteKey }, turnstile] = await Promise.all([
					pedir<{ turnstileSiteKey: string }>("/publico"),
					cargarTurnstile(),
				]);
				if (!vivo || !cajaWidget.current) return;
				idWidget.current = turnstile.render(cajaWidget.current, {
					sitekey: turnstileSiteKey,
					theme: "dark",
					language: "es",
					callback: (t) => {
						ponerToken(t);
						ponerVerificacion("listo");
					},
					"expired-callback": () => {
						ponerToken(null);
						ponerVerificacion("cargando");
					},
					"error-callback": () => ponerVerificacion("error"),
				});
			} catch {
				if (vivo) ponerVerificacion("error");
			}
		})();
		return () => {
			vivo = false;
			if (idWidget.current) window.turnstile?.remove(idWidget.current);
		};
	}, []);

	if (usuario) {
		return <Navigate to={usuario.debeCambiarClave ? "/cambiar-clave" : INICIO_POR_ROL[usuario.rol]} replace />;
	}

	const dniCompleto = dni.length === 8;
	const puedeEnviar = dniCompleto && clave.length > 0 && token !== null && !enviando;

	async function enviar(e: FormEvent) {
		e.preventDefault();
		if (!puedeEnviar) return;
		ponerEnviando(true);
		ponerError(null);
		try {
			const r = await pedir<{ usuario: Usuario }>("/auth/ingresar", {
				metodo: "POST",
				cuerpo: { dni, clave, turnstile: token },
			});
			ponerUsuario(r.usuario);
			navegar(r.usuario.debeCambiarClave ? "/cambiar-clave" : INICIO_POR_ROL[r.usuario.rol], { replace: true });
		} catch (err) {
			ponerError(err instanceof ErrorDeApi ? err.message : "Algo salió mal. Inténtalo de nuevo.");
			ponerClave("");
			// Cada token de Turnstile sirve una sola vez: se pide uno nuevo.
			ponerToken(null);
			ponerVerificacion("cargando");
			if (idWidget.current) window.turnstile?.reset(idWidget.current);
		} finally {
			ponerEnviando(false);
		}
	}

	return (
		<div className="relative min-h-dvh overflow-hidden">
			<div aria-hidden="true" className="absolute inset-x-0 top-0 h-[360px] overflow-hidden">
				<div className="animar-foto h-full bg-[url(/img/portada.webp)] bg-cover bg-center" />
				<div className="absolute inset-0 bg-carbon-2/55" />
				<div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-b from-transparent to-carbon" />
			</div>

			<div className="relative mx-auto flex min-h-dvh max-w-[420px] flex-col px-7 pt-16">
				<div className="animar-entrada text-center">
					<div className="font-titulo text-[34px] leading-none text-white">TitanCoach</div>
					<div className="mt-2 text-[11px] tracking-[0.3em] text-cobre-2 uppercase">Titán Gym Fitness · Satipo</div>
				</div>

				<h1 className="animar-entrada mt-36 font-titular text-[40px] leading-none [animation-delay:.15s]">
					Hola de nuevo
				</h1>
				<p className="animar-entrada mt-1 mb-6 [animation-delay:.25s]">Entra con tu DNI y tu clave.</p>

				<form onSubmit={enviar} noValidate className="animar-entrada flex flex-col gap-3.5 [animation-delay:.35s]">
					<div>
						<label htmlFor="dni" className="etiqueta">
							DNI
						</label>
						<input
							id="dni"
							name="dni"
							inputMode="numeric"
							autoComplete="username"
							maxLength={8}
							placeholder="8 dígitos"
							value={dni}
							onChange={(e) => ponerDni(e.target.value.replace(/\D/g, "").slice(0, 8))}
							className="campo tracking-[0.12em]"
						/>
						<div aria-hidden="true" className="mt-1.5 flex gap-[3px]">
							{Array.from({ length: 8 }, (_, i) => (
								<span
									key={i}
									className={`h-[3px] flex-1 transition-colors duration-300 ${
										i < dni.length ? (dniCompleto ? "bg-bajo-claro" : "bg-cobre") : "bg-white/10"
									}`}
								/>
							))}
						</div>
					</div>

					<div>
						<label htmlFor="clave" className="etiqueta">
							PIN o contraseña
						</label>
						<input
							id="clave"
							name="clave"
							type="password"
							autoComplete="current-password"
							value={clave}
							onChange={(e) => ponerClave(e.target.value)}
							className="campo"
						/>
					</div>

					<div className="min-h-[65px]" ref={cajaWidget} />
					<p role="status" className="-mt-2 text-[13px] text-white/60">
						{verificacion === "cargando" && "Comprobando que eres una persona…"}
						{verificacion === "listo" && "Verificado por Cloudflare Turnstile"}
						{verificacion === "error" && "No se pudo cargar la verificación. Recarga la página."}
					</p>

					<div aria-live="assertive">
						{error && (
							<p className="border border-error/50 bg-error/10 px-4 py-3 text-sm text-white">{error}</p>
						)}
					</div>

					<button type="submit" disabled={!puedeEnviar} className="boton">
						{enviando ? "Ingresando…" : "Ingresar"}
					</button>
				</form>

				<InstalarApp className="mt-4" />

				<p className="mt-auto pt-10 pb-7 text-center text-[13px]">¿Olvidaste tu clave? Pídela en recepción.</p>
			</div>
		</div>
	);
}
