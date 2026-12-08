import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import { ErrorDeApi, pedir } from "../lib/api";
import { INICIO_POR_ROL, useSesion } from "../lib/sesion";

// FR-007: en el primer ingreso se cambia la clave inicial. El socio elige un PIN de 6 dígitos;
// el personal, una contraseña de al menos 8 caracteres.

export function CambiarClave() {
	const { usuario, ponerUsuario, salir } = useSesion();
	const navegar = useNavigate();
	const [actual, ponerActual] = useState("");
	const [nueva, ponerNueva] = useState("");
	const [repetida, ponerRepetida] = useState("");
	const [error, ponerError] = useState<string | null>(null);
	const [enviando, ponerEnviando] = useState(false);
	if (!usuario) return null;

	const esSocio = usuario.rol === "socio";
	const formaValida = esSocio ? /^\d{6}$/.test(nueva) : nueva.length >= 8;
	const coinciden = nueva === repetida;

	async function enviar(e: FormEvent) {
		e.preventDefault();
		if (!formaValida || !coinciden || !actual) return;
		ponerEnviando(true);
		ponerError(null);
		try {
			await pedir("/auth/cambiar-clave", { metodo: "POST", cuerpo: { actual, nueva } });
			ponerUsuario({ ...usuario!, debeCambiarClave: false });
			navegar(INICIO_POR_ROL[usuario!.rol], { replace: true });
		} catch (err) {
			ponerError(err instanceof ErrorDeApi ? err.message : "Algo salió mal. Inténtalo de nuevo.");
		} finally {
			ponerEnviando(false);
		}
	}

	const soloDigitos = (v: string) => (esSocio ? v.replace(/\D/g, "").slice(0, 6) : v);

	return (
		<div className="mx-auto flex min-h-dvh max-w-[420px] flex-col px-7 pt-16 pb-10">
			<div className="font-titulo text-2xl text-white">TitanCoach</div>
			<h1 className="mt-14 font-titular text-[36px] leading-tight">
				{usuario.debeCambiarClave ? "Crea tu clave" : "Cambiar clave"}
			</h1>
			<p className="mt-2 mb-6">
				{esSocio
					? "Elige un PIN de 6 dígitos que solo tú conozcas. No uses secuencias como 123456 ni el inicio de tu DNI."
					: "Elige una contraseña de al menos 8 caracteres."}
			</p>

			<form onSubmit={enviar} noValidate className="flex flex-col gap-4">
				<div>
					<label htmlFor="actual" className="etiqueta">
						{esSocio ? "PIN que te dio recepción" : "Contraseña actual"}
					</label>
					<input
						id="actual"
						type="password"
						autoComplete="current-password"
						inputMode={esSocio ? "numeric" : undefined}
						value={actual}
						onChange={(e) => ponerActual(soloDigitos(e.target.value))}
						className="campo"
					/>
				</div>
				<div>
					<label htmlFor="nueva" className="etiqueta">
						{esSocio ? "PIN nuevo" : "Contraseña nueva"}
					</label>
					<input
						id="nueva"
						type="password"
						autoComplete="new-password"
						inputMode={esSocio ? "numeric" : undefined}
						value={nueva}
						onChange={(e) => ponerNueva(soloDigitos(e.target.value))}
						className="campo"
					/>
				</div>
				<div>
					<label htmlFor="repetida" className="etiqueta">
						Repite {esSocio ? "el PIN" : "la contraseña"}
					</label>
					<input
						id="repetida"
						type="password"
						autoComplete="new-password"
						inputMode={esSocio ? "numeric" : undefined}
						value={repetida}
						onChange={(e) => ponerRepetida(soloDigitos(e.target.value))}
						className="campo"
					/>
					{repetida.length > 0 && !coinciden && (
						<p className="mt-1.5 text-sm text-error">No coinciden.</p>
					)}
				</div>

				<div aria-live="assertive">
					{error && <p className="border border-error/50 bg-error/10 px-4 py-3 text-sm text-white">{error}</p>}
				</div>

				<button type="submit" disabled={!formaValida || !coinciden || !actual || enviando} className="boton">
					{enviando ? "Guardando…" : "Guardar"}
				</button>
				<button
					type="button"
					onClick={async () => {
						await salir();
						navegar("/ingresar", { replace: true });
					}}
					className="boton boton-linea"
				>
					Salir
				</button>
			</form>
		</div>
	);
}
