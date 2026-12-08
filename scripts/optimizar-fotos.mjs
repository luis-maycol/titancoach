// T047: genera public/img/*.webp (≤ 200 KB) a partir de las fotos originales de fotos-originales/.
// Uso: node scripts/optimizar-fotos.mjs fotos-originales public/img
import sharp from "sharp";
import { readdirSync, statSync } from "node:fs";
import { join, basename } from "node:path";
const [origen, destino] = process.argv.slice(2);
const ANCHO = { portada: 1920, maquinas: 1920, ambiente: 1920, logo: 240 };
for (const f of readdirSync(origen).filter((f) => f.endsWith(".jpg"))) {
	const nombre = basename(f, ".jpg");
	const ancho = ANCHO[nombre] ?? 1200;
	let q = 80, salida = join(destino, nombre + ".webp");
	for (;;) {
		await sharp(join(origen, f)).rotate().resize({ width: ancho, withoutEnlargement: true }).webp({ quality: q, effort: 6 }).toFile(salida);
		const kb = statSync(salida).size / 1024;
		if (kb <= 200 || q <= 50) { console.log(nombre, ancho, "q" + q, kb.toFixed(0) + " KB"); break; }
		q -= 5;
	}
}
