# Arquitectura de TitanCoach: modelo C4

| Nivel | Diagrama | Qué muestra |
|-------|----------|-------------|
| 1 | `c4-1-contexto` | Las cinco personas que usan TitanCoach y los sistemas externos (Turnstile, Workers AI, Google Maps, WhatsApp). |
| 2 | `c4-2-contenedores` | Portada, aplicación web, API, tarea programada, D1 y R2, en un solo Worker de Cloudflare. |
| 3 | `c4-3-componentes-api` | Por dentro de la API: middleware (cabeceras, sesión, roles, validación), 8 módulos de rutas, caché del aforo y cliente de IA. |

- `workspace.dsl`: el modelo en Structurizr DSL (se puede abrir en https://structurizr.com/dsl).
- `generar.mjs`: dibuja los SVG con la notación C4 (tipo entre corchetes; relaciones con verbo y tecnología).
- `captura.mjs`: los pasa a PNG a doble resolución.

```powershell
node docs/arquitectura/c4/generar.mjs; node docs/arquitectura/c4/captura.mjs
```

Se usan en el informe (Figuras 1a, 1b y 1c) y en la diapositiva 7 (nivel 2).
