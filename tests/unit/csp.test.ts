import { describe, expect, it } from "vitest";
import cabeceras from "../../public/_headers?raw";
import portada from "../../public/index.html?raw";

// T052: la página pública se sirve sin pasar por el Worker, con public/_headers. Su único script
// en línea se permite por su hash: si alguien cambia el script sin actualizar el hash, falla aquí.

async function sha256Base64(texto: string) {
	const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto)));
	return btoa(String.fromCharCode(...bytes));
}

describe("public/_headers", () => {
	it("permite el script de la portada por su hash, sin 'unsafe-inline'", async () => {
		const scripts = [...portada.replace(/\r\n/g, "\n").matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]!);
		expect(scripts).toHaveLength(1);
		const hash = await sha256Base64(scripts[0]!);
		const csp = cabeceras.split(/\r?\n/).find((l) => l.trim().startsWith("Content-Security-Policy:")) ?? "";
		expect(csp).toContain(`'sha256-${hash}'`);
		expect(csp).not.toMatch(/script-src[^;]*'unsafe-inline'/);
		expect(csp).toContain("frame-ancestors 'none'");
		// Cloudflare Web Analytics sí; la detección de bots (challenge-platform) no.
		expect(csp).toMatch(/script-src[^;]*https:\/\/static\.cloudflareinsights\.com/);
		expect(csp).toMatch(/connect-src[^;]*https:\/\/cloudflareinsights\.com/);
		// El mapa de Google se puede enmarcar; nada más.
		expect(csp).toContain("frame-src https://www.google.com;");
		// 003: el chat de Tito es un archivo del mismo sitio (/tito.js), cargado al tocarlo.
		expect(csp).toMatch(/script-src 'self' /);
	});

	it("el chat de Tito no usa innerHTML ni eval (CSP y XSS)", async () => {
		const tito = (await import("../../public/tito.js?raw")).default;
		expect(tito).not.toMatch(/innerHTML|outerHTML|insertAdjacentHTML|eval\(|new Function/);
	});

	it("lleva las cabeceras comunes", () => {
		for (const c of ["X-Content-Type-Options: nosniff", "Referrer-Policy: strict-origin-when-cross-origin", "X-Frame-Options: DENY", "Strict-Transport-Security:"]) {
			expect(cabeceras).toContain(c);
		}
	});
});
