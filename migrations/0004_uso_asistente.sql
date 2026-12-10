-- 003-asistente-portada: preguntas libres de visitantes para el cupo diario (data-model.md).
-- Solo una huella anónima (SHA-256 de IP + día + secreto); no guarda la pregunta ni la respuesta.
CREATE TABLE uso_asistente (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	huella TEXT NOT NULL,
	dia TEXT NOT NULL,
	en TEXT NOT NULL,
	estado TEXT NOT NULL CHECK (estado IN ('pendiente', 'valido', 'invalido'))
);

CREATE INDEX uso_asistente_dia ON uso_asistente (dia, huella);
