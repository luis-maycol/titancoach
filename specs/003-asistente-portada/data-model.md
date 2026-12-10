# Data Model: Asistente virtual de la portada (Tito)

## Tabla `uso_asistente` (migración `0004_uso_asistente.sql`)

| Campo | Tipo | Reglas |
|---|---|---|
| id | INTEGER PK | autoincremental |
| huella | TEXT NOT NULL | SHA-256 hex (64 caracteres) de IP + día + secreto; no reversible |
| dia | TEXT NOT NULL | fecha de Lima `YYYY-MM-DD` |
| en | TEXT NOT NULL | ISO-8601 del pedido |
| estado | TEXT NOT NULL | `pendiente` → `valido` \| `invalido`; se borra si la IA falla (no cuenta) |

Índice `uso_asistente_dia (dia, huella)`. No guarda la pregunta ni la respuesta (FR-011). El cron
borra filas de más de 7 días.

**Reserva atómica**: `INSERT … SELECT … WHERE (cuenta de la huella hoy) < 10 AND (cuenta global
hoy) < 100 RETURNING id`; sin fila → 429 `cupo_agotado`.

## Constantes (`src/shared/ia.ts`)

- `MODELO_ASISTENTE = "@cf/meta/llama-3.1-8b-instruct-fp8-fast"`
- `CUPO_ASISTENTE = 10` (por huella y día), `TOPE_ASISTENTE = 100` (global por día)
- `PREGUNTA_MAX = 300`, `PALABRAS_MAX = 80`

## Información del gimnasio (`src/worker/ia/asistente.ts`)

Texto fijo: nombre TITÁN GYM FITNESS, Av. Perú 177, Satipo (Junín); WhatsApp 921 787 527; TikTok
@titangym120624; correo contacto@titangymfit.online; servicios (musculación, peso libre, zona de
cardio, entrenamiento personalizado, rutina diaria, planes para estudiantes); entrenadores Jim
Alexander Taco Huayhua y Lizbet Nelly Maita Santiago; inscripción en recepción o por WhatsApp, sin
pagos en línea; app TitanCoach (recepción da DNI + PIN, el socio ve su rutina del día, su progreso y
el aforo). Se agregan en cada pedido el horario de la semana y el aforo actual desde
`estadoAforo()`. Sin precios.
