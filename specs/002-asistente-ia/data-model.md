# Data Model: Asistente de IA (002)

## Tabla nueva: `uso_ia` (migración `0003_uso_ia.sql`)

| Columna | Tipo | Reglas |
|---|---|---|
| `id` | INTEGER PK AUTOINCREMENT | |
| `usuario_id` | INTEGER NOT NULL → `usuario(id)` | quien pide |
| `funcion` | TEXT NOT NULL | `CHECK (funcion IN ('rutina', 'resumen'))` |
| `dia` | TEXT NOT NULL | fecha de Lima `YYYY-MM-DD` (para el cupo diario) |
| `en` | TEXT NOT NULL | ISO UTC del pedido |
| `estado` | TEXT NOT NULL | `CHECK (estado IN ('pendiente', 'valido', 'invalido'))` |

Índice: `CREATE INDEX uso_ia_dia ON uso_ia (dia, funcion, usuario_id)`.

No guarda el texto enviado ni recibido (FR-018). No contiene datos personales del socio.

### Ciclo de vida de un registro

```text
(reserva atómica si hay cupo) → pendiente ──IA responde y valida──→ valido
                                         ├─IA responde, no valida──→ invalido   (cuenta en el cupo)
                                         └─IA falla / 20 s ────────→ (se borra) (no cuenta)
```

- **Cupo por persona**: filas del `dia` con la misma `usuario_id` y `funcion` (cualquier estado).
- **Tope global**: filas del `dia` con la misma `funcion` (todas las personas).
- Reserva en una sentencia:
  `INSERT INTO uso_ia (...) SELECT ... WHERE (SELECT COUNT(*) … persona) < ? AND (SELECT COUNT(*) … global) < ?`;
  si `meta.changes = 0`, el pedido se rechaza con 429 sin llamar a la IA.
- Retención: el cron existente borra filas con `dia` de más de 90 días (las usa el informe de uso).

## Constantes (código, `src/shared/ia.ts`)

| Nombre | Valor | Uso |
|---|---|---|
| `CUPO.rutina` | 10 | por persona y día |
| `CUPO.resumen` | 3 | por persona y día |
| `TOPE_GLOBAL.rutina` | 40 | todo el gimnasio por día |
| `TOPE_GLOBAL.resumen` | 6 | todo el gimnasio por día |
| `ESPERA_MS` | 20 000 | tiempo máximo de la IA |
| `NOTA_MAX` | 200 | caracteres de la nota |

## Esquemas nuevos (Zod, `src/shared/esquemas.ts`)

- `nivel`: `"principiante" | "intermedio" | "avanzado"`.
- `pedidoBorrador`: `{ objetivo, dias: DiaSemana[] (1–6, sin repetir), nivel, nota?: string ≤ 200 }`.
- Respuesta de la IA para la rutina: se valida con el esquema existente `rutina` + reglas del
  catálogo y de los días (research §3). El `objetivo` del borrador lo pone el servidor desde el
  pedido, no la IA.

## Entidades que se leen (sin cambios)

- `ejercicio` (catálogo, solo activos): `id`, `nombre`, `zona` → única fuente de ejercicios.
- Reporte de 7 días (`reporteAfluencia(db, 7)`): `desde`, `hasta`, `asistencias`,
  `asistenciasAnterior`, `sociosDistintos`, `promedioDia`, `horaPunta`, `porDia`, `mapa`
  → se envía a la IA **sin** `socioId` (el reporte ya no los incluye).
