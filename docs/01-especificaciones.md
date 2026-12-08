# TitanCoach — Especificación de requisitos

Sistema libre (no comercio electrónico) para TITAN GYM FITNESS (Satipo, Junín), desplegado 100 % en Cloudflare.

## 1. Problemática

En TITAN GYM FITNESS el seguimiento de los socios se hace de memoria, en cuadernos o por WhatsApp:

1. **Rutinas sin registro.** Los entrenadores no tienen un registro ordenado de qué rutina sigue cada socio; cuando cambia el turno, el siguiente entrenador no sabe qué le tocaba.
2. **Progreso invisible.** Ni el socio ni el entrenador ven cómo evolucionan el peso y las medidas, lo que desmotiva y hace que muchos abandonen.
3. **Local lleno sin aviso.** Los socios no saben cuánta gente hay antes de ir; en las horas punta (6–8 p. m.) las máquinas se ocupan y se pierde tiempo esperando.
4. **Sin datos de afluencia.** El dueño no sabe en qué horas y días va más gente para organizar los turnos de los entrenadores.

## 2. Objetivos

**General.** Desarrollar y desplegar en Cloudflare un sistema web que permita gestionar las rutinas, el progreso, la asistencia y el aforo de los socios de TITAN GYM FITNESS.

**Específicos.**
- OE1. Registrar la entrada y salida de socios y mostrar el aforo actual en tiempo casi real.
- OE2. Permitir a los entrenadores crear rutinas y asignarlas a cada socio.
- OE3. Permitir al socio consultar su rutina del día y marcar los ejercicios realizados.
- OE4. Registrar mediciones corporales periódicas y mostrar su evolución en gráficas.
- OE5. Generar un reporte de afluencia por hora y día de la semana.
- OE6. Desplegar el sistema íntegramente en Cloudflare (Workers, D1, R2) sin servidor propio.

## 3. Alcance

**Incluye:** autenticación con roles, registro de socios, control de asistencia (entrada/salida), aforo en vivo, catálogo de ejercicios con imagen, rutinas por días, registro de sesiones, mediciones corporales con gráficas, reporte de afluencia, configuración del gimnasio (aforo máximo y horario).

**No incluye:** pagos, ventas, membresías con cobro, carrito ni pasarela de pago (no es comercio electrónico); reservas de máquinas; aplicación móvil nativa.

## 4. Actores

| Actor | Descripción |
|---|---|
| Administrador | Dueño del gimnasio. Configura el aforo y el horario, gestiona al personal y ve los reportes. |
| Entrenador | Crea ejercicios y rutinas, las asigna y registra las mediciones de los socios. |
| Recepción | Registra socios y marca su entrada y salida. |
| Socio | Ve el aforo, su rutina del día, marca ejercicios hechos y ve su progreso. |
| Sistema (Cron) | Cierra automáticamente las asistencias abiertas al final del día. |

## 5. Requisitos funcionales

| Código | Requisito | Actor |
|---|---|---|
| RF01 | Iniciar sesión con DNI y contraseña, protegido con Turnstile. | Todos |
| RF02 | Cerrar sesión. | Todos |
| RF03 | Registrar, editar y desactivar socios (nombre, DNI, celular, fecha de nacimiento, objetivo). | Recepción, Administrador |
| RF04 | Gestionar cuentas del personal (entrenador, recepción). | Administrador |
| RF05 | Marcar la entrada de un socio buscándolo por DNI; no se permite una entrada si ya tiene una abierta. | Recepción |
| RF06 | Marcar la salida de un socio. | Recepción |
| RF07 | Mostrar el aforo actual: personas dentro, aforo máximo, porcentaje y nivel (Bajo, Moderado, Lleno). | Todos, también público |
| RF08 | Gestionar el catálogo de ejercicios (nombre, grupo muscular, descripción, imagen en R2). | Entrenador |
| RF09 | Crear rutinas con días y ejercicios (series, repeticiones, descanso). | Entrenador |
| RF10 | Asignar una rutina activa a un socio (una activa a la vez). | Entrenador |
| RF11 | Mostrar al socio su rutina del día según el día de la semana. | Socio |
| RF12 | Marcar ejercicios realizados en la sesión del día. | Socio |
| RF13 | Registrar mediciones (peso, talla, cintura, pecho, brazo, % de grasa opcional) y calcular el IMC. | Entrenador |
| RF14 | Mostrar la evolución de las mediciones en gráficas. | Socio, Entrenador |
| RF15 | Mostrar el reporte de afluencia por hora y día de la semana (últimos 30 días). | Administrador |
| RF16 | Configurar aforo máximo y horario de atención. | Administrador |
| RF17 | Cerrar automáticamente las asistencias abiertas al cierre del día. | Sistema |

## 6. Requisitos no funcionales

| Código | Requisito |
|---|---|
| RNF01 | Despliegue 100 % en Cloudflare: Workers (API y frontend), D1 (datos), R2 (imágenes). |
| RNF02 | Interfaz en español, diseño mobile-first (uso principal desde celular). |
| RNF03 | Contraseñas cifradas con PBKDF2; sesiones en cookie HttpOnly, Secure y SameSite. |
| RNF04 | Control de acceso por roles en cada endpoint de la API. |
| RNF05 | Consultas SQL parametrizadas (prevención de inyección SQL) y validación de entradas con Zod. |
| RNF06 | Tiempo de respuesta de la API menor a 500 ms en condiciones normales. |
| RNF07 | Aforo actualizado al menos cada 30 segundos. |
| RNF08 | Costo de infraestructura S/ 0 dentro del plan gratuito de Cloudflare. |
| RNF09 | Pruebas unitarias, de integración y e2e automatizadas. |
| RNF10 | Zona horaria de Perú (UTC−5) en fechas, horarios y reportes. |

## 7. Reglas de negocio

| Código | Regla |
|---|---|
| RN01 | Nivel de aforo: Bajo < 50 %, Moderado 50–79 %, Lleno ≥ 80 % del aforo máximo. |
| RN02 | Un socio no puede tener dos asistencias abiertas. |
| RN03 | Solo socios activos pueden marcar entrada. |
| RN04 | Un socio tiene como máximo una rutina activa; asignar otra desactiva la anterior. |
| RN05 | IMC = peso (kg) / talla (m)²; categorías según la OMS. |
| RN06 | Horario por defecto: lunes a viernes 5:00–10:00 p. m.; sábados 6:00–11:00 a. m. |
| RN07 | El cierre automático marca la salida a la hora de cierre del día. |

## 8. Historias de usuario

| ID | Historia | Criterios de aceptación |
|---|---|---|
| HU01 | Como **socio**, quiero ver cuánta gente hay en el gimnasio para decidir a qué hora ir. | Se muestran personas dentro, aforo máximo, porcentaje y nivel con color; se actualiza cada 30 s sin recargar. |
| HU02 | Como **recepción**, quiero marcar la entrada de un socio con su DNI para llevar el control. | Con DNI válido y sin entrada abierta, se registra y el aforo sube en 1; con entrada abierta muestra "ya está dentro". |
| HU03 | Como **recepción**, quiero marcar la salida para que el aforo sea real. | Se registra la hora de salida y el aforo baja en 1. |
| HU04 | Como **entrenador**, quiero crear una rutina por días para asignarla. | Una rutina tiene nombre, objetivo y al menos un día con un ejercicio; no se guarda sin ejercicios. |
| HU05 | Como **entrenador**, quiero asignar una rutina a un socio. | La rutina queda activa para el socio y la anterior se desactiva. |
| HU06 | Como **socio**, quiero ver mi rutina de hoy y marcar lo que hice. | Se muestran los ejercicios del día actual; al marcar uno queda registrado en la sesión de hoy. |
| HU07 | Como **entrenador**, quiero registrar las medidas de un socio. | Se guardan peso, talla y medidas; el IMC se calcula solo. |
| HU08 | Como **socio**, quiero ver mi progreso en gráficas. | Se muestra la evolución del peso e IMC en el tiempo. |
| HU09 | Como **administrador**, quiero ver en qué horas va más gente. | Se muestra un mapa de calor hora × día de la semana de los últimos 30 días. |
| HU10 | Como **administrador**, quiero configurar el aforo máximo. | El nuevo aforo se aplica de inmediato al cálculo del nivel. |
