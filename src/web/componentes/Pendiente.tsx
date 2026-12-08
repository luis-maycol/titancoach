// Pantalla provisional de una historia que todavía no se construye.
export function Pendiente({ titulo, historia }: { titulo: string; historia: string }) {
	return (
		<section>
			<h1 className="font-titulo text-3xl">{titulo}</h1>
			<p className="mt-3 max-w-prose">Esta pantalla llega con la historia {historia}.</p>
		</section>
	);
}
