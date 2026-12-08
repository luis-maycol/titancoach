import { describe, expect, it } from "vitest";
import { api } from "../ayuda";

describe("GET /publico", () => {
	it("entrega la clave pública de Turnstile sin sesión y nunca la secreta", async () => {
		const res = await api("/publico");
		expect(res.status).toBe(200);
		const datos = (await res.json()) as Record<string, unknown>;
		expect(datos).toEqual({ turnstileSiteKey: "1x00000000000000000000AA" });
		expect(JSON.stringify(datos)).not.toContain("0000000000000000000000000AA");
	});

	it("una ruta de la API que no existe responde 404 con el formato del contrato", async () => {
		const res = await api("/no-existe");
		expect(res.status).toBe(404);
		expect(await res.json()).toEqual({ error: { codigo: "no_existe", mensaje: expect.any(String) } });
	});
});
