import { useState } from "react";
import { instalar, useInstalacion } from "../lib/instalar";

// T006 (004): botón «Instalar app» (FR-004 a FR-006). Solo aparece si se puede instalar.

export function InstalarApp({ className = "" }: { className?: string }) {
	const modo = useInstalacion();
	const [abierto, ponerAbierto] = useState(false);
	if (modo === "no") return null;
	const iphone = modo === "iphone";

	return (
		<section aria-label="Instalar TitanCoach" className={className}>
			<button
				type="button"
				onClick={() => (iphone ? ponerAbierto((v) => !v) : void instalar())}
				aria-expanded={iphone ? abierto : undefined}
				aria-controls={iphone ? "pasos-iphone" : undefined}
				className="boton boton-linea w-full"
			>
				Instalar app
			</button>
			{iphone && (
				<div id="pasos-iphone" hidden={!abierto} className="mt-3 border border-white/15 bg-carbon-2 px-5 py-4 text-left text-sm">
					<p className="text-white">Para tener TitanCoach en tu pantalla de inicio:</p>
					<ol className="mt-2 list-decimal space-y-1 pl-5">
						<li>Toca Compartir, el cuadrado con una flecha hacia arriba.</li>
						<li>Elige «Agregar a inicio». Si no aparece, desliza la lista.</li>
						<li>Toca «Agregar».</li>
					</ol>
				</div>
			)}
		</section>
	);
}
