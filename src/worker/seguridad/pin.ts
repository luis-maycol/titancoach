// FR-007: PIN del socio de 6 dígitos, no trivial y distinto de los 6 primeros dígitos del DNI.

function esSecuencia(pin: string, paso: 1 | -1): boolean {
	for (let i = 1; i < pin.length; i++) {
		if (Number(pin[i]) - Number(pin[i - 1]) !== paso) return false;
	}
	return true;
}

/** Patrones que se adivinan fácil: 111111, 123456, 654321, 121212, 123123. */
function esTrivial(pin: string): boolean {
	if (/^(\d)\1{5}$/.test(pin)) return true;
	if (esSecuencia(pin, 1) || esSecuencia(pin, -1)) return true;
	if (/^(\d\d)\1\1$/.test(pin) || /^(\d{3})\1$/.test(pin)) return true;
	return false;
}

export function pinValido(pin: string, dni: string): boolean {
	if (!/^\d{6}$/.test(pin)) return false;
	if (esTrivial(pin)) return false;
	if (dni.slice(0, 6) === pin) return false;
	return true;
}

/** PIN inicial aleatorio que recepción entrega al socio. */
export function generarPin(dni: string): string {
	for (;;) {
		const n = crypto.getRandomValues(new Uint32Array(1))[0]! % 1_000_000;
		const pin = n.toString().padStart(6, "0");
		if (pinValido(pin, dni)) return pin;
	}
}
