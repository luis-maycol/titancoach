import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";

// Prueba de humo de la Fase 1: el runtime de Workers, los bindings y las migraciones cargan.
describe("arranque", () => {
	it("tiene los bindings de cloudflare.config.ts", () => {
		expect(env.DB).toBeDefined();
		expect(env.MEDIA).toBeDefined();
		expect(env.TURNSTILE_SITE_KEY).toBe("1x00000000000000000000AA");
	});

	it("la D1 local responde", async () => {
		const fila = await env.DB.prepare("SELECT 1 AS uno").first<{ uno: number }>();
		expect(fila?.uno).toBe(1);
	});
});
