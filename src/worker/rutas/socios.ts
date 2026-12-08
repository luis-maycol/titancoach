import { Hono } from "hono";
import { z } from "zod";
import { validar } from "../middleware/errores";
import { requiereRol } from "../middleware/roles";
import type { Entorno } from "../tipos";

// Lista de socios (FR-006, solo lectura). La adelanta US2 porque el entrenador asigna rutinas;
// el alta, la edición y el PIN llegan en US6 (T049).

const socios = new Hono<Entorno>();
socios.use(requiereRol("recepcion", "admin", "entrenador"));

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
		 WHERE u.rol = 'socio' AND u.activo = ?2 AND (u.nombre LIKE ?1 OR u.dni LIKE ?1)
		 ORDER BY u.nombre LIMIT 50`,
	)
		.bind(filtro, Number(activo))
		.all();
	return c.json(results);
});

export default socios;
