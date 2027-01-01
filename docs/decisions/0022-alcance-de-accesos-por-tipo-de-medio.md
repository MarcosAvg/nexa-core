# 0022 — Alcance de accesos por tipo de medio

---

## Contexto

Un tipo de medio aplicaba a edificios completos, así que al configurar accesos de una persona
la interfaz ofrecía todos los pisos y accesos especiales del edificio. En la operación real
dos tipos pueden convivir en un edificio y conceder destinos distintos; además, los accesos
especiales no estaban separados por tipo de medio.

---

## Alternativas

- Mantener el filtrado solo por persona, sin configurar destinos en el tipo: no impedía
  ofrecer u otorgar destinos que un tipo no debería cubrir.
- Definir plantillas de destinos por tipo y heredarlas: rígido y sin cubrir subconjuntos por
  persona.

---

## Decisión

- `media_type_floors` y `media_type_special_accesses` guardan los destinos concretos que cubre
  cada tipo, siempre dentro de sus edificios aplicables. `has_floors` se retira.
- `person_special_access` suma `media_type_id`, como `person_floor_access`.
- Toda validación de perfil, tiquet e importación exige que el tipo cubra el destino. Las
  pantallas, plantillas, catálogos y exportaciones solo muestran los destinos permitidos.
- Los tipos requeridos incluyen los de pisos y accesos especiales autorizados.

---

## Consecuencias

- Un destino nuevo no pertenece a ningún tipo hasta que se configure.
- Restringir un tipo no modifica accesos ya guardados por sí solo, pero las cargas nuevas los
  rechazan si el destino ya no está permitido.

---

## Forma de revertir

Requiere una migración nueva que retire las tablas de alcance y vuelva a guardar los accesos
especiales sin tipo. El historial de auditoría conserva los cambios.

---

[Volver al índice de ADR](README.md)
