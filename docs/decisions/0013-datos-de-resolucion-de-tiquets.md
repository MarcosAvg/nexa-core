# 0013 — Datos de resolución y responsable del tiquet

---

## Contexto

Los tiquets se crean desde acciones de personal y medios, pero al resolver solo se guardaba
un resultado corto en `resolution_outcome`. No había un lugar estructurado para la persona
creada, el medio reemplazado, una nota de resolución o el responsable que tomó el tiquet.
Además, al resolver un alta no se podían revisar y corregir los datos solicitados.

---

## Decisión

- Agregar `attending_by` a `tickets` para registrar la cuenta que inicia/atiende el tiquet.
  Una vez tomado, solo esa cuenta puede pausar, reanudar, rechazar o resolver; el solicitante
  conserva la cancelación. Los tiquets abiertos pueden rechazarse por cualquier cuenta con
  capacidad de atención.
- Agregar `resolution_data` (`jsonb`) para guardar el resultado estructurado de la resolución:
  persona creada, cambios aplicados, accesos autorizados, medios anteriores/nuevos, acción
  sobre medios y nota de resolución.
- Al resolver un alta, el formulario reutiliza los campos de personal precargados con
  `request_data`; los datos finales se validan con `personnelCreateSchema` y se usan para crear
  la persona. El resultado guarda el `personId` creado.
- La resolución de los demás tipos guarda sus datos propios y, si se captura, la nota.
- Los formularios de resolución invalidan las consultas de tiquets, personal, medios y
  responsivas para reflejar el cambio.

---

## Alternativas y consecuencias

Se descartó reconstruir todo el resultado desde la auditoría porque algunas decisiones y
notas no tienen un lugar natural en los eventos y obligarían a consultas complejas para el
detalle. La contrapartida es duplicar una referencia mínima que también queda en auditoría;
la auditoría sigue siendo la fuente de trazabilidad.

---

## Forma de revertir

Retirar las columnas con una migración nueva y volver a leer el resultado solo de
`resolution_outcome` y la auditoría. Los tiquets existentes conservan su historial.

---

[Volver al índice de ADR](README.md)
