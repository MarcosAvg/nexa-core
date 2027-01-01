# 0021 — Plantilla de solicitante sin decisiones de inventario

---

## Contexto

La plantilla XLSX la usan cuentas con `tickets.create` para pedir cambios. Algunas columnas
pedían decisiones que corresponden a quien atiende: folio del medio de reemplazo y destino del
medio anterior en Reposiciones, y destino de medios en Bajas. Además, las solicitudes de
reposición son por daño o pérdida, sin que el solicitante elija el reemplazo.

---

## Decisión

- **Reposiciones** queda con persona, tipo de medio, folio del medio anterior, motivo
  (`Daño`/`Pérdida`) y observaciones. El tiquet guarda `oldMediaId` y `reason`; el medio de
  reemplazo y el destino del anterior se eligen al resolver.
- **Bajas** queda con persona y observaciones; el tiquet no exige destino de medios en la
  solicitud y quien atiende elige `return`/`retire` al resolver.
- Los contratos de tiquet aceptan `replacement` con `oldMediaId` y `reason` (y opcionalmente
  reemplazo/destino para compatibilidad con el flujo existente) y `termination` con
  `mediaAction` opcional. Al resolver se siguen exigiendo las decisiones de inventario.
- La importación valida que el medio anterior exista, esté asignado a la persona y esté en
  alcance; ya no valida reemplazo/destino porque no se solicitan.

---

## Consecuencias

- Los tiquets de reposición creados por importación no traen reemplazo ni destino
  preseleccionados en la pantalla de resolución.
- La plantilla conserva el catálogo de motivos y elimina el de destinos.

---

## Forma de revertir

Volver las columnas de reemplazo/destino y el catálogo de destinos a la plantilla, exigir
`mediaAction` en bajas y validar reemplazo/destino al crear el tiquet. No hay cambios de base
de datos que revertir.

---

[Volver al índice de ADR](README.md)
