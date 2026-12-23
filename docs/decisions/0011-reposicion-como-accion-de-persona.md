# 0011 — Reposición como acción de persona

## Contexto

La reposición se iniciaba desde las vistas de medios y se modelaba como un tiquete con destino
medio. En el flujo operativo la reposición sustituye un medio activo de una persona por otro
disponible del mismo tipo; el medio anterior puede volver a inventario o darse de baja
definitiva. La acción pertenece a la persona, no al inventario de medios.

## Alternativas

1. Mantener la reposición como acción de cada medio y tiquete con destino medio: conserva el
   modelo anterior, pero separa la operación del contexto de la persona.
2. Hacer la reposición siempre directa desde la persona: simplifica el flujo, pero impide que
   cuentas sin gestión de medios la soliciten mediante tiquete.
3. Acción de persona con cambio directo o tiquete según capacidad (elegida): usa
   `media.manage` para ejecutar el cambio directo y `tickets.create` para solicitar un tiquete
   con destino persona. El medio anterior queda disponible o en baja definitiva.

## Decisión

- Reponer existe únicamente en las acciones de la persona.
- Con capacidad `media.manage` y alcance sobre la persona y los medios se ejecuta un cambio
  directo. Sin esa capacidad, pero con `tickets.create`, se crea un tiquete de reposición con
  destino persona.
- La acción valida que el medio anterior esté asignado a la persona, el nuevo esté disponible y
  ambos sean del mismo tipo; cierra la asignación anterior con destino `returned` o `retired`,
  actualiza el estado del medio anterior y asigna el nuevo a la persona.
- El servicio de reposición es compartido por el cambio directo y la resolución del tiquete.
  Los tiquetes antiguos con destino medio conservan compatibilidad al resolverse.
- La acción registra movimiento de inventario, auditoría y notificación en la misma
  transacción.

## Consecuencias

- No requiere migración de tablas: el tiquete ya permite destino persona o medio.
- Las pantallas de medios dejan de ofrecer Reponer; el detalle de personal concentra la acción.
- Revertir implicaría volver a exponer la acción en medios y cambiar de nuevo el destino de
  creación de los tiquetes de reposición.
