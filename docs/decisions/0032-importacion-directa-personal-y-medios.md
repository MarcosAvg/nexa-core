# 0032 — Importación directa de personal y medios

---

## Contexto

La importación XLSX existente crea tiquets individuales a partir de la plantilla de solicitudes.
La operación necesita cargar personal directamente desde la hoja `Altas` y cargar inventario de
medios desde una plantilla simple de dos columnas, sin pasar por tiquets, sin actualizar
registros existentes y manteniendo validaciones, alcance, conflictos y auditoría.

---

## Alternativas

1. Importar solo como tiquets: obliga a atender cada alta y no cubre la carga de inventario de
   medios sin tiquet.
2. Importación directa para personal y medios (elegida): reutiliza validaciones y servicios de
   alta existentes, con capacidad de gestión y conflictos bloqueantes por fila.
3. Plantilla propia para personal: duplicaría columnas y validaciones de la hoja `Altas`; se
   reutiliza esa hoja agregando el teléfono opcional. Para medios se usa una plantilla propia
   de dos columnas (`Tipo`, `Folio`).
4. Permitir actualizar personas o medios existentes: mezcla altas con modificaciones y hace
   ambiguo el resultado; los conflictos bloquean la fila y solo se crean registros nuevos.
5. Folio único global frente a único por tipo: el modelo y la operación ya distinguen folios por
   tipo de medio; la unicidad se valida por `(media_type_id, lower(identifier))` y solo aplica
   cuando el tipo exige identificador o se captura uno.
6. Reporte de conflictos independiente: se reutiliza el libro XLSX `Resumen`/`Detalle` de la
   Fase 2 para los tres flujos de importación.

---

## Decisión

- La importación directa de personal requiere `personnel.manage`, reutiliza el catálogo,
  `parseImportWorkbook`, el análisis de creación y `createPersonnel`; agrega `Teléfono` a la
  hoja `Altas`, convierte personas candidatas en error `person_already_exists`, marca duplicados
  del archivo como `duplicate_in_file` y errores de catálogo/acceso como errores de fila. Cada
  persona válida se crea con sus accesos en su propia transacción y auditoría; no crea tiquets
  ni actualiza personas existentes.
- El análisis de personal usa el catálogo global para clasificar valores fuera de alcance como
  `out_of_scope`; la validación compartida aplica el alcance real del actor. El reporte omite
  las filas fuera de alcance.
- La importación de medios requiere `media.manage`; su plantilla tiene la hoja `Medios`
  (`Tipo`, `Folio`) y una hoja oculta `Catálogos` con tipos activos del alcance. Solo resuelve
  tipos activos dentro del alcance, exige folio cuando el tipo lo requiere, detecta duplicados
  en archivo y existentes por tipo, y crea medios `available` con `createMedia`. No asigna,
  modifica ni cambia estados de medios existentes.
- Ambos flujos validan `.xlsx`, tamaño máximo 2 MiB y 500 filas, reutilizan los límites de
  importación, procesan cada fila por separado y ofrecen descarga de plantilla, vista previa,
  confirmación y reporte XLSX de conflictos. La web añade botones `Importar personal` e
  `Importar medios` solo con las capacidades correspondientes y modales de tres pasos.
- No hay tablas, columnas, migraciones ni dependencias nuevas.

---

## Consecuencias

- Los conflictos bloquean solo su fila; las filas listas se crean y las ya creadas se reportan
  como conflicto al reimportar, sin duplicar registros.
- Las importaciones directas no crean tiquets; la importación XLSX de tiquets conserva su flujo
  existente.
- Los reportes de conflictos de personal y medios no crean ni modifican registros y usan el
  formato común de `Resumen` y `Detalle`.
- Las limitaciones de catálogo y alcance se reflejan en la vista previa sin revelar tipos o
  personas fuera de alcance.

---

## Forma de revertir

Retirar rutas, servicios, plantillas, botones y pruebas de importación directa, y restaurar la
hoja `Altas` sin la columna `Teléfono` en un commit nuevo. No hay tablas ni datos de esquema que
restaurar; los registros ya creados permanecen como datos normales de personal o medios.

---

[Volver al índice de ADR](README.md)
