# Implementation Plan: TitanCoach como app instalable

**Branch**: `004-app-instalable` | **Date**: 2026-12-23 | **Spec**: [spec.md](./spec.md)

## Summary

La SPA de `/app/` se vuelve una PWA: un manifiesto, íconos hechos con el logo oficial, un service
worker mínimo escrito a mano y un botón «Instalar app». Sin paquetes npm, tablas ni endpoints nuevos.

## Technical Context

- **Lenguaje**: TypeScript estricto en la SPA; JavaScript sin dependencias en el service worker.
- **Archivos estáticos**: `public/app/` (manifiesto y `sw.js`) y `public/img/app/` (íconos).
- **Pruebas**: Vitest (manifiesto y reglas del service worker) y Playwright (instalable, botón, sin red, sin datos de la API en caché).
- **Costo**: cero; no cambia los recursos de Cloudflare.

## Constitution Check

| Principio | Cumple | Cómo |
|---|---|---|
| I. Todo en Cloudflare | Sí | Archivos estáticos del mismo Worker |
| II. Especificación primero | Sí | Esta carpeta |
| III. Pruebas antes de desplegar | Sí | Unitarias y e2e; `npm run verify` |
| IV. Datos personales | Sí | El service worker nunca intercepta `/api/` |
| V. Móvil, español, marca | Sí | Logo solo como ícono de la app; en pantalla la marca sigue en texto |
| VI. Simple y costo cero | Sí | Sin dependencias nuevas |

## Decisiones (research)

1. **Alcance `/app/`**: `sw.js` se sirve desde `/app/sw.js`, así no toca la portada ni su velocidad.
2. **Páginas siempre desde la red**: no se guarda HTML; una versión nueva llega sola (FR-009). Si la
   red falla, el service worker responde un aviso que lleva dentro. Alternativa descartada: guardar
   la app completa, porque sin API no sirve y complica las versiones.
3. **Caché solo para `/app/assets/`**: sus nombres llevan hash y nunca cambian; máximo 60 archivos.
4. **Service worker a mano**, no `vite-plugin-pwa`: bastan unas 60 líneas (principio VI).
5. **Ícono «maskable» aparte**, con el logo al 76 %, para que Android no lo recorte.
6. **iPhone**: Safari no tiene `beforeinstallprompt`; se muestran los pasos.
7. **CSP**: no cambia; `default-src 'self'` cubre el manifiesto y `script-src 'self'` el service worker.

## Quickstart

1. `npm run dev` y abrir `http://localhost:8788/app/`: el navegador ofrece instalar.
2. Con la app abierta, DevTools → Network → Offline y recargar: aviso «Sin conexión».
3. `npx playwright test tests/e2e/app-instalable.spec.ts`.
