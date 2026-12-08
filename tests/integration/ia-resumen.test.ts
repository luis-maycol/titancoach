import { env } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { CUPO } from "@shared/ia";
import { usarIaDePrueba, type Ia } from "../../src/worker/ia/cliente";
import { reporteAfluencia } from "../../src/worker/servicios/reportes";
import { api, crearUsuario, ingresar, limpiarBase, simularTurnstile } from "../ayuda";

// T023: POST /api/ia/resumen con IA falsa (US2).

let admin: string;
let enviado: string[];

function iaFalsa(responder: (d: { asistencias: number }) => string): Ia {
	return {
		async json() {
			throw new Error("no se usa");
		},
		async texto(instrucciones, mensaje) {
			enviado.push(instrucciones, mensaje);
			return responder(JSON.parse(mensaje));
		},
	};
}
const fiel = iaFalsa((d) => `Esta semana hubo ${d.asistencias} asistencias en el gimnasio. Conviene reforzar la recepción en la hora más llena.`);

/** Dos socios con visitas de ayer y anteayer (dentro de los últimos 7 días). */
async function semanaConVisitas() {
	await crearUsuario({ dni: "45678912", nombre: "Ana Quispe Rojas", rol: "socio", clave: "482913" });
	await crearUsuario({ dni: "47123456", nombre: "Carlos Huamán Soto", rol: "socio", clave: "730415" });
	const { results } = await env.DB.prepare("SELECT id FROM usuario WHERE rol = 'socio'").all<{ id: number }>();
	for (const [i, { id }] of results.entries()) {
		for (const dias of [1, 2]) {
			const entrada = new Date(Date.now() - dias * 86_400_000 - i * 3_600_000);
			await env.DB.prepare("INSERT INTO visita (socio_id, entrada, salida) VALUES (?, ?, ?)")
				.bind(id, entrada.toISOString(), new Date(entrada.getTime() + 3_600_000).toISOString())
				.run();
		}
	}
}

beforeEach(async () => {
	await limpiarBase();
	simularTurnstile(true);
	enviado = [];
	await crearUsuario({ dni: "10000001", nombre: "Dueño Balbín", rol: "admin", clave: "clave-larga-1" });
	admin = (await ingresar("10000001", "clave-larga-1")).cookie!;
	usarIaDePrueba(fiel);
});
afterEach(() => usarIaDePrueba(null));

const pedirResumen = (cookie: string) => api("/ia/resumen", { method: "POST", cookie });
const usos = () => env.DB.prepare("SELECT estado FROM uso_ia").all<{ estado: string }>().then((r) => r.results.map((x) => x.estado));

describe("POST /api/ia/resumen", () => {
	it("resume con las mismas cifras del reporte de 7 días", async () => {
		await semanaConVisitas();
		const res = await pedirResumen(admin);
		expect(res.status).toBe(200);
		const r = await res.json<{ texto: string; generadoConIa: boolean; desde: string; hasta: string; cifras: { asistencias: number }; quedan: number }>();
		const reporte = await reporteAfluencia(env.DB, 7);
		expect(r.generadoConIa).toBe(true);
		expect(r.cifras.asistencias).toBe(reporte.asistencias);
		expect(r.texto).toContain(String(reporte.asistencias));
		expect([r.desde, r.hasta]).toEqual([reporte.desde, reporte.hasta]);
		expect(r.quedan).toBe(CUPO.resumen - 1);
		expect(await usos()).toEqual(["valido"]);
	});

	it("sin visitas responde el texto fijo, sin IA y sin cupo", async () => {
		const res = await pedirResumen(admin);
		const r = await res.json<{ texto: string; generadoConIa: boolean; quedan: number }>();
		expect(r).toMatchObject({ texto: "No hubo ingresos en estos 7 días.", generadoConIa: false, quedan: CUPO.resumen });
		expect(enviado).toEqual([]);
		expect(await usos()).toEqual([]);
	});

	it("422 si la IA inventa cifras; cuenta en el cupo", async () => {
		await semanaConVisitas();
		usarIaDePrueba(iaFalsa(() => "Esta semana hubo 9999 asistencias y la hora más llena fue el martes."));
		const res = await pedirResumen(admin);
		expect(res.status).toBe(422);
		expect(await usos()).toEqual(["invalido"]);
	});

	it("no envía datos personales a la IA", async () => {
		await semanaConVisitas();
		await pedirResumen(admin);
		const todo = enviado.join("\n");
		for (const prohibido of ["45678912", "47123456", "Ana", "Quispe", "Carlos", "Huamán", "Balbín", "socioId"]) expect(todo).not.toContain(prohibido);
	});

	it("solo el administrador", async () => {
		await crearUsuario({ dni: "10000002", rol: "entrenador", clave: "clave-larga-1" });
		await crearUsuario({ dni: "10000003", rol: "recepcion", clave: "clave-larga-1" });
		for (const dni of ["10000002", "10000003"]) {
			const { cookie } = await ingresar(dni, "clave-larga-1");
			expect((await pedirResumen(cookie!)).status).toBe(403);
		}
	});
});
