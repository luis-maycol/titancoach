import { exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";

// T052: cabeceras de seguridad en todo lo que responde el Worker (API y SPA).

const pedir = (ruta: string) => exports.default.fetch(`http://localhost${ruta}`);

function comunes(res: Response) {
	expect(res.headers.get("X-Content-Type-Options")).toBe("nosniff");
	expect(res.headers.get("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
	expect(res.headers.get("X-Frame-Options")).toBe("DENY");
	expect(res.headers.get("Permissions-Policy")).toContain("camera=()");
	expect(res.headers.get("Strict-Transport-Security")).toMatch(/max-age=\d+/);
}

describe("cabeceras de seguridad", () => {
	it("la API no deja cargar nada ni ser enmarcada", async () => {
		const res = await pedir("/api/salud");
		comunes(res);
		expect(res.headers.get("Content-Security-Policy")).toBe("default-src 'none'; frame-ancestors 'none'");
	});

	it("también en errores (401 y 404)", async () => {
		comunes(await pedir("/api/auth/yo"));
		comunes(await pedir("/api/no-existe"));
	});

	it("la SPA solo carga lo suyo, las fuentes y Turnstile", async () => {
		const res = await pedir("/app/ingresar");
		comunes(res);
		const csp = res.headers.get("Content-Security-Policy") ?? "";
		expect(csp).toContain("default-src 'self'");
		expect(csp).toContain("script-src 'self' https://challenges.cloudflare.com https://static.cloudflareinsights.com");
		expect(csp).toContain("connect-src 'self' https://cloudflareinsights.com");
		expect(csp).toContain("frame-src https://challenges.cloudflare.com");
		expect(csp).toContain("font-src https://fonts.gstatic.com");
		expect(csp).toContain("frame-ancestors 'none'");
		expect(csp).not.toContain("'unsafe-eval'");
		expect(csp).not.toMatch(/script-src[^;]*'unsafe-inline'/);
	});
});

describe("respuestas de solo lectura", () => {
	it("pone las cabeceras aunque la respuesta venga con cabeceras inmutables", async () => {
		const { Hono } = await import("hono");
		const { cabecerasSeguridad } = await import("../../src/worker/middleware/cabeceras");
		const app = new Hono();
		app.use(cabecerasSeguridad as never);
		// Como ASSETS.fetch: Response.redirect trae las cabeceras inmutables, igual que esas respuestas.
		app.get("/app/x", () => Response.redirect("http://localhost/app/", 302));
		const res = await app.request("/app/x", {}, { MODO: "production" });
		expect(res.status).toBe(302);
		expect(res.headers.get("X-Frame-Options")).toBe("DENY");
		expect(res.headers.get("Content-Security-Policy")).toContain("default-src 'self'");
	});
});
