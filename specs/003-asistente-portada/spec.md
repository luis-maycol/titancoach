# Feature Specification: Asistente virtual de la portada (Tito)

**Feature Branch**: `003-asistente-portada`

**Created**: 2026-12-09

**Status**: Draft

**Input**: User description: "Asistente virtual de la portada de TitanCoach para visitantes (iteración 003). Un personaje propio llamado Tito (dibujo original con los colores de la marca, carbón y cobre) aparece abajo a la derecha de la portada pública, encima del botón de WhatsApp. Al tocarlo se abre una ventanita de chat donde cualquier visitante, sin iniciar sesión, puede preguntar sobre el gimnasio y el proceso [...] Dos formas de preguntar: (1) botones de preguntas rápidas que responden al instante con datos reales del sistema sin usar IA; (2) pregunta libre respondida por la IA de Cloudflare que solo conoce la información del gimnasio [...] Privacidad [...] Límites para costo cero: 10 preguntas libres por visitante y día y un tope global diario (100) [...] No incluye chat para socios dentro de la app, ni reservas, ni pagos."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Preguntas rápidas con datos reales (Priority: P1)

Una persona que visita la portada ve a Tito, un personaje del gimnasio, abajo a la derecha. Lo toca
y se abre una ventanita de conversación con un saludo y botones de preguntas frecuentes: «¿Cómo me
inscribo?», «¿Qué horario tienen hoy?», «¿Dónde quedan?», «¿Hay mucha gente ahora?» y «¿Cómo veo mi
rutina?». Al tocar un botón, Tito responde al instante. El horario y el aforo salen de los datos
reales del sistema (los mismos que muestra la portada); la inscripción explica que se hace por
WhatsApp o en recepción, sin pagos en línea, e incluye el enlace a WhatsApp.

**Why this priority**: resuelve las dudas más comunes de un cliente nuevo sin costo, sin espera y
sin posibilidad de equivocarse; es el producto mínimo de esta iteración.

**Independent Test**: con solo esta historia, un visitante abre a Tito, toca cada botón y recibe
respuestas correctas; el horario coincide con la configuración y el aforo con el que muestra la
portada.

**Acceptance Scenarios**:

1. **Given** la portada abierta, **When** el visitante toca a Tito, **Then** se abre la ventanita con
   el saludo, el aviso de privacidad y los botones de preguntas rápidas.
2. **Given** la ventanita abierta y un horario configurado de 5:00 a. m. a 10:00 p. m. para hoy,
   **When** el visitante toca «¿Qué horario tienen hoy?», **Then** Tito responde con ese horario y
   dice si el gimnasio está abierto ahora.
3. **Given** 9 personas dentro y un aforo máximo de 40, **When** el visitante toca «¿Hay mucha gente
   ahora?», **Then** Tito responde con «9 de 40» y el nivel (bajo, moderado o lleno).
4. **Given** la ventanita abierta, **When** el visitante toca «¿Cómo me inscribo?», **Then** Tito
   explica el proceso y ofrece el enlace de WhatsApp con un mensaje ya escrito.
5. **Given** la ventanita abierta, **When** el visitante pulsa cerrar o la tecla Escape, **Then** la
   ventanita se cierra y el foco vuelve a Tito.

---

### User Story 2 - Pregunta libre respondida por IA (Priority: P2)

Si su duda no está en los botones, el visitante la escribe (por ejemplo «¿tienen planes para
estudiantes?» o «¿quién es el entrenador?»). Tito responde en español, en pocas frases, usando solo
la información del gimnasio. Si no sabe algo (por ejemplo, precios), lo dice y sugiere escribir por
WhatsApp. No da consejos médicos ni de dieta. La respuesta indica que fue generada con IA.

**Why this priority**: amplía lo que Tito puede contestar, pero depende de un servicio externo con
cupo; los botones de la historia 1 siguen funcionando aunque la IA no esté disponible.

**Independent Test**: se escriben preguntas sobre servicios, entrenadores y precios; las respuestas
están en español, son breves, no inventan precios y derivan a WhatsApp cuando corresponde.

**Acceptance Scenarios**:

1. **Given** la ventanita abierta, **When** el visitante escribe «¿tienen planes para estudiantes?»,
   **Then** Tito responde en español, en menos de 80 palabras, con información del gimnasio.
2. **Given** una pregunta por precios, **When** Tito responde, **Then** no menciona montos y sugiere
   consultar por WhatsApp.
3. **Given** una pregunta ajena al gimnasio o sobre salud o dieta, **When** Tito responde, **Then**
   explica amablemente que solo ayuda con dudas del gimnasio y no da consejos médicos.
4. **Given** una respuesta de la IA que no cumple las reglas (otro idioma, muy larga, con precios o
   vacía), **When** llega, **Then** el visitante ve una respuesta segura que lo deriva a WhatsApp.
5. **Given** una pregunta vacía o de más de 300 caracteres, **When** el visitante la envía, **Then**
   el sistema la rechaza con un mensaje claro y no consulta a la IA.

---

### User Story 3 - Cupo diario y costo cero (Priority: P3)

Cada visitante puede hacer hasta 10 preguntas libres por día y todo el sitio hasta 100 por día. Los
botones de preguntas rápidas no cuentan. Cuando se acaba el cupo, o la IA falla o tarda, Tito lo
dice amablemente y ofrece WhatsApp; la portada sigue funcionando.

**Why this priority**: protege la cuota gratuita y evita abusos; sin esta historia el asistente
podría dejar sin IA al personal (borradores y resúmenes de la iteración 002).

**Independent Test**: se hacen 10 preguntas libres desde un mismo visitante y la undécima recibe el
aviso de cupo; con el tope global alcanzado, cualquier visitante recibe el mismo aviso.

**Acceptance Scenarios**:

1. **Given** un visitante con 10 preguntas libres hoy, **When** envía la undécima, **Then** recibe el
   aviso de cupo con el enlace a WhatsApp y no se consulta a la IA.
2. **Given** 100 preguntas libres en el sitio hoy, **When** cualquier visitante pregunta, **Then**
   recibe el aviso de cupo.
3. **Given** que la IA falla o tarda más de 20 segundos, **When** el visitante pregunta, **Then** ve
   un aviso amable con WhatsApp y esa pregunta no cuenta en su cupo.

---

### Edge Cases

- El visitante escribe su DNI, celular o correo en la pregunta: se quitan antes de consultar a la IA
  y no se guardan.
- El visitante abre la portada sin conexión o falla la carga del horario: los botones de horario y
  aforo responden con un aviso y el enlace al horario de la portada.
- El visitante pide «modo captura» (`?captura`) o tiene «menos movimiento»: Tito aparece sin
  animaciones.
- Varias preguntas seguidas mientras la anterior está en camino: el campo se bloquea hasta recibir
  respuesta.
- Al día siguiente (hora de Lima) el cupo vuelve a empezar.
- Abrir y cerrar la ventanita varias veces conserva la conversación mientras la página siga abierta.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: La portada MUST mostrar a Tito, un personaje original del gimnasio, fijo abajo a la
  derecha encima del botón de WhatsApp, en celular, tableta y escritorio.
- **FR-002**: Al activarlo con clic, toque o teclado, MUST abrirse una ventanita de conversación con
  saludo, aviso de privacidad y botones de preguntas rápidas; MUST cerrarse con un botón o Escape.
- **FR-003**: Los botones MUST cubrir al menos: inscripción, horario de hoy, ubicación, aforo actual
  y cómo usar la app; MUST responder sin usar IA.
- **FR-004**: Las respuestas de horario y aforo MUST usar los mismos datos que la portada (horario
  configurado y aforo actual).
- **FR-005**: La respuesta de inscripción MUST indicar que se hace por WhatsApp o en recepción, que no
  hay pagos en línea, y MUST incluir el enlace de WhatsApp con un mensaje ya escrito.
- **FR-006**: El visitante MUST poder escribir una pregunta libre de 1 a 300 caracteres sin iniciar
  sesión.
- **FR-007**: La pregunta libre MUST responderse con IA usando solo la información del gimnasio
  (dirección, contacto, horario, aforo, servicios, entrenadores, inscripción y uso de la app).
- **FR-008**: Las respuestas de la IA MUST estar en español, tener como máximo 80 palabras, ser texto
  plano y no mencionar precios ni montos; si no cumplen, MUST mostrarse una respuesta segura que
  derive a WhatsApp.
- **FR-009**: La IA MUST negarse amablemente a temas ajenos al gimnasio y a consejos médicos o de
  dieta.
- **FR-010**: Antes de consultar a la IA MUST quitarse de la pregunta los números de DNI o celular y
  los correos.
- **FR-011**: El sistema MUST NOT guardar el texto de las preguntas ni de las respuestas.
- **FR-012**: Cada visitante MUST tener un cupo de 10 preguntas libres por día de Lima y el sitio un
  tope de 100; para contarlas solo MUST guardarse una huella anónima del visitante que no permita
  saber quién es.
- **FR-013**: Si la IA falla o tarda más de 20 segundos, la pregunta MUST NOT contar en el cupo y el
  visitante MUST ver un aviso con WhatsApp.
- **FR-014**: Cada respuesta de IA MUST indicar que fue generada con IA.
- **FR-015**: El personaje y la ventanita MUST NOT retrasar la carga de la portada: el contenido
  principal sigue listo en menos de 2 s con 4G.
- **FR-016**: Tito y la ventanita MUST ser accesibles: operables con teclado, anunciados al lector de
  pantalla, objetivos táctiles de al menos 44 px y contraste AA.

### Key Entities

- **Pregunta libre registrada (uso del asistente)**: una fila por pregunta libre enviada a la IA:
  huella anónima del visitante, día de Lima, momento y estado (pendiente, válida o inválida). No
  guarda el texto.
- **Información del gimnasio**: datos que el asistente puede decir: nombre, dirección, WhatsApp,
  TikTok, correo, horario configurado, aforo actual, servicios, entrenadores, proceso de inscripción
  y uso de la app para socios.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: El 100 % de las respuestas de los botones de horario y aforo coincide con lo que
  muestra la portada en ese momento.
- **SC-002**: Un visitante obtiene respuesta a una pregunta rápida en menos de 1 segundo y a una
  pregunta libre en menos de 15 segundos en el 95 % de los casos.
- **SC-003**: En una prueba con 10 preguntas libres de ejemplo, el 100 % de las respuestas está en
  español, tiene 80 palabras o menos y ninguna menciona precios.
- **SC-004**: Con los dos topes diarios al máximo, el asistente de la portada usa como mucho el
  10 % de la cuota gratuita diaria de IA y, sumado al tope de la iteración 002, no la supera.
- **SC-005**: La portada sigue lista en menos de 2 segundos con 4G simulada.
- **SC-006**: La revisión automática de accesibilidad de la portada con la ventanita abierta no
  encuentra fallas.

## Assumptions

- La inscripción y el pago de la membresía se hacen en persona o por WhatsApp; el sistema no vende
  ni cobra (sistema libre, no comercio electrónico).
- Los precios no se publican en el sistema; el asistente no los conoce y deriva a WhatsApp.
- Los servicios y entrenadores que el asistente menciona son los que ya muestra la portada.
- La huella anónima se calcula con datos técnicos de la conexión y la fecha, de forma que no se
  pueda recuperar la identidad ni la dirección del visitante.
- Se reutiliza el tiempo máximo de 20 segundos de la iteración 002; el modelo puede ser uno más
  pequeño y económico que el de los borradores, para caber en la cuota junto con la 002.
