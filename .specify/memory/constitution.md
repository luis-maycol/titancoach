<!--
Sync Impact Report
- Versión: 1.0.0 → 1.1.0 (MENOR, 2026-12-08): el principio I nombra Workers AI entre los servicios
  permitidos, con cupo obligatorio y sin datos personales hacia el modelo; «Restricciones técnicas»
  añade la línea de IA. Motivo: funcionalidad 002-asistente-ia.
- Plantillas: sin cambios necesarios. Pendientes: ninguno.

Historial
- Versión: plantilla → 1.0.0 (primera ratificación)
- Principios definidos: I. Todo en Cloudflare · II. Especificación primero y trazabilidad ·
  III. Pruebas antes de desplegar (NO NEGOCIABLE) · IV. Datos personales protegidos ·
  V. Móvil primero, en español y con vida · VI. Simple y de costo cero
- Secciones añadidas: Restricciones técnicas · Flujo de trabajo y evidencias · Gobierno
- Secciones eliminadas: ninguna
- Pendientes: ninguno
-->
# Constitución de TitanCoach

TitanCoach es el sistema de entrenamiento de TITÁN GYM FITNESS (Satipo): aforo en vivo,
entradas y salidas por DNI, rutinas del entrenador y progreso corporal del socio.
No es comercio electrónico: no vende ni cobra nada.

## Core Principles

### I. Todo en Cloudflare

Todo el sistema MUST ejecutarse en la plataforma de Cloudflare: Workers para la API y el
frontend (Workers Static Assets), D1 como base de datos, R2 para fotos, Turnstile contra bots,
Cron Triggers para tareas programadas y Workers AI para el asistente de IA. Todo uso de IA MUST
tener un cupo que lo mantenga en la cuota gratuita y MUST NOT recibir datos personales de socios
ni del personal. No se permite ningún servidor, base de datos o
hosting fuera de Cloudflare. La infraestructura se crea y se verifica desde el MCP de
Cloudflare o el CLI `cf`, y cada paso queda registrado como evidencia.

Razón: es el requisito del laboratorio (sistema libre desplegado 100 % en Cloudflare) y
elimina la administración de servidores.

### II. Especificación primero y trazabilidad

Ninguna funcionalidad se programa sin especificación aprobada en `specs/` siguiendo el flujo
de Spec Kit (`specify` → `clarify` → `plan` → `tasks` → `analyze` → `implement`). Cada
requisito funcional (RF) MUST rastrearse hasta al menos una historia de usuario, una tarea y
una prueba. Las reglas de negocio del aforo (Bajo < 50 %, Moderado 50–79 %, Lleno ≥ 80 %)
son la fuente única de verdad y MUST vivir en un solo módulo compartido.

Razón: el informe documenta el ciclo de vida completo; la trazabilidad permite demostrar
que lo construido es lo especificado.

### III. Pruebas antes de desplegar (NO NEGOCIABLE)

Toda regla de negocio MUST tener prueba unitaria (Vitest); todo endpoint de la API MUST tener
prueba de integración contra D1 real en el runtime de Workers
(`@cloudflare/vitest-pool-workers`); los flujos principales (marcar entrada por DNI, ver
aforo, asignar rutina, registrar peso) MUST tener prueba e2e (Playwright). Las pruebas se
escriben antes o junto con el código y deben fallar primero. No se despliega con pruebas en
rojo.

Razón: el laboratorio exige pruebas unitarias, de integración y e2e, y el aforo es un dato
que la gente usa para decidir si va al gimnasio.

### IV. Datos personales protegidos

El DNI, el peso y las medidas son datos personales (Ley 29733 de Perú). Las contraseñas MUST
guardarse con PBKDF2 (Web Crypto, ≥ 100 000 iteraciones, sal única). La sesión MUST usar
cookie `HttpOnly`, `Secure`, `SameSite=Lax`. Toda entrada MUST validarse con Zod en el
servidor. El inicio de sesión MUST pasar por Turnstile. Cada endpoint MUST verificar el rol
(administrador, entrenador, recepción, socio) y un socio solo puede ver sus propios datos.
Los secretos viven en secretos de Workers, nunca en el repositorio.

Razón: el sistema guarda datos de personas reales de Satipo.

### V. Móvil primero, en español y con vida

La interfaz MUST estar en español de Perú y diseñarse primero para celular (390 px), luego
escritorio. El estilo sigue el sistema de diseño aprobado: carbón `#24282A`, cobre `#C48F46`,
Arapey / Lora / Open Sans, logo oficial del gimnasio y la marca solo como texto, sin íconos
al lado. La página debe tener movimiento (carruseles, contadores, gráficos que se dibujan,
aforo que se actualiza) pero MUST respetar `prefers-reduced-motion`, tener contraste
WCAG AA y controles de al menos 44 px. Se evitan los recursos que delatan diseño genérico:
degradados de relleno, un ícono en cada tarjeta y títulos enteros en mayúsculas.

Razón: los socios usan el celular dentro del gimnasio y el cliente pidió una página viva y
profesional.

### VI. Simple y de costo cero

El sistema MUST caber en el plan gratuito de Cloudflare. Cualquier acción que cueste dinero
o que borre recursos requiere la aprobación explícita del dueño antes de ejecutarse. Se
prefiere la solución más simple que cumpla la especificación (YAGNI): sin ORM, sin
microservicios, sin dependencias que no se usen.

Razón: es un proyecto académico para un gimnasio pequeño; el costo y la complejidad deben
ser mínimos.

## Restricciones técnicas

- Frontend: React 19 + TypeScript + Vite + Tailwind, servido como Workers Static Assets.
- API: Hono sobre Cloudflare Workers, TypeScript estricto, respuestas JSON.
- Datos: D1 (SQLite) con migraciones versionadas en `migrations/`; R2 para fotos.
- Seguridad: Turnstile, PBKDF2, cookie de sesión, Zod.
- IA: Workers AI (binding `AI`), con IA simulada en desarrollo y pruebas; cupo diario en D1.
- Tareas programadas: Cron Trigger que cierra las visitas abiertas al terminar el horario.
- Pruebas: Vitest, `@cloudflare/vitest-pool-workers`, Playwright.
- Despliegue: CLI `cf`, dominio `coach.titangymfit.online`.
- Zona horaria de negocio: `America/Lima`. Moneda: no aplica (sin pagos).

## Flujo de trabajo y evidencias

1. Cada funcionalidad nace en Spec Kit y vive en su rama `NNN-nombre`.
2. Las extensiones (MCP de Cloudflare, MCP de Stitch, Claude Design) se usan para crear y
   verificar; cada llamada relevante se anota en `docs/evidencias/registro-mcp.md` con lo que
   se pidió y el resultado.
3. Puertas de calidad antes de desplegar: tipos sin errores, pruebas unitarias, de
   integración y e2e en verde, y `speckit-analyze` sin hallazgos críticos.
4. Tras desplegar, el estado real (Worker, D1, R2, dominio) se verifica con el MCP de
   Cloudflare.

## Governance

Esta constitución está por encima de cualquier otra práctica del proyecto. Los planes
(`plan.md`) MUST incluir una revisión de cumplimiento de estos principios; toda excepción se
justifica en la tabla de complejidad del plan. Las enmiendas se documentan en este archivo
con su informe de impacto y siguen versionado semántico: MAYOR si se elimina o redefine un
principio, MENOR si se añade uno o se amplía, PARCHE si solo se aclara la redacción.

**Version**: 1.1.0 | **Ratified**: 2026-12-07 | **Last Amended**: 2026-12-08
