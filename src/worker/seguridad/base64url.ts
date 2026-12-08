export function aBase64url(bytes: Uint8Array): string {
	let binario = "";
	for (const b of bytes) binario += String.fromCharCode(b);
	return btoa(binario).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

export function desdeBase64url(texto: string): Uint8Array<ArrayBuffer> {
	const b64 = texto.replaceAll("-", "+").replaceAll("_", "/");
	const binario = atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
	return Uint8Array.from(binario, (c) => c.charCodeAt(0));
}

/** SHA-256 en hexadecimal (tokens de sesión y DNI de los intentos: nunca se guardan en claro). */
export async function sha256Hex(texto: string): Promise<string> {
	const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto));
	return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Token aleatorio de 32 bytes en base64url. */
export function tokenAleatorio(): string {
	return aBase64url(crypto.getRandomValues(new Uint8Array(32)));
}
