---

description: "Lista de tareas de TitanCoach (001-titancoach-mvp)"
---

# Tasks: TitanCoach — aforo, asistencia, rutinas y progreso

**Input**: Design documents from `/specs/001-titancoach-mvp/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/api.md, quickstart.md

**Tests**: OBLIGATORIAS por la constitución (principio III). En cada historia las pruebas se escriben primero y deben fallar antes de implementar.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1…US6)
- Rutas según plan.md: proyecto único con `src/shared`, `src/worker`, `src/web`, `public/`, `migrations/`, `tests/`

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Proyecto, herramientas y recursos de Cloudflare

- [X] T001 Crear `package.json` con scripts `dev`, `build`, `deploy`, `typecheck`, `test`, `test:e2e`, `verify` e instalar hono, zod, react, react-dom, react-router, vite, tailwindcss, @cloudflare/vite-plugin, cf, vitest, @cloudflare/vitest-plugin, @playwright/test
- [X] T002 Crear `tsconfig.json` (strict, rutas `@shared/*`) y `vite.config.ts` con el plugin de Cloudflare y la SPA en `/app/`
- [X] T003 Crear la D1 `titancoach-db` y el bucket R2 `titancoach-media` con el MCP de Cloudflare y anotar los ids en `docs/evidencias/registro-mcp.md`
- [X] T004 Crear el widget de Turnstile para `coach.titangymfit.online` y `localhost`; guardar la clave secreta con `cf secrets` (nunca en el repositorio)
- [X] T005 Crear `cloudflare.config.ts` con bindings `DB`, `MEDIA`, assets de `public/` y SPA, variables `TURNSTILE_SITE_KEY`, secreto `TURNSTILE_SECRET`, cron `*/30 * * * *` y dominio personalizado
- [X] T006 [P] Crear `vitest.config.ts` con `cloudflareTest({ config: true })` y migraciones aplicadas a la D1 de prueba
- [X] T007 [P] Crear `playwright.config.ts` con proyectos `escritorio` (1280 px) y `celular` (Pixel 7) contra `npm run dev`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Esquema, reglas compartidas, seguridad y estructura de la API

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [X] T008 Escribir `migrations/0001_esquema.sql` con todas las tablas, CHECK e índices de data-model.md (incluidos los únicos parciales de visita abierta y asignación activa)
- [X] T009 Escribir `migrations/0002_semilla.sql` con configuración (aforo 40, horario RN06), un administrador, un entrenador, una recepción, dos socios y 20 ejercicios por zona
  - Nota de implementación: los usuarios de prueba se movieron a `scripts/generar-semilla-local.mjs` (`npm run db:semilla:local`, solo D1 local) porque las migraciones también se aplican en producción y no deben crear cuentas con claves conocidas. El primer administrador de producción se crea en T054.
- [X] T010 [P] Prueba unitaria `tests/unit/aforo.test.ts` (19/20/31/32/40/45 de 40, máximo 0) → implementar `src/shared/aforo.ts`
- [X] T011 [P] Prueba unitaria `tests/unit/horario.test.ts` (lunes 21:59/22:00, sábado 06:00, domingo, cambio de día en UTC) → implementar `src/shared/horario.ts`
- [X] T012 [P] Prueba unitaria `tests/unit/imc.test.ts` (77,2/1,72 = 26,1 sobrepeso; límites 18,5/25/30) → implementar `src/shared/imc.ts`
- [X] T013 [P] Prueba unitaria `tests/unit/seguridad.test.ts` (hash y verificación PBKDF2, `pinValido`, comparación en tiempo constante) → implementar `src/worker/seguridad/pbkdf2.ts` y `src/worker/seguridad/pin.ts`
- [X] T014 [P] Implementar esquemas Zod compartidos en `src/shared/esquemas.ts` (DNI, PIN, contraseña, peso, talla, rutina)
- [X] T015 Implementar `src/worker/index.ts` (Hono, `/api/*`, handler `scheduled`) y `src/worker/middleware/errores.ts` con el formato de error del contrato
- [X] T016 Implementar `src/worker/middleware/sesion.ts` (cookie `__Host-tc_sesion`, `sesion_web` con hash) y `src/worker/middleware/roles.ts` (`requiereRol(...)`)
- [X] T017 Implementar `src/worker/seguridad/turnstile.ts` (siteverify con IP) y `src/worker/seguridad/limite.ts` (5 fallos/15 min)
- [X] T018 Prueba de integración `tests/integration/auth.test.ts` (ingreso correcto, clave errada, Turnstile falla, bloqueo 429, salir, cambiar clave, PIN trivial) → implementar `src/worker/rutas/auth.ts`
- [X] T019 Crear la base de la SPA: `src/web/main.tsx`, rutas protegidas por rol, `src/web/lib/api.ts`, estilos del sistema de diseño (carbón/cobre, Arapey/Lora/Open Sans) menú lateral que se apila en celular y botón Salir visible en todas las pantallas
- [X] T020 Implementar la pantalla Ingresar en `src/web/paginas/Ingresar.tsx` (DNI + PIN/contraseña, widget Turnstile, cambio obligatorio de clave)

**Checkpoint**: Base lista: se puede iniciar sesión con cada rol

---

## Phase 3: User Story 1 - Aforo en vivo con entradas y salidas por DNI (Priority: P1) 🎯 MVP

**Goal**: Recepción marca entradas y salidas y cualquiera ve el aforo en vivo

**Independent Test**: marcar entradas y salidas de socios de prueba y ver el contador público subir, bajar y cambiar de nivel

### Tests for User Story 1 ⚠️

- [X] T021 [P] [US1] Prueba de integración `tests/integration/visitas.test.ts`: entrada correcta, `ya_dentro`, `inactivo`, `dni_no_existe`, `aforo_completo`, dos entradas simultáneas (solo una pasa), salida, `ya_salio`, permisos (socio → 403)
- [X] T022 [P] [US1] Prueba de integración `tests/integration/aforo.test.ts`: `GET /api/aforo` sin sesión, nivel en 20 y 32 de 40, cabecera de caché
- [X] T023 [P] [US1] Prueba de integración `tests/integration/cron.test.ts`: visitas abiertas tras la hora de cierre quedan cerradas con `cerrada_por_sistema = 1`
- [X] T024 [P] [US1] Prueba e2e `tests/e2e/recepcion.spec.ts`: recepción marca entrada y salida y la página pública muestra el aforo nuevo

### Implementation for User Story 1

- [X] T025 [US1] Implementar `src/worker/servicios/visitas.ts` (entrada en una sola sentencia con control de aforo, salida, dentro ahora, movimientos de hoy)
- [X] T026 [US1] Implementar `src/worker/rutas/visitas.ts` y `src/worker/rutas/aforo.ts` (`/aforo`, `/aforo/por-hora`, Cache API 10 s)
- [X] T027 [US1] Implementar el cierre automático en `src/worker/cron.ts` y conectarlo al handler `scheduled`
- [X] T028 [US1] Implementar `src/web/paginas/Recepcion.tsx` según el prototipo de Claude Design (DNI grande, mensajes de resultado, 40 casillas de aforo, dentro ahora con tiempo, movimientos)
- [X] T029 [P] [US1] Llevar la landing a `public/index.html` y `public/img/`: aforo real con `fetch('/api/aforo')` cada 20 s, gráfico con `/api/aforo/por-hora`, DNI de la portada que lleva a `/app/ingresar?dni=`

**Checkpoint**: MVP funcional: asistencia y aforo público

---

## Phase 4: User Story 2 - Rutina del entrenador y rutina del día del socio (Priority: P2)

**Goal**: El entrenador crea y asigna rutinas compartidas; el socio ve y marca la de hoy

**Independent Test**: crear una rutina para hoy, asignarla, entrar como socio y marcar ejercicios

### Tests for User Story 2 ⚠️

- [X] T030 [P] [US2] Prueba de integración `tests/integration/rutinas.test.ts`: crear, `sin_ejercicios`, editar devuelve `afectados`, duplicar, asignar reemplaza la activa
- [X] T031 [P] [US2] Prueba de integración `tests/integration/mi-hoy.test.ts`: ejercicios del día local, descanso, marcar/desmarcar, avance, la sesión conserva la copia tras editar la rutina, otro socio → sin acceso
- [X] T032 [P] [US2] Prueba e2e `tests/e2e/rutina.spec.ts`: entrenador asigna y el socio marca en celular

### Implementation for User Story 2

- [X] T033 [P] [US2] Implementar `src/worker/rutas/ejercicios.ts` (CRUD y subida de imagen a R2 ≤ 2 MB)
- [X] T034 [US2] Implementar `src/worker/servicios/rutinas.ts` y `src/worker/rutas/rutinas.ts` (crear, editar con conteo de afectados, duplicar, asignar)
- [X] T035 [US2] Implementar `src/worker/rutas/mi.ts` (`/mi/hoy`, `PUT /mi/hoy/:id`) con copia del ejercicio en `sesion_ejercicio`
- [X] T036 [US2] Implementar `src/web/paginas/Rutinas.tsx` (biblioteca por zona, orden, series ±, duración estimada, asignar, aviso de socios afectados)
- [X] T037 [US2] Implementar `src/web/paginas/Inicio.tsx` del socio (anillo de aforo, rutina de hoy con casillas, avance, entrenador)

**Checkpoint**: US1 y US2 funcionan por separado

---

## Phase 5: User Story 3 - Progreso corporal (Priority: P3)

**Goal**: Mediciones con IMC y gráfica de evolución

**Independent Test**: tres mediciones en fechas distintas y la gráfica las muestra con el IMC correcto

### Tests for User Story 3 ⚠️

- [X] T038 [P] [US3] Prueba de integración `tests/integration/mediciones.test.ts`: medición del entrenador, peso del socio con la última talla, `ya_registro_hoy`, rangos, acceso a otro socio → 403
- [X] T039 [P] [US3] Prueba e2e `tests/e2e/progreso.spec.ts`: el socio registra su peso y aparece en la gráfica

### Implementation for User Story 3

- [X] T040 [US3] Implementar `src/worker/rutas/mediciones.ts` (`/mi/progreso`, `/mi/peso`, `/socios/:id/progreso`, `/socios/:id/mediciones`)
- [X] T041 [US3] Implementar `src/web/paginas/Progreso.tsx` (gráfica SVG que se dibuja, 4/12 semanas, origen del registro, barra de IMC, registrar peso)

- [X] T041a [US3] Implementar `src/web/paginas/FichaSocio.tsx` para el entrenador: formulario de medición (peso, talla, cintura, pecho, brazo, % grasa) con IMC calculado al escribir y la gráfica del socio (FR-022, FR-025)

**Checkpoint**: US1–US3 funcionan

---

## Phase 6: User Story 4 - Reporte de afluencia (Priority: P4)

**Goal**: Mapa de calor y cifras por periodo, con CSV

**Independent Test**: asistencias de prueba cargadas producen el mapa y los totales esperados

- [X] T042 [P] [US4] Prueba de integración `tests/integration/reportes.test.ts` con visitas sembradas: totales, hora punta, mapa por (día, hora), periodo 7/30/90, CSV, recepción → 403
- [X] T043 [US4] Implementar `src/worker/servicios/reportes.ts` (CTE recursivo de franjas y solapamiento) y `src/worker/rutas/reportes.ts`
- [X] T044 [US4] Implementar `src/web/paginas/Reportes.tsx` (periodo, cifras animadas, mapa de calor tocable, barras por día, lectura del periodo, exportar)

---

## Phase 7: User Story 5 - Página pública con vida (Priority: P5)

**Goal**: Landing aprobada con datos reales y accesible

**Independent Test**: abrir en 390 px y escritorio; secciones con fotos reales; aforo igual al de recepción

- [X] T045 [P] [US5] Prueba e2e `tests/e2e/publica.spec.ts`: secciones visibles, aforo coincide con la API, horario de hoy, con `reducedMotion: 'reduce'` el carrusel no avanza
- [X] T046 [US5] Añadir a `public/index.html` el bloque `@media (prefers-reduced-motion: reduce)` y pausar los intervalos cuando corresponde
- [X] T047 [P] [US5] Optimizar las fotos de `public/img/` (WebP ≤ 200 KB, `loading="lazy"` fuera de la portada) y subir las originales a R2

---

## Phase 8: User Story 6 - Configuración y personal (Priority: P6)

**Goal**: Aforo, horario, personal, socios y eliminación de datos

**Independent Test**: bajar el aforo de 40 a 30 y ver el nivel recalculado

- [X] T048 [P] [US6] Prueba de integración `tests/integration/admin.test.ts`: configuración, socio con DNI duplicado, PIN inicial, reiniciar PIN, personal, anonimizar (datos borrados, visitas intactas, DNI libre), permisos
- [X] T049 [US6] Implementar `src/worker/rutas/config.ts`, `src/worker/rutas/socios.ts` y `src/worker/rutas/personal.ts`
- [X] T050 [US6] Implementar `src/web/paginas/Socios.tsx` (alta con PIN inicial visible una vez, editar, desactivar, reiniciar PIN, eliminar datos con confirmación) y `src/web/paginas/Configuracion.tsx` (aforo, horario por día y gestión de personal: crear, editar, desactivar)

---

## Phase 9: Polish, despliegue y verificación

**Purpose**: Calidad transversal, despliegue y evidencias

- [X] T051 [P] Revisión de accesibilidad (contraste AA, objetivos ≥ 44 px, `aria-live` en mensajes) en todas las páginas de `src/web/paginas/`
- [X] T052 [P] Revisión de seguridad: cabeceras (`Content-Security-Policy`, `X-Content-Type-Options`, `Referrer-Policy`) en `src/worker/middleware/cabeceras.ts`; sin DNI en logs
- [X] T053 Ejecutar `npm run verify` (tipos, unit, integración, e2e) y guardar la salida en `docs/evidencias/pruebas.txt`
- [X] T053a [P] Prueba de rendimiento `tests/e2e/rendimiento.spec.ts` con red 4G simulada: Inicio del socio y página pública interactivas en < 2 s (SC-005)
- [X] T054 Aplicar migraciones remotas y desplegar con `cf deploy` en `coach.titangymfit.online`
- [X] T055 Verificar con el MCP de Cloudflare: Worker, tablas de D1, bucket R2, dominio y `GET /api/aforo` = 200; anotar en `docs/evidencias/registro-mcp.md`
- [ ] T056 Recorrer `quickstart.md` (V1–V10) en producción y registrar resultados

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (1)** → **Foundational (2)** → historias en orden de prioridad o en paralelo → **Polish (9)**
- **US1 (P1)**: solo depende de la fase 2. Es el MVP.
- **US2 (P2)**: depende de la fase 2; usa el aforo de US1 solo para el anillo de Inicio (puede mostrar "—" si US1 no está).
- **US3 (P3)**: depende de la fase 2; la pantalla Progreso se enlaza desde Inicio (US2) pero se prueba sola.
- **US4 (P4)**: depende de los datos de visitas (tabla de US1); sus pruebas siembran visitas propias.
- **US5 (P5)**: depende de `/api/aforo` (US1).
- **US6 (P6)**: depende de la fase 2; la semilla cubre su ausencia en el MVP.

### Within Each User Story

- Pruebas primero y en rojo → servicios → rutas → pantallas → checkpoint.

### Parallel Opportunities

- T006–T007; T010–T014; todas las pruebas [P] al inicio de cada historia; T029 en paralelo con T028; T033 en paralelo con T030–T032.

## Parallel Example: User Story 1

```text
Task: "T021 Prueba de integración tests/integration/visitas.test.ts"
Task: "T022 Prueba de integración tests/integration/aforo.test.ts"
Task: "T023 Prueba de integración tests/integration/cron.test.ts"
Task: "T024 Prueba e2e tests/e2e/recepcion.spec.ts"
```

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Fases 1 y 2.
2. Fase 3 (US1) → validar V1–V4 y V10 del quickstart → se puede desplegar y usar en recepción.

### Incremental Delivery

US1 → US2 → US3 → US4 → US5 → US6, desplegando tras cada checkpoint con `npm run verify` en verde.

## Notes

- Cada tarea se marca `[X]` al terminar; commit por tarea o grupo lógico.
- Toda acción en Cloudflare que cueste dinero o borre recursos se consulta antes (principio VI).
