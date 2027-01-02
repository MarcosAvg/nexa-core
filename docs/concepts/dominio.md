# Dominio

Vocabulario de Nexa. No contiene reglas: las reglas aprobadas viven en
[negocio](negocio.md). El vocabulario de código y base de datos es en inglés; los textos de
interfaz y documentación, en español es-MX.

---

## Términos

| Término                            | Significado                                                                                                                                                                                |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Cuenta / usuario**               | Identidad local que inicia sesión en la plataforma y actúa en auditoría.                                                                                                                   |
| **Cuenta eliminada**               | Cuenta con historial que se conserva como registro histórico sin acceso ni vínculo operativo; el correo queda libre.                                                                       |
| **Actor**                          | Cuenta que ejecuta una acción.                                                                                                                                                             |
| **Capacidad**                      | Permiso atómico sobre una vista o acción del catálogo fijo que define la aplicación.                                                                                                       |
| **Rol**                            | Subconjunto configurable de capacidades asignado a cuentas. No incluye alcance.                                                                                                            |
| **Alcance**                        | Configuración por usuario que delimita qué edificios o unidades organizacionales puede gestionar.                                                                                          |
| **Edificio**                       | Raíz de la estructura física; contiene sus propios pisos y accesos especiales.                                                                                                             |
| **Piso**                           | Ubicación de acceso que pertenece obligatoriamente a un edificio.                                                                                                                          |
| **Acceso especial**                | Ubicación opcional que pertenece a un edificio (estacionamiento, puerta especial, etc.).                                                                                                   |
| **Unidad organizacional**          | Nodo de la estructura organizacional del personal (por ejemplo dependencia, dirección, secretaría), separado del árbol físico.                                                             |
| **Dependencia**                    | Nombre usual de una unidad organizacional en algunas instancias; los nombres son configurables.                                                                                            |
| **Persona / personal**             | Registro del inventario de personal operativo, con o sin cuenta vinculada.                                                                                                                 |
| **Directorio de contactos**        | Subconjunto de personas del inventario agregadas para consulta de contacto; no es un registro de personal ni duplica datos.                                                                |
| **Número de empleado**             | Identificador opcional de una persona.                                                                                                                                                     |
| **Horario**                        | Jornada con días laborables preestablecidos en un catálogo y hora de entrada y salida de una persona.                                                                                      |
| **Estado administrativo**          | Activo, bloqueado o baja de una persona; lo cambian acciones del servidor.                                                                                                                 |
| **Situación de acceso**            | Situación derivada de una persona: sin acceso, parcial o completo.                                                                                                                         |
| **En proceso**                     | Indicador derivado de tener un tiquet abierto o un medio asignado sin entregar.                                                                                                            |
| **Medio de acceso**                | Soporte inventariable que habilita accesos (tarjeta RFID, credencial, QR u otro).                                                                                                          |
| **Tipo de medio**                  | Catálogo configurable y agnóstico a proveedores que clasifica los medios de acceso.                                                                                                        |
| **Folio / identificador**          | Identificador opcional y único por tipo de medio cuando existe.                                                                                                                            |
| **Acceso autorizado**              | Piso o acceso especial incluido en el perfil de una persona, independiente del medio.                                                                                                      |
| **Acceso efectivo**                | Ubicación autorizada habilitada por un medio activo entregado del tipo correspondiente.                                                                                                    |
| **Tipo de medio requerido**        | Tipo de medio que sirve a un piso autorizado de la persona y del cual necesita un medio listo.                                                                                             |
| **Asignación**                     | Vínculo activo o histórico entre un medio y una persona.                                                                                                                                   |
| **Entrega**                        | Paso de un medio asignado a entregado, respaldado por una responsiva firmada.                                                                                                              |
| **Devolución**                     | Retiro de un medio asignado que lo regresa a disponible y lo desasigna de la persona.                                                                                                      |
| **Baja**                           | Retiro de un medio por daño, pérdida u otra causa; reversible mediante reactivación.                                                                                                       |
| **Responsiva**                     | Documento firmado que acredita la entrega de un medio a una persona; generado o adjuntado como PDF.                                                                                        |
| **Documento firmado**              | Registro inmutable de una responsiva con su PDF en volumen privado y metadatos de integridad.                                                                                              |
| **Tiquet / solicitud**             | Caso individual para pedir o atender un cambio sobre una persona o un medio.                                                                                                               |
| **Motivo / tipo de tiquet**        | Intención inmutable del tiquet: alta, modificación, baja, bloqueo, asignación de medio, reporte de falla o reposición.                                                                     |
| **Acción de inventario**           | Operación concreta que modifica inventario y genera evento; puede ejecutarse directo o al resolver un tiquet.                                                                              |
| **Resultado**                      | Decisión de cierre de un tiquet (por ejemplo reparado, sin cambio o reposición).                                                                                                           |
| **Comentario / respuesta**         | Nota agregada al tiquet por el solicitante o quien lo atiende.                                                                                                                             |
| **Evento**                         | Hecho ocurrido sobre una entidad, base de la bitácora y de la auditoría.                                                                                                                   |
| **Bitácora / auditoría**           | Historial inmutable de eventos, de solo agregar, con actor y contexto.                                                                                                                     |
| **Notificación**                   | Aviso interno dirigido a una cuenta sobre un evento relevante, con leído/no leído.                                                                                                         |
| **Acceso provisional**             | Módulo de registro de ingresos sin medio de acceso y de pases temporales.                                                                                                                  |
| **Medio de referencia**            | Tipo de medio configurado en un edificio cuyo estado determina la situación del acceso provisional y los pases permitidos.                                                                 |
| **Registro de acceso provisional** | Constancia de un ingreso sin medio, con ubicación completa (edificio y piso), motivo, persona del inventario o externa, y snapshot del estado del medio de referencia al momento.          |
| **Persona externa**                | Persona sin expediente en el inventario de personal cuyos datos se capturan en el registro de acceso provisional y se eligen una unidad organizacional y ubicación de ingreso del alcance. |
| **Motivo de acceso provisional**   | Catálogo configurable que explica por qué una persona ingresó sin su medio.                                                                                                                |
| **Pase temporal**                  | Autorización de un solo QR, única por persona y tipo de medio, que al escanearse genera un registro de acceso provisional.                                                                 |
| **Plantilla de correo**            | Texto configurable de asunto y cuerpo con marcadores para preparar el correo (`mailto:`) de responsivas y pases temporales.                                                                |
| **Importación directa**            | Carga masiva de un archivo XLSX que crea personal o medios con las validaciones de alta, sin pasar por tiquets.                                                                            |
| **Conteo de uso**                  | Cruce de un archivo XLSX de folios y conteos con los medios de un tipo configurado y su asignación activa dentro del alcance; se calcula al momento sin persistir archivo ni historial.    |

---

## Principios de diseño del dominio

- La identidad (cuenta) y la persona operativa son conceptos separados; su vínculo es opcional.
- Un rol agrupa capacidades; el alcance se configura por usuario y no por rol.
- El vocabulario del núcleo es genérico y los conceptos visibles son catálogos configurables por
  instancia.
- La estructura física es edificio → pisos y accesos especiales; los accesos autorizados
  viven en el perfil de la persona agrupados por tipo de medio. La estructura organizacional
  es independiente y la adscripción es obligatoria para el personal.
- Los estados cambian mediante acciones del servidor, con bitácora de eventos en la misma
  transacción; la situación de acceso y el indicador de proceso son derivados y no se
  almacenan.
- Todo dato de negocio pertenece a un alcance autorizado.
- Las responsivas viven en un volumen privado; la base guarda rutas y
  metadatos.

---

[Volver al índice de documentación](../README.md)
