# 0010 — Edificios, pisos y perfil de accesos por tipo de medio

---

## Contexto

El árbol genérico de ubicaciones convirtió cualquier nodo en un posible destino de permisos
y obligó a mantener ámbitos por tipo de medio separados del perfil. La operación real se
organiza por edificios que contienen pisos y accesos especiales; el acceso pertenece al
perfil de la persona y el medio es una credencial.

---

## Decisión

- La estructura física se normaliza en `buildings`, `floors` y `special_accesses`. Pisos y
  accesos especiales pertenecen a un edificio.
- `personnel` referencia edificio y piso base mediante una FK compuesta que garantiza
  pertenencia.
- El perfil guarda `person_floor_access` (persona, piso y tipo de medio) y
  `person_special_access` (persona y acceso especial).
- `media_types` define edificios aplicables, si habilita pisos y si requiere programación,
  responsiva o identificador.
- Los medios no tienen permisos. `media_assignments` conserva persona, programación y
  entrega; la responsiva sigue en documentos firmados inmutables.
- Los tipos requeridos se derivan de los tipos de medio que sirven a los pisos autorizados.
  La situación es completa si todos tienen un medio listo, parcial si algunos, y sin acceso
  si ninguno. Los accesos especiales son opcionales y no crean tipos requeridos. Los tipos
  requeridos se derivan de los pisos autorizados, no de todos los tipos del edificio.
- El alcance de gestión por ubicación se simplifica a edificios.

---

## Consecuencias

- Cambiar o reasignar un medio no pierde accesos del perfil.
- La programación y la entrega no se heredan entre asignaciones.
- La situación no depende de todos los tipos configurados en el edificio, sino de las
  ubicaciones autorizadas de la persona.
- Se eliminan el árbol genérico, los tipos de nodo, los permisos por medio y las copias de
  permisos por asignación.

---

## Forma de revertir

La migración `0014` transforma los datos del árbol anterior a edificios, pisos, accesos
especiales, perfil y edificios aplicables por tipo. Revertir requiere una migración nueva que
reconstruya el árbol anterior y los ámbitos; el historial de auditoría conserva los cambios.

---

[Volver al índice de ADR](README.md)
