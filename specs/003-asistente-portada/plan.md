# Implementation Plan: Asistente virtual de la portada (Tito)

**Branch**: `003-asistente-portada` | **Date**: 2026-12-09 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/003-asistente-portada/spec.md`

## Summary

Se agrega a la portada pública a Tito, un personaje propio dibujado en SVG (una pesa rusa cobre
con cara) que abre una ventanita de conversación. Las preguntas rápidas se responden en el
navegador con los datos que ya entrega `GET /api/aforo` (horario, aforo, abierto) y textos fijos
(inscripción, ubicación, app), sin IA. La pregunta libre va a un endpoint público nuevo,
`POST /api/asistente`, que depura datos personales, reserva cupo por huella anónima del visitante
(10 al día) y tope global (100 al día) en la tabla `uso_asistente`, consulta un modelo pequeño de
Workers AI con la información del gimnasio y valida la respuesta (español, ≤ 80 palabras, sin
precios) antes de devolverla. El código del chat vive en `public/tito.js` y se descarga solo al
tocar a Tito, así la portada no se vuelve más lenta.

## Technical Context

**Language/Version**: TypeScript 5.x estricto en el Worker; JavaScript sin dependencias en la
portada estática (igual que el script actual de `public/index.html`)

**Primary Dependencies**: las de 001/002 (Hono 4, Zod 4) y el binding Workers AI. Modelo
`@cf/meta/llama-3.1-8b-instruct-fp8-fast` (research §1). Sin paquetes npm nuevos.

**Storage**: D1 `titancoach-db`, tabla nueva `uso_asistente` (migración `0004_uso_asistente.sql`)

**Testing**: Vitest (unit de validación y depuración; integración del endpoint con IA falsa contra
D1 real en `workerd`); Playwright (Tito, botones, pregunta libre con la IA simulada, teclado,
accesibilidad con la ventanita abierta); prueba de rendimiento de la portada (< 2 s, 4G)

**Target Platform**: Cloudflare Workers, plan gratuito (Workers AI: 10 000 neuronas/día)

**Project Type**: aplicación web existente (API + SPA + portada estática en un Worker)

**Performance Goals**: preguntas rápidas < 1 s (sin red salvo `/api/aforo`, en caché 10 s);
pregunta libre < 15 s en el 95 %; portada lista en < 2 s con 4G

**Constraints**: ≈ 9 neuronas por pregunta libre; tope 100/día ≈ 930 neuronas (9,3 % de la cuota);
sumado al tope de 002 (≈ 8 050) queda en ≈ 8 980 < 10 000. Sin guardar textos. CSP estricta de la
portada (sin `unsafe-inline`)

**Scale/Scope**: visitantes de un gimnasio de barrio (decenas al día); 1 endpoint público; 1 archivo
estático nuevo; cambios en `public/index.html` y `public/_headers`

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio | Cómo lo cumple el plan | Estado |
|---|---|---|
| I. Todo en Cloudflare | Workers AI, D1 y Workers Static Assets; cupo diario que mantiene la cuota gratuita; la IA no recibe datos de socios ni del personal (solo la pregunta depurada y datos públicos del gimnasio) | ✅ |
| II. Especificación primero y trazabilidad | Spec 003 aprobada; contrato con FR citados; cupos y modelo en `src/shared/ia.ts`; el nivel del aforo sale del módulo compartido vía `/api/aforo` | ✅ |
| III. Pruebas antes de desplegar | Unit (validar respuesta, huella), integración (válida, precios, otro idioma, falla, cupo personal y global, origen, datos personales, nada guardado) y e2e (botones, pregunta libre, teclado, axe) | ✅ |
| IV. Datos personales protegidos | Zod en el servidor; DNI/celular/correo quitados antes de la IA; huella = SHA-256 de IP + día + secreto del servidor (no reversible); sin textos en D1. Endpoint público como `/api/aforo`: no expone datos personales; se exige el mismo origen | ✅ |
| V. Móvil primero, en español y con vida | Personaje animado (respira y saluda) que respeta `prefers-reduced-motion` y `?captura`; ventanita a pantalla casi completa en celular; controles ≥ 44 px; contraste AA | ✅ |
| VI. Simple y de costo cero | Sin dependencias; respuestas rápidas sin IA; modelo económico; tope global; en el plan Free el exceso falla, no cobra. Despliegue y migración remota con aprobación del dueño | ✅ |

Re-evaluación tras la Fase 1: se mantiene; no hay violaciones.

## Project Structure

### Documentation (this feature)

```text
specs/003-asistente-portada/
├── plan.md              # Este archivo
├── research.md          # Modelo y costo, huella anónima, carga diferida, CSP, validación
├── data-model.md        # Tabla uso_asistente, constantes, información del gimnasio
├── quickstart.md        # Escenarios V-T1…V-T7
├── contracts/
│   └── api.md           # POST /api/asistente + respuestas rápidas
├── checklists/
│   └── requirements.md
└── tasks.md             # Fase 2 (/speckit-tasks)
```

### Source Code (repository root)

```text
migrations/0004_uso_asistente.sql   # tabla uso_asistente + índice
src/shared/ia.ts                    # + MODELO_ASISTENTE, CUPO_ASISTENTE, TOPE_ASISTENTE, PREGUNTA_MAX
src/worker/
├── ia/cliente.ts                   # iaReal/elegirIa aceptan el modelo
├── ia/asistente.ts                 # información del gimnasio, instrucciones, validarRespuesta()
├── ia/simulada.ts                  # + respuesta simulada tipo "asistente"
├── servicios/uso-asistente.ts      # huella(), reservar/marcar/liberar
├── rutas/asistente.ts              # POST /asistente (público, mismo origen)
├── cron.ts                         # + borrar uso_asistente de más de 7 días
└── index.ts                        # monta /asistente
public/
├── index.html                      # botón de Tito (SVG) y carga diferida de tito.js
├── tito.js                         # ventanita, respuestas rápidas, pregunta libre
└── _headers                        # nuevo hash del script en línea
tests/
├── unit/asistente.test.ts
├── integration/asistente.test.ts
└── e2e/tito.spec.ts                # + accesibilidad con la ventanita abierta
```

**Structure Decision**: el endpoint sigue el patrón de `rutas/ia.ts` (validar → reservar → IA con
espera → validar → marcar o liberar) y reutiliza `conEspera`, `depurarNota` y la interfaz `Ia`. El
chat es un archivo estático aparte (`script-src 'self'` ya cubierto por `default-src 'self'` al
añadirse a `script-src`), cargado bajo demanda desde el script en línea.

## Complexity Tracking

Sin violaciones.
