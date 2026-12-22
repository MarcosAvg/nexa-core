# Dominio

Vocabulario de Nexa. No contiene reglas: las reglas aprobadas viven en
[negocio](negocio.md). El vocabulario de código y base de datos es en inglés; los textos de
interfaz y documentación, en español es-MX.

## Términos

| Término                      | Significado                                                                                                                    |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| **Cuenta / usuario**         | Identidad local que inicia sesión en la plataforma y actúa en auditoría.                                                       |
| **Actor**                    | Cuenta que ejecuta una acción.                                                                                                 |
| **Capacidad**                | Permiso atómico sobre una vista o acción del catálogo fijo que define la aplicación.                                           |
| **Rol**                      | Subconjunto configurable de capacidades asignado a cuentas. No incluye alcance.                                                |
| **Alcance**                  | Configuración por usuario que delimita qué edificios o unidades organizacionales puede gestionar.                              |
| **Edificio**                 | Raíz de la estructura física; contiene sus propios pisos y accesos especiales.                                                 |
| **Piso**                     | Ubicación de acceso que pertenece obligatoriamente a un edificio.                                                              |
| **Acceso especial**          | Ubicación opcional que pertenece a un edificio (estacionamiento, puerta especial, etc.).                                       |
| **Unidad organizacional**    | Nodo de la estructura organizacional del personal (por ejemplo dependencia, dirección, secretaría), separado del árbol físico. |
| **Dependencia**              | Nombre usual de una unidad organizacional en algunas instancias; el tipo y su etiqueta son configurables.                      |
| **Persona / personal**       | Registro del inventario de personal operativo, con o sin cuenta vinculada.                                                     |
| **Número de empleado**       | Identificador opcional de una persona.                                                                                         |
| **Horario**                  | Estructura de días seleccionados con hora de entrada y salida de una persona.                                                  |
| **Estado administrativo**    | Activo, bloqueado o baja de una persona; lo cambian acciones del servidor.                                                     |
| **Situación de acceso**      | Situación derivada de una persona: sin acceso, parcial o completo.                                                             |
| **En proceso**               | Indicador derivado de tener un tiquete abierto o un medio asignado sin entregar.                                               |
| **Medio de acceso**          | Soporte inventariable que habilita accesos (tarjeta RFID, credencial, QR u otro).                                              |
| **Tipo de medio**            | Catálogo configurable y agnóstico a proveedores que clasifica los medios de acceso.                                            |
| **Folio / identificador**    | Identificador opcional y único de un medio cuando existe.                                                                      |
| **Acceso autorizado**        | Piso o acceso especial incluido en el perfil de una persona, independiente del medio.                                          |
| **Acceso efectivo**          | Ubicación autorizada habilitada por un medio activo entregado del tipo correspondiente.                                        |
| **Tipo de medio requerido**  | Tipo de medio que sirve a un piso autorizado de la persona y del cual necesita un medio listo.                                 |
| **Asignación**               | Vínculo activo o histórico entre un medio y una persona.                                                                       |
| **Entrega**                  | Paso de un medio asignado a entregado, respaldado por una responsiva firmada.                                                  |
| **Devolución**               | Retiro de un medio asignado que lo regresa a disponible y lo desasigna de la persona.                                          |
| **Baja definitiva**          | Retiro terminal de un medio por daño, pérdida u otra causa.                                                                    |
| **Responsiva**               | Documento firmado que acredita la entrega de un medio a una persona; generado o adjuntado como PDF.                            |
| **Documento firmado**        | Registro inmutable de una responsiva con su PDF en volumen privado y metadatos de integridad.                                  |
| **Tiquete / solicitud**      | Caso individual para pedir o atender un cambio sobre una persona o un medio.                                                   |
| **Motivo / tipo de tiquete** | Intención inmutable del tiquete: alta, modificación, baja, bloqueo, reporte de falla o reposición.                             |
| **Acción de inventario**     | Operación concreta que modifica inventario y genera evento; puede ejecutarse directo o al resolver un tiquete.                 |
| **Resultado**                | Decisión de cierre de un tiquete (por ejemplo reparado, sin cambio o reposición).                                              |
| **Comentario / respuesta**   | Nota agregada al tiquete por el solicitante o quien lo atiende.                                                                |
| **Adjunto**                  | Archivo asociado a un tiquete, guardado en el volumen privado.                                                                 |
| **Evento**                   | Hecho ocurrido sobre una entidad, base de la bitácora y de la auditoría.                                                       |
| **Bitácora / auditoría**     | Historial inmutable de eventos, de solo agregar, con actor y contexto.                                                         |
| **Notificación**             | Aviso interno dirigido a una cuenta sobre un evento relevante, con leído/no leído.                                             |
| **Acceso temporal (QR)**     | Autorización acotada en el tiempo; fuera de alcance por ahora.                                                                 |
| **Registro sin tarjeta**     | Registro de ingreso sin medio físico; fuera de alcance por ahora.                                                              |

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
- Los archivos (responsivas y adjuntos) viven en un volumen privado; la base guarda rutas y
  metadatos.
