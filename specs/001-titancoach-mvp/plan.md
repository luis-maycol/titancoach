# Implementation Plan: TitanCoach — aforo, asistencia, rutinas y progreso

**Branch**: `001-titancoach-mvp` | **Date**: 2026-12-07 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/001-titancoach-mvp/spec.md`

## Summary

Sistema web para TITÁN GYM FITNESS: recepción marca entradas y salidas por DNI y el aforo se
publica en vivo; los entrenadores crean rutinas compartidas y registran medidas; el socio ve
su rutina del día y su progreso desde el celular; el dueño ve el mapa de calor de afluencia.
Todo corre en un único Worker de Cloudflare: una API en Hono, una SPA en React servida como
Static Assets y la página pública estática con vida. Los datos viven en D1, las fotos en R2,
el ingreso se protege con Turnstile y un Cron Trigger cierra las visitas al final del día.

## Technical Context

**Language/Version**: TypeScript 5.x (modo estricto), ES2022, runtime `workerd`

**Primary Dependencies**: Hono 4 (API), Zod 4 (validación; Zod 3 tiene el aviso GHSA-mrhx-c7xc-m3w5), React 19 + React Router 7 + Vite (SPA), Tailwind CSS 4, `@cloudflare/vite-plugin`, CLI `cf`

**Storage**: Cloudflare D1 (`titancoach-db`, SQLite) con migraciones versionadas; R2 (`titancoach-media`) para fotos de ejercicios y del sitio

**Testing**: Vitest + `@cloudflare/vitest-plugin` (`cloudflareTest({ config: true })`, unit e integración en el runtime de Workers con D1 local); Playwright (e2e, Chromium escritorio y Pixel 7 de 412 px)

**Target Platform**: Cloudflare Workers (plan gratuito); navegadores móviles Chrome/Android y Safari/iOS de los socios

**Project Type**: Aplicación web (API + SPA + página pública) en un solo Worker

**Performance Goals**: respuestas de la API < 500 ms p95; aforo público consultado cada 20 s y cacheado 10 s en el borde; carga inicial de la SPA < 200 KB comprimidos

**Constraints**: S/ 0 al mes (plan gratuito: 100 000 peticiones/día, D1 5 GB y 5 M lecturas/día); hora de negocio `America/Lima`; español; móvil 390 px primero; sin datos personales en logs

**Scale/Scope**: 1 local, aforo 40, ~150 socios, 3 entrenadores, 1–2 recepcionistas, ~60 visitas/día; 8 pantallas internas + página pública

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio | Cómo lo cumple el plan | Estado |
|---|---|---|
| I. Todo en Cloudflare | Worker único (API + Static Assets), D1, R2, Turnstile, Cron Trigger; infraestructura creada con MCP de Cloudflare / `cf` | ✅ |
| II. Especificación primero y trazabilidad | Cada endpoint de `contracts/api.md` cita su FR; las reglas de aforo viven solo en `src/shared/aforo.ts` y las usa la API y la SPA | ✅ |
| III. Pruebas antes de desplegar | Unit (reglas), integración (cada endpoint contra D1 local) y e2e (4 flujos principales); `npm run verify` bloquea el deploy | ✅ |
| IV. Datos personales protegidos | PBKDF2-SHA256 100 000 iteraciones (mínimo de la constitución; el límite de CPU del plan gratuito no admite 210 000 con holgura); cookie `__Host-tc_sesion` HttpOnly/Secure/Lax; Zod en todas las entradas; RBAC por middleware; anonimización (FR-008a); secretos con `cf secrets` | ✅ |
| V. Móvil primero, en español y con vida | Diseño aprobado (carbón/cobre, Arapey/Lora/Open Sans); animaciones con `prefers-reduced-motion`; objetivos táctiles ≥ 44 px; pruebas e2e en 412 px | ✅ |
| VI. Simple y de costo cero | Sin ORM (SQL con `prepare().bind()`); un solo Worker; sin Durable Objects ni KV (no hacen falta para ~60 visitas/día) | ✅ |

Re-evaluación tras la Fase 1: sin cambios, todos los principios se cumplen. No hay violaciones que justificar.

## Project Structure

### Documentation (this feature)

```text
specs/001-titancoach-mvp/
├── plan.md              # Este archivo
├── research.md          # Fase 0: decisiones técnicas
├── data-model.md        # Fase 1: entidades, tablas y reglas
├── quickstart.md        # Fase 1: guía para validar de punta a punta
├── contracts/
│   └── api.md           # Fase 1: contrato HTTP de la API
├── checklists/
│   └── requirements.md  # Calidad de la especificación
└── tasks.md             # Fase 2 (/speckit-tasks)
```

### Source Code (repository root)

```text
cloudflare.config.ts      # Worker, bindings D1/R2/assets, cron, rutas
migrations/
├── 0001_esquema.sql      # Tablas e índices
└── 0002_semilla.sql      # Configuración, personal y ejercicios iniciales
public/                   # Static Assets
├── index.html            # Página pública con vida (desde docs/prototipo/landing)
└── img/                  # Fotos optimizadas del sitio
src/
├── shared/               # Código puro usado por API y SPA
│   ├── aforo.ts          # Nivel y porcentaje (RN01)
│   ├── imc.ts            # IMC y categoría OMS (RN05)
│   ├── horario.ts        # Horario, "abierto ahora", hora de Lima
│   └── esquemas.ts       # Esquemas Zod compartidos
├── worker/
│   ├── index.ts          # Hono app + handler scheduled
│   ├── middleware/       # sesión, roles, errores
│   ├── rutas/            # auth, aforo, visitas, socios, personal, ejercicios,
│   │                     # rutinas, sesiones, mediciones, reportes, config
│   ├── servicios/        # lógica con D1 (visitas, rutinas, reportes…)
│   └── seguridad/        # pbkdf2.ts, pin.ts, turnstile.ts, limite.ts
└── web/                  # SPA React (/app/*)
    ├── main.tsx
    ├── paginas/          # Ingresar, Inicio, Progreso, Recepcion, Rutinas,
    │                     # Socios, Reportes, Configuracion
    ├── componentes/
    └── lib/api.ts
tests/
├── unit/                 # shared/* y seguridad/*
├── integration/          # cada endpoint contra D1 local (cloudflareTest)
└── e2e/                  # Playwright: entrada/aforo, rutina, peso, reporte
```

**Structure Decision**: un único Worker que sirve tres cosas: la página pública estática
(`/`), la SPA (`/app/*`) y la API (`/api/*`). Así hay un solo despliegue, un solo dominio
(`coach.titangymfit.online`) y la cookie de sesión no cruza dominios. `src/shared/` evita
duplicar las reglas de negocio entre servidor y cliente (principio II).

## Complexity Tracking

Sin violaciones de la constitución; no aplica.
