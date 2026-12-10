// Exporta docs/informe/arquitectura.html a PNG (2x) para el informe y la presentación.
// Uso: node scripts/captura-arquitectura.mjs
import { chromium } from "@playwright/test";
import { fileURLToPath } from "node:url";
const html = fileURLToPath(new URL("../docs/informe/arquitectura.html", import.meta.url));
const png = fileURLToPath(new URL("../docs/informe/capturas/00-arquitectura.png", import.meta.url));
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1600, height: 1080 }, deviceScaleFactor: 2 });
await p.goto("file:///" + html.replace(/\\/g, "/"));
await p.locator("svg").screenshot({ path: png });
await b.close();
console.log("escrito", png);
