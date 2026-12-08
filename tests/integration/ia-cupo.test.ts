import { env } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { CUPO } from "@shared/ia";
import { usarIaDePrueba, type Ia } from "../../src/worker/ia/cliente";
import { api, crearUsuario, ingresar, limpiarBase, simularTurnstile } from "../ayuda";

// T029: GET /api/ia/cupo y cupos separados por persona (US3, FR-014 a FR-016).

let llamadas = 0;
let fallar = false;
const ia: Ia = {
	async json(_i, mensaje) {
		llamadas++;
		if (fallar) throw new Error("caída");
		const d = JSON.parse(mensaje) as { dias: { dia: number }[]; catalogo: { id: number }[] };
		return { nombre: "Rutina IA", dias: d.dias.map((x) => ({ dia: x.dia, ejercicios: [{ ejercicioId: d.catalogo[0]!.id, series: 3, repeticiones: "12", descansoS: 60 }] })) };
	},
	async texto() {
		return "";
	},
};
const pedido = { objetivo: "salud", dias: [2], nivel: "intermedio" };
const cupo = (cookie: string) => api("/ia/cupo", { cookie }).then((r) => r.json<Record<string, { usados: number; quedan: number }>>());

let uno: string;
let dos: string;

beforeEach(async () => {
	await limpiarBase();
	simularTurnstile(true);
	llamadas = 0;
	fallar = false;
	usarIaDePrueba(ia);
	await crearUsuario({ dni: "10000002", rol: "entrenador", clave: "clave-larga-1" });
	await crearUsuario({ dni: "10000004", rol: "entrenador", clave: "clave-larga-1" });
	uno = (await ingresar("10000002", "clave-larga-1")).cookie!;
	dos = (await ingresar("10000004", "clave-larga-1")).cookie!;
});
afterEach(() => usarIaDePrueba(null));

describe("GET /api/ia/cupo", () => {
	it("entrenador ve solo el cupo de rutina; admin ve los dos", async () => {
		expect(await cupo(uno)).toEqual({ rutina: { usados: 0, cupo: CUPO.rutina, quedan: CUPO.rutina } });
		await crearUsuario({ dni: "10000001", rol: "admin", clave: "clave-larga-1" });
		const admin = (await ingresar("10000001", "clave-larga-1")).cookie!;
		expect(Object.keys(await cupo(admin))).toEqual(["rutina", "resumen"]);
	});

	it("baja con cada pedido respondido, no con los fallos, y es por persona", async () => {
		await api("/ia/rutina", { method: "POST", cookie: uno, json: pedido });
		fallar = true;
		expect((await api("/ia/rutina", { method: "POST", cookie: uno, json: pedido })).status).toBe(503);
		expect((await cupo(uno)).rutina).toMatchObject({ usados: 1, quedan: CUPO.rutina - 1 });
		expect((await cupo(dos)).rutina).toMatchObject({ usados: 0, quedan: CUPO.rutina });
	});

	it("al agotarse, quedan 0 y el siguiente pedido da 429 sin llamar a la IA", async () => {
		for (let i = 0; i < CUPO.rutina; i++) await api("/ia/rutina", { method: "POST", cookie: uno, json: pedido });
		expect((await cupo(uno)).rutina!.quedan).toBe(0);
		const antes = llamadas;
		const res = await api("/ia/rutina", { method: "POST", cookie: uno, json: pedido });
		expect(res.status).toBe(429);
		expect((await res.json<{ error: { mensaje: string } }>()).error.mensaje).toBe("Llegaste al límite de hoy; vuelve mañana");
		expect(llamadas).toBe(antes);
		expect((await api("/ia/rutina", { method: "POST", cookie: dos, json: pedido })).status).toBe(200);
	});

	it("recepción y socio no tienen acceso", async () => {
		await crearUsuario({ dni: "10000003", rol: "recepcion", clave: "clave-larga-1" });
		const recep = (await ingresar("10000003", "clave-larga-1")).cookie!;
		expect((await api("/ia/cupo", { cookie: recep })).status).toBe(403);
		expect(await env.DB.prepare("SELECT COUNT(*) AS n FROM uso_ia").first("n")).toBe(0);
	});
});
