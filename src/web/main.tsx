import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

// Base mínima de la Fase 1. T019 agrega rutas, roles y el sistema de diseño.
createRoot(document.getElementById("raiz")!).render(
	<StrictMode>
		<main>TitanCoach</main>
	</StrictMode>,
);
