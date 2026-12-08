import { describe, expect, it } from "vitest";
import { generarPin, pinValido } from "../../src/worker/seguridad/pin";
import { hashClave, igualesTiempoConstante, verificarClave } from "../../src/worker/seguridad/pbkdf2";

describe("PBKDF2", () => {
	it("el hash tiene el formato pbkdf2$iteraciones$sal$hash y no contiene la clave", async () => {
		const hash = await hashClave("clave-segura-1");
		expect(hash).toMatch(/^pbkdf2\$\d+\$[\w-]+\$[\w-]+$/);
		expect(hash).not.toContain("clave-segura-1");
		expect(Number(hash.split("$")[1])).toBeGreaterThanOrEqual(100_000);
	});

	it("verifica la clave correcta y rechaza la incorrecta", async () => {
		const hash = await hashClave("482913");
		expect(await verificarClave("482913", hash)).toBe(true);
		expect(await verificarClave("482914", hash)).toBe(false);
	});

	it("la misma clave da hashes distintos (sal aleatoria)", async () => {
		expect(await hashClave("482913")).not.toBe(await hashClave("482913"));
	});

	it("un hash vacío o mal formado nunca verifica", async () => {
		expect(await verificarClave("482913", null)).toBe(false);
		expect(await verificarClave("482913", "texto$roto")).toBe(false);
	});

	it("compara bytes en tiempo constante", () => {
		const a = new Uint8Array([1, 2, 3]);
		expect(igualesTiempoConstante(a, new Uint8Array([1, 2, 3]))).toBe(true);
		expect(igualesTiempoConstante(a, new Uint8Array([1, 2, 4]))).toBe(false);
		expect(igualesTiempoConstante(a, new Uint8Array([1, 2]))).toBe(false);
	});
});

describe("PIN del socio (FR-007)", () => {
	const dni = "45678912";

	it("acepta un PIN de 6 dígitos no trivial", () => {
		expect(pinValido("482913", dni)).toBe(true);
	});

	it.each(["000000", "111111", "123456", "654321", "012345", "987654", "121212", "123123"])(
		"rechaza el PIN trivial %s",
		(pin) => expect(pinValido(pin, dni)).toBe(false),
	);

	it("rechaza los 6 primeros dígitos del DNI", () => {
		expect(pinValido("456789", dni)).toBe(false);
	});

	it.each(["12345", "1234567", "48291a", ""])("rechaza el formato %s", (pin) => {
		expect(pinValido(pin, dni)).toBe(false);
	});

	it("genera PIN iniciales válidos", () => {
		for (let i = 0; i < 50; i++) expect(pinValido(generarPin(dni), dni)).toBe(true);
	});
});
