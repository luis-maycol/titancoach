-- TitanCoach: datos iniciales que sirven también en producción.
-- Los usuarios de prueba NO van aquí (esta migración se aplica en producción):
-- están en scripts/semilla-local.sql y solo se cargan en la D1 local.

-- RN06: lunes a viernes 17:00–22:00, sábado 06:00–11:00, domingo cerrado. Aforo 40.
INSERT INTO configuracion (id, aforo_max, horario_json) VALUES (
	1,
	40,
	'{"1":["17:00","22:00"],"2":["17:00","22:00"],"3":["17:00","22:00"],"4":["17:00","22:00"],"5":["17:00","22:00"],"6":["06:00","11:00"],"7":null}'
);

-- Biblioteca inicial: 20 ejercicios por zona (FR-016).
INSERT INTO ejercicio (nombre, zona, descripcion) VALUES
	('Press de banca plano', 'pecho', 'Barra al pecho con control; codos a unos 45 grados del torso.'),
	('Press inclinado con mancuernas', 'pecho', 'Banco a 30 grados; bajar las mancuernas hasta la línea del pecho.'),
	('Aperturas en polea', 'pecho', 'Brazos semiflexionados; juntar las manos al frente apretando el pecho.'),
	('Fondos en paralelas', 'pecho', 'Torso un poco inclinado hacia adelante; bajar hasta 90 grados de codo.'),
	('Jalón al pecho', 'espalda', 'Agarre ancho; llevar la barra a la parte alta del pecho.'),
	('Remo con barra', 'espalda', 'Espalda recta y cadera atrás; llevar la barra al ombligo.'),
	('Remo en polea baja', 'espalda', 'Sentado, pecho alto; tirar hasta tocar el abdomen.'),
	('Peso muerto', 'espalda', 'Barra pegada a las piernas; empujar el piso con los talones.'),
	('Sentadilla con barra', 'pierna', 'Pies al ancho de hombros; bajar hasta que el muslo quede paralelo.'),
	('Prensa de piernas', 'pierna', 'Espalda apoyada; no bloquear las rodillas al subir.'),
	('Zancadas con mancuernas', 'pierna', 'Paso largo; la rodilla de atrás casi toca el piso.'),
	('Curl femoral acostado', 'pierna', 'Llevar los talones hacia los glúteos sin levantar la cadera.'),
	('Press militar con mancuernas', 'hombro', 'Sentado; empujar hacia arriba sin arquear la espalda.'),
	('Elevaciones laterales', 'hombro', 'Codos un poco flexionados; subir hasta la altura de los hombros.'),
	('Curl de bíceps con barra', 'brazos', 'Codos fijos al costado; subir sin balancear el cuerpo.'),
	('Extensión de tríceps en polea', 'brazos', 'Codos pegados; estirar los brazos por completo abajo.'),
	('Plancha abdominal', 'core', 'Cuerpo en línea recta de cabeza a talones; abdomen firme.'),
	('Crunch en máquina', 'core', 'Enrollar el tronco llevando el pecho hacia la cadera.'),
	('Caminadora inclinada', 'cardio', 'Ritmo constante con inclinación; postura erguida.'),
	('Bicicleta estática', 'cardio', 'Resistencia moderada; cadencia constante.');
