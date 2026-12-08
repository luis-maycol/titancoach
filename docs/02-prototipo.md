# TitanCoach — Prototipo (Stitch MCP)

Proyecto de Stitch: **"TitanCoach - TITAN GYM FITNESS"** (`projects/15175159833374646879`), creado y generado desde Claude Code mediante el MCP de Stitch.

## Página pública (landing) — estilo clásico, dinámica

El usuario eligió como referencia de estilo una landing oscura clásica (se tomó solo el estilo, no el contenido). Se mantiene el logo oficial del gimnasio.

| Token | Valor |
|---|---|
| Fondo | Carbón `#24282A`, secciones alternas `#1C1F21`, tarjetas `#2C3133` |
| Acento | Cobre `#C48F46` (botones rectos, antetítulos, cifras) |
| Tipografía | **Arapey** (titular), **Lora** (títulos de sección), **Open Sans** (texto) |
| Detalles | Antetítulos entre líneas finas, separador línea-rombo-línea, logo circular al centro del menú |
| Stitch | Sistema de diseño `assets/9744808419772925387`; maqueta estática "TitanCoach - Landing Clásica" (`prototipo/00-landing-stitch.png`) |

Secciones: barra de contacto, menú, hero, cinta de disciplinas, qué hace TitanCoach, nosotros, contadores, aforo en vivo, progreso, por qué elegirnos, galería, entrenadores, horario y contacto, pie.

Elementos dinámicos (prototipo `prototipo/landing/index.html`, abrir en el navegador):

| Elemento | Qué hace |
|---|---|
| Hero | Tres fotos reales que cambian cada 6 s con acercamiento lento (Ken Burns) y barras de progreso |
| Palabra rotativa | "progreso / rutina de hoy / IMC / asistencia" |
| Cinta | Disciplinas desplazándose en bucle |
| Contadores | Suben de 0 a su valor al aparecer en pantalla |
| Medidor de aforo | Se llena y cambia de color según el estado (Bajo / Moderado / Lleno, RN de aforo) |
| Gráfico por hora | Barras que crecen; pestañas por día; hora punta resaltada |
| Progreso | La línea de peso se dibuja sola; cifras animadas |
| Galería | Carrusel automático, flechas y deslizamiento con el dedo |
| Entrenadores | Carrusel con foto, nombre y barra de tiempo |
| Horario | Marca el día de hoy y dice si está abierto (hora de Lima) |
| Menú | Se vuelve sólido y se encoge al bajar |

Los datos de aforo y progreso son de demostración hasta conectar la API con D1. `?captura` en la URL congela las animaciones para sacar las imágenes del informe.

## Sistema de diseño de la app (socio y personal) "TitanCoach · Logo Titán · Montserrat"

Colores tomados del logo oficial del gimnasio (análisis de color en `docs/marca/`).

| Token | Valor |
|---|---|
| Modo | Oscuro |
| Fondo / tarjetas | `#0A0908` / `#161310` con borde dorado translúcido |
| Primario | Oro metálico `#F5C10F` (degradado a `#D69B2E`), botones con texto negro |
| Secundario | Rojo de las pesas `#BF1D1C` (alertas, hora punta, aforo Lleno) |
| Terciario | Ámbar del rayo `#E88A0E` (aforo Moderado) |
| Texto | `#FAF7F0` principal · plata `#C0C2C6` secundario |
| Aforo | Bajo `#22C55E` · Moderado `#E88A0E` · Lleno `#BF1D1C` |
| Tipografía | **Montserrat** (Julieta Ulanovsky) en títulos y texto |
| Bordes | 12 px |
| Regla de marca | "TITANCOACH" solo como texto, sin íconos ni símbolos al lado |

Evolución: v1 rojo/dorado + Barlow/Inter (`prototipo/v1-paleta-inicial/`) → v2 paleta del logo (`prototipo/v2-paleta-logo/`) → final con Montserrat (`prototipo/`). El hero anterior en Montserrat quedó en `prototipo/v3-montserrat/`.

## Pantallas

| N.° | Pantalla | Dispositivo | Actor | Requisitos que cubre | Archivo |
|---|---|---|---|---|---|
| 0 | Página pública completa (estilo clásico, dinámica) | Escritorio y móvil | Visitante / socio | RF01, RF07 | `prototipo/00-landing-completa.png`, `00-landing-movil.png`, `00-landing-hero.png`, `00-landing-hero-movil.png` |
| 1 | Inicio del socio (aforo, rutina de hoy, progreso) | Móvil | Socio | RF07, RF11, RF12, RF14 | `prototipo/01-inicio-socio.png` |
| 2 | Inicio de sesión con Turnstile | Móvil | Todos | RF01, RF07 | `prototipo/02-login.png` |
| 3 | Mi progreso (gráfica de peso, IMC, historial) | Móvil | Socio | RF13, RF14 | `prototipo/03-progreso-socio.png` |
| 4 | Recepción (entrada/salida por DNI, dentro ahora) | Escritorio | Recepción | RF05, RF06, RF07 | `prototipo/04-recepcion.png` |
| 5 | Crear rutina y asignar a socios | Escritorio | Entrenador | RF08, RF09, RF10 | `prototipo/05-crear-rutina-entrenador.png` |
| 6 | Reportes: mapa de calor de afluencia | Escritorio | Administrador | RF15 | `prototipo/06-reportes-admin.png` |

## Iteraciones con Stitch

1. Generación de las 6 pantallas a partir de los requisitos (`generate_screen_from_text`), reutilizando el sistema de diseño para mantener coherencia.
2. Corrección de contraste en "Crear rutina": los campos salían con fondo y texto blancos (`edit_screens`).
3. Ajuste de texto en "Reportes": se cambió "Con membresía vigente" por "Asistieron este mes" para no sugerir cobros (`edit_screens`).
