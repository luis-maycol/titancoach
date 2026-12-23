# Estado del proyecto TitanCoach (actualizado 2026-12-08, fase final: T051–T053a)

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
2. Fase 2 terminada (T008–T020): esquema y semilla, reglas compartidas (aforo, horario, IMC),
   PBKDF2 y PIN, sesión con cookie, roles, Turnstile, bloqueo por intentos, `/api/auth/*`, base de
   la SPA (menú por rol, Salir) e Ingresar según el prototipo. 67 pruebas Vitest + 12 e2e en verde.
3. US1 terminada (T021–T029, MVP): entradas y salidas por DNI con control de aforo en una sola
   sentencia, `/api/aforo` con caché de 10 s, `/api/aforo/por-hora` (promedio de 30 días), cierre
   automático por cron, pantalla Recepción y landing en `public/` con el aforo real.
   101 pruebas Vitest + 18 e2e en verde.
4. US2 terminada (T030–T037): biblioteca de ejercicios con imagen en R2, rutinas compartidas (editar
   avisa a cuántos socios afecta y conserva lo ya marcado ese día, duplicar, asignar), `/mi/hoy` en hora
   de Lima, pantallas Rutinas (entrenador) e Inicio (socio). `GET /socios` (solo lectura) se adelantó
   de US6. 129 pruebas Vitest + 22 e2e en verde.
5. US3 terminada (T038–T041a): mediciones del entrenador y peso diario del socio con IMC (si el socio
   aún no tiene talla registrada, 409 `sin_talla`), Mi progreso con gráfica 4/12 semanas, ficha del socio
   para el entrenador y una lista de socios mínima (US6 le suma alta y edición). 143 Vitest + 26 e2e.
6. US4 terminada (T042–T044): reporte de afluencia del administrador (7/30/90 días, asistencias con
   comparación, socios distintos, promedio por día de atención, hora punta, mapa por día y hora del
   horario, barras por día, lectura del periodo) y exportación CSV con BOM para Excel. El solapamiento por
   franja se calcula en el Worker (no con el CTE recursivo de research.md §11); `/api/aforo/por-hora` usa
   el mismo cálculo. 153 Vitest + 30 e2e.
7. US5 terminada (T045–T047): la portada respeta "menos movimiento" (nada avanza solo,
   sin animaciones) y pausa los carruseles con la pestaña oculta; toma el horario configurado de
   `/api/aforo` (que ahora da `hoy` y `horario`); fotos en WebP ≤ 200 KB con carga diferida. Las originales
   están en `fotos-originales/` y en R2 `titancoach-media/fotos-originales/` (14 objetos). 154 Vitest + 38 e2e.
8. US6 terminada (T048–T050): configuración (aforo y horario; al guardar se borra la caché de
   `/api/aforo`), socios (alta con PIN inicial visible una vez, edición, desactivar, reiniciar PIN, eliminar
   datos con la palabra ELIMINAR: visitas intactas y DNI libre) y personal (crear, editar, rol, contraseña,
   desactivar). Desactivar, cambiar rol o clave cierra las sesiones abiertas. 173 Vitest + 46 e2e.
9. Fase final, parte local (T051–T053a): cabeceras de seguridad (Worker + `public/_headers` con el hash
   del script de la portada: si se cambia el script, `node scripts/hash-portada.mjs` y pegar el hash),
   DNI de la portada por `sessionStorage` (no en la URL), auditoría de accesibilidad en e2e, prueba de
   rendimiento sobre la compilación (`npm run test:rendimiento`, usa el puerto 8790) y `npm run verify`
   completo en `docs/evidencias/pruebas.txt`: 179 Vitest + 50 e2e + 2 de rendimiento.
10. Desplegado (T054–T055, 8 dic 2026): migraciones remotas aplicadas, `npm run deploy` en
   `coach.titangymfit.online` (versión 2d815993, cron `*/30`), cabeceras comprobadas con curl y recursos con
   el MCP (registro 78–82). Portada y pantalla de ingreso revisadas en producción: Turnstile real visible.
   La zona inyecta Web Analytics y un script de detección de bots que la CSP bloquea (el sitio funciona);
   falta que el usuario decida si se permiten o se apagan en el panel.
   Producción tiene 0 usuarios: el dueño crea su administrador con `npm run admin:crear` (pide DNI, nombre
   y contraseña; nunca lo hace el asistente).
   T056 en producción (registro 83–90): V1, V2, V4, V5, V6, V7 y V8 OK con Claude in Chrome (Turnstile
   bloquea al navegador automatizado, como debe) y el dueño como socio; V3 cubierto por pruebas; portada
   1,5 s con 4G. V9 queda cubierto por la prueba de integración (no hay cuenta de recepción en producción).
   V10 OK: el cron cerró la visita abierta a las 22:00 de Lima (registro 103). Datos de prueba borrados
   con permiso el 9 dic (registro 104): producción queda solo con el administrador y el catálogo. T056 hecho.
11. 002 asistente de IA (rama `002-asistente-ia`, sale de 001): spec, plan, tareas y constitución 1.1.0
   aprobados; implementadas US1 (borrador de rutina en Rutinas), US2 (resumen semanal en Reportes) y
   US3 (cupo 10/3 por persona + tope global 40/6, tabla `uso_ia`, migración 0003). En local y en
   pruebas la IA es simulada (no gasta). Pantallas del personal con carga diferida (React.lazy).
   verify completo en verde con la máquina libre (T035): 229 Vitest, 56 e2e, rendimiento 2/2.
   Desplegado (T036–T037, 8 dic 2026): cuenta sin Workers Paid (la IA no puede cobrar), migración
   0003 remota aplicada, versión `108cb935` con el binding `AI`; `/api/ia/*` responde 401 sin sesión.
   IA real probada en producción (T038, V-IA6): borrador en 12,8 s y resumen en 3,3 s, ambos
   válidos; 2 filas `valido` en `uso_ia`. 002 completo (T001–T039). Falta unir 002 a main cuando
   el dueño lo pida.
12. Informe Word (10 dic 2026): `docs/informe/Informe-Laboratorio8-TitanCoach.docx` (25 páginas,
   formato del laboratorio 7). Portada con UNSCH, Arquitectura de Software y código. Anexo B con 6 figuras
   de las llamadas reales a las extensiones, reproducidas del historial de Claude Code. Capturas en
   `docs/informe/capturas/`. Falta que el dueño lo revise antes de subir las ramas a GitHub.

## Cómo trabajar
- `npm run dev` (puerto 8788), `npm test`, `npm run test:e2e`, `npm run verify`.
- `npm run deploy` corre verify y despliega con `--no-provision` (no crea recursos solo).
- Base local: `npm run db:migrar:local` y luego `npm run db:semilla:local` (usuarios de prueba, solo
  local; credenciales en `scripts/generar-semilla-local.mjs`). Los e2e dependen de esa semilla; las visitas
  que crean quedan en la D1 local (el e2e de recepción marca la salida de su socio si quedó dentro; el de rutinas crea una rutina
  "Prueba …" por corrida y el de admin socios y personal de prueba (DNI 6xxxxxxx): para limpiar, volver a crear la D1 local y sembrarla).
- Decisiones de la Fase 2: PBKDF2 con 100 000 iteraciones (límite de CPU del plan gratuito; medir en
  T055); Zod 4; `medicion.fecha` es la fecha local de Lima; en desarrollo Turnstile usa la clave de prueba.

## Reglas del usuario
- Preguntar antes de cualquier cosa que cueste dinero o borre algo.
- La marca va solo como texto, sin íconos al lado.
- TitanCoach es independiente de la web TitanGym (`C:\TITANGYMLISLEX\titangym`).
- Capturar todo para el informe: anotar cada paso en `docs/evidencias/registro-mcp.md`.
13. CSP y Cloudflare (10 dic 2026): Web Analytics permitido en la CSP (portada y app) y desplegado
   (f5c78ef9); el beacon carga en producción. La detección de bots de Cloudflare queda bloqueada a
   propósito (pediría 'unsafe-inline'); el ingreso ya se protege con Turnstile. DNS y CDN: el dominio
   usa los servidores de nombres de Cloudflare y la portada se sirve desde su caché.
14. Sustentación (10 dic 2026): `docs/sustentacion/TitanCoach-Sustentacion.pptx` (11 diapositivas, notas del
   orador, PDF de respaldo) y `Guia-de-exposicion.docx` (guion de 9:40 y preguntas probables).
15. Portada mejorada (10 dic 2026, versión d8453ff2): mapa de Google, WhatsApp flotante, menú del celular,
   Ingresar real y llamada para clientes nuevos (inscripción por WhatsApp, sin pagos en línea).
16. Iteración 003 (10 dic 2026, versión c518f1f6): Tito, asistente virtual de la portada para visitantes
   (`specs/003-asistente-portada/`, rama `003-asistente-portada`). Preguntas rápidas sin IA con datos reales
   y pregunta libre con Workers AI (Llama 3.1 8B), cupo 10 por visitante y 100 al día en `uso_asistente`.
   Presentación actualizada a 12 diapositivas (9:35) y guía con la pregunta «¿Tito es ChatGPT?».
17. Arquitectura por capas (figura 1 y diapositiva 7) y sesión entre pestañas (10 dic 2026, versión adce7385):
   si otra pestaña cambia o cierra la sesión, la app se pone al día en vez de mostrar «No tienes permiso».
18. Arquitectura con el modelo C4 (niveles 1, 2 y 3) en `docs/arquitectura/c4/`: informe (Figuras 1a–1c) y diapositiva 7.
19. Iteración 004 (23 dic 2026): TitanCoach instalable como app (PWA en `/app/`). En producción (versión 2cd132bf), rama
   `004-app-instalable`. Falta probar la instalación en celulares reales (Android y iPhone).
