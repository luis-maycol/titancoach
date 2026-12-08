import { Hono } from "hono";
import { z } from "zod";
import { validar } from "../middleware/errores";
import { requiereRol } from "../middleware/roles";
import { reporteAfluencia, reporteCsv } from "../servicios/reportes";
import type { Entorno } from "../tipos";

// T043: reporte de afluencia y su CSV, solo para el administrador (FR-026, FR-027).

const periodo = z.object({ dias: z.enum(["7", "30", "90"]).default("30").transform((d) => Number(d) as 7 | 30 | 90) });

const reportes = new Hono<Entorno>();
reportes.use(requiereRol("admin"));

reportes.get("/afluencia", async (c) => {
	const { dias } = validar(periodo, c.req.query());
	return c.json(await reporteAfluencia(c.env.DB, dias));
});

reportes.get("/afluencia.csv", async (c) => {
	const { dias } = validar(periodo, c.req.query());
	const r = await reporteAfluencia(c.env.DB, dias);
	return new Response(reporteCsv(r), {
		headers: {
			"Content-Type": "text/csv; charset=utf-8",
			"Content-Disposition": `attachment; filename="afluencia-${dias}-dias-${r.hasta}.csv"`,
			"Cache-Control": "no-store",
		},
	});
});

export default reportes;
