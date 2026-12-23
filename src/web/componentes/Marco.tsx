import { Suspense } from "react";
import { NavLink, Outlet, useNavigate } from "react-router";
import type { Rol } from "@shared/esquemas";
import { useSesion } from "../lib/sesion";
import { InstalarApp } from "./InstalarApp";

// Marco de las pantallas internas: menú lateral en escritorio que se apila arriba en celular
// y botón Salir siempre visible (FR-002). La marca va solo como texto, sin íconos.

const MENU: Record<Rol, { a: string; texto: string }[]> = {
	admin: [
		{ a: "/reportes", texto: "Reportes" },
		{ a: "/recepcion", texto: "Recepción" },
		{ a: "/socios", texto: "Socios" },
		{ a: "/rutinas", texto: "Rutinas" },
		{ a: "/configuracion", texto: "Configuración" },
	],
	recepcion: [
		{ a: "/recepcion", texto: "Recepción" },
		{ a: "/socios", texto: "Socios" },
	],
	entrenador: [
		{ a: "/rutinas", texto: "Rutinas" },
		{ a: "/socios", texto: "Socios" },
	],
	socio: [
		{ a: "/inicio", texto: "Inicio" },
		{ a: "/progreso", texto: "Mi progreso" },
	],
};

const NOMBRE_ROL: Record<Rol, string> = {
	admin: "Administración",
	recepcion: "Recepción",
	entrenador: "Entrenador",
	socio: "Socio",
};

export function Marco() {
	const { usuario, salir } = useSesion();
	const navegar = useNavigate();
	if (!usuario) return null;

	async function cerrar() {
		await salir();
		navegar("/ingresar", { replace: true });
	}

	return (
		<div className="min-h-dvh md:grid md:grid-cols-[240px_1fr]">
			<header className="border-b border-white/10 bg-carbon-2 md:flex md:min-h-dvh md:flex-col md:border-r md:border-b-0">
				<div className="flex items-center justify-between gap-4 px-5 pt-5 pb-3 md:block md:px-6 md:pt-8">
					<div>
						<div className="font-titulo text-2xl leading-none text-white">TitanCoach</div>
						<div className="mt-1.5 text-[11px] tracking-[0.3em] text-cobre-2 uppercase">Titán Gym Fitness</div>
					</div>
					<button type="button" onClick={cerrar} className="boton boton-linea min-h-11 px-4 md:hidden">
						Salir
					</button>
				</div>
				<nav aria-label="Menú principal" className="overflow-x-auto md:mt-6 md:flex-1">
					<ul className="flex gap-1 px-3 pb-3 md:flex-col md:px-3">
						{MENU[usuario.rol].map((item) => (
							<li key={item.a}>
								<NavLink
									to={item.a}
									className={({ isActive }) =>
										`flex min-h-11 items-center px-3 whitespace-nowrap transition-colors ${
											isActive
												? "border-b-2 border-cobre text-white md:border-b-0 md:border-l-2"
												: "text-white/70 hover:text-white"
										}`
									}
								>
									{item.texto}
								</NavLink>
							</li>
						))}
					</ul>
				</nav>
				<div className="hidden border-t border-white/10 p-6 md:block">
					<div className="text-sm text-white">{usuario.nombre}</div>
					<div className="text-xs text-white/60">{NOMBRE_ROL[usuario.rol]}</div>
					<button type="button" onClick={cerrar} className="boton boton-linea mt-4 min-h-11 w-full">
						Salir
					</button>
				</div>
			</header>
			<main className="px-5 py-6 md:px-10 md:py-10">
				<Suspense
					fallback={
						<p role="status" className="p-8 text-center">
							Cargando…
						</p>
					}
				>
					<Outlet />
				</Suspense>
				<InstalarApp className="mx-auto mt-12 max-w-[420px]" />
			</main>
		</div>
	);
}
