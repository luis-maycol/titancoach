# Quickstart: validar TitanCoach de punta a punta

## Requisitos

- Node.js 22+, CLI `cf` con sesión iniciada (`cf auth login`).
- Recursos creados (Fase de despliegue): D1 `titancoach-db`, R2 `titancoach-media`, widget de Turnstile.

## Local

```powershell
npm install
cf d1 migrations apply titancoach-db --local
npm run dev
```

Abrir `http://localhost:5173/` (página pública) y `http://localhost:5173/app/`.
En local Turnstile usa la clave de prueba que siempre pasa.

Usuarios semilla (solo local, definidos en `migrations/0002_semilla.sql`): administrador,
entrenador, recepción y dos socios de prueba con PIN; ver el archivo de semilla.

## Escenarios de validación

| N.° | Escenario | Pasos | Resultado esperado | Spec |
|---|---|---|---|---|
| V1 | Entrada y aforo | Recepción → DNI del socio de prueba → Registrar entrada | El socio aparece en "Dentro ahora"; `GET /api/aforo` sube en 1; la página pública lo refleja en ≤ 30 s | US1-1, SC-002 |
| V2 | Entrada duplicada | Repetir V1 con el mismo DNI | Mensaje "ya está dentro", aforo sin cambio | US1-2 |
| V3 | Umbrales | Ejecutar `npm test -- aforo` | Pasan los casos 19/20/31/32 de 40 | US1-4, US1-5 |
| V4 | Salida | Pulsar Salida | Aforo baja en 1 y se ve el tiempo de permanencia | US1-3 |
| V5 | Rutina | Entrenador crea rutina con un ejercicio para hoy y la asigna; el socio ingresa con DNI + PIN | El socio ve el ejercicio de hoy y al marcarlo el avance sube | US2 |
| V6 | Rutina compartida | Editar la rutina asignada a 2 socios | Aviso "afecta a 2 socios"; ambos ven el cambio | US2-7 |
| V7 | Peso | Socio registra 77,2 kg; entrenador tenía talla 1,72 | Punto nuevo en la gráfica, IMC 26,1 Sobrepeso | US3-1, US3-5 |
| V8 | Reporte | Administrador → Reportes → 7/30/90 días | Mapa de calor y totales cambian; CSV descarga | US4 |
| V9 | Permisos | Recepción intenta `GET /api/reportes/afluencia` | 403 | US6-3 |
| V10 | Cierre | Ejecutar el cron en local (`cf dev` con disparo de scheduled) después de la hora de cierre | No quedan visitas abiertas | SC-006 |

## Pruebas automáticas

```powershell
npm run typecheck
npm test              # unit + integración (Workers runtime, D1 local)
npm run test:e2e      # Playwright, escritorio y celular
npm run verify        # todo lo anterior; requisito para desplegar
```

## Despliegue y verificación

```powershell
cf d1 migrations apply titancoach-db --remote
cf deploy
```

Verificar con el MCP de Cloudflare: el Worker existe, la D1 tiene las tablas, el R2 existe y
`https://coach.titangymfit.online/api/aforo` responde 200.
