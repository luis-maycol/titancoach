# Tasks: Asistente virtual de la portada (Tito)

**Input**: `specs/003-asistente-portada/` (plan, research, data-model, contracts, quickstart)
**Tests**: obligatorios por la constitución (principio III): se escriben antes o junto al código.

## Phase 1: Setup

- [X] T001 Migración `migrations/0004_uso_asistente.sql`: tabla `uso_asistente` (id, huella TEXT NOT NULL, dia TEXT NOT NULL, en TEXT NOT NULL, estado CHECK IN ('pendiente','valido','invalido')) e índice `(dia, huella)`
- [X] T002 [P] Constantes en `src/shared/ia.ts`: `MODELO_ASISTENTE = "@cf/meta/llama-3.1-8b-instruct-fp8-fast"`, `CUPO_ASISTENTE = 10`, `TOPE_ASISTENTE = 100`, `PREGUNTA_MAX = 300`, `PALABRAS_MAX = 80`

## Phase 2: Foundational

- [X] T003 `src/worker/ia/cliente.ts`: `iaReal(ai, modelo = MODELO, maxTokens)` y `elegirIa(env, modelo?)` para usar otro modelo sin tocar 002
- [X] T004 [P] `src/worker/servicios/uso-asistente.ts`: `huella(ip, dia, sal)` (SHA-256 hex), `reservarAsistente` atómico (10 por huella / 100 global, 429 `cupo_agotado`), `marcarAsistente`, `liberarAsistente`
- [X] T005 `src/worker/cron.ts`: borrar `uso_asistente` con `dia` de más de 7 días

## Phase 3: User Story 1 – Preguntas rápidas con datos reales (P1) 🎯 MVP

**Independent Test**: abrir a Tito, tocar cada botón; horario y aforo coinciden con la portada.

- [X] T006 [US1] Botón de Tito en `public/index.html`: SVG original (pesa rusa cobre con cara), fijo encima de WhatsApp, `aria-label="Abrir el asistente Tito"`, `aria-haspopup="dialog"`, ≥ 44 px, animación suave que respeta `prefers-reduced-motion` y `?captura`; el script en línea carga `/tito.js` al primer toque
- [X] T007 [US1] `public/tito.js`: ventanita `role="dialog"` con título, saludo, aviso de privacidad, registro `role="log" aria-live="polite"`, 5 botones rápidos con respuestas desde `GET /api/aforo` y textos fijos (contrato), cerrar con botón o Escape devolviendo el foco a Tito, conversación conservada al reabrir
- [X] T008 [US1] `public/_headers`: `'self'` en `script-src` de `/` y `/index.html` y nuevo hash (`node scripts/hash-portada.mjs`); actualizar `tests/unit/csp.test.ts`
- [X] T009 [US1] e2e `tests/e2e/tito.spec.ts`: abrir, botones de horario/aforo/inscripción (enlace wa.me con texto), Escape devuelve el foco; en celular y escritorio

## Phase 4: User Story 2 – Pregunta libre con IA (P2)

**Independent Test**: preguntas de servicios, entrenadores y precios: español, breves, sin montos.

- [X] T010 [P] [US2] Unit `tests/unit/asistente.test.ts`: `validarRespuesta` (acepta español ≤ 80 palabras; rechaza vacía, larga, inglés, montos `S/ 80`, `50 soles`, `$`) y limpieza de Markdown
- [X] T011 [US2] `src/worker/ia/asistente.ts`: `INFO_GIMNASIO`, `instruccionesAsistente(aforo)` (solo info del gimnasio, ≤ 60 palabras, sin precios ni consejos médicos/dieta, derivar a WhatsApp), `validarRespuesta()`, `RESPUESTA_SEGURA`
- [X] T012 [US2] `src/worker/ia/simulada.ts`: caso `tipo: "asistente"` con respuesta determinista en español
- [X] T013 [US2] Integración `tests/integration/asistente.test.ts`: 200 con IA falsa; precios → respuesta segura `conIa:false`; 400 vacía y 301 caracteres; 403 otro origen; DNI y correo no llegan a la IA; D1 no guarda texto
- [X] T014 [US2] `src/worker/rutas/asistente.ts` + montaje en `src/worker/index.ts`: validar origen y cuerpo (Zod), depurar, reservar, IA con `conEspera`, validar, marcar/liberar; `Cache-Control: no-store`
- [X] T015 [US2] `public/tito.js`: campo de pregunta (1–300, contador), bloqueo mientras espera con indicador «Tito está escribiendo…», etiqueta «Respuesta con IA», errores 429/503 con enlace de WhatsApp
- [X] T016 [US2] e2e en `tests/e2e/tito.spec.ts`: pregunta libre con IA simulada muestra respuesta y etiqueta

## Phase 5: User Story 3 – Cupo diario y costo cero (P3)

**Independent Test**: la undécima pregunta del mismo visitante recibe el aviso de cupo.

- [X] T017 [US3] Integración en `tests/integration/asistente.test.ts`: 10 por huella (misma IP) → 429; otra IP sigue; tope global 100 → 429; IA que falla o tarda → 503 y no cuenta; `quedan` baja
- [X] T018 [US3] Mensajes de cupo agotado y de IA no disponible en `public/tito.js` con enlace de WhatsApp (verificado en e2e con respuesta interceptada)

## Phase 6: Polish

- [X] T019 Accesibilidad: `tests/e2e/accesibilidad.spec.ts` revisa la portada con la ventanita abierta (axe sin fallas, objetivos ≥ 44 px)
- [X] T020 `npm run verify` y `npm run test:rendimiento` en verde (portada < 2 s)
- [X] T021 Con aprobación del dueño: migración remota 0004 y `npx cf deploy --no-provision --secrets-file secretos-turnstile.json`; verificar V-T7 en producción
- [X] T022 Evidencias: `docs/evidencias/registro-mcp.md`, `docs/ESTADO.md`, diapositiva y guía de exposición

## Dependencies

Setup → Foundational → US1 (MVP) → US2 → US3 → Polish. US2 depende de T003–T004; US3 reutiliza la
ruta de US2. T010 y T013 se escriben antes de T011 y T014.
