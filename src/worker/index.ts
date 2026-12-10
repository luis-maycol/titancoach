import { Hono } from "hono";
import { tareasProgramadas } from "./cron";
import { cabecerasSeguridad } from "./middleware/cabeceras";
import { manejarError, responderError } from "./middleware/errores";
import { cargarSesion } from "./middleware/sesion";
import aforo from "./rutas/aforo";
import auth from "./rutas/auth";
import config from "./rutas/config";
import ejercicios from "./rutas/ejercicios";
import ia from "./rutas/ia";
import asistente from "./rutas/asistente";
import { miProgreso, progresoSocio } from "./rutas/mediciones";
import mi from "./rutas/mi";
import personal from "./rutas/personal";
import reportes from "./rutas/reportes";
import rutinas from "./rutas/rutinas";
import socios from "./rutas/socios";
import visitas from "./rutas/visitas";
import type { Entorno } from "./tipos";

// Un Worker, tres partes (plan.md): "/" página pública (Static Assets), "/app/*" SPA de React
// y "/api/*" esta API en Hono.

const api = new Hono<Entorno>();
api.use(cargarSesion);
api.get("/salud", (c) => c.json({ ok: true }));
// Datos públicos que la SPA necesita antes de iniciar sesión (solo la clave PÚBLICA de Turnstile).
api.get("/publico", (c) => c.json({ turnstileSiteKey: c.env.TURNSTILE_SITE_KEY }));
api.route("/auth", auth);
api.route("/aforo", aforo);
api.route("/asistente", asistente);
api.route("/visitas", visitas);
api.route("/ejercicios", ejercicios);
api.route("/rutinas", rutinas);
api.route("/mi", mi);
api.route("/mi", miProgreso);
api.route("/socios", socios);
api.route("/socios", progresoSocio);
api.route("/reportes", reportes);
api.route("/personal", personal);
api.route("/config", config);
api.route("/ia", ia);
api.onError(manejarError);

const app = new Hono<Entorno>();
app.use(cabecerasSeguridad);
app.route("/api", api);
// notFound de Hono solo vale en la app principal: las rutas /api que no existen caen aquí.
app.all("/api/*", (c) => responderError(c, 404, "no_existe", "Ese recurso no existe"));

// Rutas de la SPA: si no es un archivo, se entrega app/index.html y React Router decide.
app.get("/app/*", async (c) => {
	const res = await c.env.ASSETS.fetch(c.req.raw);
	if (res.status !== 404) return res;
	return c.env.ASSETS.fetch(new URL("/app/index.html", c.req.url));
});

export default {
	fetch: app.fetch,
	async scheduled(controlador, env, ctx) {
		ctx.waitUntil(tareasProgramadas(env, new Date(controlador.scheduledTime)));
	},
} satisfies ExportedHandler<Cloudflare.Env>;
