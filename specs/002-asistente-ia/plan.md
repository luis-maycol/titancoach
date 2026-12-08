# Implementation Plan: Asistente de IA (borrador de rutina y resumen semanal)

**Branch**: `002-asistente-ia` | **Date**: 2026-12-08 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/002-asistente-ia/spec.md`

## Summary

Se añade un asistente con Workers AI al Worker existente. El entrenador o el administrador piden un
borrador de rutina (objetivo, días, nivel, nota) y el editor de Rutinas se llena con una propuesta
que usa solo el catálogo del gimnasio y que se valida con el mismo esquema que una rutina hecha a
mano; nada se guarda sin su revisión. El administrador pide en Reportes un resumen en español de
los últimos 7 días, hecho solo con cifras agregadas. Un registro en D1 (`uso_ia`) aplica un cupo
diario por persona y un tope global que mantienen el uso dentro de la cuota gratuita. En local y en
las pruebas la IA es simulada; la IA real solo se usa en producción.

## Technical Context

**Language/Version**: TypeScript 5.x estricto, runtime `workerd` (igual que 001)

**Primary Dependencies**: las de 001 (Hono 4, Zod 4, React 19, Vite, Tailwind 4) + binding Workers AI
(`bindings.ai()`), modelo `@cf/meta/llama-3.3-70b-instruct-fp8-fast` con JSON Mode. Sin paquetes npm
nuevos.

**Storage**: D1 `titancoach-db`, nueva tabla `uso_ia` (migración `0003_uso_ia.sql`)

**Testing**: Vitest + `@cloudflare/vitest-plugin` con IA falsa inyectada; Playwright con la IA
simulada de desarrollo; una prueba manual con la IA real en producción (quickstart V-IA6)

**Target Platform**: Cloudflare Workers, plan gratuito (Workers AI: 10 000 neuronas/día gratis)

**Project Type**: aplicación web existente (API + SPA en un Worker)

**Performance Goals**: borrador listo en < 15 s en 9 de 10 pedidos; tiempo máximo 20 s

**Constraints**: ≈ 190 neuronas por borrador y ≈ 75 por resumen; tope global 40 + 6 al día ≈ 8 050
neuronas (< 10 000); nada de datos personales hacia la IA; español; móvil primero

**Scale/Scope**: 3 entrenadores + 1 administrador; 2 endpoints de acción + 1 de cupo; cambios en 2
pantallas (Rutinas y Reportes)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio | Cómo lo cumple el plan | Estado |
|---|---|---|
| I. Todo en Cloudflare | Workers AI es un servicio de Cloudflare dentro del mismo Worker; sin claves ni proveedores externos. Requiere enmienda MENOR (1.1.0) para nombrarlo entre los servicios permitidos | ✅ con enmienda |
| II. Especificación primero y trazabilidad | Spec 002 aprobada; cada endpoint cita sus FR en `contracts/api.md`; cupos y constantes en un solo módulo `src/shared/ia.ts` | ✅ |
| III. Pruebas antes de desplegar | Unit (depurar nota, validar borrador y resumen), integración de cada endpoint con IA falsa (válida, inválida, error, lenta, privacidad, cupo, roles) y e2e del borrador con IA simulada | ✅ |
| IV. Datos personales protegidos | Solo objetivo/días/nivel/nota depurada/catálogo o cifras agregadas; prueba que revisa todo lo enviado; roles verificados en el servidor; `uso_ia` sin textos | ✅ |
| V. Móvil primero, en español y con vida | Panel del asistente y tarjeta del resumen con el diseño existente, estado de espera animado que respeta `prefers-reduced-motion`, controles ≥ 44 px | ✅ |
| VI. Simple y de costo cero | Sin AI Gateway ni dependencias nuevas; cupo + tope global por debajo de la cuota gratuita; en el plan Free no hay cobro por exceso. Antes de desplegar se confirma con el dueño | ✅ |

Re-evaluación tras la Fase 1: se mantiene. La única acción de gobierno es la enmienda 1.1.0
(ampliación del principio I), documentada en `.specify/memory/constitution.md`.

## Project Structure

### Documentation (this feature)

```text
specs/002-asistente-ia/
├── plan.md              # Este archivo
├── research.md          # Proveedor, modelo, JSON Mode, cupo y costo, pruebas, privacidad
├── data-model.md        # Tabla uso_ia, constantes y esquemas
├── quickstart.md        # Escenarios V-IA1…V-IA8
├── contracts/
│   └── api.md           # GET /ia/cupo, POST /ia/rutina, POST /ia/resumen
├── checklists/
│   └── requirements.md
└── tasks.md             # Fase 2 (/speckit-tasks)
```

### Source Code (repository root)

```text
cloudflare.config.ts          # + AI: bindings.ai()
migrations/0003_uso_ia.sql    # tabla uso_ia + índice
src/shared/
├── ia.ts                     # CUPO, TOPE_GLOBAL, ESPERA_MS, depurarNota(), NIVELES
└── esquemas.ts               # + nivel, pedidoBorrador
src/worker/
├── ia/
│   ├── cliente.ts            # interfaz Ia; IA real (env.AI + 20 s) y simulada (desarrollo)
│   ├── borrador.ts           # instrucciones, JSON Schema, validación contra catálogo y días
│   └── resumen.ts            # instrucciones, validación de idioma y cifras
├── servicios/uso-ia.ts       # reservar/confirmar/liberar cupo, consultar cupo
├── rutas/ia.ts               # /ia/cupo, /ia/rutina, /ia/resumen (roles)
├── cron.ts                   # + borrar uso_ia de más de 90 días
└── index.ts                  # monta /ia
src/web/
├── componentes/AsistenteRutina.tsx   # panel: objetivo, días, nivel, nota, cupo
├── componentes/ResumenIa.tsx         # tarjeta del resumen con cifras del sistema
├── paginas/Rutinas.tsx               # botón «Generar con IA» y carga del borrador
└── paginas/Reportes.tsx              # tarjeta «Resumen de la semana»
tests/
├── unit/ia.test.ts                   # depurarNota, validar borrador y resumen
├── integration/ia.test.ts            # endpoints con IA falsa
└── e2e/asistente.spec.ts             # borrador → editar → guardar (IA simulada)
```

**Structure Decision**: el asistente vive en el mismo Worker. La lógica de IA queda aislada en
`src/worker/ia/` detrás de una interfaz `Ia`; las rutas reciben la implementación según `MODO` y las
pruebas inyectan una falsa. Así el resto del sistema no sabe que existe un modelo y se puede cambiar
de modelo tocando un solo archivo.

## Complexity Tracking

Sin violaciones. La enmienda 1.1.0 amplía el principio I (no lo contradice) y se registra en la
constitución con su informe de impacto.
