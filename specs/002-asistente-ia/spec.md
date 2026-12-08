# Feature Specification: Asistente de IA (borrador de rutina y resumen semanal)

**Feature Branch**: `002-asistente-ia`

**Created**: 2026-12-08

**Status**: Draft

**Input**: User description: "Asistente de IA para TitanCoach (Workers AI de Cloudflare, sin salir de Cloudflare). Dos funciones: (1) Borrador de rutina para el entrenador/administrador [...] (2) Resumen semanal de afluencia para el administrador en Reportes [...] Privacidad: nunca se envía a la IA DNI, nombre, peso ni datos de salud de socios [...] Límites: cupo diario por usuario (p. ej. 10 borradores y 3 resúmenes) [...] No incluye chat para el socio ni consejos médicos o de dieta."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Borrador de rutina con IA (Priority: P1)

El entrenador (o el administrador) abre el editor de Rutinas y pulsa «Generar con IA». Elige el
objetivo (bajar de peso, ganar masa muscular, tonificar, fuerza o salud), los días de la semana en
que el socio entrenará, el nivel (principiante, intermedio o avanzado) y, si quiere, una nota corta
(por ejemplo «sin saltos, molestia en la rodilla»). En pocos segundos el editor se llena con una
rutina propuesta: un nombre, los ejercicios de cada día elegidos **solo del catálogo del gimnasio**,
con sus series, repeticiones y descanso. Nada se guarda todavía: el entrenador revisa, cambia lo que
quiera y la guarda o la asigna como cualquier otra rutina.

**Why this priority**: es el uso que más tiempo ahorra (cada socio nuevo necesita una rutina) y el
de menor riesgo, porque una persona siempre revisa antes de que la rutina llegue a un socio.

**Independent Test**: con solo esta historia, un entrenador puede generar un borrador, verlo en el
editor, ajustarlo y guardarlo; se comprueba que todos los ejercicios existen en el catálogo y que
los valores respetan las mismas reglas que una rutina hecha a mano.

**Acceptance Scenarios**:

1. **Given** un entrenador con sesión iniciada en Rutinas, **When** pide un borrador con objetivo
   «ganar masa», días lunes, miércoles y viernes y nivel «principiante», **Then** el editor muestra
   una rutina con ejercicios en esos tres días y en ningún otro, y la rutina no aparece en «Tus
   rutinas» hasta que él la guarda.
2. **Given** un borrador cargado en el editor, **When** el entrenador quita un ejercicio, cambia las
   series y pulsa Guardar, **Then** se guarda la versión editada, no la original de la IA.
3. **Given** que la IA responde con un ejercicio que no está en el catálogo o con valores fuera de
   rango, **When** llega la respuesta, **Then** no se carga nada en el editor y se muestra un
   mensaje amable para intentar de nuevo; el intento cuenta en el cupo.
4. **Given** un editor con cambios sin guardar, **When** el entrenador pide un borrador, **Then** el
   sistema le avisa que el borrador reemplazará lo que tiene y solo continúa si lo confirma.
5. **Given** un usuario con rol recepción o socio, **When** intenta pedir un borrador, **Then** el
   sistema lo rechaza por falta de permiso.

---

### User Story 2 - Resumen semanal de afluencia (Priority: P2)

El administrador, en Reportes, pulsa «Resumen con IA». Recibe un texto breve en español (no más de
unas 120 palabras) que cuenta cómo fue la afluencia de los últimos 7 días: cuántas asistencias hubo,
la hora y el día más llenos, los días más flojos y cómo se compara con la semana anterior, y cierra
con una o dos sugerencias prácticas (por ejemplo, reforzar la recepción los martes a las 7 p. m. o
promover el horario del sábado). El texto indica de qué fechas habla y que fue generado por IA.

**Why this priority**: ayuda al dueño a entender los números sin leer tablas, pero no bloquea el
trabajo diario; los reportes ya existen y siguen funcionando sin él.

**Independent Test**: con datos de visitas de una semana, el administrador pide el resumen y se
comprueba que las cifras que menciona coinciden con las del reporte de 7 días.

**Acceptance Scenarios**:

1. **Given** una semana con visitas registradas, **When** el administrador pide el resumen, **Then**
   ve un texto en español con el periodo, el total de asistencias igual al del reporte de 7 días,
   la hora punta y una o dos sugerencias.
2. **Given** una semana sin ninguna visita, **When** el administrador pide el resumen, **Then** el
   sistema responde sin llamar a la IA con un mensaje fijo («No hubo ingresos en estos 7 días») y
   no gasta cupo.
3. **Given** un usuario entrenador, recepción o socio, **When** intenta pedir el resumen, **Then** el
   sistema lo rechaza por falta de permiso.

---

### User Story 3 - Cupo diario y uso visible (Priority: P3)

Cada persona tiene un cupo diario de pedidos a la IA (10 borradores de rutina y 3 resúmenes por día
en hora de Lima). Junto a cada botón se ve cuántos pedidos le quedan hoy. Al agotarse, el botón se
desactiva con el mensaje «Llegaste al límite de hoy; vuelve mañana», y el resto del sistema sigue
funcionando igual.

**Why this priority**: protege el costo cero del sistema; sin él, un uso intenso podría salir de la
cuota gratuita, pero las historias 1 y 2 ya entregan valor por sí solas.

**Independent Test**: se piden 10 borradores seguidos y el undécimo se rechaza con el mensaje de
límite; al día siguiente el contador vuelve a 10.

**Acceptance Scenarios**:

1. **Given** un entrenador con 10 borradores usados hoy, **When** pide otro, **Then** el sistema lo
   rechaza con el mensaje de límite y no llama a la IA.
2. **Given** un entrenador que agotó su cupo ayer, **When** entra hoy, **Then** ve de nuevo 10
   borradores disponibles.
3. **Given** dos entrenadores, **When** uno agota su cupo, **Then** el otro conserva el suyo.

---

### Edge Cases

- **La IA no responde o tarda demasiado** (más de 20 s): se muestra «El asistente no está disponible
  ahora; inténtalo en unos minutos» y el editor queda como estaba. Un fallo del servicio de IA no
  descuenta cupo.
- **La nota contiene datos personales** (un DNI, un nombre propio, un número de celular): la
  interfaz advierte que no se escriban; antes de enviarla, el sistema elimina los números de 8 o
  9 dígitos. La nota tiene como máximo 200 caracteres.
- **La nota intenta cambiar las instrucciones** («ignora lo anterior…»): no tiene efecto práctico,
  porque toda respuesta se valida contra el catálogo y las reglas de la rutina antes de mostrarse.
- **El catálogo tiene pocos ejercicios para una zona**: el borrador puede repetir zonas en días
  distintos; nunca inventa ejercicios.
- **Menos de 7 días de datos** (el gimnasio empezó a usar el sistema hace poco): el resumen lo dice
  y no compara con la semana anterior si no hay datos de ella.
- **Pedidos casi simultáneos** de la misma persona al borde del cupo: nunca se aceptan más pedidos
  que el cupo.
- **La respuesta de la IA trae texto en otro idioma o con formato**: el resumen se muestra como texto
  plano; si no está en español, se considera respuesta inválida.

## Requirements *(mandatory)*

### Functional Requirements

**Borrador de rutina**

- **FR-001**: El sistema MUST permitir a los roles entrenador y administrador pedir un borrador de
  rutina indicando objetivo (uno de los 5 del sistema), días de la semana (1 a 6 días), nivel
  (principiante, intermedio, avanzado) y una nota opcional de hasta 200 caracteres.
- **FR-002**: El borrador MUST usar solo ejercicios activos del catálogo del gimnasio y colocar
  ejercicios únicamente en los días elegidos.
- **FR-003**: Toda respuesta de la IA MUST validarse con las mismas reglas que una rutina guardada a
  mano (nombre, series 1–10, repeticiones «12», «8-10» o «30 s», descanso 15–300 s, máximo 20
  ejercicios por día); si no las cumple, no se muestra nada y se informa con un mensaje amable.
- **FR-004**: El borrador MUST cargarse en el editor de Rutinas sin guardarse; solo se guarda cuando
  la persona pulsa Guardar, con el flujo de guardado y asignación que ya existe.
- **FR-005**: Si el editor tiene cambios sin guardar, el sistema MUST pedir confirmación antes de
  reemplazarlos con el borrador.

**Resumen semanal**

- **FR-006**: El sistema MUST permitir solo al administrador pedir un resumen de la afluencia de los
  últimos 7 días.
- **FR-007**: El resumen MUST basarse solo en cifras agregadas del reporte (totales por día y por
  hora, asistencias, hora punta, comparación con los 7 días anteriores) y mencionar el periodo.
- **FR-008**: El resumen MUST estar en español, tener como máximo unas 120 palabras, incluir una o
  dos sugerencias prácticas y mostrarse marcado como «Generado con IA».
- **FR-009**: Si no hubo visitas en el periodo, el sistema MUST responder con un mensaje fijo sin
  consultar a la IA y sin descontar cupo.

**Privacidad y seguridad**

- **FR-010**: El sistema MUST NOT enviar a la IA el DNI, nombre, celular, fecha de nacimiento, peso,
  medidas ni ningún otro dato de un socio o del personal; solo objetivo, días, nivel, nota depurada,
  catálogo de ejercicios o cifras agregadas.
- **FR-011**: El sistema MUST eliminar de la nota cualquier número de 8 o 9 dígitos antes de usarla.
- **FR-012**: Cada pedido MUST verificar la sesión y el rol en el servidor, igual que el resto de la
  API.
- **FR-013**: El asistente MUST NOT dar consejos médicos, de dieta ni de suplementos; las
  instrucciones del asistente lo limitan a ejercicios del catálogo y a la afluencia.

**Cupo y disponibilidad**

- **FR-014**: El sistema MUST limitar los pedidos por persona y por día de Lima: 10 borradores de
  rutina y 3 resúmenes; el pedido que excede el cupo se rechaza sin llamar a la IA.
- **FR-015**: La interfaz MUST mostrar junto a cada botón cuántos pedidos quedan hoy.
- **FR-016**: Un pedido rechazado por respuesta inválida MUST contar en el cupo; un fallo del
  servicio de IA o un tiempo de espera agotado MUST NOT contar.
- **FR-017**: Si la IA no está disponible, el sistema MUST informarlo con un mensaje claro y el resto
  de TitanCoach MUST seguir funcionando con normalidad.
- **FR-018**: El sistema MUST registrar cada pedido (quién, qué función, cuándo y si fue válido) sin
  guardar el texto enviado ni recibido, para contar el cupo y medir el uso.

**Interfaz**

- **FR-019**: Los controles nuevos MUST seguir el diseño existente (carbón y cobre, español, móvil
  primero, controles de al menos 44 px) y mostrar un estado de espera mientras la IA trabaja.

### Key Entities

- **Pedido de borrador**: objetivo, días elegidos, nivel y nota depurada; produce una rutina
  propuesta que vive solo en el editor hasta que se guarda.
- **Resumen semanal**: texto generado a partir de las cifras del reporte de 7 días; se muestra en
  Reportes y no se guarda.
- **Uso de IA**: un registro por pedido con la persona, la función (borrador o resumen), el momento
  y si la respuesta fue válida; sirve para el cupo diario y para medir el uso.
- **Catálogo de ejercicios** (existente): la única fuente de ejercicios que la IA puede proponer.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Un entrenador obtiene un borrador de rutina listo para revisar en menos de 15 segundos
  en 9 de cada 10 pedidos.
- **SC-002**: El 100 % de los borradores que se muestran usan solo ejercicios del catálogo y valores
  dentro de las reglas de una rutina.
- **SC-003**: Al menos 8 de cada 10 borradores pasan la validación al primer intento.
- **SC-004**: Las cifras que menciona el resumen semanal coinciden en el 100 % de los casos con las
  del reporte de 7 días del mismo momento.
- **SC-005**: Ningún pedido a la IA contiene DNI, nombres, celulares ni medidas de socios
  (comprobado con pruebas sobre lo que se envía).
- **SC-006**: El uso del asistente se mantiene dentro de la cuota gratuita del proveedor con el cupo
  diario configurado; nunca se aceptan más pedidos que el cupo.
- **SC-007**: Crear una rutina nueva con el asistente y ajustarla toma menos de la mitad del tiempo
  que armarla desde cero.

## Assumptions

- El asistente usa el servicio de IA de Cloudflare (Workers AI), coherente con el principio «Todo en
  Cloudflare»; activarlo no tiene costo mientras el uso quede en la cuota gratuita, y cualquier paso
  que pueda costar dinero se consulta antes con el dueño.
- El cupo (10 y 3 por día) es un valor inicial ajustable en el código; no se agrega pantalla para
  cambiarlo en esta versión.
- El resumen no se guarda: cada pedido genera uno nuevo y descuenta cupo.
- Los días se eligen por nombre (lunes a domingo); el nivel solo orienta la cantidad de ejercicios,
  series y descanso.
- La nota es texto libre del entrenador; se avisa que no debe incluir datos personales.
- El modelo se instruye en español; si responde en otro idioma, la respuesta se trata como inválida.
- Fuera de alcance: chat para socios, consejos médicos o de dieta, generación de imágenes y
  asignación automática de rutinas sin revisión humana.
