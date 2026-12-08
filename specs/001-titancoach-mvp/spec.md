# Feature Specification: TitanCoach — aforo, asistencia, rutinas y progreso

**Feature Branch**: `001-titancoach-mvp`

**Created**: 2026-12-07

**Status**: Draft

**Input**: User description: "TitanCoach: sistema libre (no comercio electrónico) para TITÁN GYM FITNESS de Satipo. Aforo en vivo, entradas y salidas por DNI, rutinas creadas por el entrenador, progreso corporal del socio, reporte de afluencia y una página pública con vida. Se despliega 100 % en Cloudflare."

## Contexto y problema

En TITÁN GYM FITNESS el seguimiento de los socios se hace de memoria, en cuadernos o por
WhatsApp:

1. **Rutinas sin registro**: al cambiar de turno, el siguiente entrenador no sabe qué le tocaba a cada socio.
2. **Progreso invisible**: ni el socio ni el entrenador ven cómo cambian el peso y las medidas, y muchos abandonan.
3. **Local lleno sin aviso**: los socios no saben cuánta gente hay antes de ir; de 6 a 8 p. m. las máquinas se ocupan.
4. **Sin datos de afluencia**: el dueño no sabe en qué horas va más gente para organizar los turnos.

## Clarifications

### Session 2026-12-07

- Q: ¿Con qué entra el socio a la app desde su celular? → A: DNI + PIN de 6 dígitos; el personal usa DNI + contraseña.
- Q: ¿Quién registra el peso del socio? → A: Ambos: el socio solo su peso; el entrenador peso, talla y medidas; cada registro guarda su origen.
- Q: Si el entrenador edita una rutina asignada a varios socios, ¿a quiénes les cambia? → A: A todos los asignados (rutina compartida); para variar, se duplica.
- Q: Cuando un socio pide que borren sus datos, ¿qué hace el sistema? → A: Anonimizar: se borran sus datos personales y medidas; sus visitas quedan sin nombre para los reportes.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Aforo en vivo con entradas y salidas por DNI (Priority: P1)

Recepción marca la entrada de un socio escribiendo su DNI y marca su salida cuando se retira.
Con eso, cualquier persona (socio o visitante) ve cuánta gente hay dentro ahora y si el
gimnasio está tranquilo, a medias o lleno, antes de salir de casa.

**Why this priority**: resuelve el problema más visible (local lleno sin aviso) y es la base de
los datos de afluencia. Por sí sola ya entrega valor: control de asistencia y aforo público.

**Independent Test**: registrar socios de prueba, marcar entradas y salidas desde recepción y
comprobar que el contador público sube y baja y cambia de nivel en los umbrales.

**Acceptance Scenarios**:

1. **Given** un socio activo sin entrada abierta, **When** recepción escribe su DNI y confirma, **Then** se registra la entrada con la hora y el aforo sube en 1.
2. **Given** un socio que ya está dentro, **When** recepción intenta marcar otra entrada, **Then** el sistema la rechaza con el mensaje "ya está dentro".
3. **Given** un socio dentro, **When** recepción marca su salida, **Then** se guarda la hora de salida, el tiempo de permanencia y el aforo baja en 1.
4. **Given** 19 personas dentro con aforo máximo 40, **When** entra una más, **Then** el nivel pasa de Bajo a Moderado (50 %).
5. **Given** 32 personas dentro con aforo máximo 40, **When** cualquiera mira el aforo, **Then** ve "Lleno" (80 %).
6. **Given** el aforo está en el máximo, **When** recepción intenta marcar otra entrada, **Then** el sistema avisa que el aforo está completo y no la registra.
7. **Given** un DNI que no está registrado o un socio desactivado, **When** recepción lo escribe, **Then** el sistema indica que no puede marcar la entrada y por qué.
8. **Given** una persona en la página pública, **When** pasan 30 segundos, **Then** el aforo mostrado se actualiza sin recargar la página.

---

### User Story 2 - Rutina del entrenador y rutina del día del socio (Priority: P2)

El entrenador arma una rutina por días con ejercicios (series, repeticiones y descanso) y se
la asigna a uno o varios socios. El socio entra desde su celular, ve los ejercicios que le tocan
hoy y los marca a medida que los termina.

**Why this priority**: resuelve las rutinas sin registro y es lo que el socio usará a diario.

**Independent Test**: crear una rutina con ejercicios para el día actual, asignarla a un socio,
entrar como ese socio y marcar los ejercicios; al volver a entrar, siguen marcados.

**Acceptance Scenarios**:

1. **Given** un entrenador con sesión iniciada, **When** crea una rutina con nombre, objetivo y al menos un día con un ejercicio, **Then** la rutina queda guardada.
2. **Given** una rutina sin ejercicios, **When** el entrenador intenta guardarla, **Then** el sistema no la guarda y explica que falta al menos un ejercicio.
3. **Given** un socio con una rutina activa, **When** el entrenador le asigna otra, **Then** la nueva queda activa y la anterior se desactiva.
7. **Given** una rutina asignada a 3 socios, **When** el entrenador cambia las series de un ejercicio, **Then** el sistema avisa que afecta a 3 socios y, al confirmar, los 3 ven el cambio desde ese momento.
4. **Given** un socio con rutina activa, **When** entra el día lunes, **Then** ve solo los ejercicios del lunes con sus series, repeticiones y descanso.
5. **Given** la rutina de hoy, **When** el socio marca un ejercicio como hecho, **Then** queda registrado en su sesión de hoy y el avance del día aumenta.
6. **Given** un día sin ejercicios en su rutina, **When** el socio entra, **Then** ve que hoy es día de descanso.

---

### User Story 3 - Progreso corporal (Priority: P3)

El entrenador registra el peso, la talla y las medidas del socio. El sistema calcula el IMC y el
socio ve en su celular cómo evolucionan su peso y su IMC en una gráfica.

**Why this priority**: combate el abandono mostrando avances, pero depende de que el socio ya
use el sistema (P1 y P2).

**Independent Test**: registrar tres mediciones en fechas distintas para un socio y comprobar
que su gráfica muestra los tres puntos y el IMC correcto.

**Acceptance Scenarios**:

1. **Given** un socio, **When** el entrenador registra peso 77,2 kg y talla 1,72 m, **Then** el IMC guardado es 26,1 y la categoría es Sobrepeso.
2. **Given** varias mediciones, **When** el socio abre "Mi progreso", **Then** ve la gráfica de su peso en el tiempo, su peso actual, cuánto ha cambiado y su IMC con su categoría.
3. **Given** un peso fuera de rango (menos de 30 kg o más de 250 kg), **When** se intenta registrar, **Then** el sistema lo rechaza.
4. **Given** un socio, **When** intenta ver el progreso de otro socio, **Then** el sistema se lo impide.
5. **Given** un socio en "Mi progreso", **When** registra su peso de hoy, **Then** aparece un punto nuevo en la gráfica marcado como registrado por él, y el IMC se recalcula con su última talla registrada por el entrenador.

---

### User Story 4 - Reporte de afluencia para el administrador (Priority: P4)

El dueño ve en qué días y horas va más gente (mapa de calor día × hora), cuántas asistencias
hubo en el periodo, cuántos socios distintos vinieron y cuál es la hora punta, para organizar
los turnos de los entrenadores.

**Why this priority**: necesita datos acumulados de P1 para ser útil.

**Independent Test**: cargar asistencias de prueba en distintos días y horas y comprobar que el
mapa de calor y los totales coinciden con los datos cargados.

**Acceptance Scenarios**:

1. **Given** asistencias de los últimos 30 días, **When** el administrador abre Reportes, **Then** ve el mapa de calor con el promedio de personas dentro por día y hora de atención.
2. **Given** el reporte abierto, **When** cambia el periodo a 7 o 90 días, **Then** las cifras y el mapa se recalculan para ese periodo.
3. **Given** el mapa de calor, **When** el administrador toca una casilla, **Then** ve el detalle: día, hora, promedio de personas, porcentaje del aforo y nivel.
4. **Given** el reporte, **When** el administrador pulsa Exportar, **Then** descarga un archivo CSV con los datos del periodo.

---

### User Story 5 - Página pública con vida (Priority: P5)

Cualquier visitante abre la página del gimnasio desde el celular y ve fotos reales, servicios,
instalaciones, entrenadores, horario, contacto y el aforo en vivo, con movimiento (carruseles,
contadores, gráficos animados). Desde ahí un socio entra con su DNI.

**Why this priority**: es la cara del sistema, pero no bloquea el uso interno.

**Independent Test**: abrir la página en un celular de 390 px y en escritorio, comprobar que
todas las secciones cargan con fotos reales y que el aforo coincide con el de recepción.

**Acceptance Scenarios**:

1. **Given** un visitante, **When** abre la página, **Then** ve el aforo actual, el horario de hoy y si está abierto ahora (hora de Perú).
2. **Given** un visitante que prefiere menos movimiento en su dispositivo, **When** abre la página, **Then** los carruseles y animaciones se detienen o se reducen.
3. **Given** un socio, **When** escribe su DNI en la portada, **Then** pasa a la pantalla de ingreso con el DNI ya escrito.

---

### User Story 6 - Configuración y personal (Priority: P6)

El administrador configura el aforo máximo y el horario, y crea cuentas para entrenadores y
recepción. Recepción registra, edita y desactiva socios.

**Why this priority**: se hace pocas veces; al inicio puede cargarse con datos semilla.

**Independent Test**: cambiar el aforo máximo de 40 a 30 y comprobar que el nivel del aforo se
recalcula de inmediato.

**Acceptance Scenarios**:

1. **Given** aforo máximo 40 con 16 personas dentro (Bajo), **When** el administrador lo cambia a 30, **Then** el nivel pasa a Moderado (53 %) sin esperar.
2. **Given** recepción, **When** registra un socio con un DNI que ya existe, **Then** el sistema lo rechaza.
3. **Given** un usuario con rol recepción, **When** intenta abrir Reportes o Configuración, **Then** el sistema le niega el acceso.

---

### Edge Cases

- Un socio olvida marcar su salida: al cierre del horario del día el sistema cierra su visita con la hora de cierre.
- Recepción marca una entrada fuera del horario de atención: se permite, pero se avisa que el gimnasio está cerrado.
- Dos recepcionistas marcan la misma entrada a la vez: solo una se registra; la otra recibe "ya está dentro".
- El DNI se escribe con espacios o con menos de 8 dígitos: se limpian los espacios y, si no son 8 dígitos, se rechaza.
- Se baja el aforo máximo por debajo de las personas que ya están dentro: se acepta y el nivel queda en Lleno; nadie más entra hasta que baje.
- Se intenta iniciar sesión muchas veces con PIN o contraseña incorrectos: tras 5 intentos fallidos en 15 minutos ese DNI queda bloqueado 15 minutos.
- La verificación contra bots falla o no carga: no se permite iniciar sesión y se muestra un mensaje para reintentar.
- Un socio sin rutina asignada entra: ve un mensaje para pedir su rutina al entrenador.
- Un socio anonimizado ya no puede iniciar sesión y su DNI queda libre para un registro nuevo.
- No hay datos suficientes para el reporte: se muestra el mapa vacío con una explicación, no un error.

## Requirements *(mandatory)*

### Functional Requirements

**Acceso y seguridad**

- **FR-001**: El sistema MUST permitir iniciar sesión con DNI y una clave, con verificación contra bots antes de aceptar las credenciales. Para el socio la clave es un PIN de 6 dígitos; para el personal (administrador, entrenador, recepción) es una contraseña de al menos 8 caracteres.
- **FR-002**: El sistema MUST permitir cerrar sesión desde cualquier pantalla.
- **FR-003**: El sistema MUST manejar cuatro roles (administrador, entrenador, recepción, socio) y limitar cada pantalla y acción a los roles indicados en esta especificación.
- **FR-004**: Un socio MUST ver solo sus propios datos (rutina, sesiones, mediciones).
- **FR-005**: El sistema MUST bloquear durante 15 minutos un DNI tras 5 intentos fallidos de inicio de sesión en 15 minutos.

**Socios y personal**

- **FR-006**: Recepción y administrador MUST poder registrar, editar y desactivar socios con nombre completo, DNI (8 dígitos, único), celular, fecha de nacimiento y objetivo.
- **FR-007**: Al registrar un socio, el sistema MUST generarle un PIN inicial de 6 dígitos que recepción le entrega y que el socio MUST cambiar en su primer ingreso. Recepción puede reiniciar el PIN de un socio. El PIN no puede ser una secuencia trivial (000000, 123456) ni los 6 primeros dígitos de su DNI.
- **FR-008**: El administrador MUST poder crear, editar y desactivar cuentas de entrenador y recepción.
- **FR-008a**: A pedido del socio (Ley 29733), el administrador MUST poder eliminar sus datos personales: se borran nombre, DNI, celular, fecha de nacimiento, PIN, mediciones y sesiones, y sus visitas quedan sin datos que lo identifiquen para que los reportes de afluencia no cambien. La acción pide confirmación y no se puede deshacer.

**Asistencia y aforo**

- **FR-009**: Recepción MUST poder marcar la entrada de un socio activo escribiendo su DNI.
- **FR-010**: El sistema MUST rechazar una entrada si el socio ya tiene una visita abierta, si está desactivado, si el DNI no existe o si el aforo está completo, indicando el motivo.
- **FR-011**: Recepción MUST poder marcar la salida de cualquier socio que esté dentro; el sistema guarda la hora y el tiempo de permanencia.
- **FR-012**: El sistema MUST mostrar a cualquier persona, sin iniciar sesión, las personas dentro, el aforo máximo, el porcentaje y el nivel: Bajo (< 50 %), Moderado (50–79 %) o Lleno (≥ 80 %).
- **FR-013**: El aforo mostrado MUST actualizarse al menos cada 30 segundos sin recargar la página.
- **FR-014**: Al terminar el horario de atención de cada día, el sistema MUST cerrar automáticamente las visitas abiertas con la hora de cierre.
- **FR-015**: Recepción MUST ver la lista de quienes están dentro, con la hora de entrada y el tiempo que llevan, y los últimos movimientos del día.

**Rutinas**

- **FR-016**: El entrenador MUST poder mantener un catálogo de ejercicios con nombre, zona del cuerpo, descripción e imagen opcional.
- **FR-017**: El entrenador MUST poder crear rutinas con nombre, objetivo y días de la semana, cada día con ejercicios ordenados y sus series, repeticiones y descanso.
- **FR-018**: El sistema MUST impedir guardar una rutina sin al menos un ejercicio.
- **FR-019**: El entrenador MUST poder asignar una rutina a uno o varios socios; cada socio tiene como máximo una rutina activa y asignar otra desactiva la anterior. La rutina es compartida: editarla cambia lo que ven todos sus socios asignados, y antes de guardar el sistema MUST avisar cuántos socios la tienen.
- **FR-019a**: El entrenador MUST poder duplicar una rutina para crear una variante independiente.
- **FR-019b**: Las sesiones ya marcadas por los socios MUST conservar el ejercicio tal como estaba ese día, aunque la rutina se edite después.
- **FR-020**: El socio MUST ver la rutina del día actual (según el día de la semana en hora de Perú) o un aviso de descanso.
- **FR-021**: El socio MUST poder marcar y desmarcar ejercicios hechos en su sesión del día, y ver el avance del día.

**Progreso**

- **FR-022**: El entrenador MUST poder registrar mediciones de un socio: peso, talla, cintura, pecho y brazo, y porcentaje de grasa opcional. El socio MUST poder registrar solo su propio peso (como máximo uno por día). Cada medición guarda su origen (socio o entrenador) y la gráfica los distingue.
- **FR-023**: El sistema MUST calcular el IMC (peso / talla²) con una decimal y su categoría según la OMS.
- **FR-024**: El sistema MUST rechazar pesos fuera de 30–250 kg y tallas fuera de 1,00–2,30 m.
- **FR-025**: El socio y su entrenador MUST ver la evolución del peso y del IMC en una gráfica, con vista de las últimas 4 y 12 semanas.

**Reportes y configuración**

- **FR-026**: El administrador MUST ver el reporte de afluencia del periodo elegido (7, 30 o 90 días): asistencias, socios distintos, promedio por día, hora punta, mapa de calor día × hora y asistencias por día de la semana.
- **FR-027**: El administrador MUST poder exportar el reporte del periodo en CSV.
- **FR-028**: El administrador MUST poder cambiar el aforo máximo y el horario de atención; los cambios se aplican de inmediato.

**Página pública**

- **FR-029**: La página pública MUST mostrar fotos reales del gimnasio, servicios, instalaciones, entrenadores, horario con el día de hoy resaltado e indicación de abierto o cerrado, contacto y el aforo en vivo.
- **FR-030**: La página pública MUST tener movimiento (carrusel de portada, galería y entrenadores en carrusel, contadores y gráficos animados) y MUST reducirlo cuando el dispositivo pide menos movimiento.
- **FR-031**: Toda la interfaz MUST estar en español y usarse cómodamente en un celular de 390 px de ancho.

### Key Entities *(include if feature involves data)*

- **Usuario**: persona que inicia sesión; DNI, nombre, rol, estado (activo o desactivado) y clave protegida (PIN para socios, contraseña para el personal) con indicador de cambio obligatorio.
- **Socio**: datos del socio (celular, fecha de nacimiento, objetivo); es un Usuario con rol socio.
- **Visita**: una entrada y su salida; socio, hora de entrada, hora de salida (vacía mientras está dentro), quién la registró y si la cerró el sistema.
- **Ejercicio**: nombre, zona del cuerpo, descripción, imagen opcional.
- **Rutina**: nombre, objetivo, entrenador que la creó, días con ejercicios ordenados (series, repeticiones, descanso).
- **Asignación de rutina**: qué rutina tiene un socio, desde cuándo y si está activa.
- **Sesión del día**: el registro de un socio para una fecha, con los ejercicios marcados como hechos.
- **Medición**: fecha, peso, talla, medidas, IMC calculado, origen (socio o entrenador) y quién la registró.
- **Configuración del gimnasio**: aforo máximo y horario por día de la semana.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Recepción marca una entrada o una salida en menos de 10 segundos desde que el socio dice su DNI.
- **SC-002**: El aforo público difiere del real en a lo sumo 30 segundos.
- **SC-003**: Un socio encuentra su rutina de hoy en menos de 3 toques después de iniciar sesión.
- **SC-004**: El 100 % de las reglas de aforo (umbrales 50 % y 80 %, entrada duplicada, aforo completo) se verifican con pruebas automáticas que pasan antes de cada publicación.
- **SC-005**: Las pantallas cargan y responden en menos de 2 segundos con datos móviles 4G en Satipo.
- **SC-006**: Al cerrar el día no queda ninguna visita abierta.
- **SC-007**: El dueño identifica la hora punta de la semana en menos de 1 minuto con el reporte.
- **SC-008**: El costo mensual de infraestructura es S/ 0.

## Assumptions

- El gimnasio tiene un solo local (Av. Perú 177, Satipo) y un aforo máximo inicial de 40 personas.
- Horario inicial: lunes a viernes de 5:00 a 10:00 p. m. y sábados de 6:00 a 11:00 a. m.; domingo cerrado.
- Toda fecha y hora se interpreta en hora de Perú (UTC−5, sin horario de verano).
- Recepción tiene un celular o computadora con internet en el mostrador; no hay lector de huella ni torniquete.
- Los socios ya existen en el gimnasio; no hay registro abierto en línea (lo hace recepción).
- No hay pagos ni membresías con cobro: el sistema no es comercio electrónico y no decide si un socio está al día; solo si está activo o desactivado.
- Las fotos públicas son las fotos oficiales que el gimnasio ya entregó.
- Los datos de afluencia se guardan por 12 meses; las mediciones, mientras el socio esté registrado o hasta que pida su eliminación.
