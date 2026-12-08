# Specification Analysis Report — 001-titancoach-mvp

Fecha: 2026-12-07 · Comando: `speckit-analyze` (solo lectura sobre spec.md, plan.md, tasks.md, constitución)

## Hallazgos

| ID | Categoría | Severidad | Ubicación | Resumen | Recomendación |
|---|---|---|---|---|---|
| C1 | Cobertura | ALTA | spec FR-022 / tasks Fase 5 | El entrenador registra medidas (FR-022) y hay endpoint, pero ninguna tarea crea la pantalla donde las anota | Añadir tarea de pantalla "Ficha del socio" para el entrenador |
| C2 | Cobertura | ALTA | spec FR-025 | El entrenador debe ver la gráfica de su socio; no hay pantalla que la muestre | Cubrir en la misma ficha del socio (C1) |
| C3 | Cobertura | MEDIA | spec FR-008 / T050 | La gestión de personal tiene API (T049) pero T050 no menciona su pantalla | Incluir la gestión de personal en `Configuracion.tsx` |
| C4 | Cobertura | MEDIA | spec SC-005 | No hay tarea que mida el tiempo de carga en 4G | Añadir prueba de rendimiento con Playwright y red 4G simulada |
| C5 | Cobertura | BAJA | spec FR-002 | Cerrar sesión tiene prueba (T018), pero no se dice dónde está el botón en la SPA | Mencionar "Salir" en el menú (T019) |
| A1 | Ambigüedad | MEDIA | spec caso borde "entrada fuera de horario" vs contrato | La spec dice "se permite con aviso"; el contrato devuelve 200 con `aviso`, mientras que una entrada normal devuelve 201 | Unificar: 201 con campo opcional `aviso` |
| I1 | Inconsistencia | BAJA | plan "SPA < 200 KB" vs constitución | Meta no reflejada en la constitución ni en la spec; es de plan | Aceptable, dejar en plan |
| D1 | Duplicación | BAJA | research §8 y contrato `GET /aforo` | La caché de 10 s está descrita en ambos | Aceptable (el contrato referencia la decisión) |

## Cobertura de requisitos

| Requisito | ¿Tiene tarea? | Tareas |
|---|---|---|
| FR-001, FR-005 | Sí | T017, T018, T020 |
| FR-002 | Sí | T018 (+ C5) |
| FR-003, FR-004 | Sí | T016, pruebas de permisos en T021, T031, T038, T042, T048 |
| FR-006, FR-007 | Sí | T048–T050 |
| FR-008 | Parcial | T049 (sin pantalla → C3) |
| FR-008a | Sí | T048–T050 |
| FR-009 – FR-011, FR-015 | Sí | T021, T025, T026, T028 |
| FR-012, FR-013 | Sí | T022, T026, T029 |
| FR-014 | Sí | T023, T027 |
| FR-016 | Sí | T033 |
| FR-017 – FR-019b | Sí | T030, T034, T036 |
| FR-020, FR-021 | Sí | T031, T035, T037 |
| FR-022 | Parcial | T038, T040 (sin pantalla del entrenador → C1) |
| FR-023, FR-024 | Sí | T012, T038, T040 |
| FR-025 | Parcial | T041 para el socio (entrenador → C2) |
| FR-026, FR-027 | Sí | T042–T044 |
| FR-028 | Sí | T048–T050 |
| FR-029, FR-030 | Sí | T029, T045–T047 |
| FR-031 | Sí | T019, T051 |

## Constitución

Sin conflictos. Principio III cubierto (pruebas antes de cada implementación); principio I
(T003–T005, T054–T055); principio IV (T013, T016–T018, T048, T052); principio VI (nota final).

## Métricas

- Requisitos funcionales: 34 · con cobertura total: 31 · parcial: 3 (91 % total, 100 % con remediación)
- Tareas: 56 · críticos: 0 · altos: 2 · medios: 3 · bajos: 3

## Remediación aplicada (aprobada en el flujo)

- C1 + C2 → nueva tarea T041a (ficha del socio para el entrenador).
- C3 → T050 incluye la gestión de personal.
- C4 → nueva tarea T053a (prueba de rendimiento 4G).
- C5 → T019 menciona el botón Salir.
- A1 → contrato: entrada siempre 201, con `aviso` opcional.
