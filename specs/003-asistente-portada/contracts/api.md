# Contrato: asistente de la portada

## POST /api/asistente (público)

Pregunta libre de un visitante (US2, US3). Sin sesión. `Cache-Control: no-store`.

**Petición**: `Content-Type: application/json`, mismo origen (`Origin` del sitio).

```json
{ "pregunta": "¿Tienen planes para estudiantes?" }
```

- `pregunta`: texto de 1 a 300 caracteres tras recortar espacios (FR-006).

**200**

```json
{ "respuesta": "Sí, tenemos planes para estudiantes…", "conIa": true, "quedan": 9 }
```

- `conIa: false` cuando la respuesta de la IA no pasó la validación y se devuelve la respuesta
  segura que deriva a WhatsApp (FR-008); la pregunta cuenta igual.

**Errores** (`{ "error": { "codigo": …, "mensaje": … } }`, formato de 001)

| Estado | código | Cuándo |
|---|---|---|
| 400 | `datos_invalidos` | pregunta vacía, > 300 caracteres o JSON inválido |
| 403 | `origen_no_permitido` | `Origin` de otro sitio |
| 429 | `cupo_agotado` | 10 preguntas de esa huella hoy o 100 en el sitio (FR-012) |
| 503 | `ia_no_disponible` | la IA falló o tardó > 20 s; no cuenta (FR-013) |

**Privacidad**: antes de la IA se quitan DNI/celulares (8–9 dígitos) y correos (FR-010); en D1 solo
queda la huella, el día, la hora y el estado (FR-011).

## Respuestas rápidas (navegador, sin IA)

Usan `GET /api/aforo` (contrato de 001): `horario`, `hoy`, `abierto`, `dentro`, `max`, `nivel`.

| Botón | Respuesta |
|---|---|
| ¿Cómo me inscribo? | proceso en recepción o WhatsApp, sin pagos en línea + enlace de WhatsApp con mensaje |
| ¿Qué horario tienen hoy? | franja de hoy o «hoy no abrimos», y si está abierto ahora |
| ¿Dónde quedan? | Av. Perú 177, Satipo + enlace «Cómo llegar» |
| ¿Hay mucha gente ahora? | «N de M personas» + nivel; si está cerrado, lo dice |
| ¿Cómo veo mi rutina? | DNI + PIN de recepción en Ingresar (`/app/ingresar`) |
