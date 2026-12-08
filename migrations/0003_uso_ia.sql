-- 002-asistente-ia: registro de pedidos a la IA para el cupo diario (data-model.md).
-- No guarda el texto enviado ni recibido (FR-018).
CREATE TABLE uso_ia (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	usuario_id INTEGER NOT NULL REFERENCES usuario(id),
	funcion TEXT NOT NULL CHECK (funcion IN ('rutina', 'resumen')),
	dia TEXT NOT NULL,
	en TEXT NOT NULL,
	estado TEXT NOT NULL CHECK (estado IN ('pendiente', 'valido', 'invalido'))
);

CREATE INDEX uso_ia_dia ON uso_ia (dia, funcion, usuario_id);
