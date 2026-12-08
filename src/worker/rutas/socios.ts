import { Hono } from "hono";
import { z } from "zod";
import { socioCambios, socioNuevo } from "@shared/esquemas";
import { cacheBorde, claveAforo } from "../cache";
import { leerJson, validar } from "../middleware/errores";
import { requiereRol } from "../middleware/roles";
import { anonimizarSocio, editarSocio, fichaSocio, registrarSocio, reiniciarPin } from "../servicios/socios";
import type { Entorno } from "../tipos";

// Socios (FR-006 a FR-008a). Recepción y administrador registran, editan, desactivan y reinician el
// PIN; el entrenador solo consulta (US2, US3); eliminar datos es solo del administrador (T049).

const socios = new Hono<Entorno>();
socios.use(requiereRol("recepcion", "admin", "entrenador"));
const gestion = requiereRol("recepcion", "admin");

const idSocio = z.object({ id: z.coerce.number().int().positive() });

socios.get("/", async (c) => {
	const { q, activo } = validar(
		z.object({ q: z.string().trim().max(80).optional(), activo: z.enum(["0", "1"]).default("1") }),
		c.req.query(),
	);
	const filtro = q ? `%${q}%` : "%";
	const { results } = await c.env.DB.prepare(
		`SELECT u.id, u.dni, u.nombre, u.activo, s.objetivo, r.nombre AS rutina
		 FROM usuario u JOIN socio s ON s.usuario_id = u.id
		 LEFT JOIN asignacion a ON a.socio_id = u.id AND a.activa = 1
		 LEFT JOIN rutina r ON r.id = a.rutina_id
		 WHERE u.rol = 'socio' AND u.anonimizado_en IS NULL AND u.activo = ?2 AND (u.nombre LIKE ?1 OR u.dni LIKE ?1)
		 ORDER BY u.nombre LIMIT 50`,
	)
		.bind(filtro, Number(activo))
		.all();
	return c.json(results);
});

socios.post("/", gestion, async (c) => {
	const datos = validar(socioNuevo, await leerJson(c));
	return c.json(await registrarSocio(c.env.DB, datos), 201);
});

socios.get("/:id{[0-9]+}", async (c) => {
	const { id } = validar(idSocio, c.req.param());
	return c.json(await fichaSocio(c.env.DB, id));
});

socios.patch("/:id{[0-9]+}", gestion, async (c) => {
	const { id } = validar(idSocio, c.req.param());
	const cambios = validar(socioCambios, await leerJson(c));
	return c.json(await editarSocio(c.env.DB, id, cambios));
});

socios.post("/:id{[0-9]+}/reiniciar-pin", gestion, async (c) => {
	const { id } = validar(idSocio, c.req.param());
	return c.json(await reiniciarPin(c.env.DB, id));
});

socios.delete("/:id{[0-9]+}/datos", requiereRol("admin"), async (c) => {
	const { id } = validar(idSocio, c.req.param());
	validar(z.object({ confirmacion: z.literal("ELIMINAR", "Escribe ELIMINAR para confirmar") }), await leerJson(c));
	await anonimizarSocio(c.env.DB, id);
	// Si estaba dentro, el aforo público cambia.
	c.executionCtx.waitUntil(cacheBorde().delete(claveAforo(c.req.url)));
	return c.body(null, 204);
});

export default socios;
