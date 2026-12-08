import { env } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, crearSocios, crearUsuario, ingresar, limpiarBase, simularTurnstile } from "../ayuda";

// T030: ejercicios y rutinas del entrenador (FR-016 a FR-019a; US2-1, 2, 3, 7).

let entrenador: string;
let socio: string;
let ej: number[];

const codigo = async (res: Response) => ((await res.json()) as { error: { codigo: string } }).error.codigo;
const post = (ruta: string, json: unknown, cookie = entrenador) => api(ruta, { method: "POST", cookie, json });
const put = (ruta: string, json: unknown, cookie = entrenador) => api(ruta, { method: "PUT", cookie, json });

function cuerpo(series = 4, nombre = "Pecho y tríceps") {
	return {
		nombre,
		objetivo: "ganar_masa",
		dias: [
			{ dia: 1, ejercicios: [{ ejercicioId: ej[0], series, repeticiones: "10", descansoS: 90 }, { ejercicioId: ej[1], series: 3, repeticiones: "8-10", descansoS: 60 }] },
			{ dia: 4, ejercicios: [{ ejercicioId: ej[2], series: 3, repeticiones: "30 s", descansoS: 45 }] },
		],
	};
}

async function crearRutina(datos = cuerpo()) {
	const res = await post("/rutinas", datos);
	expect(res.status).toBe(201);
	return ((await res.json()) as { id: number }).id;
}

beforeEach(async () => {
	simularTurnstile(true);
	await limpiarBase();
	await crearUsuario({ dni: "10000002", rol: "entrenador", clave: "clave-entrena-1", nombre: "Lic. Jim Taco" });
	await crearUsuario({ dni: "45678912", rol: "socio", clave: "482913" });
	entrenador = (await ingresar("10000002", "clave-entrena-1")).cookie!;
	socio = (await ingresar("45678912", "482913")).cookie!;
	const { results } = await env.DB.prepare("SELECT id FROM ejercicio ORDER BY id LIMIT 3").all<{ id: number }>();
	ej = results.map((r) => r.id);
});
afterEach(() => vi.restoreAllMocks());

describe("ejercicios", () => {
	it("lista la biblioteca y filtra por zona", async () => {
		const todos = (await (await api("/ejercicios", { cookie: entrenador })).json()) as unknown[];
		expect(todos.length).toBeGreaterThanOrEqual(20);
		const pierna = (await (await api("/ejercicios?zona=pierna", { cookie: entrenador })).json()) as { zona: string }[];
		expect(pierna.length).toBeGreaterThan(0);
		expect(pierna.every((e) => e.zona === "pierna")).toBe(true);
	});

	it("crea y edita un ejercicio; un nombre repetido da nombre_duplicado", async () => {
		const res = await post("/ejercicios", { nombre: "Hip thrust", zona: "pierna", descripcion: "Empujar con la cadera" });
		expect(res.status).toBe(201);
		const { id } = (await res.json()) as { id: number };
		const editado = await api(`/ejercicios/${id}`, { method: "PATCH", cookie: entrenador, json: { descripcion: "Glúteo arriba" } });
		expect(editado.status).toBe(200);
		expect(await editado.json()).toMatchObject({ nombre: "Hip thrust", descripcion: "Glúteo arriba" });
		const repetido = await post("/ejercicios", { nombre: "Hip thrust", zona: "pierna" });
		expect(repetido.status).toBe(409);
		expect(await codigo(repetido)).toBe("nombre_duplicado");
	});

	it("sube una imagen a R2 y la sirve; rechaza otro tipo o más de 2 MB", async () => {
		const subir = (cuerpoImg: BodyInit, tipo: string) =>
			api(`/ejercicios/${ej[0]}/imagen`, { method: "PUT", cookie: entrenador, body: cuerpoImg, headers: { "Content-Type": tipo } });
		const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3]);
		const res = await subir(png, "image/png");
		expect(res.status).toBe(200);
		const { url } = (await res.json()) as { url: string };
		const imagen = await api(url.replace(/^\/api/, ""), { cookie: socio });
		expect(imagen.status).toBe(200);
		expect(imagen.headers.get("Content-Type")).toBe("image/png");
		expect(new Uint8Array(await imagen.arrayBuffer())).toEqual(png);
		expect((await subir("hola", "text/plain")).status).toBe(400);
		expect((await subir(new Uint8Array(2 * 1024 * 1024 + 1), "image/jpeg")).status).toBe(400);
	});

	it("el socio no puede crear ejercicios", async () => {
		expect((await post("/ejercicios", { nombre: "Otro", zona: "core" }, socio)).status).toBe(403);
	});
});

describe("POST /rutinas", () => {
	it("guarda la rutina con sus días y ejercicios en orden", async () => {
		const id = await crearRutina();
		const r = (await (await api(`/rutinas/${id}`, { cookie: entrenador })).json()) as any;
		expect(r).toMatchObject({ id, nombre: "Pecho y tríceps", objetivo: "ganar_masa", asignados: 0 });
		expect(r.dias.map((d: any) => d.dia)).toEqual([1, 4]);
		expect(r.dias[0].ejercicios).toMatchObject([
			{ ejercicioId: ej[0], series: 4, repeticiones: "10", descansoS: 90, nombre: expect.any(String), zona: expect.any(String) },
			{ ejercicioId: ej[1], series: 3, repeticiones: "8-10", descansoS: 60 },
		]);
		const lista = (await (await api("/rutinas", { cookie: entrenador })).json()) as any[];
		expect(lista).toMatchObject([{ id, nombre: "Pecho y tríceps", ejercicios: 3, asignados: 0 }]);
	});

	it("sin ejercicios no se guarda: sin_ejercicios", async () => {
		const res = await post("/rutinas", { nombre: "Vacía", dias: [{ dia: 1, ejercicios: [] }] });
		expect(res.status).toBe(400);
		expect(await codigo(res)).toBe("sin_ejercicios");
	});

	it("un ejercicio que no existe da ejercicio_no_existe", async () => {
		const res = await post("/rutinas", { nombre: "Rara", dias: [{ dia: 1, ejercicios: [{ ejercicioId: 99999, series: 3, repeticiones: "10", descansoS: 60 }] }] });
		expect(res.status).toBe(400);
		expect(await codigo(res)).toBe("ejercicio_no_existe");
	});

	it("el socio no puede ver ni crear rutinas", async () => {
		expect((await api("/rutinas", { cookie: socio })).status).toBe(403);
		expect((await post("/rutinas", cuerpo(), socio)).status).toBe(403);
	});
});

describe("PUT /rutinas/:id", () => {
	it("devuelve cuántos socios la tienen y todos ven el cambio", async () => {
		const id = await crearRutina();
		const socios = await crearSocios(3);
		await post(`/rutinas/${id}/asignar`, { socioIds: socios });
		const res = await put(`/rutinas/${id}`, cuerpo(5));
		expect(res.status).toBe(200);
		expect(await res.json()).toEqual({ afectados: 3 });
		const r = (await (await api(`/rutinas/${id}`, { cookie: entrenador })).json()) as any;
		expect(r.dias[0].ejercicios[0].series).toBe(5);
	});

	it("conserva los id de los ejercicios que siguen en su lugar", async () => {
		const id = await crearRutina();
		const antes = (await (await api(`/rutinas/${id}`, { cookie: entrenador })).json()) as any;
		await put(`/rutinas/${id}`, cuerpo(6));
		const despues = (await (await api(`/rutinas/${id}`, { cookie: entrenador })).json()) as any;
		expect(despues.dias[0].ejercicios[0].id).toBe(antes.dias[0].ejercicios[0].id);
	});

	it("tampoco deja guardarla sin ejercicios", async () => {
		const id = await crearRutina();
		const res = await put(`/rutinas/${id}`, { nombre: "Vacía", dias: [] });
		expect(res.status).toBe(400);
		expect(await codigo(res)).toBe("sin_ejercicios");
	});

	it("una rutina que no existe da 404", async () => {
		expect((await put("/rutinas/99999", cuerpo())).status).toBe(404);
	});
});

describe("duplicar y asignar", () => {
	it("duplicar crea una variante independiente", async () => {
		const id = await crearRutina();
		const res = await post(`/rutinas/${id}/duplicar`, { nombre: "Pecho y tríceps · nivel 3" });
		expect(res.status).toBe(201);
		const copia = ((await res.json()) as { id: number }).id;
		expect(copia).not.toBe(id);
		await put(`/rutinas/${copia}`, cuerpo(8, "Pecho y tríceps · nivel 3"));
		const original = (await (await api(`/rutinas/${id}`, { cookie: entrenador })).json()) as any;
		expect(original.dias[0].ejercicios[0].series).toBe(4);
		expect(original.dias.flatMap((d: any) => d.ejercicios)).toHaveLength(3);
	});

	it("asignar otra rutina desactiva la anterior", async () => {
		const a = await crearRutina();
		const b = await crearRutina(cuerpo(3, "Pierna"));
		const [socioId] = await crearSocios(1);
		expect(await (await post(`/rutinas/${a}/asignar`, { socioIds: [socioId] })).json()).toEqual({ asignados: 1, reemplazadas: 0 });
		expect(await (await post(`/rutinas/${b}/asignar`, { socioIds: [socioId] })).json()).toEqual({ asignados: 1, reemplazadas: 1 });
		const { results } = await env.DB.prepare("SELECT rutina_id, activa FROM asignacion WHERE socio_id = ? ORDER BY id").bind(socioId).all();
		expect(results).toEqual([
			{ rutina_id: a, activa: 0 },
			{ rutina_id: b, activa: 1 },
		]);
	});

	it("volver a asignar la misma rutina no la duplica", async () => {
		const a = await crearRutina();
		const [socioId] = await crearSocios(1);
		await post(`/rutinas/${a}/asignar`, { socioIds: [socioId] });
		expect(await (await post(`/rutinas/${a}/asignar`, { socioIds: [socioId] })).json()).toEqual({ asignados: 1, reemplazadas: 0 });
		const r = (await (await api(`/rutinas/${a}`, { cookie: entrenador })).json()) as any;
		expect(r).toMatchObject({ asignados: 1, socios: [socioId] });
	});

	it("solo se asigna a socios: otro id da socio_no_existe", async () => {
		const a = await crearRutina();
		const res = await post(`/rutinas/${a}/asignar`, { socioIds: [99999] });
		expect(res.status).toBe(400);
		expect(await codigo(res)).toBe("socio_no_existe");
	});
});

describe("GET /socios", () => {
	it("el entrenador ve la lista de socios activos con su rutina", async () => {
		const a = await crearRutina();
		const [socioId] = await crearSocios(2);
		await post(`/rutinas/${a}/asignar`, { socioIds: [socioId] });
		const lista = (await (await api("/socios", { cookie: entrenador })).json()) as any[];
		expect(lista).toHaveLength(3);
		expect(lista.find((s) => s.id === socioId)).toMatchObject({ dni: "70000000", rutina: "Pecho y tríceps" });
	});

	it("el socio no ve la lista", async () => {
		expect((await api("/socios", { cookie: socio })).status).toBe(403);
	});
});
