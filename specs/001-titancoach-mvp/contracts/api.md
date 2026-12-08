# Contrato de la API — TitanCoach

Base: `https://coach.titangymfit.online/api`. JSON UTF-8. Autenticación por cookie
`__Host-tc_sesion`. Errores: `{ "error": { "codigo": "texto_corto", "mensaje": "Texto para la persona" } }`.

Códigos: 400 datos inválidos (Zod) · 401 sin sesión · 403 rol no permitido · 404 no existe ·
409 conflicto de regla de negocio · 429 bloqueado por intentos.

Roles: A = admin, E = entrenador, R = recepción, S = socio, P = público.

## Acceso

| Método y ruta | Roles | Cuerpo / parámetros | Respuesta | FR |
|---|---|---|---|---|
| `POST /auth/ingresar` | P | `{ dni, clave, turnstile }` | 200 `{ usuario: { id, nombre, rol, debeCambiarClave } }` + cookie · 401 `credenciales` · 403 `turnstile` · 429 `bloqueado` | 001, 005 |
| `POST /auth/salir` | todos | — | 204, borra cookie | 002 |
| `GET /auth/yo` | todos | — | 200 `{ usuario }` | 003 |
| `POST /auth/cambiar-clave` | todos | `{ actual, nueva }` | 204 · 400 `pin_trivial` / `clave_corta` | 007 |

## Aforo y visitas

| Método y ruta | Roles | Cuerpo / parámetros | Respuesta | FR |
|---|---|---|---|---|
| `GET /aforo` | P | — | 200 `{ dentro, max, pct, nivel, abierto, hoy, horario, actualizado }` (`hoy` 1..7 en Lima; `horario` el configurado, para la portada), `Cache-Control: public, max-age=10` | 012, 013, 029 |
| `GET /aforo/por-hora` | P | `?dia=1..7` | 200 `{ dia, franjas: [{ hora: "17:00", promedio }] }` (últimos 30 días) | 029 |
| `POST /visitas/entrada` | R, A | `{ dni }` | 201 `{ visita, socio: { nombre, rutinaHoy }, aforo }` · 404 `dni_no_existe` · 409 `ya_dentro` / `inactivo` / `aforo_completo`; si el gimnasio está cerrado, igual 201 con `aviso: "fuera_de_horario"` | 009, 010 |
| `POST /visitas/:id/salida` | R, A | — | 200 `{ visita, minutos, aforo }` · 409 `ya_salio` | 011 |
| `GET /visitas/dentro` | R, A | — | 200 `[{ visitaId, socio, dni, rutina, entrada }]` | 015 |
| `GET /visitas/hoy` | R, A | — | 200 `[{ hora, nombre, tipo: "entrada" \| "salida" }]` | 015 |

## Socios y personal

| Método y ruta | Roles | Cuerpo / parámetros | Respuesta | FR |
|---|---|---|---|---|
| `GET /socios` | R, A, E | `?q=&activo=` | 200 lista paginada (50) | 006 |
| `POST /socios` | R, A | `{ dni, nombre, celular, fechaNacimiento, objetivo }` | 201 `{ socio, pinInicial }` (solo esta vez) · 409 `dni_duplicado` | 006, 007 |
| `GET /socios/:id` | R, A, E | — | 200 `{ id, dni, nombre, celular, fechaNacimiento, objetivo, activo, rutina }` (sin PIN) | 006 |
| `PATCH /socios/:id` | R, A | campos editables, `activo` | 200 | 006 |
| `POST /socios/:id/reiniciar-pin` | R, A | — | 200 `{ pinInicial }` | 007 |
| `DELETE /socios/:id/datos` | A | `{ confirmacion: "ELIMINAR" }` | 204 (anonimiza) | 008a |
| `GET /personal` · `POST /personal` · `PATCH /personal/:id` | A | `{ dni, nombre, rol: entrenador\|recepcion, clave }` | 200/201 | 008 |

## Ejercicios y rutinas

| Método y ruta | Roles | Cuerpo / parámetros | Respuesta | FR |
|---|---|---|---|---|
| `GET /ejercicios` | E, A | `?zona=` | 200 lista | 016 |
| `POST /ejercicios` · `PATCH /ejercicios/:id` | E | `{ nombre, zona, descripcion }` | 201/200 | 016 |
| `PUT /ejercicios/:id/imagen` | E | binario `image/jpeg\|png\|webp` ≤ 2 MB | 200 `{ url }` (R2) | 016 |
| `GET /rutinas` · `GET /rutinas/:id` | E, A | — | 200 con días y ejercicios, `asignados` | 017 |
| `POST /rutinas` | E | `{ nombre, objetivo, dias: [{ dia, ejercicios: [{ ejercicioId, series, repeticiones, descansoS }] }] }` | 201 · 400 `sin_ejercicios` | 017, 018 |
| `PUT /rutinas/:id` | E | igual que POST | 200 `{ afectados }` | 019 |
| `POST /rutinas/:id/duplicar` | E | `{ nombre }` | 201 | 019a |
| `POST /rutinas/:id/asignar` | E | `{ socioIds: [] }` | 200 `{ asignados, reemplazadas }` | 019 |

## Socio: rutina del día y progreso

| Método y ruta | Roles | Cuerpo / parámetros | Respuesta | FR |
|---|---|---|---|---|
| `GET /mi/hoy` | S | — | 200 `{ fecha, rutina, descanso: bool, ejercicios: [{ rutinaEjercicioId, nombre, series, repeticiones, descansoS, hecho }], avance }` | 020 |
| `PUT /mi/hoy/:rutinaEjercicioId` | S | `{ hecho: bool }` | 200 `{ avance }` | 021 |
| `GET /mi/progreso` | S | `?semanas=4\|12` | 200 `{ mediciones: [{ fecha, pesoKg, imc, origen }], actual, cambioKg, imc, categoria }` | 025 |
| `POST /mi/peso` | S | `{ pesoKg }` | 201 · 409 `ya_registro_hoy` · 400 fuera de rango | 022, 024 |
| `GET /socios/:id/progreso` | E, A | `?semanas=` | igual que `/mi/progreso` | 025 |
| `POST /socios/:id/mediciones` | E | `{ pesoKg, tallaM, cinturaCm?, pechoCm?, brazoCm?, grasaPct? }` | 201 `{ medicion, imc, categoria }` | 022–024 |

## Reportes y configuración

| Método y ruta | Roles | Cuerpo / parámetros | Respuesta | FR |
|---|---|---|---|---|
| `GET /reportes/afluencia` | A | `?dias=7\|30\|90` | 200 `{ asistencias, sociosDistintos, promedioDia, horaPunta, mapa: [{ dia, hora, promedio, pct, nivel }], porDia: [{ dia, asistencias }] }` | 026 |
| `GET /reportes/afluencia.csv` | A | `?dias=` | 200 `text/csv` | 027 |
| `GET /config` | A | — | 200 `{ aforoMax, horario }` | 028 |
| `PUT /config` | A | `{ aforoMax, horario }` | 200 `{ aforoMax, horario }`; borra la caché de `/aforo` | 028 |

## Programado

| Disparador | Acción | FR |
|---|---|---|
| Cron `*/30 * * * *` | Cierra visitas abiertas de días cuyo horario terminó; purga `intento_ingreso` > 1 día y `sesion_web` vencidas | 014 |

## Asistente de IA (002)

`GET /ia/cupo`, `POST /ia/rutina` y `POST /ia/resumen`: ver
[specs/002-asistente-ia/contracts/api.md](../../002-asistente-ia/contracts/api.md).
