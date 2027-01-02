# Decisiones de arquitectura

Las referencias actuales explican cómo funciona Nexa Core:
[arquitectura](../concepts/arquitectura.md), [datos](../concepts/datos.md) y
[convenciones](../reference/convenciones-codigo.md).

| ADR                                                             | Decisión                                                       |
| --------------------------------------------------------------- | -------------------------------------------------------------- |
| [0001](0001-repositorio-nuevo-stack-selfhosted.md)              | Repositorio nuevo y stack self-hosted                          |
| [0002](0002-sin-migracion-de-datos-inicial.md)                  | Sin migración de datos en la base inicial                      |
| [0003](0003-sql-fuente-de-verdad-autorizacion-servidor.md)      | SQL como fuente de verdad y autorización en servidor           |
| [0004](0004-estructura-monorepo-y-documentacion.md)             | Monorepo pnpm y documentación por tareas                       |
| [0005](0005-rol-capacidades-alcance-por-usuario.md)             | Cuenta separada de personal, roles y alcance                   |
| [0006](0006-estructura-fisica-y-organizacional-configurable.md) | Estructura física y organizacional configurable (reemplazada)  |
| [0007](0007-tiquets-con-acciones-de-inventario.md)              | Tiquets como caso único con acciones de inventario             |
| [0008](0008-responsivas-pdf-inmutable-volumen-privado.md)       | Responsivas como PDF inmutable en volumen privado              |
| [0009](0009-accesos-por-perfil-y-ambito-de-tipo.md)             | Accesos por perfil y ámbito de tipo (reemplazada)              |
| [0010](0010-edificios-pisos-y-perfil-de-accesos.md)             | Edificios, pisos y perfil de accesos por tipo de medio         |
| [0011](0011-reposicion-desde-medio-vinculado.md)                | Reposición desde el medio vinculado a persona                  |
| [0012](0012-acciones-generan-tiquets.md)                        | Las acciones generan tiquets según la capacidad                |
| [0013](0013-datos-de-resolucion-de-tiquets.md)                  | Datos de resolución y responsable del tiquet                   |
| [0014](0014-avisos-de-duplicados-y-estado-desactualizado.md)    | Avisos de duplicados y estado desactualizado                   |
| [0015](0015-resultados-estructurados-de-tiquets.md)             | Resultados estructurados de tiquets                            |
| [0016](0016-tiquet-asignacion-de-medio.md)                      | Tiquet de asignación de medio                                  |
| [0017](0017-eliminar-tipos-de-unidad-organizacional.md)         | Eliminar los tipos de unidad organizacional                    |
| [0018](0018-correcciones-de-flujo-de-tiquets.md)                | Correcciones de flujo de tiquets                               |
| [0019](0019-importacion-de-tiquets-por-xlsx.md)                 | Importación de tiquets por XLSX                                |
| [0020](0020-exportaciones-xlsx-en-servidor.md)                  | Exportaciones XLSX en servidor y filtros multi-valor           |
| [0021](0021-plantilla-solicitante-sin-decisiones-inventario.md) | Plantilla de solicitante sin decisiones de inventario          |
| [0022](0022-alcance-de-accesos-por-tipo-de-medio.md)            | Alcance de accesos por tipo de medio                           |
| [0023](0023-acceso-provisional.md)                              | Acceso provisional, medios de referencia y pases QR            |
| [0024](0024-verificacion-qr-mi-oficina.md)                      | Verificación de QR externo de Mi Oficina                       |
| [0025](0025-correo-con-mailto.md)                               | Envío de responsivas y pases con `mailto:`                     |
| [0026](0026-migracion-datos-legado.md)                          | Migración temporal de datos desde la instancia anterior        |
| [0027](0027-borrado-de-cuentas-con-historial.md)                | Borrado de cuentas con historial mediante marca de eliminación |
| [0028](0028-roles-por-defecto-en-instalacion-limpia.md)         | Roles por defecto en instalaciones limpias                     |
| [0029](0029-directorio-de-contactos.md)                         | Directorio de contactos separado del inventario de personal    |
| [0030](0030-plantillas-correo-configurables.md)                 | Plantillas de correo configurables para pase y responsiva      |
| [0031](0031-exportaciones-por-unidad-y-zip.md)                  | Exportaciones por unidad/ZIP y crecimiento de plantilla        |
| [0032](0032-importacion-directa-personal-y-medios.md)           | Importación directa de personal y medios por XLSX              |
| [0033](0033-conteo-uso-medios.md)                               | Conteo de uso de medios sin persistencia                       |
| [0034](0034-tablero-por-perfil-de-capacidades.md)               | Tablero por perfil de capacidades y actividad de la cuenta     |
| [0035](0035-acceso-provisional-externo-y-ubicacion.md)          | Acceso provisional con persona externa y ubicación completa    |

Un ADR nuevo contiene contexto, alternativas, decisión, consecuencias y forma de revertir; no se
crea para cada cambio de pantalla. Al reemplazar un ADR se agrega una nota en el documento
original y se marca en este índice.

---

[Volver al índice de documentación](../README.md)
