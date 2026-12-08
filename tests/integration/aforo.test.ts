import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import { aforoPorHora } from "../../src/worker/servicios/afluencia";
import { abrirVisitas, api, crearSocios, limpiarBase } from "../ayuda";

// T022: aforo público (FR-012, FR-013; US1-4, US1-5).

beforeEach(limpiarBase);

const aforo = async () => (await (await api("/aforo")).json()) as Record<string, unknown>;

describe("GET /aforo", () => {
	it("responde sin sesión con la forma del contrato", async () => {
		const res = await api("/aforo");
		expect(res.status).toBe(200);
		expect(await res.json()).toEqual({
			dentro: 0,
			max: 40,
			pct: 0,
			nivel: "bajo",
			abierto: expect.any(Boolean),
			hoy: expect.any(Number),
			horario: expect.objectContaining({ "1": ["17:00", "22:00"], "6": ["06:00", "11:00"], "7": null }),
			actualizado: expect.any(String),
		});
	});

	it("da el horario configurado y el día de hoy para la portada (US5)", async () => {
		const horario = { "1": ["16:00", "21:00"], "2": null, "3": null, "4": null, "5": null, "6": null, "7": ["08:00", "12:00"] };
		await env.DB.prepare("UPDATE configuracion SET horario_json = ? WHERE id = 1").bind(JSON.stringify(horario)).run();
		const datos = await aforo();
		expect(datos.horario).toEqual(horario);
		expect(datos.hoy).toBeGreaterThanOrEqual(1);
		expect(datos.hoy).toBeLessThanOrEqual(7);
	});

	it("se puede guardar 10 segundos en caché", async () => {
		const res = await api("/aforo");
		expect(res.headers.get("Cache-Control")).toBe("public, max-age=10");
	});

	it("con 20 de 40 dentro marca Moderado (50 %)", async () => {
		await abrirVisitas(await crearSocios(20));
		expect(await aforo()).toMatchObject({ dentro: 20, pct: 50, nivel: "moderado" });
	});

	it("con 32 de 40 dentro marca Lleno (80 %)", async () => {
		await abrirVisitas(await crearSocios(32));
		expect(await aforo()).toMatchObject({ dentro: 32, pct: 80, nivel: "lleno" });
	});

	it("las visitas cerradas no cuentan", async () => {
		const ids = await crearSocios(3);
		await abrirVisitas(ids);
		await env.DB.prepare("UPDATE visita SET salida = ? WHERE socio_id = ?").bind(new Date().toISOString(), ids[0]).run();
		expect(await aforo()).toMatchObject({ dentro: 2 });
	});

	it("usa el aforo máximo configurado", async () => {
		await env.DB.prepare("UPDATE configuracion SET aforo_max = 10 WHERE id = 1").run();
		await abrirVisitas(await crearSocios(5));
		expect(await aforo()).toMatchObject({ dentro: 5, max: 10, pct: 50, nivel: "moderado" });
	});
});

describe("GET /aforo/por-hora", () => {
	it("da las franjas del horario de ese día con el promedio de personas", async () => {
		const res = await api("/aforo/por-hora?dia=1");
		expect(res.status).toBe(200);
		const datos = (await res.json()) as { dia: number; franjas: { hora: string; promedio: number }[] };
		expect(datos.dia).toBe(1);
		expect(datos.franjas.map((f) => f.hora)).toEqual(["17:00", "18:00", "19:00", "20:00", "21:00"]);
	});

	it("promedia las personas dentro por hora en los lunes del periodo", async () => {
		const lima = (iso: string) => new Date(`${iso}-05:00`);
		const [a, b] = await crearSocios(2);
		const visita = (id: number, entrada: string, salida: string) =>
			env.DB.prepare("INSERT INTO visita (socio_id, entrada, salida) VALUES (?, ?, ?)")
				.bind(id, lima(entrada).toISOString(), lima(salida).toISOString())
				.run();
		// Lunes 30/11: dos personas de 18:10 a 19:30. Lunes 07/12: una de 18:00 a 18:45.
		await visita(a!, "2026-11-30T18:10:00", "2026-11-30T19:30:00");
		await visita(b!, "2026-11-30T18:10:00", "2026-11-30T19:30:00");
		await visita(a!, "2026-12-07T18:00:00", "2026-12-07T18:45:00");
		// Del 9/11 al 8/12 hay 5 lunes en los últimos 30 días.
		const { franjas } = await aforoPorHora(env.DB, 1, lima("2026-12-08T12:00:00"));
		const por = Object.fromEntries(franjas.map((f) => [f.hora, f.promedio]));
		expect(por["17:00"]).toBe(0);
		expect(por["18:00"]).toBe(0.6); // (2 + 1) / 5
		expect(por["19:00"]).toBe(0.4); // 2 / 5
		expect(por["20:00"]).toBe(0);
	});

	it("el domingo (cerrado) no tiene franjas", async () => {
		const datos = (await (await api("/aforo/por-hora?dia=7")).json()) as { franjas: unknown[] };
		expect(datos.franjas).toEqual([]);
	});

	it("rechaza un día fuera de 1 a 7", async () => {
		expect((await api("/aforo/por-hora?dia=9")).status).toBe(400);
	});
});
