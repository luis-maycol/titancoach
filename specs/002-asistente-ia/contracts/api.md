# Contrato HTTP: Asistente de IA (002)

Prefijo `/api/ia`. Los permisos usan los códigos de siempre: 401 `sin_sesion` y 403 `rol`. Todas las rutas piden sesión (cookie) y cambian la contraseña inicial antes,
igual que el resto de la API. Errores con el formato existente `{ error: { codigo, mensaje } }`.
Cabeceras: `Cache-Control: no-store`.

## GET /api/ia/cupo — FR-015

Roles: entrenador, admin.

`200`
```json
{
  "rutina":  { "usados": 2, "cupo": 10, "quedan": 8 },
  "resumen": { "usados": 0, "cupo": 3,  "quedan": 3 }
}
```
`resumen` solo aparece para admin. `quedan` ya descuenta el tope global si este es menor.

## POST /api/ia/rutina — FR-001…FR-005, FR-010, FR-011, FR-014, FR-016

Roles: entrenador, admin.

Cuerpo (`pedidoBorrador`):
```json
{ "objetivo": "ganar_masa", "dias": [1, 3, 5], "nivel": "principiante", "nota": "sin saltos" }
```

`200`: borrador listo para el editor (forma del esquema `rutina`, sin guardar):
```json
{
  "borrador": {
    "nombre": "Masa · principiante · 3 días",
    "objetivo": "ganar_masa",
    "dias": [
      { "dia": 1, "ejercicios": [{ "ejercicioId": 3, "series": 3, "repeticiones": "10-12", "descansoS": 90 }] }
    ]
  },
  "quedan": 7
}
```

| Código | `error.codigo` | Cuándo | ¿Cuenta en el cupo? |
|---|---|---|---|
| 400 | `datos_invalidos` | el cuerpo no cumple `pedidoBorrador` | No |
| 401 | `sin_sesion` | sin sesión | No |
| 403 | `rol` | rol recepción o socio | No |
| 422 | `ia_respuesta_invalida` | la IA respondió algo que no pasa la validación | **Sí** |
| 429 | `cupo_agotado` | sin cupo personal o global hoy | No (no llama a la IA) |
| 503 | `ia_no_disponible` | la IA dio error o pasó de 20 s | No |

## POST /api/ia/resumen — FR-006…FR-009, FR-014, FR-016

Roles: admin. Sin cuerpo.

`200` con IA:
```json
{ "texto": "Entre el 1 y el 7 de diciembre…", "desde": "2026-12-01", "hasta": "2026-12-08",
  "generadoConIa": true, "cifras": { "asistencias": 312, "asistenciasAnterior": 290, "horaPunta": { "dia": 2, "hora": "19:00" } },
  "quedan": 2 }
```

`200` sin visitas (no llama a la IA, no cuenta): `{ "texto": "No hubo ingresos en estos 7 días.", "generadoConIa": false, … }`.

Errores: 401 `sin_sesion`, 403 `rol`, 422 `ia_respuesta_invalida` (cuenta), 429 `cupo_agotado`,
503 `ia_no_disponible`.
