# 0023 — Acceso provisional

---

## Contexto

La operación de recepción necesita registrar a las personas que ingresan sin su medio de
acceso y, cuando aplica, emitir un pase temporal con QR interno que sustituya al medio. En la
aplicación anterior el medio de referencia era único para toda la instalación (por ejemplo
KONE) y el registro dependía de la lectura de un QR interno o de un QR externo de otra
plataforma. En Nexa Core los medios ya declaran a qué edificios aplican y la autorización vive
en el servidor con alcance por usuario.

---

## Alternativas

- Mantener un medio global configurable: no permite que edificios distintos usen medios de
  referencia distintos y obliga a tocar configuración de toda la instancia.
- Marcar tipos de medio como "de referencia" con una bandera global: si un tipo aplica a
  varios edificios no se puede decidir por edificio.
- Guardar la configuración en ajustes JSON edificio→medio: sin integridad referencial ni
  validación contra alcance y fuera del modelo de catálogos.
- Relación explícita edificio–medios de referencia sobre `media_type_buildings`: respeta las
  reglas existentes de aplicabilidad por edificio y permite más de un medio por edificio.

---

## Decisión

- Se crea `building_reference_media_types` con FK compuesta a `media_type_buildings`; solo se
  pueden elegir tipos que ya apliquen al edificio. La configuración se administra al editar el
  edificio con `structure.manage`.
- El módulo se llama **Acceso provisional**. Los registros viven en
  `provisional_access_entries`, los motivos en catálogo `provisional_access_reasons` y los
  pases temporales en `temporary_access_passes`.
- El estado al registrar es un snapshot histórico calculado en el servidor a partir de las
  asignaciones activas de la persona para los medios de referencia del edificio:
  `pending_delivery` > `in_process` > `delivered` > `blocked` > `without_media`.
- El pase temporal es único por persona y tipo de medio, con token opaco aleatorio sin datos
  personales. Se genera con `provisional_access.manage`, se escanea con
  `provisional_access.register` y se revoca manualmente o automáticamente al asignar o
  reemplazar un medio del mismo tipo, o al bloquear o dar de baja a la persona.
- El registro por escaneo aplica un enfriamiento de 60 s por persona, exige que la persona esté
  activa y que el tipo del pase sea medio de referencia del edificio. La persona siempre se
  vincula a `personnel`.
- Métricas y exportación XLSX (Evidencia, Reincidencia, Detalle) se calculan en servidor con
  el mismo alcance y filtros del listado. El QR externo de otras plataformas queda fuera de
  alcance.

---

## Consecuencias

- Un edificio sin medios de referencia no permite registrar accesos provisionales.
- Cambiar los medios de referencia de un edificio no altera registros históricos; el snapshot
  guardado permanece.
- Actualizar los edificios de un tipo de medio conserva las filas que siguen existiendo y solo
  elimina las referencias de edificios retirados.
- Los pases se revocan dentro de las transacciones de inventario y personal, con evento de
  auditoría.

---

## Forma de revertir

Una migración nueva puede retirar las tablas y capacidades del módulo; las entidades
existentes no tenían columnas previas que restaurar. El historial de auditoría conserva los
eventos emitidos.

---

[Volver al índice de ADR](README.md)
