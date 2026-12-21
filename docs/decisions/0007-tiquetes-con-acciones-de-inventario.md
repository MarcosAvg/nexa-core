# 0007 — Tiquetes como caso único con acciones de inventario

## Contexto

Los tiquetes de alta, modificación, baja, bloqueo, reporte de falla y reposición cambian
inventario. Un reporte de falla puede derivar en reposición; crear un tiquete desde otro duplica
estados, responsables y auditoría. Además, algunos roles pueden cambiar inventario directo y
otros requieren tiquete.

## Alternativas

1. Tiquetes derivados o enlazados como jerarquía: refleja el flujo actual, pero duplica
   seguimiento y acopla cierres.
2. Un tiquete por cada tipo de operación sin acciones comunes: obliga a repetir la lógica de
   inventario entre tiquetes y cambios directos.
3. Un caso único con motivo inmutable, estados, acciones de inventario y resultado dentro del
   mismo tiquete, sin vínculos (elegida).

## Decisión

- Cada tiquete es individual (persona o medio), con motivo inmutable: alta, modificación, baja,
  bloqueo, reporte de falla o reposición.
- Las operaciones de inventario son acciones reutilizables que pueden ejecutarse directo o al
  resolver un tiquete; el resultado se guarda en el tiquete. Una falla puede resolverse con una
  reposición dentro del mismo tiquete.
- No hay tiquetes derivados ni vínculos entre tiquetes; si surge otra gestión, se crea otro.
- Cambio directo o vía tiquete depende de las capacidades del rol. Quien atiende resuelve si
  tiene capacidad y alcance; sin aprobación en cadena.
- Estados: abierto, en atención, pausado, resuelto, rechazado y cancelado; los tres últimos son
  terminales y no hay reapertura.

## Consecuencias

- La lógica de inventario se concentra en servicios de acciones reutilizables por cambios
  directos y por resolución de tiquetes.
- Los reportes pueden distinguir motivos de resultados sin tablas de relaciones.
- Revertir hacia tiquetes derivados requeriría agregar relaciones y reglas de coordinación de
  estados.
