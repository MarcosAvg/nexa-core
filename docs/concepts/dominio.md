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
| **Alcance**                  | Configuración por usuario que delimita qué nodos físicos o unidades organizacionales puede gestionar.                          |
| **Nodo físico / ubicación**  | Unidad del árbol de edificios y áreas (edificio, piso, área, acceso especial, etc.), con tipo configurable.                    |
| **Edificio**                 | Nodo raíz de la estructura física donde se ubican personas, pisos, áreas y accesos.                                            |
| **Piso**                     | Nodo tipo piso dentro de un edificio; puede o no tener control de acceso.                                                      |
| **Área**                     | Nodo físico distinto de un piso, con tipo configurable; puede o no tener control de acceso.                                    |
| **Acceso especial**          | Nodo físico tipo acceso especial (por ejemplo puerta especial o pluma de estacionamiento); opcional para las personas.         |
| **Control de acceso**        | Atributo de un nodo físico que lo hace destino válido de accesos autorizados y ámbitos de tipo de medio.                       |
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
| **Acceso autorizado**        | Nodo físico con control de acceso incluido en el perfil de una persona, independiente del medio.                               |
| **Acceso efectivo**          | Acceso autorizado que queda habilitado por un medio activo entregado cuyo tipo permite ese nodo.                               |
| **Ámbito del tipo de medio** | Nodos físicos con control de acceso donde un tipo de medio puede utilizarse.                                                   |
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
- La estructura física y la organizacional están separadas: los accesos autorizados son
  explícitos por nodo físico en el perfil de la persona y los tipos de medio delimitan dónde
  pueden utilizarse; la adscripción organizacional es obligatoria para el personal.
- Los estados cambian mediante acciones del servidor, con bitácora de eventos en la misma
  transacción; la situación de acceso y el indicador de proceso son derivados y no se
  almacenan.
- Todo dato de negocio pertenece a un alcance autorizado.
- Los archivos (responsivas y adjuntos) viven en un volumen privado; la base guarda rutas y
  metadatos.
