// Caché del borde (Cache API de Workers). tsconfig incluye los tipos del DOM para la SPA,
// cuyo CacheStorage no trae `default`; aquí se tipa una sola vez.
export const cacheBorde = (): Cache => (caches as unknown as { default: Cache }).default;

/** Clave de caché del aforo público: la misma URL que pide la página. */
export const claveAforo = (urlPeticion: string) => new URL("/api/aforo", urlPeticion).toString();
