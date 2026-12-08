import { useEffect, useState } from "react";
import { Link } from "react-router";
import { pedir } from "../lib/api";
import { useSesion } from "../lib/sesion";

// Lista de socios (FR-006). Por ahora solo buscar y, para el entrenador, abrir la ficha con su
// progreso (US3). El alta, la edición y el PIN llegan en US6 (T050).

interface Socio {
	id: number;
	dni: string;
	nombre: string;
	rutina: string | null;
}

export function Socios() {
	const { usuario } = useSesion();
	const [q, ponerQ] = useState("");
	const [socios, ponerSocios] = useState<Socio[] | null>(null);
	const puedeVerFicha = usuario?.rol === "entrenador" || usuario?.rol === "admin";

	useEffect(() => {
		const t = setTimeout(() => {
			pedir<Socio[]>(`/socios${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ""}`)
				.then(ponerSocios)
				.catch(() => ponerSocios([]));
		}, 250);
		return () => clearTimeout(t);
	}, [q]);

	return (
		<div className="flex max-w-3xl flex-col gap-5">
			<header>
				<div className="flex items-center gap-3 text-xs tracking-[0.26em] text-cobre uppercase">
					<span className="h-px w-8 bg-cobre" />
					Socios
				</div>
				<h1 className="mt-2 font-titulo text-[36px] leading-tight">Buscar socio</h1>
			</header>
			<div>
				<label htmlFor="buscar" className="etiqueta">
					Nombre o DNI
				</label>
				<input id="buscar" type="search" value={q} onChange={(e) => ponerQ(e.target.value)} className="campo" autoComplete="off" />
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
								{puedeVerFicha && <span className="text-sm text-cobre-2">Ver progreso →</span>}
							</>
						);
						return (
							<li key={s.id} className="border-b border-white/10">
								{puedeVerFicha ? (
									<Link to={`/socios/${s.id}`} className="flex min-h-14 items-center gap-4 py-2 hover:bg-white/5">
										{contenido}
									</Link>
								) : (
									<div className="flex min-h-14 items-center gap-4 py-2">{contenido}</div>
								)}
							</li>
						);
					})}
				</ul>
			)}
		</div>
	);
}
