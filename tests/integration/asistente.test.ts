import { env } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { CUPO_ASISTENTE, TOPE_ASISTENTE } from "@shared/ia";
import { fechaLocal } from "@shared/horario";
import { usarIaDePrueba, type Ia } from "../../src/worker/ia/cliente";
import { api, limpiarBase } from "../ayuda";

// 003 T013 y T017: POST /api/asistente con IA falsa (US2, US3).

let enviado: string[];

function iaFalsa(responder: () => Promise<string> | string): Ia {
	return {
		async json() {
			throw new Error("no se usa");
		},
		async texto(instrucciones, mensaje) {
			enviado.push(instrucciones, mensaje);
			return responder();
		},
	};
}
const fiel = iaFalsa(() => "Sí, tenemos planes para estudiantes. Para conocer los detalles escríbenos por WhatsApp o acércate a la recepción del gimnasio.");

function preguntar(pregunta: unknown, { ip = "190.12.34.56", origen = "https://coach.test" }: { ip?: string; origen?: string | null } = {}) {
	const headers: Record<string, string> = { "CF-Connecting-IP": ip };
	if (origen) headers.Origin = origen;
	return api("/asistente", { method: "POST", json: { pregunta }, headers });
}

beforeEach(async () => {
	await limpiarBase();
	enviado = [];
	usarIaDePrueba(fiel);
});
afterEach(() => usarIaDePrueba(null));

describe("POST /api/asistente", () => {
	it("responde con IA, sin sesión, y descuenta el cupo", async () => {
		const res = await preguntar("¿Tienen planes para estudiantes?");
		expect(res.status).toBe(200);
		expect(res.headers.get("Cache-Control")).toBe("no-store");
		const cuerpo = await res.json<{ respuesta: string; conIa: boolean; quedan: number }>();
		expect(cuerpo.conIa).toBe(true);
		expect(cuerpo.respuesta).toContain("planes para estudiantes");
		expect(cuerpo.quedan).toBe(CUPO_ASISTENTE - 1);
	});

	it("la IA recibe la información del gimnasio y el horario real", async () => {
		await preguntar("¿A qué hora abren?");
		expect(enviado[0]).toContain("Av. Perú 177");
		expect(enviado[0]).toMatch(/Horario de la semana/);
		expect(enviado[0]).toMatch(/precios/i);
	});

	it("quita DNI, celular y correo antes de consultar a la IA", async () => {
		await preguntar("Mi DNI es 45678912, mi celular 987 654 321 y mi correo ana@correo.com, ¿me inscribo?");
		const todo = enviado.join(" ");
		expect(todo).not.toContain("45678912");
		expect(todo).not.toContain("987 654 321");
		expect(todo).not.toContain("ana@correo.com");
		expect(todo).toContain("me inscribo");
	});

	it("no guarda la pregunta ni la respuesta, solo la huella", async () => {
		await preguntar("¿Tienen planes para estudiantes?");
		const { results } = await env.DB.prepare("SELECT * FROM uso_asistente").all<Record<string, unknown>>();
		expect(results).toHaveLength(1);
		expect(Object.keys(results[0]!).sort()).toEqual(["dia", "en", "estado", "huella", "id"]);
		expect(results[0]!.estado).toBe("valido");
		expect(JSON.stringify(results)).not.toMatch(/estudiantes|190\.12/);
	});

	it("si la IA menciona precios devuelve la respuesta segura y la pregunta cuenta", async () => {
		usarIaDePrueba(iaFalsa(() => "La mensualidad cuesta S/ 80 al mes en el gimnasio de la avenida."));
		const res = await preguntar("¿Cuánto cuesta?");
		expect(res.status).toBe(200);
		const cuerpo = await res.json<{ respuesta: string; conIa: boolean }>();
		expect(cuerpo.conIa).toBe(false);
		expect(cuerpo.respuesta).toMatch(/WhatsApp/);
		expect(cuerpo.respuesta).not.toMatch(/S\/|80/);
		const fila = await env.DB.prepare("SELECT estado FROM uso_asistente").first<{ estado: string }>();
		expect(fila?.estado).toBe("invalido");
	});

	it.each([
		["vacía", "   "],
		["de más de 300 caracteres", "a".repeat(301)],
		["que no es texto", 123],
	])("rechaza una pregunta %s sin consultar a la IA", async (_n, pregunta) => {
		const res = await preguntar(pregunta);
		expect(res.status).toBe(400);
		expect(enviado).toHaveLength(0);
	});

	it("rechaza pedidos desde otro sitio", async () => {
		const res = await preguntar("Hola", { origen: "https://otro.example" });
		expect(res.status).toBe(403);
		expect((await res.json<{ error: { codigo: string } }>()).error.codigo).toBe("origen_no_permitido");
		expect(enviado).toHaveLength(0);
	});
});

describe("cupo del asistente (US3)", () => {
	it(`corta en ${CUPO_ASISTENTE} preguntas por visitante; otro visitante sigue`, async () => {
		for (let i = 0; i < CUPO_ASISTENTE; i++) expect((await preguntar(`Pregunta ${i}`)).status).toBe(200);
		const res = await preguntar("Una más");
		expect(res.status).toBe(429);
		expect((await res.json<{ error: { codigo: string } }>()).error.codigo).toBe("cupo_agotado");
		expect((await preguntar("Hola", { ip: "181.65.1.2" })).status).toBe(200);
	});

	it(`corta para todos al llegar a ${TOPE_ASISTENTE} preguntas en el sitio`, async () => {
		const dia = fechaLocal(new Date());
		const filas = Array.from({ length: TOPE_ASISTENTE }, (_, i) =>
			env.DB.prepare("INSERT INTO uso_asistente (huella, dia, en, estado) VALUES (?, ?, ?, 'valido')").bind(`h${i}`, dia, new Date().toISOString()),
		);
		await env.DB.batch(filas);
		expect((await preguntar("Hola", { ip: "200.1.1.1" })).status).toBe(429);
	});

	it("si la IA falla o tarda, responde 503 y la pregunta no cuenta", async () => {
		usarIaDePrueba(iaFalsa(() => Promise.reject(new Error("caída"))));
		const res = await preguntar("¿Tienen cardio?");
		expect(res.status).toBe(503);
		expect((await res.json<{ error: { codigo: string } }>()).error.codigo).toBe("ia_no_disponible");
		const fila = await env.DB.prepare("SELECT COUNT(*) AS n FROM uso_asistente").first<{ n: number }>();
		expect(fila?.n).toBe(0);
	});
});
