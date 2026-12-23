# Feature Specification: TitanCoach como app instalable

**Feature Branch**: `004-app-instalable`

**Created**: 2026-12-23

**Status**: Draft

**Input**: User description: "¿Lo puedes empaquetar y poder usarlo como app?" Opción elegida por el dueño: app instalable desde la web, gratis, para Android, iPhone y PC.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Instalar y abrir TitanCoach como app (Priority: P1)

Un socio, o alguien del personal, instala TitanCoach desde el navegador. Queda en su pantalla de
inicio con el logo del gimnasio y el nombre «TitanCoach», y se abre a pantalla completa, sin la
barra del navegador, con la misma cuenta y los mismos datos.

**Why this priority**: es el pedido del dueño; sin esto no hay app.

**Independent Test**: el navegador reconoce el sitio como instalable y la app abre en su inicio.

**Acceptance Scenarios**:

1. **Given** la app abierta en un navegador compatible, **When** se instala, **Then** aparece con el logo y el nombre «TitanCoach».
2. **Given** la app instalada y con sesión, **When** se abre, **Then** muestra el inicio del rol de esa persona.
3. **Given** la app instalada y sin sesión, **When** se abre, **Then** muestra Ingresar.

---

### User Story 2 - Botón «Instalar app» (Priority: P2)

Quien no sabe instalar desde el menú del navegador ve un botón «Instalar app» en Ingresar y al
final de las pantallas internas. En iPhone, donde el navegador no permite instalar con un botón,
este muestra los pasos.

**Why this priority**: la mayoría de socios no conoce la opción del menú del navegador.

**Independent Test**: el botón abre la instalación donde se puede, muestra los pasos en iPhone y no aparece si ya es app.

**Acceptance Scenarios**:

1. **Given** un navegador que permite instalar, **When** toca «Instalar app», **Then** se abre la confirmación del navegador.
2. **Given** un iPhone, **When** toca «Instalar app», **Then** lee los pasos para agregarla a la pantalla de inicio.
3. **Given** la app ya abierta como app, o un navegador que no puede instalar, **Then** el botón no aparece.

---

### User Story 3 - Aviso claro sin internet (Priority: P3)

Si se abre la app sin internet, se ve un aviso propio en español con un botón para reintentar, en
vez del error del navegador.

**Why this priority**: una app instalada se abre también donde no hay señal.

**Independent Test**: cortar la red, abrir la app, ver el aviso; volver la red, reintentar y entrar.

**Acceptance Scenarios**:

1. **Given** la app usada antes y sin internet, **When** se abre, **Then** aparece «Sin conexión» y «Reintentar».
2. **Given** ese aviso y con internet de nuevo, **When** toca «Reintentar», **Then** la app abre normal.

### Edge Cases

- La persona rechaza la instalación: el botón se oculta hasta que el navegador la vuelva a ofrecer.
- Se publica una versión nueva: la app la usa al volver a abrirse, sin reinstalar.
- Celular compartido: tras Salir no queda ningún dato personal guardado por la app para usar sin conexión.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El sistema MUST poder instalarse desde el navegador en Android, iPhone y PC.
- **FR-002**: La app instalada MUST mostrar el nombre «TitanCoach» y el logo del gimnasio, sin recortarlo.
- **FR-003**: La app MUST abrir a pantalla completa en el inicio del rol, o en Ingresar si no hay sesión.
- **FR-004**: MUST haber un botón «Instalar app» en Ingresar y en las pantallas internas cuando se pueda instalar.
- **FR-005**: En iPhone y iPad el botón MUST mostrar los pasos para agregarla a la pantalla de inicio.
- **FR-006**: El botón MUST NOT aparecer si ya se usa como app ni si el navegador no puede instalar.
- **FR-007**: Sin internet MUST aparecer un aviso en español con la opción de reintentar.
- **FR-008**: La app MUST NOT guardar para uso sin conexión respuestas de la API ni datos personales.
- **FR-009**: Una versión nueva MUST llegar sin que la persona reinstale.
- **FR-010**: Todo lo nuevo MUST cumplir contraste AA, controles ≥ 44 px y uso con teclado.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: El navegador no informa ningún error que impida instalar.
- **SC-002**: Una persona instala la app en 3 toques o menos desde Ingresar en Android.
- **SC-003**: Sin internet, el 100 % de las aperturas muestra el aviso propio.
- **SC-004**: Cero respuestas de la API en el almacenamiento sin conexión.
- **SC-005**: La portada sigue lista en menos de 2 s con 4G.

## Assumptions

- Se necesita internet para el aforo, las entradas y las rutinas; no hay modo sin conexión.
- En iPhone la app instalada puede pedir ingresar otra vez la primera vez.
- Fuera de alcance: APK, Google Play, App Store y notificaciones.
