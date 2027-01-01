# 0007 — Tiquets como caso único con acciones de inventario

---

## Contexto

Los tiquets de alta, modificación, baja, bloqueo, reporte de falla y reposición cambian
inventario. Un reporte de falla puede derivar en reposición; crear un tiquet desde otro duplica
estados, responsables y auditoría. Además, algunos roles pueden cambiar inventario directo y
otros requieren tiquet.

---

## Alternativas

1. Tiquets derivados o enlazados como jerarquía: refleja el flujo actual, pero duplica
   seguimiento y acopla cierres.
2. Un tiquet por cada tipo de operación sin acciones comunes: obliga a repetir la lógica de
   inventario entre tiquets y cambios directos.
3. Un caso único con motivo inmutable, estados, acciones de inventario y resultado dentro del
   mismo tiquet, sin vínculos (elegida).

---

## Decisión

- Cada tiquet es individual (persona o medio), con motivo inmutable: alta, modificación, baja,
  bloqueo, reporte de falla o reposición.
- Las operaciones de inventario son acciones reutilizables que pueden ejecutarse directo o al
  resolver un tiquet; el resultado se guarda en el tiquet. Una falla puede resolverse con una
  reposición dentro del mismo tiquet.
- No hay tiquets derivados ni vínculos entre tiquets; si surge otra gestión, se crea otro.
- Cambio directo o vía tiquet depende de las capacidades del rol. Quien atiende resuelve si
  tiene capacidad y alcance; sin aprobación en cadena.
- Estados: abierto, en atención, pausado, resuelto, rechazado y cancelado; los tres últimos son
  terminales y no hay reapertura.

---

## Consecuencias

- La lógica de inventario se concentra en servicios de acciones reutilizables por cambios
  directos y por resolución de tiquets.
- Los reportes pueden distinguir motivos de resultados sin tablas de relaciones.
- Revertir hacia tiquets derivados requeriría agregar relaciones y reglas de coordinación de
  estados.

---

[Volver al índice de ADR](README.md)
