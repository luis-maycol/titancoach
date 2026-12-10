# Quickstart: validar el asistente de la portada

Requisitos: `npm install`; migraciones locales aplicadas (`npm run db:local` o el flujo de 001).

| Id | Escenario | Cómo | Resultado esperado |
|---|---|---|---|
| V-T1 | Abrir a Tito | `npx cf dev`, abrir `/`, tocar a Tito | ventanita con saludo, aviso de privacidad y 5 botones |
| V-T2 | Horario y aforo | tocar «¿Qué horario…?» y «¿Hay mucha gente…?» | coinciden con la sección Horario y el aforo de la portada |
| V-T3 | Pregunta libre | escribir «¿tienen planes para estudiantes?» | respuesta simulada en español marcada «Respuesta con IA» |
| V-T4 | Teclado | Tab hasta Tito, Enter, Escape | se abre, foco en el campo; Escape cierra y vuelve el foco a Tito |
| V-T5 | Pruebas | `npm run verify` | unit, integración y e2e en verde (incluye `tests/e2e/tito.spec.ts`) |
| V-T6 | Rendimiento | `npm run test:rendimiento` | portada lista en < 2 s con 4G |
| V-T7 | Producción | tras desplegar, preguntar 2 cosas a Tito en `coach.titangymfit.online` | respuestas reales en español, sin precios; CSP sin bloqueos nuevos |

Contrato y reglas: [contracts/api.md](./contracts/api.md), [data-model.md](./data-model.md).
