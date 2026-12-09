import type { MiddlewareHandler } from "hono";
import type { Entorno } from "../tipos";

// T052: cabeceras de seguridad en todo lo que responde el Worker. La página pública ("/") y los
// archivos estáticos no pasan por aquí: llevan las mismas cabeceras desde public/_headers.

const COMUNES: Record<string, string> = {
	"X-Content-Type-Options": "nosniff",
	"Referrer-Policy": "strict-origin-when-cross-origin",
	"X-Frame-Options": "DENY",
	"Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
	"Strict-Transport-Security": "max-age=31536000; includeSubDomains",
};

/** La API solo devuelve JSON o CSV: no carga nada y no se puede enmarcar. */
const CSP_API = "default-src 'none'; frame-ancestors 'none'";

/** La SPA: sus propios archivos, las fuentes de Google, el widget de Turnstile y Cloudflare Web Analytics. */
export const CSP_APP = [
	"default-src 'self'",
	"script-src 'self' https://challenges.cloudflare.com https://static.cloudflareinsights.com",
	"frame-src https://challenges.cloudflare.com",
	"connect-src 'self' https://cloudflareinsights.com",
	"img-src 'self' data: blob:",
	"style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
	"font-src https://fonts.gstatic.com",
	"base-uri 'self'",
	"form-action 'self'",
	"frame-ancestors 'none'",
].join("; ");

export const cabecerasSeguridad: MiddlewareHandler<Entorno> = async (c, next) => {
	await next();
	// Las respuestas de los archivos estáticos (ASSETS.fetch) traen cabeceras de solo lectura.
	c.res = new Response(c.res.body, c.res);
	for (const [nombre, valor] of Object.entries(COMUNES)) c.res.headers.set(nombre, valor);
	if (c.req.path.startsWith("/api/")) {
		c.res.headers.set("Content-Security-Policy", CSP_API);
	} else if (c.env.MODO !== "development") {
		// En desarrollo Vite inyecta scripts en línea para recargar en caliente: ahí no se pone.
		c.res.headers.set("Content-Security-Policy", CSP_APP);
	}
};
