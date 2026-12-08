# Análisis de consistencia (002-asistente-ia)

Revisión cruzada de spec.md, plan.md y tasks.md (2026-12-08). Sin hallazgos críticos.

| Requisito | Tareas | Prueba |
|---|---|---|
| FR-001 pedido (objetivo, días 1–6, nivel, nota ≤ 200) | T004, T017, T019 | T013 |
| FR-002 solo catálogo y días elegidos | T016 | T012 |
| FR-003 misma validación que una rutina | T016, T017 | T012, T013 |
| FR-004 cargar sin guardar | T020 | T013, T015 |
| FR-005 confirmar si hay cambios | T020 | T015 |
| FR-006 resumen solo admin | T025 | T023 |
| FR-007 solo cifras agregadas, con periodo | T024 | T023 |
| FR-008 español, ≤ 120 palabras, sugerencias, marca IA | T024, T027 | T022, T028 |
| FR-009 sin visitas → texto fijo, sin cupo | T025 | T023 |
| FR-010 nada de datos personales | T016, T024 | T014, T023 |
| FR-011 depurar nota | T008 | T006, T014 |
| FR-012 sesión y rol | T011, T017, T025, T030 | T013, T023, T029 |
| FR-013 sin consejos médicos/dieta | T016, T024 (instrucciones) | revisión manual en V-IA6 |
| FR-014 cupo persona + tope global | T010 | T007, T029 |
| FR-015 cupo visible | T030, T031 | T029 |
| FR-016 inválida cuenta, fallo no | T010, T017, T025 | T007, T013 |
| FR-017 IA caída no afecta lo demás | T009 | T013 (503) |
| FR-018 registro sin textos | T002, T010 | T007 |
| FR-019 diseño y móvil | T019, T027 | T015, T033 |

Observaciones (no críticas):

- **FR-013** se cumple por instrucciones al modelo y por el alcance (solo catálogo y cifras); no hay
  prueba automática del contenido del texto libre. Se revisa a mano en V-IA6.
- **SC-003** (8 de 10 válidos al primer intento) y **SC-007** (mitad de tiempo) se miden con
  `uso_ia` y en la demo con el entrenador; no son pruebas automáticas.
- **FR-008** limita a «unas 120 palabras»; la validación usa 1 200 caracteres como tope duro.
- Constitución 1.1.0 aplicada; el plan pasa todos los principios.
