import { Hono } from "hono";

// Punto de entrada mínimo de la Fase 1. T015 lo completa con middleware, rutas y cron.
const app = new Hono<{ Bindings: Cloudflare.Env }>();

app.get("/api/salud", (c) => c.json({ ok: true }));

// Rutas de la SPA: si no es un archivo, se entrega app/index.html.
app.get("/app/*", async (c) => {
	const res = await c.env.ASSETS.fetch(c.req.raw);
	if (res.status !== 404) return res;
	return c.env.ASSETS.fetch(new URL("/app/index.html", c.req.url));
});

export default {
	fetch: app.fetch,
	async scheduled() {
		// T027: cierre automático de visitas abiertas.
	},
} satisfies ExportedHandler<Cloudflare.Env>;
