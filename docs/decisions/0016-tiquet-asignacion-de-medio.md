# 0016 — Tiquet de asignación de medio

---

## Contexto

La asignación directa de un medio requiere `media.manage` y elige un medio disponible concreto
o crea uno nuevo con folio. No existía forma de solicitar una asignación para una persona que
no tiene medios o que necesita una tarjeta adicional. La reposición no cubre estos casos porque
exige sustituir un medio existente.

---

## Alternativas

1. Agregar la solicitud de medios al tiquet de alta: mezcla motivos, no cubre personas
   existentes y vuelve ambiguo el alcance del alta.
2. Extender el tiquet de modificación: reutiliza un motivo existente, pero mezcla capacidades
   de personal y medios y complica la atención y el resultado.
3. Nuevo motivo de tiquet `assignment` con destino persona y resultado `assigned` (elegida).

---

## Decisión

- Se agrega el motivo inmutable `assignment` con destino una persona activa, sin restringir
  por tipo de medio: sirve para una persona sin medios o para un medio adicional.
- La solicitud se crea con `tickets.create` indicando el tipo de medio y una descripción
  opcional; no aparta un folio específico.
- Quien atiende necesita `tickets.attend` + `media.manage` y alcance sobre la persona y el
  medio. Puede asignar un medio disponible del tipo solicitado o crear uno nuevo con folio.
- El resultado estructurado es `assigned` (“Medio asignado”). La asignación directa existente
  para `media.manage` se conserva.
- La asignación, la acción de inventario y la auditoría se escriben en la misma transacción
  del tiquet.

---

## Consecuencias

- La migración `0024` amplía las restricciones de tipo y resultado de tiquets.
- La documentación de negocio y permisos deja de excluir por completo la asignación del flujo
  de tiquets: solo la asignación directa queda fuera.
- El catálogo de tipos de medio se expone a quien tiene capacidades de tiquets para solicitar
  y resolver asignaciones.

---

## Forma de revertir

Eliminar el motivo y el resultado de las restricciones, retirar la ruta de solicitud y el
formulario de resolución, y conservar los tiquets existentes solo si se decide migrarlos a
otro motivo antes de quitar las restricciones.

---

[Volver al índice de ADR](README.md)
