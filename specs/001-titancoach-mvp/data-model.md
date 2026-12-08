# Data Model: TitanCoach (Fase 1)

Base D1 `titancoach-db` (SQLite). Fechas en UTC como texto ISO 8601; la conversión a hora de
Lima se hace en `src/shared/horario.ts`. Claves primarias `INTEGER` autoincrementales.

## Diagrama entidad–relación

```mermaid
erDiagram
  usuario ||--o| socio : "es (rol socio)"
  usuario ||--o{ sesion_web : abre
  socio ||--o{ visita : registra
  usuario ||--o{ visita : "marca (recepción)"
  usuario ||--o{ ejercicio : crea
  usuario ||--o{ rutina : crea
  rutina ||--|{ rutina_ejercicio : contiene
  ejercicio ||--o{ rutina_ejercicio : "se usa en"
  socio ||--o{ asignacion : recibe
  rutina ||--o{ asignacion : "se asigna"
  socio ||--o{ sesion : entrena
  sesion ||--o{ sesion_ejercicio : marca
  socio ||--o{ medicion : tiene
  usuario ||--o{ medicion : registra
```

## Tablas

### usuario
| Campo | Tipo | Reglas |
|---|---|---|
| id | INTEGER PK | |
| dni | TEXT | 8 dígitos; `UNIQUE`; `NULL` si fue anonimizado |
| nombre | TEXT NOT NULL | 3–80 caracteres |
| rol | TEXT NOT NULL | `admin`, `entrenador`, `recepcion`, `socio` (CHECK) |
| clave_hash | TEXT | `pbkdf2$iter$sal$hash`; PIN de 6 dígitos (socio) o contraseña ≥ 8 (personal) |
| debe_cambiar_clave | INTEGER NOT NULL DEFAULT 1 | FR-007 |
| activo | INTEGER NOT NULL DEFAULT 1 | RN03 |
| anonimizado_en | TEXT | FR-008a |
| creado_en | TEXT NOT NULL | |

### socio
| Campo | Tipo | Reglas |
|---|---|---|
| usuario_id | INTEGER PK FK → usuario.id | 1 a 1 |
| celular | TEXT | 9 dígitos que empiezan en 9 |
| fecha_nacimiento | TEXT | fecha; edad 12–90 |
| objetivo | TEXT | `bajar_peso`, `ganar_masa`, `tonificar`, `fuerza`, `salud` |
| entrenador_id | INTEGER FK → usuario.id | opcional |

### visita
| Campo | Tipo | Reglas |
|---|---|---|
| id | INTEGER PK | |
| socio_id | INTEGER NOT NULL FK | |
| entrada | TEXT NOT NULL | |
| salida | TEXT | `NULL` = dentro; `salida > entrada` |
| registrada_por | INTEGER FK → usuario.id | recepción |
| cerrada_por_sistema | INTEGER NOT NULL DEFAULT 0 | FR-014 |

Índices: `UNIQUE (socio_id) WHERE salida IS NULL` (RN02, concurrencia); `(entrada)` para reportes; `(salida) WHERE salida IS NULL` para el aforo.

**Estados**: `dentro` (salida NULL) → `fuera` (salida marcada por recepción) | `cerrada` (por el sistema).

### ejercicio
| Campo | Tipo | Reglas |
|---|---|---|
| id | INTEGER PK | |
| nombre | TEXT NOT NULL UNIQUE | |
| zona | TEXT NOT NULL | `pecho`, `espalda`, `pierna`, `hombro`, `brazos`, `core`, `cardio` |
| descripcion | TEXT | ≤ 500 |
| imagen_clave | TEXT | clave del objeto en R2 |
| creado_por | INTEGER FK | entrenador |

### rutina
| Campo | Tipo | Reglas |
|---|---|---|
| id | INTEGER PK | |
| nombre | TEXT NOT NULL | |
| objetivo | TEXT | mismo dominio que socio.objetivo |
| creado_por | INTEGER FK | entrenador |
| actualizado_en | TEXT NOT NULL | |
| archivada | INTEGER NOT NULL DEFAULT 0 | |

### rutina_ejercicio
| Campo | Tipo | Reglas |
|---|---|---|
| id | INTEGER PK | |
| rutina_id | INTEGER NOT NULL FK ON DELETE CASCADE | |
| dia_semana | INTEGER NOT NULL | 1 = lunes … 7 = domingo |
| orden | INTEGER NOT NULL | 1.. |
| ejercicio_id | INTEGER NOT NULL FK | |
| series | INTEGER NOT NULL | 1–10 |
| repeticiones | TEXT NOT NULL | "12" o "8-10" o "30 s" |
| descanso_s | INTEGER NOT NULL | 15–300 |

Regla: una rutina guardada tiene al menos una fila (FR-018), validado en el servicio.

### asignacion
| Campo | Tipo | Reglas |
|---|---|---|
| id | INTEGER PK | |
| socio_id | INTEGER NOT NULL FK | |
| rutina_id | INTEGER NOT NULL FK | |
| desde | TEXT NOT NULL | |
| activa | INTEGER NOT NULL DEFAULT 1 | `UNIQUE (socio_id) WHERE activa = 1` (RN04) |

### sesion (entrenamiento del día)
| Campo | Tipo | Reglas |
|---|---|---|
| id | INTEGER PK | |
| socio_id | INTEGER NOT NULL FK | |
| fecha | TEXT NOT NULL | fecha local de Lima; `UNIQUE (socio_id, fecha)` |
| rutina_id | INTEGER FK | |

### sesion_ejercicio
| Campo | Tipo | Reglas |
|---|---|---|
| sesion_id | INTEGER FK ON DELETE CASCADE | PK compuesta con `rutina_ejercicio_id` |
| rutina_ejercicio_id | INTEGER | |
| nombre | TEXT NOT NULL | copia del ejercicio ese día (FR-019b) |
| series | INTEGER NOT NULL | copia |
| repeticiones | TEXT NOT NULL | copia |
| hecho_en | TEXT NOT NULL | |

### medicion
| Campo | Tipo | Reglas |
|---|---|---|
| id | INTEGER PK | |
| socio_id | INTEGER NOT NULL FK | |
| fecha | TEXT NOT NULL | fecha local de Lima (YYYY-MM-DD); único por socio y día si origen = socio |
| peso_kg | REAL NOT NULL | 30–250 |
| talla_m | REAL | 1,00–2,30; obligatoria si origen = entrenador |
| cintura_cm, pecho_cm, brazo_cm | REAL | 20–250 |
| grasa_pct | REAL | 3–70 |
| imc | REAL NOT NULL | peso / talla²; si el socio no da talla, se usa la última del entrenador |
| origen | TEXT NOT NULL | `socio` o `entrenador` |
| registrada_por | INTEGER FK | |

Regla: como máximo una medición con origen `socio` por socio y día (FR-022).

### configuracion (fila única)
| Campo | Tipo | Reglas |
|---|---|---|
| id | INTEGER PK CHECK (id = 1) | |
| aforo_max | INTEGER NOT NULL DEFAULT 40 | 5–500 |
| horario_json | TEXT NOT NULL | `{"1":["17:00","22:00"],…,"6":["06:00","11:00"],"7":null}` (RN06) |

### sesion_web
| Campo | Tipo | Reglas |
|---|---|---|
| token_hash | TEXT PK | SHA-256 del token de la cookie |
| usuario_id | INTEGER NOT NULL FK ON DELETE CASCADE | |
| vence | TEXT NOT NULL | 12 h personal, 30 días socio |

### intento_ingreso
| Campo | Tipo | Reglas |
|---|---|---|
| dni_hash | TEXT NOT NULL | SHA-256 del DNI (no se guarda el DNI en claro) |
| en | TEXT NOT NULL | índice `(dni_hash, en)`; se purgan los de más de 1 día en el cron |

## Reglas derivadas (src/shared)

| Regla | Función | Prueba |
|---|---|---|
| RN01 nivel de aforo | `nivelAforo(dentro, max)` → `{ pct, nivel: 'bajo' \| 'moderado' \| 'lleno' }`; bajo < 50, moderado 50–79, lleno ≥ 80 | unit: 19/40, 20/40, 31/40, 32/40, 40/40, 45/40, max 0 |
| RN05 IMC | `imc(peso, talla)` redondeado a 1 decimal; `categoriaImc`: < 18,5 bajo, < 25 normal, < 30 sobrepeso, ≥ 30 obesidad | unit: 77,2/1,72 = 26,1 sobrepeso |
| RN06 horario | `abiertoAhora(fecha, horario)`, `diaLocal(fecha)`, `horaCierre(fecha, horario)` | unit: lunes 21:59 abierto, 22:00 cerrado, domingo cerrado |
| PIN válido | `pinValido(pin, dni)`: 6 dígitos, no trivial, no prefijo del DNI | unit |
