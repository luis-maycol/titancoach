-- TitanCoach: esquema inicial (data-model.md). Fechas en UTC, texto ISO 8601.

CREATE TABLE usuario (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	dni TEXT UNIQUE CHECK (dni IS NULL OR (length(dni) = 8 AND dni NOT GLOB '*[^0-9]*')),
	nombre TEXT NOT NULL CHECK (length(nombre) BETWEEN 3 AND 80),
	rol TEXT NOT NULL CHECK (rol IN ('admin', 'entrenador', 'recepcion', 'socio')),
	clave_hash TEXT,
	debe_cambiar_clave INTEGER NOT NULL DEFAULT 1 CHECK (debe_cambiar_clave IN (0, 1)),
	activo INTEGER NOT NULL DEFAULT 1 CHECK (activo IN (0, 1)),
	anonimizado_en TEXT,
	creado_en TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE socio (
	usuario_id INTEGER PRIMARY KEY REFERENCES usuario(id) ON DELETE CASCADE,
	celular TEXT CHECK (celular IS NULL OR (length(celular) = 9 AND celular GLOB '9*' AND celular NOT GLOB '*[^0-9]*')),
	fecha_nacimiento TEXT,
	objetivo TEXT CHECK (objetivo IS NULL OR objetivo IN ('bajar_peso', 'ganar_masa', 'tonificar', 'fuerza', 'salud')),
	entrenador_id INTEGER REFERENCES usuario(id)
);

CREATE TABLE visita (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	socio_id INTEGER NOT NULL REFERENCES usuario(id),
	entrada TEXT NOT NULL,
	salida TEXT CHECK (salida IS NULL OR salida > entrada),
	registrada_por INTEGER REFERENCES usuario(id),
	cerrada_por_sistema INTEGER NOT NULL DEFAULT 0 CHECK (cerrada_por_sistema IN (0, 1))
);
-- RN02: un socio no puede tener dos visitas abiertas (también frena dos entradas simultáneas).
CREATE UNIQUE INDEX ux_visita_abierta ON visita(socio_id) WHERE salida IS NULL;
CREATE INDEX ix_visita_entrada ON visita(entrada);
CREATE INDEX ix_visita_dentro ON visita(salida) WHERE salida IS NULL;

CREATE TABLE ejercicio (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	nombre TEXT NOT NULL UNIQUE,
	zona TEXT NOT NULL CHECK (zona IN ('pecho', 'espalda', 'pierna', 'hombro', 'brazos', 'core', 'cardio')),
	descripcion TEXT CHECK (descripcion IS NULL OR length(descripcion) <= 500),
	imagen_clave TEXT,
	creado_por INTEGER REFERENCES usuario(id)
);

CREATE TABLE rutina (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	nombre TEXT NOT NULL CHECK (length(nombre) BETWEEN 3 AND 80),
	objetivo TEXT CHECK (objetivo IS NULL OR objetivo IN ('bajar_peso', 'ganar_masa', 'tonificar', 'fuerza', 'salud')),
	creado_por INTEGER REFERENCES usuario(id),
	actualizado_en TEXT NOT NULL,
	archivada INTEGER NOT NULL DEFAULT 0 CHECK (archivada IN (0, 1))
);

CREATE TABLE rutina_ejercicio (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	rutina_id INTEGER NOT NULL REFERENCES rutina(id) ON DELETE CASCADE,
	dia_semana INTEGER NOT NULL CHECK (dia_semana BETWEEN 1 AND 7),
	orden INTEGER NOT NULL CHECK (orden >= 1),
	ejercicio_id INTEGER NOT NULL REFERENCES ejercicio(id),
	series INTEGER NOT NULL CHECK (series BETWEEN 1 AND 10),
	repeticiones TEXT NOT NULL CHECK (length(repeticiones) BETWEEN 1 AND 12),
	descanso_s INTEGER NOT NULL CHECK (descanso_s BETWEEN 15 AND 300)
);
CREATE INDEX ix_rutina_ejercicio ON rutina_ejercicio(rutina_id, dia_semana, orden);

CREATE TABLE asignacion (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	socio_id INTEGER NOT NULL REFERENCES usuario(id),
	rutina_id INTEGER NOT NULL REFERENCES rutina(id),
	desde TEXT NOT NULL,
	activa INTEGER NOT NULL DEFAULT 1 CHECK (activa IN (0, 1))
);
-- RN04: una sola rutina activa por socio.
CREATE UNIQUE INDEX ux_asignacion_activa ON asignacion(socio_id) WHERE activa = 1;
CREATE INDEX ix_asignacion_rutina ON asignacion(rutina_id) WHERE activa = 1;

CREATE TABLE sesion (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	socio_id INTEGER NOT NULL REFERENCES usuario(id),
	fecha TEXT NOT NULL,
	rutina_id INTEGER REFERENCES rutina(id),
	UNIQUE (socio_id, fecha)
);

CREATE TABLE sesion_ejercicio (
	sesion_id INTEGER NOT NULL REFERENCES sesion(id) ON DELETE CASCADE,
	rutina_ejercicio_id INTEGER NOT NULL,
	nombre TEXT NOT NULL,
	series INTEGER NOT NULL,
	repeticiones TEXT NOT NULL,
	hecho_en TEXT NOT NULL,
	PRIMARY KEY (sesion_id, rutina_ejercicio_id)
);

CREATE TABLE medicion (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	socio_id INTEGER NOT NULL REFERENCES usuario(id),
	fecha TEXT NOT NULL,
	peso_kg REAL NOT NULL CHECK (peso_kg BETWEEN 30 AND 250),
	talla_m REAL CHECK (talla_m IS NULL OR talla_m BETWEEN 1.0 AND 2.3),
	cintura_cm REAL CHECK (cintura_cm IS NULL OR cintura_cm BETWEEN 20 AND 250),
	pecho_cm REAL CHECK (pecho_cm IS NULL OR pecho_cm BETWEEN 20 AND 250),
	brazo_cm REAL CHECK (brazo_cm IS NULL OR brazo_cm BETWEEN 20 AND 250),
	grasa_pct REAL CHECK (grasa_pct IS NULL OR grasa_pct BETWEEN 3 AND 70),
	imc REAL NOT NULL,
	origen TEXT NOT NULL CHECK (origen IN ('socio', 'entrenador')),
	registrada_por INTEGER REFERENCES usuario(id),
	CHECK (origen = 'socio' OR talla_m IS NOT NULL)
);
CREATE INDEX ix_medicion_socio ON medicion(socio_id, fecha);
-- FR-022: como máximo un peso del socio por día. medicion.fecha es la fecha local de Lima (YYYY-MM-DD).
CREATE UNIQUE INDEX ux_medicion_socio_dia ON medicion(socio_id, fecha) WHERE origen = 'socio';

CREATE TABLE configuracion (
	id INTEGER PRIMARY KEY CHECK (id = 1),
	aforo_max INTEGER NOT NULL DEFAULT 40 CHECK (aforo_max BETWEEN 5 AND 500),
	horario_json TEXT NOT NULL
);

CREATE TABLE sesion_web (
	token_hash TEXT PRIMARY KEY,
	usuario_id INTEGER NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
	vence TEXT NOT NULL
);
CREATE INDEX ix_sesion_web_usuario ON sesion_web(usuario_id);
CREATE INDEX ix_sesion_web_vence ON sesion_web(vence);

CREATE TABLE intento_ingreso (
	dni_hash TEXT NOT NULL,
	en TEXT NOT NULL
);
CREATE INDEX ix_intento_ingreso ON intento_ingreso(dni_hash, en);
