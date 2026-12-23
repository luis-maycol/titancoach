import { lazy, StrictMode, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router";
import type { Rol } from "@shared/esquemas";
import { Marco } from "./componentes/Marco";
import { prepararInstalacion } from "./lib/instalar";
import { INICIO_POR_ROL, ProveedorSesion, useSesion } from "./lib/sesion";
import { CambiarClave } from "./paginas/CambiarClave";
import { Ingresar } from "./paginas/Ingresar";
import { Inicio } from "./paginas/Inicio";
import { Progreso } from "./paginas/Progreso";
import "./estilos.css";

// Las pantallas del personal se cargan aparte: el socio, en su celular, solo baja lo suyo (SC rendimiento).
const pagina = <K extends string>(cargar: () => Promise<Record<K, () => ReactNode>>, nombre: K) =>
	lazy(() => cargar().then((m) => ({ default: m[nombre] })));
const Configuracion = pagina(() => import("./paginas/Configuracion"), "Configuracion");
const FichaSocio = pagina(() => import("./paginas/FichaSocio"), "FichaSocio");
const Recepcion = pagina(() => import("./paginas/Recepcion"), "Recepcion");
const Reportes = pagina(() => import("./paginas/Reportes"), "Reportes");
const Rutinas = pagina(() => import("./paginas/Rutinas"), "Rutinas");
const Socios = pagina(() => import("./paginas/Socios"), "Socios");

// T019: base de la SPA en /app/ con rutas protegidas por rol (FR-003).

function Cargando() {
	return (
		<p role="status" className="p-8 text-center">
			Cargando…
		</p>
	);
}

/** Exige sesión, clave ya cambiada y uno de los roles indicados. */
function Protegida({ roles, children }: { roles?: Rol[]; children: ReactNode }) {
	const { usuario, cargando } = useSesion();
	const lugar = useLocation();
	if (cargando) return <Cargando />;
	if (!usuario) return <Navigate to="/ingresar" replace state={{ desde: lugar.pathname }} />;
	if (usuario.debeCambiarClave && lugar.pathname !== "/cambiar-clave") return <Navigate to="/cambiar-clave" replace />;
	if (roles && !roles.includes(usuario.rol)) return <Navigate to={INICIO_POR_ROL[usuario.rol]} replace />;
	return children;
}

function Raiz() {
	const { usuario, cargando } = useSesion();
	if (cargando) return <Cargando />;
	return <Navigate to={usuario ? INICIO_POR_ROL[usuario.rol] : "/ingresar"} replace />;
}

function App() {
	const { cargando } = useSesion();
	return (
		<Routes>
			<Route path="/" element={<Raiz />} />
			<Route path="/ingresar" element={cargando ? <Cargando /> : <Ingresar />} />
			<Route
				path="/cambiar-clave"
				element={
					<Protegida>
						<CambiarClave />
					</Protegida>
				}
			/>
			<Route
				element={
					<Protegida>
						<Marco />
					</Protegida>
				}
			>
				<Route
					path="/inicio"
					element={
						<Protegida roles={["socio"]}>
							<Inicio />
						</Protegida>
					}
				/>
				<Route
					path="/progreso"
					element={
						<Protegida roles={["socio"]}>
							<Progreso />
						</Protegida>
					}
				/>
				<Route
					path="/recepcion"
					element={
						<Protegida roles={["recepcion", "admin"]}>
							<Recepcion />
						</Protegida>
					}
				/>
				<Route
					path="/socios"
					element={
						<Protegida roles={["recepcion", "admin", "entrenador"]}>
							<Socios />
						</Protegida>
					}
				/>
				<Route
					path="/socios/:id"
					element={
						<Protegida roles={["entrenador", "admin"]}>
							<FichaSocio />
						</Protegida>
					}
				/>
				<Route
					path="/rutinas"
					element={
						<Protegida roles={["entrenador", "admin"]}>
							<Rutinas />
						</Protegida>
					}
				/>
				<Route
					path="/reportes"
					element={
						<Protegida roles={["admin"]}>
							<Reportes />
						</Protegida>
					}
				/>
				<Route
					path="/configuracion"
					element={
						<Protegida roles={["admin"]}>
							<Configuracion />
						</Protegida>
					}
				/>
			</Route>
			<Route path="*" element={<Raiz />} />
		</Routes>
	);
}

prepararInstalacion();

createRoot(document.getElementById("raiz")!).render(
	<StrictMode>
		<BrowserRouter basename="/app">
			<ProveedorSesion>
				<App />
			</ProveedorSesion>
		</BrowserRouter>
	</StrictMode>,
);
