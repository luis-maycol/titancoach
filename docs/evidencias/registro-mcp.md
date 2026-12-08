# Registro de evidencias — uso de extensiones (MCP)

Cada fila es una llamada real hecha desde Claude Code. La columna "Captura" indica qué imagen va en el informe.

## Fase 0 — Conexión de extensiones

| N.° | Fecha | Extensión (MCP) | Herramienta | Qué se pidió | Resultado | Captura |
|---|---|---|---|---|---|---|
| 1 | 07/12/2026 | cloudflare | `whoami` | Comprobar con qué cuenta está conectado el MCP | Usuario `luis.balbin.27@unsch.edu.pe` | Ventana de Claude con la llamada `whoami` |
| 2 | 07/12/2026 | cloudflare | `execute` → `GET /accounts/{cuenta}/d1/database` | Listar las bases D1 de la cuenta (equivalente al paso 3 del laboratorio 7) | Primer intento: rechazado por falta de permisos (`account:read d1.read`). Tras re-autorizar en `/mcp`: 2 bases (`titangym-edge-db`, `gastosbalbin-db`) | Ventana de Claude con el error y luego con la lista |
| 3 | 07/12/2026 | stitch | `create_project` | Crear el proyecto de diseño | `projects/15175159833374646879` "TitanCoach - TITAN GYM FITNESS" | Stitch: lista de proyectos |

## Fase 3 — Prototipo

| N.° | Extensión | Herramienta | Qué se pidió | Resultado |
|---|---|---|---|---|
| 4 | stitch | `create_design_system` | Sistema de diseño v1 (rojo #D8170D, dorado #F3B124) | `assets/4418775868538808285` |
| 5 | stitch | `generate_screen_from_text` ×6 | Pantallas: inicio socio, login, progreso, recepción, crear rutina, reportes | 6 pantallas (2 se repitieron por tiempo de espera agotado) |
| 6 | stitch | `edit_screens` | Corregir campos blancos sobre blanco en "Crear rutina" | Campos con fondo oscuro y texto claro |
| 7 | stitch | `edit_screens` | Quitar "Con membresía vigente" (sugería cobros) | "Asistieron este mes" |
| 8 | stitch | `create_design_system` | Sistema de diseño v2 con la paleta del **logo oficial** (oro #F5C10F, rojo #BF1D1C, ámbar #E88A0E, plata #C0C2C6, negro #0A0908) | `assets/15661936665297602358` |
| 9 | stitch | `apply_design_system` ×2 | Aplicar la paleta del logo a las 6 pantallas finales | 6 pantallas recoloreadas |
| 10 | stitch | `edit_screens` ×2 | Botones dorados con texto negro (contraste) | Aplicado en el lienzo de Stitch |

| 11 | stitch | `generate_screen_from_text` | Hero de la página pública con estructura tipo plataforma de streaming (sin copiar marca), foto del gimnasio de fondo, paleta del logo | Pantalla "TitanCoach - Landing Hero"; Stitch dejó una imagen de relleno en vez de la foto |
| 12 | — (Claude Code) | edición + render con Edge sin interfaz | Se reemplazó la imagen de relleno por la foto real (`portada.jpg`), se curvó el arco luminoso y se corrigió la vista móvil | `prototipo/00-landing-hero.png` (escritorio) y `00-landing-hero-movil.png` (390 px) |
| 13 | stitch | `edit_screens` | Hero: quitar el rayo junto al nombre y usar la foto real como fondo | Rayo eliminado; fondo apuntando a `portada.jpg` |
| 14 | stitch | `edit_screens` ×2 | Quitar el ícono de pesa junto a "TITANCOACH" en las 6 pantallas (la marca va solo como texto) | Íconos eliminados |
| 15 | stitch | `create_design_system` | Sistema de diseño final: paleta del logo + tipografía **Montserrat** (pedido del usuario) | `assets/3029601055616357460` |
| 16 | stitch | `apply_design_system` ×2 | Aplicar Montserrat a las 7 pantallas | Aplicado; Stitch volvió a dibujar desde la descripción original y reaparecieron íconos y texto blanco en botones |
| 17 | stitch | `generate_screen_from_text` ×6 | Versiones "(Final)" de cada pantalla con todas las reglas juntas (Montserrat, sin íconos junto a la marca, botones dorados con texto negro, campos oscuros) | Inicio, Login, Progreso, Recepción (v2, corrigiendo un campo blanco), Crear rutina, Reportes. Varias generaciones de escritorio agotaron el tiempo de espera y se repitieron |
| 18 | — (navegador integrado) | `javascript_tool` sobre la referencia que dio el usuario (rishidemos.com/barber-shop-dark) | Extraer estilo: tipografías y colores | Arapey (titular), Lora (títulos), Open Sans (texto); fondo `#24282A`; acento cobre `#C48F46` |
| 19 | stitch | `create_design_system` | Sistema de diseño de la landing con el estilo de la referencia (carbón y cobre, serif + Open Sans), manteniendo el logo | `assets/9744808419772925387` |
| 20 | stitch | `generate_screen_from_text` | Maqueta estática "TitanCoach - Landing clásica" | La llamada agotó el tiempo de espera, pero Stitch terminó la pantalla (vista con `list_screens`, bajada con `download_file`). Usa fotos genéricas en vez de las reales → `prototipo/00-landing-stitch.png` |
| 21 | — (Claude Code) | código HTML/CSS/JS + render con Edge sin interfaz | Prototipo **dinámico** de la landing con fotos y datos reales: carrusel de fotos con efecto Ken Burns, palabra rotativa, cinta en movimiento, contadores animados, medidor de aforo que cambia solo, gráfico de barras por hora con pestañas por día, gráfico de progreso que se dibuja, galería y entrenadores en carrusel, horario que marca "hoy" y "abierto ahora" | `prototipo/landing/index.html`; capturas `00-landing-completa.png`, `00-landing-movil.png`, `00-landing-hero.png`, `00-landing-hero-movil.png` |
| 22 | claude-artifacts (Claude Design) | `create_from_type` (tipo Design) + `upload_asset` + `publish_files` ×5 | Rediseñar las 6 pantallas de la app con el estilo de la landing, sin aspecto "hecho por IA" (sin degradados, sin íconos en cada tarjeta, títulos en Lora con mayúsculas normales) y con interacción real | Lienzo "TitanCoach — Pantallas de la app" con 6 pantallas que funcionan: Reportes (periodo 7/30/90 días, cifras que suben, mapa de calor que se toca, aforo en vivo), Recepción (entrada por DNI que valida y suma al aforo, salida, cronómetro de permanencia), Crear rutina (añadir/quitar ejercicios, series ±, duración estimada, asignar socios), Ingresar (verificación Turnstile animada), Inicio del socio (aforo en vivo, marcar ejercicios hechos), Mi progreso (gráfico que se dibuja, 4/12 semanas, registrar peso y el IMC se mueve) |

## Desarrollo guiado por especificación (Spec Kit)

| N.° | Herramienta | Comando | Qué se hizo | Resultado |
|---|---|---|---|---|
| 23 | Spec Kit 1.2.1 (`specify`) | `specify init --here --integration claude --script ps --extension git` | Inicializar Spec Kit en el proyecto con Claude Code y la extensión git | Carpeta `.specify/` (plantillas, scripts, constitución) y 15 skills `speckit-*` en `.claude/skills/` |
| 24 | Spec Kit (git) | `speckit-git-initialize` | Repositorio git y commit inicial | `a9735f6 Initial commit from Specify template` |
| 25 | Spec Kit | `speckit-constitution` | Principios del proyecto: todo en Cloudflare, especificación primero, pruebas antes de desplegar, datos personales protegidos, móvil primero con vida, costo cero | `.specify/memory/constitution.md` v1.0.0 |
| 26 | Spec Kit (git) | `speckit-git-feature` | Rama de la funcionalidad | `001-titancoach-mvp` |
| 27 | Spec Kit | `speckit-specify` | Especificación funcional: 6 historias priorizadas (P1 aforo y asistencia … P6 configuración), 31 requisitos, 9 entidades, 8 criterios de éxito | `specs/001-titancoach-mvp/spec.md` y lista de calidad `checklists/requirements.md` (todo en verde tras 1 iteración) |
| 28 | Spec Kit | `speckit-clarify` | 4 preguntas al dueño del proyecto, una por una, con opción recomendada | Socio entra con DNI + PIN de 6 dígitos; el peso lo registran socio y entrenador con origen; rutina compartida (se duplica para variar); baja = anonimizar (Ley 29733). Sección `Clarifications` en la spec |
| 29 | Spec Kit | `speckit-plan` | Plan técnico con revisión de la constitución (6/6 en verde) | `plan.md`, `research.md` (13 decisiones), `data-model.md` (12 tablas + diagrama ER), `contracts/api.md`, `quickstart.md` (10 escenarios V1–V10) |
| 30 | Spec Kit | `speckit-tasks` | Tareas por historia de usuario, pruebas primero | `tasks.md`: 58 tareas en 9 fases, MVP = US1 |
| 31 | Spec Kit | `speckit-analyze` | Cruce de spec, plan, tareas y constitución | `analysis.md`: 0 críticos, 2 altos, 3 medios, 3 bajos; cobertura 91 % → 100 % tras remediar |
| 32 | git | commits por fase | Historial del ciclo de vida | `a9735f6` init · `b004c66` spec · `3ab4883` plan · `a8c7792` tasks |
| 33 | — | mover carpeta | Separar TitanCoach de la carpeta de TitanGym | Proyecto en `C:\TITANCOACH` con su propio `CLAUDE.md` |
| 34 | git / GitHub | `git remote add` + `git push` | Repositorio propio privado | https://github.com/luis-maycol/titancoach (ramas `main` y `001-titancoach-mvp`) |

## Programación (Spec Kit `speckit-implement`)

| N.° | Herramienta | Comando | Qué se hizo | Resultado |
|---|---|---|---|---|
| 35 | CLI `cf` 1.0.0-beta.28 | `cf auth whoami`, `cf init workers` (proyecto de referencia aparte) | Confirmar sesión en Cloudflare y tomar las plantillas oficiales de `cloudflare.config.ts` y `vite.config.ts` | Sesión válida; plantillas copiadas al proyecto |
| 36 | Spec Kit | `speckit-implement` Fase 1 (T001, T002, T006, T007) | `package.json`, `tsconfig.json`, `vite.config.ts`, `cloudflare.config.ts` (D1, R2, assets, Turnstile, cron cada 30 min, dominio), `vitest.config.ts` (runtime de Workers + migraciones), `playwright.config.ts` (escritorio y Pixel 7). Zod 4 en vez de 3 por el aviso de seguridad GHSA-mrhx-c7xc-m3w5 | `npm audit`: 0 vulnerabilidades; `tsc` sin errores; Vitest 3/3; Playwright 2/2; `cf build` correcto |
| 37 | cloudflare (MCP) | `execute`: GET `/d1/database`, `/r2/buckets`, `/challenges/widgets` | Revisar que no existan recursos con esos nombres antes de crear | Ninguno de TitanCoach; los de TitanGym quedan aparte |
| 38 | cloudflare (MCP) | `execute`: POST `/accounts/{id}/d1/database` y POST `/accounts/{id}/r2/buckets` (T003) | Crear la base de datos y el almacenamiento de fotos (plan gratuito) | D1 `titancoach-db` id `c3b9a745-a93b-43df-b10a-07c9553c4d2b`; R2 `titancoach-media` (región ENAM) |
| 39 | CLI `cf` | `cf turnstile widgets create` (T004) | Widget de Turnstile para el ingreso, en modo administrado, para `coach.titangymfit.online` y `localhost`. La clave secreta pasó directo a `secretos-turnstile.json` (ignorado por git), sin mostrarse | Widget "TitanCoach - ingreso", clave pública `0x4AAAAAAGlkhy5e3zpv7ldi` |
| 40 | CLI `cf` | `cf deploy --dry-run` (T005) | Validar `cloudflare.config.ts` con los recursos reales sin subir nada | Bindings DB, MEDIA, ASSETS y TURNSTILE_SITE_KEY resueltos; 60,55 KiB |
| 41 | Spec Kit | `speckit-implement` Fase 2: T008–T009 | Esquema de 12 tablas con CHECK, índices únicos parciales (visita abierta, rutina activa, un peso del socio por día) y semilla de producción (aforo 40, horario, 20 ejercicios). Los usuarios de prueba van aparte, solo en la D1 local | `migrations/0001_esquema.sql`, `0002_semilla.sql`; `scripts/generar-semilla-local.mjs` |
| 42 | Vitest (TDD) | pruebas unitarias T010–T013 primero, en rojo (4 archivos fallan) y luego en verde | Reglas compartidas: aforo, horario de Lima, IMC, PBKDF2 y PIN | 44 pruebas en verde |
| 43 | Vitest (TDD) | prueba de integración T018 primero, en rojo (20/20 fallan) y luego en verde | Ingreso con Turnstile, bloqueo tras 5 fallos (429), salir, `/auth/yo`, cambio de clave y PIN trivial | 20 pruebas en verde; total 67 |
| 44 | CLI `cf` | `cf d1 migrations apply --local` y `cf d1 raw --local --batch` | Base local para desarrollo con migraciones y usuarios de prueba | 5 usuarios de prueba y 20 ejercicios en la D1 local |
| 45 | Playwright | `npm run test:e2e` (escritorio y Pixel 7) | Ingreso real en el navegador con el widget de Turnstile de prueba: recepción entra y sale, socio entra con PIN, clave errada, ruta protegida, DNI prellenado | 12/12 en verde |
| 46 | Claude Design (claude-artifacts) + navegador integrado | `read_file` del artboard Login; captura en 375 px | La pantalla Ingresar se programó siguiendo el prototipo aprobado y se comparó en celular | Igual al prototipo (foto, segmentos del DNI, Turnstile, botón cobre) |

| 47 | Vitest (TDD) | pruebas de integración T021–T023 primero, en rojo y luego en verde | Entradas y salidas por DNI (ya dentro, inactivo, DNI que no existe, aforo completo, dos entradas a la vez: solo una pasa), aforo público con caché de 10 s, afluencia promedio por hora y cierre automático por cron | 34 pruebas nuevas; total 101 en verde |
| 48 | Claude Design (claude-artifacts) | `read_file` del artboard Recepción | La pantalla Recepción (T028) se programó según el prototipo: DNI grande, mensaje del resultado, casillas del aforo, "Dentro ahora" con botón Salida y movimientos de hoy | Pantalla en `/app/recepcion` |
| 49 | Spec Kit | `speckit-implement` T029 | La landing del prototipo pasó a `public/index.html`; el aforo y la afluencia por hora ya salen de la API real (`/api/aforo` cada 20 s y `/api/aforo/por-hora`) y el DNI de la portada lleva a Ingresar | Sin datos simulados de aforo en la portada |
| 50 | Playwright + navegador integrado | `npm run test:e2e` (T024) y revisión visual en el panel del navegador | Recepción marca entrada y salida, avisa "Ya está dentro" y DNI inexistente; la portada muestra el mismo aforo que la API; el DNI de la portada llega a Ingresar | 18/18 en verde (escritorio y Pixel 7) |
| 51 | Claude Design (claude-artifacts) | `list_files` y `read_file` de los artboards Rutina e Inicio | Base para las pantallas del entrenador (biblioteca por zona, orden de la sesión, series ±, duración, asignar) y del socio (anillo de aforo, rutina de hoy con casillas, avance) | Diseño seguido en T036 y T037 |
| 52 | Vitest (TDD) | pruebas T030–T031 primero, en rojo (17 fallan) y luego en verde | Ejercicios con imagen en R2 (≤ 2 MB), rutinas (sin_ejercicios, editar devuelve afectados, duplicar, asignar reemplaza la activa), rutina del día en hora de Lima, marcar/desmarcar, copia del ejercicio tras editar la rutina, otro socio sin acceso | 28 pruebas nuevas; total 129 en verde |
| 53 | Spec Kit | `speckit-implement` T033–T037 | Rutas `/ejercicios`, `/rutinas`, `/mi/hoy` y `/socios` (solo lectura, adelantada de US6 para poder asignar); pantallas Rutinas e Inicio | US2 funcionando en local |
| 54 | Playwright + navegador integrado | `npm run test:e2e` (T032) y revisión en 1440 px y 375 px | El entrenador arma y asigna la rutina de hoy; el socio la marca en el celular, sigue marcada al recargar y ve "¡Rutina completa!". La prueba encontró que la casilla oculta no recibía el toque: ahora cubre toda la fila | 22/22 en verde |
| 55 | Claude Design (claude-artifacts) | `read_file` del artboard Progreso | Base de Mi progreso: gráfica que se dibuja, 4/12 semanas, barra de IMC y registrar el peso de hoy | Diseño seguido en T041 |
| 56 | Vitest (TDD) | prueba T038 primero, en rojo y luego en verde | Medición del entrenador (77,2 kg y 1,72 m dan IMC 26,1 Sobrepeso), peso del socio con la última talla, `ya_registro_hoy`, `sin_talla`, rangos, 4/12 semanas, asistencias y acceso a otro socio | 14 pruebas nuevas; total 143 en verde |
| 57 | Spec Kit | `speckit-implement` T040, T041, T041a | Rutas de mediciones y progreso; pantallas Mi progreso (socio), ficha del socio con IMC al escribir (entrenador) y lista de socios para llegar a ella | US3 funcionando en local |
| 58 | Playwright + navegador integrado | `npm run test:e2e` (T039) y revisión en 375 px | El entrenador mide al socio y el socio registra su peso y lo ve en la gráfica. La prueba encontró que el navegador mostraba "26.1" (es-PE usa punto); ahora todos los decimales van con coma. La revisión visual corrigió la barra de IMC (escala 15–40 y etiquetas alineadas) | 26/26 en verde |
| 59 | Claude Design (claude-artifacts) | `read_file` del artboard Reportes (`Main.dc.html`) | Base del reporte del administrador: periodo 7/30/90, cifras que suben, mapa de calor tocable, barras por día y lectura del periodo | Diseño seguido en T044 |
| 60 | Vitest (TDD) | prueba T042 primero, en rojo y luego en verde | Visitas sembradas: totales, socios distintos, promedio por día de atención, mapa por día y hora solo en horario, hora punta, comparación con el periodo anterior, roles y CSV con BOM para Excel | 10 pruebas nuevas; total 153 en verde |
| 61 | Spec Kit | `speckit-implement` T043, T044 | `/api/reportes/afluencia` y `.csv` (solo administrador) y pantalla Reportes. El solapamiento por franja se calcula en el Worker agrupando por fecha local, en vez del CTE recursivo de research.md §11: más simple de probar y dentro del límite de CPU | US4 funcionando en local |
| 62 | Playwright + navegador integrado | `npm run test:e2e` (reportes) y revisión en 1440 px y 375 px | El administrador cambia el periodo, toca una casilla y descarga el CSV; recepción no entra. La revisión en el celular pasó las cifras a 2×2 y corrigió la lectura cuando hay ingresos fuera del horario | 30/30 en verde |
| 63 | Playwright (TDD) | prueba T045 primero, en rojo y luego en verde | Portada: secciones y fotos reales, aforo igual al de `/api/aforo`, horario con el día de hoy resaltado, carrusel que avanza solo y, con `reducedMotion: 'reduce'` y el reloj simulado de Playwright, carruseles quietos y animaciones apagadas | 4 pruebas × 2 dispositivos |
| 64 | Vitest (TDD) | prueba de `/api/aforo` con horario | `/api/aforo` ahora también da `hoy` y el `horario` configurado, para que la portada no lo tenga fijo en el código (queda listo para US6) | 1 prueba nueva; total 154 en verde |
| 65 | Spec Kit | `speckit-implement` T046, T047 | Bloque `prefers-reduced-motion` y pausa de los carruseles con la pestaña oculta; 14 fotos pasadas a WebP con `sharp` (`scripts/optimizar-fotos.mjs`: 3,7 MB → 1,6 MB, ninguna pasa de 200 KB), `loading="lazy"` fuera de la portada y la primera foto precargada; las originales en `fotos-originales/` | US5 funcionando en local |
| 66 | Playwright + navegador integrado | `npm run test:e2e` y revisión en 375 px | Horario, aforo y fotos cargando bien en el celular. La suite completa mostró un fallo intermitente en Reportes (tocar una casilla mientras cargaba otro periodo perdía la selección); ahora se conserva | 38/38 en verde |
| 67 | cf CLI | `cf r2 objects put` (simulado con `--dry-run` y luego real) y `cf r2 objects list --prefix fotos-originales/` | Las 14 fotos originales subidas al bucket `titancoach-media` bajo `fotos-originales/`, con permiso del usuario | 14 objetos, 3 783 432 bytes, igual que en local |
| 68 | Claude Design (claude-artifacts) | `list_files` del prototipo | El prototipo no tiene pantallas de Socios ni de Configuración: se siguió el estilo de Recepción y Rutinas | Sin artboard para US6 |
| 69 | Vitest (TDD) | prueba T048 primero (17 en rojo) y luego en verde | Configuración (bajar el aforo de 40 a 30 pasa 24 personas a Lleno al instante), socio con PIN inicial y DNI duplicado, editar, desactivar (cierra sus sesiones), reiniciar PIN, personal (rol, contraseña, desactivar), eliminar datos (visitas intactas, DNI libre, aforo corregido) y permisos | 19 pruebas nuevas; total 173 en verde |
| 70 | Spec Kit | `speckit-implement` T049, T050 | Rutas `/config`, `/socios` (alta, ficha, edición, PIN, eliminar datos) y `/personal`; pantallas Socios (PIN visible una sola vez, confirmación escrita ELIMINAR) y Configuración (aforo con nivel al momento, horario por día, personal) | US6 funcionando en local |
| 71 | Playwright + navegador integrado | `npm run test:e2e` (admin) y revisión en 375 px | Recepción registra un socio y este entra con su PIN; el administrador guarda la configuración, crea y desactiva personal y elimina datos. La revisión en el celular ensanchó el aviso del aforo y evitó que se corten los nombres del personal | 46/46 en verde |

Imágenes: `docs/prototipo/` (paleta del logo) y `docs/prototipo/v1-paleta-inicial/` (primera versión, para mostrar la iteración).
Paleta extraída del logo con Python (análisis de color por tono/saturación): ver `docs/marca/`.
