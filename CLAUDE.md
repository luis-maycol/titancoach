# TitanCoach

Sistema libre (no comercio electrónico) para TITÁN GYM FITNESS (Satipo): aforo en vivo,
entradas y salidas por DNI, rutinas del entrenador y progreso del socio. Proyecto
**independiente** de la web TitanGym (Laravel): no comparten código, base de datos ni despliegue.

- Despliegue: 100 % Cloudflare (Worker `titancoach`, D1 `titancoach-db`, R2 `titancoach-media`,
  Turnstile, Cron) en `coach.titangymfit.online`. Usar el CLI `cf`.
- Flujo: Spec Kit. Constitución en `.specify/memory/constitution.md`; especificación, plan y
  tareas en `specs/001-titancoach-mvp/`. Comandos en `.claude/skills/speckit-*`.
- Estado y siguiente paso: leer primero `docs/ESTADO.md`.
- Evidencias para el informe: `docs/evidencias/registro-mcp.md` (anotar cada uso de MCP/extensión).
- Diseño: carbón `#24282A`, cobre `#C48F46`, Arapey / Lora / Open Sans, logo del gimnasio;
  la marca va solo como texto, sin íconos al lado. Interfaz en español, móvil primero.
- Pedir confirmación antes de cualquier acción en Cloudflare que cueste dinero o borre algo.
