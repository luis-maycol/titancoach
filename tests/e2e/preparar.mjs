import { execSync } from "node:child_process";

// 002: el cupo diario de IA se guarda en la D1 local y los e2e se corren varias veces al día;
// antes de cada corrida se vacían `uso_ia` y `uso_asistente` (003) locales (nunca la de producción: va con --local).
export default function preparar() {
	execSync('npx cf d1 raw c3b9a745-a93b-43df-b10a-07c9553c4d2b --local --sql "DELETE FROM uso_ia; DELETE FROM uso_asistente" --quiet', { stdio: "ignore" });
}
