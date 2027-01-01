# 0011 — Reposición desde el medio vinculado a persona

---

## Contexto

La reposición sustituye un medio activo de una persona por otro disponible del mismo tipo; el
medio anterior puede volver a inventario o darse de baja definitiva. La acción pertenece al
medio, pero solo tiene sentido cuando ese medio está vinculado a una persona. La reposición
puede ejecutarse como cambio directo o solicitarse mediante tiquet.

---

## Alternativas

1. Mantener la reposición como acción rápida de la persona: oculta que el reemplazo es de un
   medio concreto.
2. Exponerla en todos los medios aunque no estén asignados: permite intentos inválidos sobre
   inventario disponible.
3. Acción rápida del medio, habilitada solo con asignación activa a persona (elegida): usa
   `media.manage` para el cambio directo y `tickets.create` para solicitar un tiquet con
   destino persona. El medio anterior queda disponible o en baja definitiva.

---

## Decisión

- Reponer se muestra en las acciones rápidas del medio únicamente cuando tiene una asignación
  activa a una persona.
- Con capacidad `media.manage` y alcance sobre la persona y los medios se ejecuta un cambio
  directo. Sin esa capacidad, pero con `tickets.create`, se crea un tiquet de reposición con
  destino persona y referencia al medio a reponer.
- La acción valida que el medio anterior esté asignado a la persona, el nuevo esté disponible y
  ambos sean del mismo tipo; cierra la asignación anterior con destino `returned` o `retired`,
  actualiza el estado del medio anterior y asigna el nuevo a la persona.
- El servicio de reposición es compartido por el cambio directo y la resolución del tiquet.
  Los tiquets antiguos con destino medio conservan compatibilidad al resolverse.
- La acción registra movimiento de inventario, auditoría y notificación en la misma
  transacción.

---

## Consecuencias

- No requiere migración de tablas: el tiquet ya permite destino persona o medio.
- Las acciones rápidas de la persona no incluyen Reponer; el detalle del medio y las acciones
  del medio asignado en el detalle de personal concentran la acción.
- Revertir implicaría volver a exponerla como acción de persona y cambiar de nuevo la
  condición de disponibilidad por asignación activa.

---

[Volver al índice de ADR](README.md)
