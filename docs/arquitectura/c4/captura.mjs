// Pasa los SVG C4 a PNG a doble resolución con Playwright (para el informe y la presentación).
import { chromium } from "@playwright/test";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const DIR = dirname(fileURLToPath(import.meta.url));
const navegador = await chromium.launch();
for (const n of ["c4-1-contexto", "c4-2-contenedores", "c4-3-componentes-api"]) {
	const svg = readFileSync(join(DIR, `${n}.svg`), "utf8");
	const [, w, h] = svg.match(/viewBox="0 0 (\d+) (\d+)"/);
	const pagina = await navegador.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 2 });
	await pagina.setContent(`<html><body style="margin:0">${svg}</body></html>`);
	await pagina.screenshot({ path: join(DIR, `${n}.png`), clip: { x: 0, y: 0, width: +w, height: +h } });
	await pagina.close();
}
await navegador.close();
console.log("PNG listos");
