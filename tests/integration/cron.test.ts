import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import { tareasProgramadas } from "../../src/worker/cron";
import { crearSocios, limpiarBase } from "../ayuda";

// T023: cierre automático de visitas al terminar el horario (FR-014, SC-006).

const lima = (iso: string) => new Date(`${iso}-05:00`);

async function abrir(socioId: number, entrada: Date) {
	await env.DB.prepare("INSERT INTO visita (socio_id, entrada) VALUES (?, ?)").bind(socioId, entrada.toISOString()).run();
}
const visitas = () =>
	env.DB.prepare("SELECT socio_id, salida, cerrada_por_sistema FROM visita ORDER BY socio_id").all<{
		socio_id: number;
		salida: string | null;
		cerrada_por_sistema: number;
	}>();

beforeEach(limpiarBase);

describe("cierre automático", () => {
	it("después de la hora de cierre cierra las visitas abiertas con la hora de cierre", async () => {
		const [a, b] = await crearSocios(2);
		await abrir(a!, lima("2026-12-07T18:10:00"));
		await abrir(b!, lima("2026-12-07T21:40:00"));
		await tareasProgramadas(env, lima("2026-12-07T22:30:00"));
		const { results } = await visitas();
		for (const v of results) {
			expect(v.salida).toBe("2026-12-08T03:00:00.000Z"); // 22:00 de Lima
			expect(v.cerrada_por_sistema).toBe(1);
		}
	});

	it("antes de la hora de cierre no toca las visitas", async () => {
		const [a] = await crearSocios(1);
		await abrir(a!, lima("2026-12-07T18:10:00"));
		await tareasProgramadas(env, lima("2026-12-07T21:30:00"));
		const { results } = await visitas();
		expect(results[0]!.salida).toBeNull();
	});

	it("una visita olvidada de un día anterior también se cierra", async () => {
		const [a] = await crearSocios(1);
		await abrir(a!, lima("2026-12-05T08:00:00")); // sábado, cierra 11:00
		await tareasProgramadas(env, lima("2026-12-07T09:00:00"));
		expect((await visitas()).results[0]).toMatchObject({ salida: "2026-12-05T16:00:00.000Z", cerrada_por_sistema: 1 });
	});

	it("una entrada fuera de horario se cierra al terminar ese día", async () => {
		const [a] = await crearSocios(1);
		await abrir(a!, lima("2026-12-13T10:00:00")); // domingo, cerrado
		await tareasProgramadas(env, lima("2026-12-13T23:00:00"));
		expect((await visitas()).results[0]!.salida).toBeNull();
		await tareasProgramadas(env, lima("2026-12-14T00:30:00"));
		expect((await visitas()).results[0]).toMatchObject({ salida: "2026-12-14T04:59:59.000Z", cerrada_por_sistema: 1 });
	});

	it("no cambia las visitas que recepción ya cerró", async () => {
		const [a] = await crearSocios(1);
		await abrir(a!, lima("2026-12-07T18:00:00"));
		await env.DB.prepare("UPDATE visita SET salida = ?").bind(lima("2026-12-07T19:00:00").toISOString()).run();
		await tareasProgramadas(env, lima("2026-12-07T22:30:00"));
		expect((await visitas()).results[0]).toMatchObject({ salida: "2026-12-08T00:00:00.000Z", cerrada_por_sistema: 0 });
	});

	it("al cerrar el día no queda ninguna visita abierta (SC-006)", async () => {
		await crearSocios(6).then(async (ids) => {
			for (const id of ids) await abrir(id, lima("2026-12-07T17:30:00"));
		});
		await tareasProgramadas(env, lima("2026-12-07T22:00:00"));
		const fila = await env.DB.prepare("SELECT COUNT(*) AS n FROM visita WHERE salida IS NULL").first<{ n: number }>();
		expect(fila!.n).toBe(0);
	});
});

describe("limpieza del registro de IA (002 T032)", () => {
	it("borra el uso de IA de hace más de 90 días y deja el reciente", async () => {
		const id = (await crearSocios(1))[0]!;
		const ahora = new Date("2026-12-08T20:00:00Z");
		for (const dia of ["2026-09-08", "2026-09-10", "2026-12-08"]) {
			await env.DB.prepare("INSERT INTO uso_ia (usuario_id, funcion, dia, en, estado) VALUES (?, 'rutina', ?, ?, 'valido')")
				.bind(id, dia, `${dia}T15:00:00Z`)
				.run();
		}
		await tareasProgramadas(env, ahora);
		const { results } = await env.DB.prepare("SELECT dia FROM uso_ia ORDER BY dia").all<{ dia: string }>();
		expect(results.map((r) => r.dia)).toEqual(["2026-09-10", "2026-12-08"]);
	});
});
