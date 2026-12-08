import { z } from "zod";

// Esquemas compartidos por la API (validación) y la SPA (formularios). Mensajes en español.

export const dni = z.string().trim().regex(/^\d{8}$/, "El DNI tiene 8 dígitos");
export const pin = z.string().regex(/^\d{6}$/, "El PIN tiene 6 dígitos");
export const contrasena = z
	.string()
	.min(8, "La contraseña tiene al menos 8 caracteres")
	.max(128, "La contraseña es demasiado larga");
/** Clave al ingresar: PIN (socio) o contraseña (personal); se valida su forma al cambiarla. */
export const claveIngreso = z.string().min(1, "Escribe tu clave").max(128);

export const nombre = z.string().trim().min(3, "Escribe el nombre completo").max(80);
export const celular = z.string().trim().regex(/^9\d{8}$/, "El celular tiene 9 dígitos y empieza en 9");
export const objetivo = z.enum(["bajar_peso", "ganar_masa", "tonificar", "fuerza", "salud"]);
export const rol = z.enum(["admin", "entrenador", "recepcion", "socio"]);
export type Rol = z.infer<typeof rol>;

export const pesoKg = z.number().min(30, "El peso va de 30 a 250 kg").max(250, "El peso va de 30 a 250 kg");
export const tallaM = z.number().min(1, "La talla va de 1,00 a 2,30 m").max(2.3, "La talla va de 1,00 a 2,30 m");
export const medidaCm = z.number().min(20).max(250);
export const grasaPct = z.number().min(3).max(70);

export const ingreso = z.object({
	dni,
	clave: claveIngreso,
	turnstile: z.string().min(1, "Completa la verificación").max(2048),
});

export const cambioClave = z.object({
	actual: claveIngreso,
	nueva: z.string().min(1).max(128),
});

export const zona = z.enum(["pecho", "espalda", "pierna", "hombro", "brazos", "core", "cardio"]);

export const ejercicioDeRutina = z.object({
	ejercicioId: z.number().int().positive(),
	series: z.number().int().min(1).max(10),
	repeticiones: z
		.string()
		.trim()
		.regex(/^(\d{1,3}(-\d{1,3})?|\d{1,3} ?s)$/, 'Repeticiones como "12", "8-10" o "30 s"'),
	descansoS: z.number().int().min(15).max(300),
});

export const rutina = z.object({
	nombre: z.string().trim().min(3).max(80),
	objetivo: objetivo.optional(),
	dias: z
		.array(
			z.object({
				dia: z.number().int().min(1).max(7),
				ejercicios: z.array(ejercicioDeRutina).max(20),
			}),
		)
		.max(7),
});

export const medicion = z.object({
	pesoKg,
	tallaM,
	cinturaCm: medidaCm.optional(),
	pechoCm: medidaCm.optional(),
	brazoCm: medidaCm.optional(),
	grasaPct: grasaPct.optional(),
});
