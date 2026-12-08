import { exports } from "cloudflare:workers";
import { expect, it } from "vitest";

it("GET /api/salud responde 200", async () => {
	const res = await exports.default.fetch("http://localhost/api/salud");
	expect(res.status).toBe(200);
	expect(await res.json()).toEqual({ ok: true });
});
