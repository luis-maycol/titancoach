import { sha256Hex } from "./base64url";

// FR-005: 5 fallos en 15 minutos bloquean ese DNI durante 15 minutos.
// El DNI se guarda con hash: la tabla no revela quién intentó ingresar.
export const MAX_FALLOS = 5;
export const VENTANA_MS = 15 * 60 * 1000;

const claveDni = (dni: string) => sha256Hex(`intento:${dni}`);

export async function estaBloqueado(db: D1Database, dni: string, ahora = new Date()): Promise<boolean> {
	const desde = new Date(ahora.getTime() - VENTANA_MS).toISOString();
	const fila = await db
		.prepare("SELECT COUNT(*) AS n FROM intento_ingreso WHERE dni_hash = ? AND en > ?")
		.bind(await claveDni(dni), desde)
		.first<{ n: number }>();
	return (fila?.n ?? 0) >= MAX_FALLOS;
}

export async function registrarFallo(db: D1Database, dni: string, ahora = new Date()) {
	await db
		.prepare("INSERT INTO intento_ingreso (dni_hash, en) VALUES (?, ?)")
		.bind(await claveDni(dni), ahora.toISOString())
		.run();
}

export async function limpiarFallos(db: D1Database, dni: string) {
	await db.prepare("DELETE FROM intento_ingreso WHERE dni_hash = ?").bind(await claveDni(dni)).run();
}
