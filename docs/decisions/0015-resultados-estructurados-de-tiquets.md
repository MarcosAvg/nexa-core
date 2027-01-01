# 0015 — Resultados estructurados de tiquets

---

## Contexto

El resultado de resolver un tiquet era texto libre. Repetía información que la acción de
inventario ya conoce, permitía inconsistencias y mostraba códigos o texto sin formato en el
detalle y la línea de tiempo.

---

## Decisión

- El resultado es un código cerrado: `created`, `updated`, `blocked`, `terminated`,
  `repaired`, `no_change` o `replaced`.
- En alta, modificación, bloqueo, baja y reposición el servidor deriva el resultado del tipo y
  rechaza uno distinto. En reporte de falla se elige `repaired`, `no_change` o `replaced`; este
  último exige medio de reemplazo y los otros dos lo rechazan.
- La nota de resolución queda separada, opcional y de texto libre.
- La interfaz muestra etiquetas legibles y solo pide resultado en reporte de falla.
- Una migración normaliza resultados históricos, conserva el valor previo como nota y agrega
  restricciones de valores y coherencia con el tipo. En fallas, “sin cambio” registra la
  acción de inventario `no_change` y no `repair`.

---

## Alternativas y consecuencias

Se descartó un catálogo configurable de resultados: los desenlaces están determinados por las
acciones del dominio y no deben inventarse desde la interfaz. El costo es una lista cerrada
que debe actualizarse cuando se agregue una acción nueva.

---

## Forma de revertir

Retirar la restricción de valores y volver a aceptar texto libre en la API y los formularios.
Los resultados estructurados guardados siguen siendo legibles y no requieren migración de
vuelta.

---

[Volver al índice de ADR](README.md)
