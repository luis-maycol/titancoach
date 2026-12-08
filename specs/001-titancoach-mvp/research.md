# Research: TitanCoach (Fase 0)

Cada decisión resuelve una incógnita del contexto técnico.

## 1. Un Worker o varios

- **Decision**: un solo Worker con Hono para `/api/*`, Static Assets para `/` (página pública) y `/app/*` (SPA con `not_found_handling: single-page-application`).
- **Rationale**: un despliegue, un dominio, cookie sin CORS; las peticiones a assets no cuentan para el límite de invocaciones del plan gratuito.
- **Alternatives considered**: Pages + Worker separado (dos despliegues y CORS); dos Workers con Service Bindings (complejidad sin beneficio a esta escala).

## 2. Configuración y pruebas con el CLI `cf`

- **Decision**: `cloudflare.config.ts` como única configuración; pruebas con `@cloudflare/vitest-plugin` usando `cloudflareTest({ config: true })`, que lee ese archivo y crea D1 local aislada por prueba.
- **Rationale**: la documentación de Cloudflare muestra esa configuración para proyectos con `cloudflare.config.ts`; mantiene una sola fuente de verdad y respeta la regla del proyecto de usar `cf`.
- **Alternatives considered**: `wrangler.jsonc` solo para pruebas (dos configuraciones que se desincronizan); Miniflare a mano (más código).

## 3. Contraseñas y PIN

- **Decision**: PBKDF2-SHA256 con Web Crypto, 210 000 iteraciones, sal aleatoria de 16 bytes, hash de 32 bytes, guardado como `pbkdf2$210000$<sal>$<hash>` en base64url. PIN de socio de 6 dígitos y contraseña del personal de ≥ 8 caracteres pasan por el mismo hash.
- **Rationale**: Web Crypto está en el runtime y no suma dependencias; 210 000 es la recomendación OWASP para PBKDF2-SHA256 y cabe en el límite de CPU del Worker gratuito (medir en integración; si excede, bajar a 100 000, mínimo de la constitución).
- **Alternatives considered**: bcrypt/argon2 en WASM (pesado, más CPU); PIN en texto plano (prohibido por el principio IV).
- **Riesgo del PIN**: 10⁶ combinaciones. Se mitiga con Turnstile, bloqueo de 15 min tras 5 fallos (FR-005) y lista de PIN triviales prohibidos.

## 4. Sesión

- **Decision**: token aleatorio de 32 bytes en cookie `__Host-tc_sesion` (HttpOnly, Secure, SameSite=Lax, Path=/); en D1 se guarda solo su SHA-256 con rol, usuario y vencimiento (12 h personal, 30 días socio, renovación deslizante).
- **Rationale**: permite cerrar sesión de verdad y revocar al desactivar o anonimizar; no expone datos en el cliente.
- **Alternatives considered**: JWT (no se puede revocar sin lista negra); KV (otro servicio sin necesidad).

## 5. Turnstile

- **Decision**: widget en Ingresar en modo "managed"; el servidor valida el token en `https://challenges.cloudflare.com/turnstile/v0/siteverify` con la clave secreta y la IP (`CF-Connecting-IP`) antes de comparar la clave. En pruebas se usan las claves de prueba oficiales de Cloudflare (siempre pasa / siempre falla).
- **Rationale**: FR-001; protege del ataque por fuerza bruta al PIN.

## 6. Límite de intentos

- **Decision**: tabla `intento_ingreso` en D1 (DNI con hash, fecha). Si hay ≥ 5 fallos en 15 min, se responde 429 sin verificar la clave.
- **Rationale**: FR-005 sin servicios extra; el volumen es mínimo.
- **Alternatives considered**: Rate Limiting binding (limita por clave, pero no da el bloqueo de 15 min exacto ni el conteo por DNI auditable).

## 7. Concurrencia en entradas

- **Decision**: índice único parcial `CREATE UNIQUE INDEX ux_visita_abierta ON visita(socio_id) WHERE salida IS NULL`. La entrada se inserta con `INSERT … SELECT … WHERE (SELECT COUNT(*) …) < aforo_max` en una sola sentencia; si viola el índice → "ya está dentro".
- **Rationale**: D1 serializa escrituras; el índice garantiza RN02 aunque dos recepcionistas pulsen a la vez (caso borde de la spec).

## 8. Aforo en vivo

- **Decision**: `GET /api/aforo` público, consultado por el cliente cada 20 s (SC-002 ≤ 30 s), con `Cache-Control: public, max-age=10` y Cache API en el borde.
- **Rationale**: 150 socios mirando cada 20 s caben de sobra en el plan gratuito; el caché de 10 s reduce lecturas de D1.
- **Alternatives considered**: WebSocket con Durable Objects (tiempo real exacto, pero innecesario y fuera de YAGNI).

## 9. Hora de Perú

- **Decision**: guardar todo en UTC (ISO 8601) y convertir con `Intl.DateTimeFormat(..., { timeZone: 'America/Lima' })` en `src/shared/horario.ts`. Perú no tiene horario de verano: UTC−5 fijo.
- **Rationale**: RNF10; los reportes agrupan por día y hora locales.

## 10. Cierre automático

- **Decision**: Cron Trigger cada 30 min (`*/30 * * * *`); en cada ejecución cierra las visitas abiertas cuyo día local ya terminó su horario, con `salida = hora de cierre` y `cerrada_por_sistema = 1`.
- **Rationale**: FR-014 y SC-006; un cron fijo por horario sería frágil si el administrador cambia el horario (FR-028).

## 11. Reporte de afluencia

- **Decision**: el promedio de personas dentro por (día de semana, hora) se calcula en SQL con un CTE recursivo que genera las franjas por hora del horario y cuenta las visitas que se solapan con cada franja; el periodo (7/30/90) es parámetro. CSV generado en el Worker.
- **Rationale**: ~60 visitas/día × 90 días = 5 400 filas; consulta directa sin tablas agregadas (YAGNI).

## 12. Página pública

- **Decision**: llevar `docs/prototipo/landing/index.html` a `public/index.html`, reemplazando los datos simulados de aforo por `fetch('/api/aforo')` y el gráfico por hora por `GET /api/aforo/por-hora`. Añadir `@media (prefers-reduced-motion: reduce)` que detiene carruseles y animaciones (FR-030).
- **Rationale**: ya fue aprobada por el cliente; HTML estático carga rápido en 4G.

## 13. Anonimización

- **Decision**: una transacción `db.batch()` que pone `nombre = 'Socio eliminado'`, `dni = NULL`, `clave_hash = NULL`, `activo = 0`, `anonimizado_en = now`, borra `medicion`, `sesion_ejercicio`, `sesion`, `asignacion` y `sesion_web`; las `visita` quedan con su `socio_id` (ya sin datos que identifiquen).
- **Rationale**: FR-008a y Ley 29733 sin alterar los reportes.
