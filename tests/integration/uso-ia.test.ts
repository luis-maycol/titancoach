import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import { CUPO, TOPE_GLOBAL } from "@shared/ia";
import { cupoDe, liberar, marcar, reservar } from "../../src/worker/servicios/uso-ia";
import { ErrorApi } from "../../src/worker/middleware/errores";
import { crearUsuario, limpiarBase } from "../ayuda";

// T007: reserva atómica del cupo diario (FR-014, FR-016, FR-018).

const AHORA = new Date("2026-12-08T20:00:00Z"); // 15:00 en Lima
let entrenador: number;
let otro: number;

beforeEach(async () => {
	await limpiarBase();
	entrenador = await crearUsuario({ dni: "10000002", rol: "entrenador", clave: "clave-larga-1" });
	otro = await crearUsuario({ dni: "10000004", rol: "entrenador", clave: "clave-larga-1" });
});

const codigo = (p: Promise<unknown>) => p.then(() => "ok").catch((e: ErrorApi) => `${e.status} ${e.codigo}`);

describe("reservar", () => {
	it("acepta hasta el cupo personal y rechaza el siguiente con 429", async () => {
		for (let i = 0; i < CUPO.rutina; i++) await reservar(env.DB, entrenador, "rutina", AHORA);
		expect(await codigo(reservar(env.DB, entrenador, "rutina", AHORA))).toBe("429 cupo_agotado");
		// Otra persona y otra función conservan su cupo.
		expect(await codigo(reservar(env.DB, otro, "rutina", AHORA))).toBe("ok");
		expect(await codigo(reservar(env.DB, entrenador, "resumen", AHORA))).toBe("ok");
	});

	it("respeta el tope global del gimnasio", async () => {
		const ids = [];
		for (let i = 0; i < TOPE_GLOBAL.rutina / CUPO.rutina; i++) {
			ids.push(await crearUsuario({ dni: String(20000000 + i), rol: "entrenador", clave: "clave-larga-1" }));
		}
		for (const id of ids) for (let i = 0; i < CUPO.rutina; i++) await reservar(env.DB, id, "rutina", AHORA);
		expect(await codigo(reservar(env.DB, entrenador, "rutina", AHORA))).toBe("429 cupo_agotado");
	});

	it("liberar devuelve el cupo; marcar inválido sigue contando", async () => {
		for (let i = 0; i < CUPO.rutina - 1; i++) await reservar(env.DB, entrenador, "rutina", AHORA);
		const id = await reservar(env.DB, entrenador, "rutina", AHORA);
		await liberar(env.DB, id);
		const id2 = await reservar(env.DB, entrenador, "rutina", AHORA);
		await marcar(env.DB, id2, "invalido");
		expect(await codigo(reservar(env.DB, entrenador, "rutina", AHORA))).toBe("429 cupo_agotado");
		const fila = await env.DB.prepare("SELECT estado, dia FROM uso_ia WHERE id = ?").bind(id2).first();
		expect(fila).toEqual({ estado: "invalido", dia: "2026-12-08" });
	});

	it("el día cambia a medianoche de Lima, no de UTC", async () => {
		const tardeLima = new Date("2026-12-09T04:30:00Z"); // 23:30 del 8 en Lima
		const mañanaLima = new Date("2026-12-09T05:30:00Z"); // 00:30 del 9 en Lima
		for (let i = 0; i < CUPO.rutina; i++) await reservar(env.DB, entrenador, "rutina", AHORA);
		expect(await codigo(reservar(env.DB, entrenador, "rutina", tardeLima))).toBe("429 cupo_agotado");
		expect(await codigo(reservar(env.DB, entrenador, "rutina", mañanaLima))).toBe("ok");
	});

	it("pedidos simultáneos al borde nunca pasan el cupo", async () => {
		for (let i = 0; i < CUPO.rutina - 1; i++) await reservar(env.DB, entrenador, "rutina", AHORA);
		const r = await Promise.all([1, 2, 3].map(() => codigo(reservar(env.DB, entrenador, "rutina", AHORA))));
		expect(r.filter((x) => x === "ok")).toHaveLength(1);
		const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM uso_ia").first<{ n: number }>();
		expect(n!.n).toBe(CUPO.rutina);
	});
});

describe("cupoDe", () => {
	it("cuenta usados y quedan; el entrenador no ve el resumen", async () => {
		await reservar(env.DB, entrenador, "rutina", AHORA);
		const id = await reservar(env.DB, entrenador, "rutina", AHORA);
		await liberar(env.DB, id);
		expect(await cupoDe(env.DB, entrenador, "entrenador", AHORA)).toEqual({
			rutina: { usados: 1, cupo: CUPO.rutina, quedan: CUPO.rutina - 1 },
		});
		const admin = await crearUsuario({ dni: "10000001", rol: "admin", clave: "clave-larga-1" });
		expect(await cupoDe(env.DB, admin, "admin", AHORA)).toEqual({
			rutina: { usados: 0, cupo: CUPO.rutina, quedan: CUPO.rutina },
			resumen: { usados: 0, cupo: CUPO.resumen, quedan: CUPO.resumen },
		});
	});
});
