---

description: "Lista de tareas del asistente de IA (002-asistente-ia)"
---

# Tasks: Asistente de IA (borrador de rutina y resumen semanal)

**Input**: Design documents from `/specs/002-asistente-ia/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/api.md, quickstart.md

**Tests**: OBLIGATORIAS por la constitución (principio III). En cada historia las pruebas se escriben
primero y deben fallar antes de implementar. Nunca se llama a la IA real en las pruebas.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1…US3)
- Rutas según plan.md: `src/shared`, `src/worker/ia`, `src/worker/rutas`, `src/web`, `migrations/`, `tests/`

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Binding, migración y constantes

- [ ] T001 Añadir `AI: bindings.ai()` (sin `remote`) en `cloudflare.config.ts` y regenerar los tipos con `npx cf workers types`; comprobar que `Cloudflare.Env` tiene `AI`
- [ ] T002 [P] Crear `migrations/0003_uso_ia.sql`: tabla `uso_ia` (`id` INTEGER PK AUTOINCREMENT, `usuario_id` INTEGER NOT NULL REFERENCES usuario(id), `funcion` TEXT NOT NULL `CHECK (funcion IN ('rutina', 'resumen'))`, `dia` TEXT NOT NULL fecha de Lima `YYYY-MM-DD`, `en` TEXT NOT NULL ISO UTC, `estado` TEXT NOT NULL `CHECK (estado IN ('pendiente', 'valido', 'invalido'))`) e índice `uso_ia_dia (dia, funcion, usuario_id)`; aplicarla en local con `npm run db:migrar:local`
- [ ] T003 [P] Crear `src/shared/ia.ts` con `CUPO = { rutina: 10, resumen: 3 }`, `TOPE_GLOBAL = { rutina: 40, resumen: 6 }`, `ESPERA_MS = 20_000`, `NOTA_MAX = 200`, `NIVELES` y `MODELO = "@cf/meta/llama-3.3-70b-instruct-fp8-fast"`
- [ ] T004 [P] Añadir en `src/shared/esquemas.ts` `nivel` (`"principiante" | "intermedio" | "avanzado"`) y `pedidoBorrador` (`objetivo`, `dias`: 1–6 valores de 1 a 7 sin repetir, `nivel`, `nota?`: string ≤ 200)
- [ ] T005 Hacer que `tests/ayuda.ts` (`limpiarBase`) vacíe `uso_ia` y que `tests/aplicar-migraciones.ts` incluya la 0003

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Cliente de IA intercambiable, depuración de la nota y reserva de cupo (lo usan US1, US2 y US3)

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [ ] T006 [P] Pruebas unitarias en `tests/unit/ia.test.ts` para `depurarNota` (quita números de 8 o 9 dígitos y correos, recorta a 200, conserva el resto) y para `conEspera` (rechaza con `ia_no_disponible` a los `ESPERA_MS`)
- [ ] T007 [P] Pruebas de integración del cupo en `tests/integration/uso-ia.test.ts`: reservar hasta `CUPO` por persona, rechazo al pasar el cupo personal y el `TOPE_GLOBAL`, `liberar` borra la reserva, `marcar('invalido')` sigue contando, el día cambia a medianoche de Lima, dos reservas simultáneas al borde nunca superan el cupo
- [ ] T008 Implementar `depurarNota` en `src/shared/ia.ts`
- [ ] T009 Implementar `src/worker/ia/cliente.ts`: interfaz `Ia { json(instrucciones, mensaje, esquema): Promise<unknown>; texto(instrucciones, mensaje): Promise<string> }`, `iaReal(env.AI)` con `response_format: { type: "json_schema", json_schema }` y `conEspera(ESPERA_MS)`, `iaSimulada()` determinista para `MODO === "development"`, y `elegirIa(env)`; los errores del servicio se convierten en `ErrorApi(503, "ia_no_disponible")`
- [ ] T010 Implementar `src/worker/servicios/uso-ia.ts`: `reservar(db, usuarioId, funcion, ahora)` con un solo `INSERT … SELECT … WHERE (conteo persona) < CUPO AND (conteo global) < TOPE_GLOBAL` (si `meta.changes = 0` → `ErrorApi(429, "cupo_agotado", "Llegaste al límite de hoy; vuelve mañana")`), `marcar(db, id, 'valido' | 'invalido')`, `liberar(db, id)`, `cupoDe(db, usuarioId, rol, ahora)`
- [ ] T011 Crear `src/worker/rutas/ia.ts` (vacía, con `requiereRol`) y montarla en `src/worker/index.ts` bajo `/ia`, con `Cache-Control: no-store`; permitir inyectar la IA en pruebas (`c.set("ia", …)` o fábrica por `env`)

**Checkpoint**: cupo y cliente probados; las historias pueden empezar

---

## Phase 3: User Story 1 - Borrador de rutina con IA (Priority: P1) 🎯 MVP

**Goal**: el entrenador o el administrador obtiene un borrador válido en el editor, sin guardar

**Independent Test**: pedir un borrador (Masa, Lun/Mié/Vie, principiante) → el editor se llena solo con ejercicios del catálogo en esos días → editar → Guardar guarda la versión editada

### Tests for User Story 1 ⚠️

- [ ] T012 [P] [US1] Pruebas unitarias en `tests/unit/ia-borrador.test.ts` de `validarBorrador`: acepta uno correcto; rechaza id fuera del catálogo o inactivo, día no elegido, día elegido vacío, ejercicio repetido en el mismo día, series fuera de 1–10, repeticiones fuera de «12», «8-10» o «30 s», descanso fuera de 15–300, más de 20 ejercicios por día
- [ ] T013 [P] [US1] Pruebas de integración en `tests/integration/ia-rutina.test.ts` con IA falsa: 200 con borrador y `quedan`; el objetivo lo pone el servidor; 400 con `dias` vacío, 7 días, repetidos o nota > 200; 422 `ia_respuesta_invalida` (cuenta en el cupo); 503 por error y por espera (no cuenta); 403 para recepción y socio; no se crea ninguna fila en `rutina`
- [ ] T014 [P] [US1] Prueba de privacidad en `tests/integration/ia-rutina.test.ts`: con la semilla cargada, nada de lo enviado a la IA falsa contiene DNI, nombres ni celulares de usuarios, aunque la nota incluya «45678912 Ana 987654321»
- [ ] T015 [P] [US1] Prueba e2e en `tests/e2e/asistente.spec.ts` (IA simulada, escritorio y Pixel 7): Rutinas → «Generar con IA» → elegir datos → el editor se llena y aparece «Borrador generado con IA: revísalo antes de guardar» → quitar un ejercicio → Guardar; con cambios sin guardar, pedir confirmación antes de reemplazar

### Implementation for User Story 1

- [ ] T016 [US1] Implementar `src/worker/ia/borrador.ts`: instrucciones en español (solo ejercicios del catálogo dado, sin consejos médicos ni de dieta, cantidad según nivel), mensaje con objetivo, días por nombre, nivel, nota depurada y catálogo `id|nombre|zona` de ejercicios activos, JSON Schema de la salida y `validarBorrador(respuesta, catalogo, dias)` sobre el esquema `rutina` + reglas de research §3
- [ ] T017 [US1] Implementar `POST /ia/rutina` en `src/worker/rutas/ia.ts` (roles entrenador y admin): validar `pedidoBorrador` → `reservar` → IA → `validarBorrador` → `marcar` (`valido` o `invalido` + 422) o `liberar` si 503; responder `{ borrador, quedan }`
- [ ] T018 [P] [US1] Respuesta de la IA simulada para rutinas en `src/worker/ia/cliente.ts`: arma un borrador válido con los primeros ejercicios del catálogo de cada zona para los días pedidos
- [ ] T019 [US1] Crear `src/web/componentes/AsistenteRutina.tsx`: panel con objetivo (select), días (chips LUN–DOM, máx. 6), nivel (3 botones), nota (≤ 200, aviso «No escribas nombres, DNI ni datos de salud»), botón «Generar» con estado «Armando el borrador…» y mensajes de 422/429/503
- [ ] T020 [US1] Integrar en `src/web/paginas/Rutinas.tsx`: botón «Generar con IA» (solo entrenador/admin), confirmar si hay cambios sin guardar, cargar el borrador como rutina nueva sin guardar y mostrar el aviso de revisión
- [ ] T021 [US1] Añadir `POST /ia/rutina` y sus errores a `specs/001-titancoach-mvp/contracts/api.md` (sección enlazada a `specs/002-asistente-ia/contracts/api.md`)

**Checkpoint**: US1 funciona sola con la IA simulada

---

## Phase 4: User Story 2 - Resumen semanal de afluencia (Priority: P2)

**Goal**: el administrador recibe un resumen corto y fiel a las cifras del reporte de 7 días

**Independent Test**: con visitas de una semana, el total del resumen coincide con el del reporte de 7 días; sin visitas responde el texto fijo sin gastar cupo

### Tests for User Story 2 ⚠️

- [ ] T022 [P] [US2] Pruebas unitarias en `tests/unit/ia-resumen.test.ts` de `validarResumen`: acepta texto en español de 20–1 200 caracteres; rechaza otro idioma, texto vacío o largo, y números ≥ 25 que no estén en los datos; quita formato Markdown
- [ ] T023 [P] [US2] Pruebas de integración en `tests/integration/ia-resumen.test.ts` con IA falsa: 200 con `texto`, `desde`, `hasta`, `cifras` iguales a `reporteAfluencia(db, 7)` y `generadoConIa: true`; sin visitas → texto fijo, `generadoConIa: false`, sin llamar a la IA y sin cupo; 422 si inventa cifras; 403 para entrenador, recepción y socio; lo enviado no contiene `socioId`, DNI ni nombres

### Implementation for User Story 2

- [ ] T024 [US2] Implementar `src/worker/ia/resumen.ts`: instrucciones (≤ 120 palabras, español, 1–2 sugerencias prácticas, solo con las cifras dadas, sin datos personales), mensaje con el agregado de `reporteAfluencia(db, 7)` (sin `mapa` completo: solo totales, `porDia`, `horaPunta` y las 3 franjas más llenas) y `validarResumen`
- [ ] T025 [US2] Implementar `POST /ia/resumen` en `src/worker/rutas/ia.ts` (solo admin) con la misma secuencia reservar → IA → validar → marcar/liberar y el atajo sin visitas
- [ ] T026 [P] [US2] Respuesta de la IA simulada para el resumen en `src/worker/ia/cliente.ts`, armada con las cifras recibidas
- [ ] T027 [US2] Crear `src/web/componentes/ResumenIa.tsx` (botón «Resumen con IA», texto con la marca «Generado con IA · fechas», cifras clave del sistema al lado, estados de espera y error) e integrarlo en `src/web/paginas/Reportes.tsx` solo para admin
- [ ] T028 [P] [US2] Prueba e2e del resumen en `tests/e2e/asistente.spec.ts` (IA simulada): Reportes → «Resumen con IA» → se ve el texto y la marca

**Checkpoint**: US1 y US2 funcionan por separado

---

## Phase 5: User Story 3 - Cupo diario y uso visible (Priority: P3)

**Goal**: cada persona ve cuántos pedidos le quedan y no puede pasar el cupo

**Independent Test**: 10 borradores seguidos → el 11.º da 429 y el botón se desactiva con «Llegaste al límite de hoy; vuelve mañana»; al día siguiente vuelve a 10

### Tests for User Story 3 ⚠️

- [ ] T029 [P] [US3] Pruebas de integración en `tests/integration/ia-cupo.test.ts`: `GET /ia/cupo` para entrenador (solo `rutina`) y admin (`rutina` y `resumen`), `quedan` baja con cada pedido válido o inválido y no con 503, el tope global limita `quedan`, 403 para recepción y socio; el 11.º `POST /ia/rutina` da 429 sin llamar a la IA; dos entrenadores tienen cupos separados

### Implementation for User Story 3

- [ ] T030 [US3] Implementar `GET /ia/cupo` en `src/worker/rutas/ia.ts` con `cupoDe`
- [ ] T031 [US3] Mostrar «Te quedan N hoy» junto a «Generar con IA» y «Resumen con IA» en `AsistenteRutina.tsx` y `ResumenIa.tsx`; desactivar el botón con el mensaje de límite cuando `quedan = 0`; actualizar con el `quedan` de cada respuesta
- [ ] T032 [US3] Borrar en `src/worker/cron.ts` las filas de `uso_ia` con `dia` de más de 90 días y añadir el caso a `tests/integration/cron.test.ts`

**Checkpoint**: todas las historias funcionan por separado

---

## Phase 6: Polish, despliegue y verificación

- [ ] T033 [P] Accesibilidad: incluir el panel del asistente y la tarjeta del resumen en `tests/e2e/accesibilidad.spec.ts` (contraste, nombres, controles ≥ 44 px, `prefers-reduced-motion`)
- [ ] T034 [P] Comprobar que la CSP de la SPA (`src/worker/middleware/cabeceras.ts`) no necesita cambios (la IA se llama desde el Worker, no desde el navegador)
- [ ] T035 Ejecutar `npm run verify` y guardar la salida en `docs/evidencias/pruebas.txt`
- [ ] T036 Antes de desplegar, confirmar con el MCP de Cloudflare el plan de la cuenta (Workers Free = sin cobro por exceso) y PEDIR APROBACIÓN al dueño para aplicar la migración 0003 remota y desplegar
- [ ] T037 Aplicar `0003_uso_ia.sql` remota y desplegar con `npm run deploy`; verificar con el MCP el binding `AI` y la tabla `uso_ia`
- [ ] T038 Con aprobación del dueño, recorrer `specs/002-asistente-ia/quickstart.md` V-IA6 en producción (1 borrador y 1 resumen reales), medir el tiempo y comprobar las filas de `uso_ia`
- [ ] T039 Anotar todo en `docs/evidencias/registro-mcp.md` y actualizar `docs/ESTADO.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: sin dependencias
- **Foundational (Phase 2)**: depende de Setup; BLOQUEA todas las historias
- **US1 (Phase 3)**, **US2 (Phase 4)**: dependen solo de Foundational; pueden ir en paralelo (comparten `rutas/ia.ts` y `ia/cliente.ts`, así que conviene en orden)
- **US3 (Phase 5)**: depende de Foundational; su UI (T031) toca los componentes de US1 y US2
- **Polish (Phase 6)**: depende de las historias que se quieran entregar

### Within Each User Story

- Pruebas primero (deben fallar) → lógica de `src/worker/ia/*` → ruta → IA simulada → interfaz → contrato

### Parallel Opportunities

- T002, T003, T004 en paralelo
- T006 y T007 en paralelo
- Dentro de US1: T012, T013, T014, T015 en paralelo; T018 en paralelo con T016
- Dentro de US2: T022 y T023 en paralelo; T026 en paralelo con T024

---

## Parallel Example: User Story 1

```text
T012 tests/unit/ia-borrador.test.ts
T013 tests/integration/ia-rutina.test.ts
T015 tests/e2e/asistente.spec.ts
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

Setup → Foundational → US1 → verificar con la IA simulada → (con aprobación) desplegar y probar con la
IA real. El cupo ya protege desde la Fase 2 aunque US3 (su interfaz) llegue después.

### Incremental Delivery

US1 (borrador) → US2 (resumen) → US3 (cupo visible) → Polish y despliegue.

---

## Notes

- La IA real solo se usa en producción y con aprobación del dueño (principio VI y CLAUDE.md).
- Nunca se envían a la IA DNI, nombres, celulares, peso ni medidas (FR-010); T014 y T023 lo prueban.
- Commit al cerrar cada fase.
