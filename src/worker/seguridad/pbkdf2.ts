import { aBase64url, desdeBase64url } from "./base64url";

// PBKDF2-SHA256 con Web Crypto (research.md §3). Se usan 100 000 iteraciones, el mínimo de la
// constitución, y no 210 000: el plan gratuito da 10 ms de CPU por petición y el hash es casi
// todo ese tiempo. Medir en producción (T055) antes de subirlo. Los hashes guardan su número de
// iteraciones, así que se puede cambiar sin invalidar claves existentes (hasta este máximo).
export const ITERACIONES = 100_000;
const BYTES_SAL = 16;
const BITS_HASH = 256;

async function derivar(clave: string, sal: Uint8Array<ArrayBuffer>, iteraciones: number): Promise<Uint8Array> {
	const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(clave), "PBKDF2", false, [
		"deriveBits",
	]);
	const bits = await crypto.subtle.deriveBits(
		{ name: "PBKDF2", hash: "SHA-256", salt: sal, iterations: iteraciones },
		material,
		BITS_HASH,
	);
	return new Uint8Array(bits);
}

/** Devuelve `pbkdf2$<iteraciones>$<sal>$<hash>` en base64url. */
export async function hashClave(clave: string): Promise<string> {
	const sal = crypto.getRandomValues(new Uint8Array(BYTES_SAL));
	const hash = await derivar(clave, sal, ITERACIONES);
	return `pbkdf2$${ITERACIONES}$${aBase64url(sal)}$${aBase64url(hash)}`;
}

export async function verificarClave(clave: string, guardado: string | null | undefined): Promise<boolean> {
	const partes = guardado?.split("$");
	if (!partes || partes.length !== 4 || partes[0] !== "pbkdf2") return false;
	const iteraciones = Number(partes[1]);
	if (!Number.isInteger(iteraciones) || iteraciones < 1 || iteraciones > ITERACIONES) return false;
	try {
		const esperado = desdeBase64url(partes[3]!);
		const calculado = await derivar(clave, desdeBase64url(partes[2]!), iteraciones);
		return igualesTiempoConstante(calculado, esperado);
	} catch {
		return false;
	}
}

/** Hash bien formado que no corresponde a ninguna clave: iguala el tiempo cuando el DNI no existe. */
export const HASH_SEÑUELO = `pbkdf2$${ITERACIONES}$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA`;

export function igualesTiempoConstante(a: Uint8Array, b: Uint8Array): boolean {
	if (a.length !== b.length) return false;
	let diferencia = 0;
	for (let i = 0; i < a.length; i++) diferencia |= a[i]! ^ b[i]!;
	return diferencia === 0;
}
