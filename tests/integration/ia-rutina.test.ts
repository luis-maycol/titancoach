import { env } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { CUPO } from "@shared/ia";
import { usarIaDePrueba, type Ia } from "../../src/worker/ia/cliente";
import { api, crearUsuario, ingresar, limpiarBase, simularTurnstile } from "../ayuda";

// T013, T014: POST /api/ia/rutina con una IA falsa (contracts/api.md de 002).

let entrenador: string;
let enviado: string[];

/** IA falsa: guarda todo lo que se le envía y responde con `responder(datos)`. */
function iaFalsa(responder: (datos: { dias: { dia: number }[]; catalogo: { id: number }[] }) => unknown): Ia {
	return {
		async json(instrucciones, mensaje) {
			enviado.push(instrucciones, mensaje);
			return responder(JSON.parse(mensaje));
		},
		async texto() {
			throw new Error("no se usa");
		},
	};
}
const valida = iaFalsa((d) => ({
	nombre: "Rutina de prueba IA",
	dias: d.dias.map((x) => ({ dia: x.dia, ejercicios: [{ ejercicioId: d.catalogo[0]!.id, series: 3, repeticiones: "12", descansoS: 60 }] })),
}));
const pedido = { objetivo: "ganar_masa", dias: [1, 3, 5], nivel: "principiante" };
const pedirBorrador = (cookie: string, json: unknown = pedido) => api("/ia/rutina", { method: "POST", cookie, json });

beforeEach(async () => {
	await limpiarBase();
	simularTurnstile(true);
	enviado = [];
	await crearUsuario({ dni: "10000002", nombre: "Entrenador Rosales", rol: "entrenador", clave: "clave-larga-1" });
	entrenador = (await ingresar("10000002", "clave-larga-1")).cookie!;
	usarIaDePrueba(valida);
});
afterEach(() => usarIaDePrueba(null));

const usos = () => env.DB.prepare("SELECT estado FROM uso_ia").all<{ estado: string }>().then((r) => r.results.map((x) => x.estado));

describe("POST /api/ia/rutina", () => {
	it("devuelve un borrador sin guardarlo y descuenta el cupo", async () => {
		const res = await pedirBorrador(entrenador, { ...pedido, nota: "sin saltos" });
		expect(res.status).toBe(200);
		expect(res.headers.get("Cache-Control")).toBe("no-store");
		const cuerpo = await res.json<{ borrador: { objetivo: string; dias: { dia: number }[] }; quedan: number }>();
		expect(cuerpo.borrador.objetivo).toBe("ganar_masa");
		expect(cuerpo.borrador.dias.map((d) => d.dia)).toEqual([1, 3, 5]);
		expect(cuerpo.quedan).toBe(CUPO.rutina - 1);
		const rutinas = await env.DB.prepare("SELECT COUNT(*) AS n FROM rutina").first<{ n: number }>();
		expect(rutinas!.n).toBe(0);
		expect(await usos()).toEqual(["valido"]);
	});

	it.each([
		["sin días", { ...pedido, dias: [] }],
		["7 días", { ...pedido, dias: [1, 2, 3, 4, 5, 6, 7] }],
		["días repetidos", { ...pedido, dias: [1, 1] }],
		["nota de más de 200", { ...pedido, nota: "a".repeat(201) }],
		["nivel desconocido", { ...pedido, nivel: "experto" }],
	])("400 con %s, sin gastar cupo", async (_, cuerpo) => {
		const res = await pedirBorrador(entrenador, cuerpo);
		expect(res.status).toBe(400);
		expect(await usos()).toEqual([]);
	});

	it("422 si la IA responde algo inválido; cuenta en el cupo", async () => {
		usarIaDePrueba(iaFalsa(() => ({ nombre: "X rutina", dias: [{ dia: 1, ejercicios: [{ ejercicioId: 9999, series: 3, repeticiones: "12", descansoS: 60 }] }] })));
		const res = await pedirBorrador(entrenador);
		expect(res.status).toBe(422);
		expect((await res.json<{ error: { codigo: string } }>()).error.codigo).toBe("ia_respuesta_invalida");
		expect(await usos()).toEqual(["invalido"]);
	});

	it("503 si la IA falla; no cuenta en el cupo", async () => {
		usarIaDePrueba(iaFalsa(() => {
			throw new Error("3040: Out of capacity");
		}));
		const res = await pedirBorrador(entrenador);
		expect(res.status).toBe(503);
		expect((await res.json<{ error: { codigo: string } }>()).error.codigo).toBe("ia_no_disponible");
		expect(await usos()).toEqual([]);
	});

	it("429 al pasar el cupo, sin llamar a la IA", async () => {
		for (let i = 0; i < CUPO.rutina; i++) expect((await pedirBorrador(entrenador)).status).toBe(200);
		enviado = [];
		const res = await pedirBorrador(entrenador);
		expect(res.status).toBe(429);
		expect(enviado).toEqual([]);
	});

	it("solo entrenador y administrador", async () => {
		await crearUsuario({ dni: "10000003", rol: "recepcion", clave: "clave-larga-1" });
		await crearUsuario({ dni: "45678912", rol: "socio", clave: "482913" });
		for (const [dni, clave] of [["10000003", "clave-larga-1"], ["45678912", "482913"]] as const) {
			const { cookie } = await ingresar(dni, clave);
			expect((await pedirBorrador(cookie!)).status).toBe(403);
		}
		expect((await api("/ia/rutina", { method: "POST", json: pedido })).status).toBe(401);
		expect(await usos()).toEqual([]);
	});

	it("no envía a la IA datos personales (FR-010, SC-005)", async () => {
		await crearUsuario({ dni: "45678912", nombre: "Ana Quispe Rojas", rol: "socio", clave: "482913" });
		await env.DB.prepare("UPDATE socio SET celular = '987654321'").run();
		const res = await pedirBorrador(entrenador, { ...pedido, nota: "como Ana 45678912, cel 987654321, sin saltos" });
		expect(res.status).toBe(200);
		const todo = enviado.join("\n");
		for (const prohibido of ["45678912", "987654321", "10000002", "Quispe", "Rojas", "Rosales"]) {
			expect(todo).not.toContain(prohibido);
		}
		expect(todo).toContain("sin saltos");
	});
});
