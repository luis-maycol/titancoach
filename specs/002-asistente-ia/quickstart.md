# Quickstart: Asistente de IA (002)

## Requisitos

- Lo mismo que el MVP (`specs/001-titancoach-mvp/quickstart.md`) y la migración `0003_uso_ia.sql`
  aplicada en local: `npm run db:migrar:local` (o el comando equivalente del proyecto).
- En local la IA es **simulada** (`MODO=development`): no gasta cuota ni necesita internet.

## Escenarios de validación

| N.° | Escenario | Pasos | Resultado esperado | Spec |
|---|---|---|---|---|
| V-IA1 | Borrador | Entrenador → Rutinas → «Generar con IA» → Masa, Lun/Mié/Vie, principiante | El editor se llena solo en esos 3 días, con ejercicios del catálogo; «Tus rutinas» no cambia hasta Guardar | US1-1, FR-002, FR-004 |
| V-IA2 | Ajustar y guardar | Quitar un ejercicio y Guardar | Se guarda la versión editada | US1-2 |
| V-IA3 | Respuesta inválida | `npm test -- ia` (IA falsa con un id fuera del catálogo) | 422 y nada se carga; el cupo baja en 1 | US1-3, FR-003, FR-016 |
| V-IA4 | Privacidad | `npm test -- ia` (prueba de lo enviado) | Ningún DNI, nombre ni celular de la semilla en lo enviado a la IA | FR-010, SC-005 |
| V-IA5 | Cupo | `npm test -- ia` (11 pedidos) | El 11.º da 429 sin llamar a la IA; un fallo 503 no cuenta | US3, FR-014, FR-016 |
| V-IA6 | IA real en producción | Con permiso del dueño: 1 borrador y 1 resumen en `coach.titangymfit.online` | Borrador válido en < 15 s; resumen en español con las cifras del reporte de 7 días | SC-001, SC-004 |
| V-IA7 | Resumen sin datos | Administrador → Reportes → «Resumen con IA» sin visitas | «No hubo ingresos en estos 7 días», cupo sin cambio | US2-2, FR-009 |
| V-IA8 | Permisos | Recepción llama `POST /api/ia/rutina`; entrenador llama `POST /api/ia/resumen` | 403 en ambos | US1-5, US2-3 |

## Pruebas automáticas

```powershell
npm test -- ia        # unidad + integración del asistente con IA falsa
npm run test:e2e      # incluye el flujo del borrador con la IA simulada
npm run verify        # todo; requisito para desplegar
```

## Verificación tras desplegar

Con el MCP de Cloudflare: el Worker tiene el binding `AI`, la tabla `uso_ia` existe en D1 y, tras
V-IA6, hay filas con `estado = 'valido'`. Anotar cada paso en `docs/evidencias/registro-mcp.md`.
