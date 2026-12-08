import { applyD1Migrations, type D1Migration } from "cloudflare:test";
import { env } from "cloudflare:workers";

// Aplica migrations/*.sql a la D1 local antes de cada archivo de prueba.
// applyD1Migrations es idempotente: solo aplica las que faltan.
const { DB, TEST_MIGRATIONS } = env as Cloudflare.Env & { TEST_MIGRATIONS: D1Migration[] };
await applyD1Migrations(DB, TEST_MIGRATIONS);
