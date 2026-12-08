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

// 002-asistente-ia: pedido de borrador de rutina (FR-001).
export const nivel = z.enum(["principiante", "intermedio", "avanzado"]);
export const pedidoBorrador = z.object({
	objetivo,
	dias: z
		.array(z.number().int().min(1).max(7))
		.min(1, "Elige al menos un día")
		.max(6, "Elige como máximo 6 días")
		.refine((d) => new Set(d).size === d.length, "No repitas días"),
	nivel,
	nota: z.string().max(200, "La nota tiene como máximo 200 caracteres").optional(),
});

export const medicion = z.object({
	pesoKg,
	tallaM,
	cinturaCm: medidaCm.optional(),
	pechoCm: medidaCm.optional(),
	brazoCm: medidaCm.optional(),
	grasaPct: grasaPct.optional(),
});

// US6: socios, personal y configuración (FR-006 a FR-008a, FR-028).

const hoyIso = () => new Date().toISOString().slice(0, 10);
export const fechaNacimiento = z
	.string()
	.regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha como AAAA-MM-DD")
	.refine((f) => !Number.isNaN(Date.parse(f)) && f >= "1920-01-01" && f <= hoyIso(), "Revisa la fecha de nacimiento");

export const socioNuevo = z.object({
	dni,
	nombre,
	celular: celular.nullish(),
	fechaNacimiento: fechaNacimiento.nullish(),
	objetivo: objetivo.nullish(),
});

export const socioCambios = socioNuevo.partial().extend({ activo: z.boolean().optional() });

export const rolPersonal = z.enum(["entrenador", "recepcion"], "El rol es entrenador o recepción");

export const personalNuevo = z.object({ dni, nombre, rol: rolPersonal, clave: contrasena });

export const personalCambios = z.object({
	nombre: nombre.optional(),
	rol: rolPersonal.optional(),
	clave: contrasena.optional(),
	activo: z.boolean().optional(),
});

const horaHHMM = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Hora como HH:MM");
const franja = z
	.tuple([horaHHMM, horaHHMM])
	.refine(([a, b]) => a < b, "La hora de cierre va después de la de apertura")
	.nullable();

export const configuracion = z.object({
	aforoMax: z.number().int().min(5, "El aforo va de 5 a 500").max(500, "El aforo va de 5 a 500"),
	horario: z.object({ "1": franja, "2": franja, "3": franja, "4": franja, "5": franja, "6": franja, "7": franja }).strict(),
});
