// T008 (004): service worker de la app. Solo hace dos cosas:
//   1. Guarda los archivos de /app/assets/ (llevan hash en el nombre: nunca cambian).
//   2. Si no hay internet al abrir una pantalla, muestra un aviso propio.
// Nunca toca /api/: ni el aforo ni los datos de las personas quedan guardados (FR-008).
// Las pantallas se piden siempre a la red, así una versión nueva llega sola (FR-009).

const CACHE = "titancoach-archivos-1";
const MAXIMO = 60;

const SIN_CONEXION = `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#24282A"><title>Sin conexión · TitanCoach</title>
<style>
body{margin:0;min-height:100vh;min-height:100dvh;display:flex;flex-direction:column;align-items:center;justify-content:center;box-sizing:border-box;padding:28px;background:#24282a;color:#c9cacb;font:16px/1.6 "Open Sans",system-ui,sans-serif;text-align:center}
.marca{font:34px/1 Lora,Georgia,serif;color:#fff}
h1{margin:40px 0 8px;font:400 34px/1.1 Arapey,Georgia,serif;color:#fff}
p{margin:0 0 28px;max-width:34ch}
a{display:inline-flex;align-items:center;min-height:54px;padding:0 32px;background:#c48f46;color:#1c1f21;font-weight:700;font-size:13px;letter-spacing:.18em;text-transform:uppercase;text-decoration:none}
a:focus-visible{outline:2px solid #fff;outline-offset:3px}
</style></head><body><main><div class="marca">TitanCoach</div><h1>Sin conexión</h1>
<p>Para ver el aforo y tu rutina necesitas internet. Revisa tu wifi o tus datos.</p>
<a href="/app/">Reintentar</a></main></body></html>`;

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (e) => {
	e.waitUntil(
		(async () => {
			for (const nombre of await caches.keys()) {
				if (nombre.startsWith("titancoach-") && nombre !== CACHE) await caches.delete(nombre);
			}
			await self.clients.claim();
		})(),
	);
});

self.addEventListener("fetch", (e) => {
	const { request } = e;
	const url = new URL(request.url);
	if (request.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;
	if (request.mode === "navigate") {
		e.respondWith(fetch(request).catch(avisoSinConexion));
	} else if (url.pathname.startsWith("/app/assets/")) {
		e.respondWith(archivo(e, request));
	}
});

function avisoSinConexion() {
	return new Response(SIN_CONEXION, {
		status: 503,
		headers: {
			"Content-Type": "text/html; charset=utf-8",
			"Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'",
		},
	});
}

async function archivo(evento, request) {
	const cache = await caches.open(CACHE);
	const guardado = await cache.match(request);
	if (guardado) return guardado;
	const res = await fetch(request);
	if (res.ok) evento.waitUntil(guardar(cache, request, res.clone()).catch(() => {}));
	return res;
}

async function guardar(cache, request, res) {
	await cache.put(request, res);
	// Los más antiguos (de versiones anteriores) salen primero.
	const claves = await cache.keys();
	for (const vieja of claves.slice(0, Math.max(0, claves.length - MAXIMO))) await cache.delete(vieja);
}
