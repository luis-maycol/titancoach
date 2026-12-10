# Research: Asistente virtual de la portada (Tito)

## 1. Modelo y costo

- **Decision**: `@cf/meta/llama-3.1-8b-instruct-fp8-fast` para la pregunta libre; los borradores y
  resúmenes de 002 siguen con Llama 3.3 70B.
- **Rationale**: precios oficiales de Workers AI (consultados con el MCP de Cloudflare / docs de
  pricing): 4 119 neuronas por millón de tokens de entrada y 34 868 por millón de salida. Una
  pregunta usa ≈ 900 tokens de entrada (instrucciones + información del gimnasio) y ≤ 160 de salida:
  ≈ 3,7 + 5,6 ≈ 9,3 neuronas. Tope 100/día ≈ 930 neuronas (9,3 %). Con el tope de 002 (≈ 8 050) el
  total máximo queda en ≈ 8 980 de las 10 000 gratuitas.
- **Alternatives considered**: Llama 3.3 70B (≈ 50 neuronas por pregunta: 100 preguntas = 5 000, se
  pasaría de la cuota con 002); Gemma 4 26B (≈ 13 neuronas, posible modo de razonamiento que alarga
  respuestas); Llama 3.2 3B (más barato pero peor en español).

## 2. Respuestas rápidas sin IA

- **Decision**: se calculan en el navegador con `GET /api/aforo`, que ya trae `dentro`, `max`,
  `nivel`, `abierto`, `hoy` y `horario`, y con textos fijos para inscripción, ubicación y app.
- **Rationale**: mismos datos que la portada (FR-004, SC-001), sin costo y con la caché de borde de
  10 s que ya existe.
- **Alternatives considered**: endpoint `/api/asistente/rapidas` (duplicaría `/api/aforo`).

## 3. Huella anónima del visitante

- **Decision**: `SHA-256("asistente:" + IP + ":" + díaLima + ":" + secreto)` con la IP de
  `CF-Connecting-IP` y el secreto de Turnstile ya guardado en los secretos del Worker como sal.
- **Rationale**: cambia cada día y no se puede invertir probando todas las IPv4 sin el secreto;
  no requiere cookies ni banners (FR-012).
- **Alternatives considered**: cookie con identificador (requiere aviso y se borra fácil); IP en
  claro (dato personal).

## 4. Carga diferida y CSP

- **Decision**: el botón de Tito (SVG en línea) está en `index.html`; al primer toque el script en
  línea inserta `<script src="/tito.js">` y abre la ventanita. Se añade `'self'` a `script-src` de
  la portada y se recalcula el hash del script en línea.
- **Rationale**: la portada no descarga el chat si nadie lo usa (FR-015); CSP sigue sin
  `unsafe-inline`.
- **Alternatives considered**: todo en el script en línea (más peso inicial y hash que cambia en
  cada ajuste del chat).

## 5. Validación de la respuesta

- **Decision**: limpiar Markdown; rechazar si está vacía, si pasa de 80 palabras, si tiene menos de
  3 palabras comunes del español o si menciona montos (`S/`, `soles`, `$`, `precio de N`). Si falla,
  se devuelve una respuesta segura que deriva a WhatsApp (`conIa: false`) y la pregunta cuenta.
- **Rationale**: FR-008 y SC-003, igual que la validación del resumen de 002.

## 6. Protección del endpoint público

- **Decision**: exigir `Origin` igual al del sitio (o ausente en pruebas del mismo origen), cuerpo
  JSON con Zod (1–300 caracteres), cupo por huella y tope global. Sin Turnstile.
- **Rationale**: los topes ya acotan el costo a cero; Turnstile en la portada necesitaría el script
  de desafío que la CSP bloquea a propósito.
