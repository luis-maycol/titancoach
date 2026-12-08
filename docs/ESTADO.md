# Estado del proyecto TitanCoach (actualizado 2026-12-08, fin de Fase 1)

Documento de traspaso: lo que cualquier sesión nueva debe leer primero.

## Qué es
Laboratorio 8: "Crear sistema libre (no comercio electrónico), utilizando extensiones y para
el despliegue Cloudflare" (el docente pidió 100 % Cloudflare y documentar todo el ciclo de
vida, como el ejemplo `laboratorio 7.docx`). El sistema es TitanCoach para TITÁN GYM FITNESS.
Se trabaja con Claude Code (no Codex) y con Spec Kit.

## Hecho
| Fase | Dónde |
|---|---|
| Conexión de MCP de Cloudflare y de Stitch | `docs/evidencias/registro-mcp.md` pasos 1–3 |
| Requisitos (primera versión) | `docs/01-especificaciones.md` |
| Prototipo en Stitch (v1, v2 logo, v3 Montserrat) | `docs/prototipo/`, `docs/02-prototipo.md` |
| Landing dinámica (estilo carbón/cobre de la referencia) | `docs/prototipo/landing/index.html` (`?captura` congela animaciones) |
| Pantallas de la app interactivas en Claude Design | https://claude.ai/artifact/4ExPLBqAu37HygZsQcNbVZ |
| Spec Kit: constitución, specify, clarify, plan, tasks, analyze | `.specify/memory/constitution.md`, `specs/001-titancoach-mvp/` |
| Repositorio propio | https://github.com/luis-maycol/titancoach (privado), rama `001-titancoach-mvp` |

## Siguiente
1. Fase 1 terminada (T001–T007): proyecto, pruebas y recursos creados. D1 `titancoach-db`
   (c3b9a745-a93b-43df-b10a-07c9553c4d2b), R2 `titancoach-media`, Turnstile "TitanCoach - ingreso".
   La clave secreta de Turnstile está en `secretos-turnstile.json` (ignorado por git; no borrar).
2. `/speckit-implement` Fase 2 (T008–T020): esquema, reglas compartidas, seguridad, ingreso.
3. US1 (MVP: entradas por DNI y aforo en vivo), luego US2–US6.
4. Pruebas (unit, integración, e2e) → despliegue en `coach.titangymfit.online` → verificación
   con el MCP → informe Word y guía de capturas.

## Cómo trabajar
- `npm run dev` (puerto 8788), `npm test`, `npm run test:e2e`, `npm run verify`.
- `npm run deploy` corre verify y despliega con `--no-provision` (no crea recursos solo).

## Reglas del usuario
- Preguntar antes de cualquier cosa que cueste dinero o borre algo.
- La marca va solo como texto, sin íconos al lado.
- TitanCoach es independiente de la web TitanGym (`C:\TITANGYMLISLEX\titangym`).
- Capturar todo para el informe: anotar cada paso en `docs/evidencias/registro-mcp.md`.
