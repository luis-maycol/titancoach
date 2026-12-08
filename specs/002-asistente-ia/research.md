# Research: Asistente de IA (002)

Fuentes consultadas con `cf docs search` el 2026-12-08: Workers AI → Bindings, JSON Mode y Pricing
(developers.cloudflare.com/workers-ai/…).

## 1. Proveedor de IA

- **Decision**: Workers AI de Cloudflare, con el binding `AI: bindings.ai()` en `cloudflare.config.ts`.
- **Rationale**: cumple el principio I (todo en Cloudflare): no hay otra empresa, ni clave de API, ni
  datos que salgan de la cuenta. Se usa con `env.AI.run(modelo, entrada)` desde el Worker existente.
- **Alternatives considered**: API externa (OpenAI, Anthropic, Gemini): rompe el principio I y pide
  un secreto más. AI Gateway delante de Workers AI: da registro y caché, pero el registro propio en
  D1 (tabla `uso_ia`) basta para el cupo y el informe; se deja para después (YAGNI).

## 2. Modelo

- **Decision**: `@cf/meta/llama-3.3-70b-instruct-fp8-fast` para los dos usos.
- **Rationale**: está en la lista de modelos con **JSON Mode** (`response_format` con `json_schema`),
  escribe bien en español y está disponible en el plan gratuito. Un solo modelo simplifica pruebas
  y cálculo de costo.
- **Alternatives considered**: `@cf/meta/llama-3.1-8b-instruct-fp8-fast` (unas 7 veces más barato en
  neuronas de salida, pero peor español y más respuestas inválidas; queda como respaldo si el 70B
  se queda sin capacidad); `deepseek-r1-distill-qwen-32b` (razona en voz alta, gasta más salida);
  modelos solo del plan Paid (descartados).

## 3. Salida estructurada y validación

- **Decision**: pedir la rutina con `response_format: { type: "json_schema", json_schema }` y validar
  siempre la respuesta en el Worker con el mismo esquema Zod `rutina` de `src/shared/esquemas.ts`,
  más tres reglas propias: (a) cada `ejercicioId` existe y está activo en el catálogo, (b) solo hay
  días elegidos y cada día elegido tiene al menos un ejercicio, (c) un ejercicio no se repite en el
  mismo día.
- **Rationale**: la documentación advierte que Workers AI **no garantiza** que el modelo respete el
  esquema; la validación del servidor es la que protege (FR-003, SC-002).
- **Alternatives considered**: confiar en JSON Mode sin validar (descartado); pedir texto libre y
  analizarlo (frágil).

## 4. Cupo y costo (principio VI)

- **Decision**: cupo por persona y día de Lima (10 borradores, 3 resúmenes) y un tope global de
  seguridad de 40 borradores y 6 resúmenes al día para todo el gimnasio, contados en la tabla
  `uso_ia`. El pedido «reserva» su lugar con un `INSERT … SELECT … WHERE (conteo) < cupo` (una sola
  sentencia, atómica en D1); si la IA falla o vence el tiempo, se borra la reserva (no cuenta).
- **Rationale** (precios de la página Pricing, en neuronas):
  - 70B: 26 668 neuronas por millón de tokens de entrada y 204 805 por millón de salida.
  - Borrador: ~1 800 tokens de entrada (instrucciones + catálogo de 20 ejercicios) y ~700 de
    salida → ≈ 48 + 143 ≈ **190 neuronas**.
  - Resumen: ~800 de entrada y ~250 de salida → ≈ 21 + 51 ≈ **75 neuronas**.
  - Tope global: 40 × 190 + 6 × 75 ≈ **8 050 neuronas/día**, bajo la cuota gratuita de
    **10 000 neuronas/día**.
  - En el plan Workers Free, pasar la cuota no genera cobro: Workers AI deja de responder hasta el
    día siguiente (se mostraría «no disponible»). Antes de activar se confirmará el plan de la cuenta.
- **Alternatives considered**: sin tope global (un mal uso podría agotar la cuota de todos);
  limitar por tokens exactos (más complejo; el recuento de pedidos basta).

## 5. Desarrollo local y pruebas

- **Decision**: Workers AI **no tiene simulación local**; con `dev: { remote: true }` cada llamada
  local gasta cuota real. Por eso el binding se declara sin `remote` y el código usa una interfaz
  `Ia` con dos implementaciones: la real (`env.AI`) y una **simulada y determinista** que se activa
  cuando `MODO === "development"`. Las pruebas de integración inyectan una IA falsa que permite
  forzar respuestas válidas, inválidas, lentas o con error, y que **guarda lo enviado** para probar
  la privacidad (SC-005).
- **Rationale**: pruebas rápidas, sin costo y repetibles (principio III); la IA real se prueba una
  vez en producción con el visto bueno del dueño (quickstart V-IA6).
- **Alternatives considered**: `remote: true` en desarrollo (gasta cuota en cada `npm run dev` y e2e).

## 6. Tiempo de espera

- **Decision**: `Promise.race` entre `env.AI.run` y un temporizador de 20 s; al vencer, 503
  `ia_no_disponible` y se libera la reserva del cupo.
- **Rationale**: SC-001 pide menos de 15 s en 9 de 10 casos; 20 s es el límite duro de la edge case.

## 7. Privacidad de lo enviado (FR-010, FR-011)

- **Decision**: el mensaje a la IA se arma solo con: objetivo, días (como nombres), nivel, nota
  depurada (se quitan números de 8 o 9 dígitos y correos) y el catálogo `id|nombre|zona`. El resumen
  recibe solo el objeto agregado del reporte de 7 días (totales por día, hora punta, comparación),
  sin `socioId` ni nombres. Una prueba recorre todo lo enviado a la IA falsa buscando los DNI,
  nombres y celulares de la semilla.
- **Rationale**: Ley 29733 y principio IV; minimizar datos es más seguro que filtrar después.

## 8. Cifras del resumen (SC-004)

- **Decision**: además de las instrucciones, el Worker valida el texto: todo número ≥ 25 que aparezca
  debe existir en los datos enviados; el texto debe tener entre 20 y 1 200 caracteres y contener
  palabras frecuentes del español. Si no cumple, es respuesta inválida. La interfaz muestra al lado
  las cifras clave calculadas por el sistema (no por la IA).
- **Rationale**: los modelos pueden inventar cifras; esta regla barata atrapa los casos graves.

## 9. Constitución

- **Decision**: enmienda MENOR 1.0.0 → 1.1.0: añadir Workers AI a la lista de servicios del
  principio I y a las restricciones técnicas, con la condición de que todo uso tenga cupo y que no
  se envíen datos personales.
- **Rationale**: el principio I enumera los servicios permitidos y Workers AI no estaba; es una
  ampliación, no un cambio de sentido.
