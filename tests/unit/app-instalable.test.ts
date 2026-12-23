import { describe, expect, it } from "vitest";
import inicio from "../../app/index.html?raw";
import textoManifiesto from "../../public/app/manifest.webmanifest?raw";
import sw from "../../public/app/sw.js?raw";

// T004 (004): lo que el navegador exige para instalar y lo que el service worker no debe tocar.

describe("app instalable", () => {
	const m = JSON.parse(textoManifiesto);

	it("el manifiesto tiene nombre, inicio dentro del alcance y pantalla completa", () => {
		expect(m.short_name).toBe("TitanCoach");
		expect(m.display).toBe("standalone");
		expect(m.scope).toBe("/app/");
		expect(m.start_url.startsWith(m.scope)).toBe(true);
	});

	it("tiene íconos de 192 y 512, y uno que Android puede recortar", () => {
		const de = (purpose: string) => m.icons.filter((i: { purpose: string }) => i.purpose === purpose).map((i: { sizes: string }) => i.sizes);
		expect(de("any")).toEqual(["192x192", "512x512"]);
		expect(de("maskable")).toEqual(["512x512"]);
	});

	it("la app enlaza el manifiesto y el ícono de iPhone", () => {
		expect(inicio).toContain('rel="manifest" href="/app/manifest.webmanifest"');
		expect(inicio).toContain('rel="apple-touch-icon" href="/img/app/icono-iphone-180.png"');
	});

	it("el service worker deja pasar la API sin tocarla (FR-008)", () => {
		expect(sw).toMatch(/url\.pathname\.startsWith\("\/api\/"\)\) return;/);
	});
});
