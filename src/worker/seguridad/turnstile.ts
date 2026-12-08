// research.md §5: el servidor valida el token de Turnstile antes de mirar la clave (FR-001).
const SITEVERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export async function verificarTurnstile(token: string, secreto: string, ip: string | null): Promise<boolean> {
	const cuerpo = new FormData();
	cuerpo.append("secret", secreto);
	cuerpo.append("response", token);
	if (ip) cuerpo.append("remoteip", ip);
	try {
		const res = await fetch(SITEVERIFY, { method: "POST", body: cuerpo });
		if (!res.ok) return false;
		const datos = (await res.json()) as { success?: boolean };
		return datos.success === true;
	} catch {
		// Si Turnstile no responde, no se deja pasar (falla cerrado).
		return false;
	}
}
