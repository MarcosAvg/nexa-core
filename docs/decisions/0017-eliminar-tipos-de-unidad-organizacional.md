# 0017 — Eliminar los tipos de unidad organizacional

---

## Contexto

El catálogo `organizational_unit_types` solo etiquetaba unidades: se mostraba en la tabla y
se exigía al crear o editar, pero ninguna regla de personal, alcance, medios, tiquets,
notificaciones o responsivas lo consultaba. La jerarquía sí se usa para el alcance por
subárbol, por lo que se conserva.

---

## Alternativas

1. Mantener el catálogo como metadato opcional: conserva una pantalla y un campo sin efecto
   en las reglas.
2. Eliminarlo por completo, conservando la jerarquía (elegida): menos datos, API y
   formularios que mantener.

---

## Decisión

- Se eliminan la tabla `organizational_unit_types` y la columna
  `organizational_units.unit_type_id` en `0025_drop_organizational_unit_types.sql`.
- Se retiran las rutas `/api/organizational-unit-types`, su panel en Estructura y el campo
  obligatorio del formulario de unidades.
- `parent_id`, la validación de ciclos, el alcance por subárbol y la regla de crear o mover
  unidades dentro del alcance quedan sin cambios.

---

## Consecuencias

- Las unidades organizacionales solo tienen nombre, estado y jerarquía opcional.
- La etiqueta histórica de los eventos de auditoría de tipos permanece, pero ya no hay API
  para consultarla.
- Los tipos existentes se eliminan con la migración; no hay forma de recuperarlos salvo
  restaurar un respaldo.

---

## Forma de revertir

Crear una migración nueva que recree `organizational_unit_types`, agregue
`organizational_units.unit_type_id`, y restaurar la API, el panel y el campo del formulario.

---

[Volver al índice de ADR](README.md)
