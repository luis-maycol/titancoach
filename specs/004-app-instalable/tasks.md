# Tasks: TitanCoach como app instalable

**Input**: `specs/004-app-instalable/` (spec, plan)
**Tests**: obligatorios por la constitución (principio III).

## Phase 1: User Story 1 – Instalar y abrir (P1) 🎯 MVP

- [X] T001 [US1] `scripts/iconos-app.py`: desde `docs/marca/logo-titan-gym-fitness.jpg` genera en `public/img/app/` los íconos 192, 512, 512 maskable y 180 (iPhone)
- [X] T002 [US1] `public/app/manifest.webmanifest`: nombre, `start_url` y `scope` `/app/`, `standalone`, colores carbón, íconos
- [X] T003 [US1] `app/index.html`: enlaces al manifiesto y al ícono de iPhone, título de la app
- [X] T004 [P] [US1] Unit `tests/unit/app-instalable.test.ts`: campos del manifiesto; el service worker excluye `/api/`

## Phase 2: User Story 2 – Botón «Instalar app» (P2)

- [X] T005 [US2] `src/web/lib/instalar.ts`: guarda `beforeinstallprompt`, detecta iPhone/iPad y modo app
- [X] T006 [US2] `src/web/componentes/InstalarApp.tsx` en `Ingresar.tsx` y `Marco.tsx`
- [X] T007 [US2] e2e: botón con evento, pasos en iPhone, oculto sin soporte y en modo app

## Phase 3: User Story 3 – Sin internet (P3)

- [X] T008 [US3] `public/app/sw.js` y su registro en `src/web/main.tsx`
- [X] T009 [US3] e2e: aviso sin red, Reintentar, ninguna respuesta de `/api/` en caché

## Phase 4: Cierre

- [X] T010 e2e: el navegador no informa errores de instalación (SC-001); accesibilidad del botón y del aviso
- [X] T011 `npm run verify` en verde y revisión visual en celular
- [X] T012 `docs/ESTADO.md` y `docs/evidencias/registro-mcp.md`
- [X] T013 Despliegue con permiso del dueño y comprobación en producción
