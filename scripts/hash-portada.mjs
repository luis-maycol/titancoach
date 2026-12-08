// T052: imprime el hash SHA-256 del script en línea de public/index.html para la CSP de public/_headers.
// Uso: node scripts/hash-portada.mjs  (tests/unit/csp.test.ts avisa si el hash quedó viejo)
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
const html = readFileSync(new URL("../public/index.html", import.meta.url), "utf8").replace(/\r\n/g, "\n");
const [, script] = html.match(/<script>([\s\S]*?)<\/script>/);
console.log(`'sha256-${createHash("sha256").update(script, "utf8").digest("base64")}'`);
