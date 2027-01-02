# Negocio

> **Estado:** reglas y flujos aprobados en la definición de dominio. El esquema SQL, la API de
> servidor y las pantallas de dominio están implementados. Cualquier cambio de regla se
> registra aquí y, si es estructural, en un ADR antes de escribir código.

---

## 1. Propósito

Nexa es una plataforma autoalojable para **gestionar el registro de accesos, el personal
operativo, los medios de acceso, las responsivas, los tiquets de cambio y la auditoría** de
una instancia. Multiusuario, con roles y alcances configurables, PWA instalable y sin
dependencia obligatoria de servicios externos.

Nexa **no** opera ni sincroniza sistemas de control de acceso: es agnóstica a ellos. Lleva el
registro de qué medio tiene qué permisos y quién lo tiene asignado.

---

## 2. Cuentas, roles y alcance

- Las cuentas son locales y se crean **solo por administradores**. No hay registro público,
  invitaciones por correo ni integraciones con otros servicios.
- Al iniciar una instancia sin cuentas se crea la primera cuenta administradora; después el
  alta queda cerrada.
- La **cuenta** (identidad de acceso y actor de auditoría) está separada del **registro de
  personal**; el vínculo entre ambos es opcional (una persona puede no tener cuenta y una
  cuenta no necesita corresponder a una persona del inventario).
- Un **rol** define un subconjunto del catálogo fijo de **capacidades** de la aplicación
  (vistas y acciones). Los roles se pueden crear, modificar, eliminar y asignar a cuentas;
  no se inventan capacidades nuevas desde la interfaz.
- El **alcance** no forma parte del rol: se configura por usuario y delimita qué nodos
  físicos y/o unidades organizacionales puede gestionar. El alcance sobre un nodo cubre su
  subárbol. Si la cuenta tiene edificios y unidades asignados, el recurso debe cumplir ambos
  tipos de alcance.
- La cuenta administradora inicial y cualquier cambio que deje la instancia sin una cuenta con
  capacidad de administrar cuentas y roles están protegidos.
- Las cuentas pueden eliminarse. Si la cuenta no tiene historial se borra físicamente; si
  tiene historial (auditoría, tiquets, responsivas u otros registros que la referencian) se
  conserva como cuenta eliminada, oculta del listado y sin posibilidad de iniciar sesión. En
  ambos casos se revocan sus sesiones, se desvincula del personal y el correo queda libre para
  una cuenta nueva. No se puede eliminar la propia cuenta ni dejar la instancia sin una cuenta
  administradora.

---

## 3. Estructura física y organizacional

### 3.1 Estructura física

- La estructura física son **edificios** que contienen sus propios **pisos** y **accesos
  especiales**. No existe un árbol genérico de áreas para control de acceso.
- Los pisos y accesos especiales pertenecen obligatoriamente a un edificio.
- La ubicación administrativa de una persona es un edificio y un piso de ese mismo edificio.
- Los destinos de acceso son los pisos y accesos especiales; el edificio agrupa y delimita
  ambos.

### 3.2 Estructura organizacional

- La adscripción del personal es una estructura **separada** del árbol físico: unidades
  organizacionales con nombres configurables y jerarquía opcional.
- Cada persona pertenece **obligatoriamente** a una unidad organizacional.
- El área o equipo dentro de la dependencia y el puesto o función son texto libre del registro
  de personal; no son catálogos.

---

## 4. Personal

### 4.1 Datos base

Nombres, apellidos, número de empleado opcional, correo electrónico opcional, teléfono o
extensión opcional, unidad organizacional (dependencia), área o equipo (texto libre),
puesto o función (texto libre),
edificio y piso base dentro de ese edificio, y horario estructurado con días laborables
preestablecidos en un catálogo de horarios y hora de entrada y salida. El horario no es texto
libre.

### 4.2 Estado administrativo

El estado administrativo lo cambian acciones del servidor, por tiquet o por gestión directa
de un administrador desde la vista de la persona:

- **Activo**.
- **Bloqueado**: reversible; conserva el registro y sus medios asignados, pero la persona y
  sus medios activos pasan a estado bloqueado y no otorgan acceso efectivo. Al desbloquear,
  los medios vuelven a su estado anterior (asignado o entregado).
- **Baja**: reversible; al darla se elige si cada medio activo pasa a baja o vuelve a
  disponible. En ambos casos los medios se desasignan de la persona. Al reactivar a la persona
  no se reasignan medios automáticamente.

### 4.3 Situación de acceso (derivada)

No es un estado almacenado. Cada persona tiene **accesos autorizados** en su perfil: pisos y
accesos especiales agrupados por edificio y tipo de medio. Cada tipo solo puede autorizar los
pisos y accesos especiales que tiene configurados.

Los accesos autorizados se capturan junto con los datos base al dar de alta o modificar a una
persona, en la misma operación directa o en el mismo tiquet; se guardan en la misma transacción
y se validan contra el alcance y el tipo de medio. La asignación de medios sigue siendo un flujo
separado.

Los **tipos requeridos** de una persona son los tipos de medio que sirven a sus pisos o
accesos especiales autorizados. No importa cuántos destinos concretos cubra un medio: importa
que exista un medio listo de cada tipo requerido. Un medio está listo cuando su asignación está activa, el medio
está entregado y se cumplen la programación y la responsiva cuando el tipo las requiere.

- **Sin acceso**: no tiene ubicaciones autorizadas o ningún tipo requerido tiene medio listo.
- **Parcial**: tiene medios listos de algunos tipos requeridos, pero no de todos.
- **Completo**: tiene medios listos de todos los tipos requeridos.
- **En proceso**: tiene medios de tipos requeridos, pero todavía no están listos.

El edificio y el piso base son la ubicación administrativa; no se agregan automáticamente al
perfil. Los accesos especiales son opcionales, pero al estar ligados a un tipo de medio sí
crean un tipo requerido.

Una persona activa puede tener situación parcial o sin acceso; el estado administrativo y la
situación de acceso son dimensiones independientes. Un medio bloqueado no cuenta como acceso
efectivo.

**En proceso** es otro indicador calculado (tiene un tiquet abierto o un medio asignado sin
entregar), no un estado. "No activo" no es un estado: es el filtro sobre estado administrativo
distinto de activo.

### 4.4 Directorio de contactos

- El **directorio de contactos** es una lista configurable de personas ya existentes del
  inventario para consulta de contacto; no crea personas ni duplica sus datos.
- Cada contacto muestra nombre, unidad organizacional, ubicación (edificio y piso base),
  teléfono y correo tomados del registro actual de personal. No tiene campo de extensión
  separado ni depende del alcance de cuentas vinculadas.
- Agregar o quitar una persona del directorio requiere `personnel.manage`; consultar, buscar,
  preparar correo y exportar requiere `personnel.view`. El listado, la búsqueda, los correos,
  la exportación y las mutaciones aplican el alcance de personal del actor.
- Agregar y quitar dejan evento de auditoría; no generan notificaciones.

### 4.5 Importación directa de personal

- La importación directa desde la hoja `Altas` requiere `personnel.manage`, crea personas y
  accesos en una transacción por fila y no crea tiquets ni actualiza personas existentes.
- Una persona candidata existente, un duplicado dentro del archivo, un catálogo o acceso
  inválido o una fila fuera de alcance bloquean esa fila; las demás filas válidas continúan.
  La comparación de nombres normaliza mayúsculas, acentos y espacios y tolera una diferencia
  de un carácter por campo; los nombres de una o dos letras exigen igualdad exacta. La
  detección de duplicados en altas busca en todo el personal aunque esté fuera del alcance
  del actor; una coincidencia fuera de alcance bloquea la fila sin mostrar sus datos.

---

## 5. Medios de acceso

- La estructura física es **edificio → pisos y accesos especiales**. Pisos y accesos
  especiales pertenecen obligatoriamente a un edificio. La ubicación administrativa de una
  persona es un edificio y un piso de ese mismo edificio.
- El **tipo de medio** es un catálogo configurable y agnóstico a proveedores o tecnologías.
  Define los edificios donde aplica, qué pisos y accesos especiales de esos edificios cubre,
  si requiere programación, si requiere responsiva y si requiere identificador. No tiene
  permisos propios.
- Un medio tiene identificador/folio y estado. No tiene accesos propios.
- **Acceso efectivo**: las ubicaciones autorizadas de la persona que quedan habilitadas por
  sus medios activos entregados del tipo correspondiente. Un medio bloqueado no otorga acceso.
- **Ciclo de vida**: disponible → asignado → entregado → disponible por devolución o baja.
  La programación y la entrega pertenecen a la asignación. Si el tipo requiere responsiva, la
  entrega exige un documento firmado; si no la requiere, puede marcarse la entrega
  directamente. Si requiere programación, debe registrarse antes de entregar. Un medio
  bloqueado conserva la asignación pero no otorga acceso. Una baja es reversible: un medio
  dado de baja puede reactivarse y volver a disponible conservando su folio e historial. Un
  medio puede devolverse y reasignarse conservando su historial. Solo existe una asignación
  activa por medio. Cada asignación conserva su origen: asignación o reposición.
- La importación XLSX de inventario de medios requiere `media.manage`, usa las columnas Tipo y
  Folio, valida que el tipo esté activo dentro del alcance y que el folio sea único por tipo,
  crea medios disponibles sin asignar y no modifica medios existentes; los conflictos bloquean
  la fila y no se importa.
- Una persona puede tener **varios medios activos** a la vez, incluso de edificios donde no
  radica. Su acceso efectivo es la unión de lo que habilitan sus medios entregados y activos.
  Cambiar o reemplazar un medio no altera los accesos autorizados del perfil.
- La **reposición** es una acción de un medio vinculado a una persona: sustituye ese medio por
  otro disponible del mismo tipo y el anterior queda disponible o en baja. Se
  ejecuta directo con capacidad de gestión de medios o mediante tiquet con destino persona
  cuando solo se puede solicitar.

---

## 6. Responsivas

- Una responsiva es un documento firmado asociado a la entrega de un medio y a la persona.
  Puede ser **generada** en la aplicación (firma dibujada en pantalla → PDF) o **adjuntada**
  como PDF de un documento físico firmado.
- La plantilla de responsiva se compone de párrafos (separados por línea en blanco) con
  marcadores y negritas (`**texto**`). Puede vincularse a un tipo de medio (como máximo una
  plantilla por tipo) para preseleccionarse al entregar medios de ese tipo. También puede
  tener un fondo PNG/JPG de página completa configurable (por ejemplo, con logos
  institucionales).
- Los marcadores de persona, medio, fecha y ajustes de la instancia se llenan
  automáticamente desde el servidor (`{nombre}`, `{numEmpleado}`, `{dependencia}`, `{folio}`,
  `{tipo}`, `{fecha}`, `{organizacion}`, `{ciudad}`, `{monto}`); los valores enviados por el cliente para
  esos marcadores se ignoran. Los demás marcadores se capturan al generar la responsiva.
  La fecha usa la zona horaria configurada en los ajustes de instancia.
- Antes de firmar se puede consultar una **vista previa** del borrador con los datos
  autollenados; la vista previa no guarda archivo ni registro. El PDF definitivo se genera una
  sola vez al firmar y entregar.
- Se guarda como PDF inmutable en el volumen privado; la base conserva metadatos de solo
  agregar: persona, medio, asignación, tipo, plantilla y su versión, snapshot de campos y texto
  legal, ruta del archivo, `file_sha256` calculado en el servidor, fecha y cuenta que la
  registró. No hay edición ni borrado; la corrección es un documento o evento nuevo. Las
  entregas históricas importadas sin archivo se conservan con `kind = 'legacy'`, sin
  descarga ni PDF, y permiten marcar el medio como entregado.
- El texto legal exacto y la versión de plantilla quedan congelados en cada responsiva; cambios
  posteriores de plantilla no alteran lo firmado.
- Los ajustes de instancia (organización, ciudad o lugar, monto de reposición, zona horaria y
  plantillas de correo de pase y responsiva) se administran con las capacidades de catálogos y
  se registran en auditoría. Las plantillas definen asunto y cuerpo con marcadores; los
  marcadores desconocidos se conservan y la fecha se formatea con la zona horaria configurada.
- La entrega del medio (asignado → entregado) depende de que exista la responsiva; si falla el
  guardado del archivo o del registro, el medio no se marca entregado.
- La firma capturada en pantalla no es firma electrónica certificada ni comprueba por sí sola
  la identidad del firmante; se registra separadamente quién opera la entrega (`recorded_by`).
- La descarga requiere sesión y capacidad/alcance sobre el recurso. El envío por correo se
  prepara con `mailto:` en el cliente del usuario usando la plantilla configurable de
  responsiva (asunto y cuerpo con marcadores `{nombre}`, `{tipo}`, `{folio}`, `{empleado}`,
  `{unidad}`, `{fecha}` y `{organizacion}`): descarga el PDF y abre el correo con destinatario,
  asunto y cuerpo; el adjunto se agrega manualmente. Si la persona no tiene correo registrado,
  se captura y guarda antes de abrir el correo. El historial de responsivas muestra tipo de
  medio, folio y fecha; el envío por correo está disponible desde el historial y desde la vista
  previa de una responsiva firmada, incluida la que aparece al firmar.

---

## 7. Tiquets

- "Solicitud" y "tiquet" son el mismo concepto; en interfaz se usa **tiquet**.
- Cada tiquet es **individual**: se refiere a una persona o a un medio, no a varios.
- Tipos (motivo inmutable): alta, modificación, baja, bloqueo, asignación de medio,
  reporte de falla y reposición.
- El **motivo** (lo que se pide) y el **resultado** (lo que se hace) están separados. Al
  atender el tiquet se ejecutan acciones de inventario; un reporte de falla puede resolverse
  como reparado, sin cambio o con una reposición dentro del mismo tiquet, sin crear otro.
  No hay tiquets derivados ni vínculos entre tiquets; si surge una gestión independiente se
  crea un tiquet nuevo.
- Un cambio de inventario puede hacerse **directo** o **vía tiquet** según las capacidades del
  rol del usuario. El tiquet se crea desde la acción original (alta, modificación, bloqueo o
  baja de persona; asignación de medio a persona; reporte de falla o reposición de medio): el
  servidor ejecuta directo si la cuenta tiene la capacidad de gestión y, si solo tiene
  `tickets.create`, registra el tiquet con los mismos datos validados. La asignación directa
  de un medio concreto sigue disponible para `media.manage`; el reporte de falla y la
  solicitud de asignación siempre crean tiquet. No hay creación manual genérica de tiquets; la
  importación XLSX es una carga masiva que crea tiquets individuales con los mismos contratos y
  validaciones que las acciones originales, siempre exige `tickets.create` y nunca ejecuta
  cambios directos de inventario aunque la cuenta gestione módulos. Cada fila se procesa por
  separado: un error no revierte los tiquets ya creados; la plantilla nueva no admite la
  plantilla anterior y no importa medios de inventario. La plantilla de importación permite
  elegir los tipos de medio activos a incluir; las columnas de acceso, los catálogos y los
  desplegables se generan solo para los tipos seleccionados (por defecto todos y al menos uno). La importación directa de personal y
  la importación de inventario de medios son flujos separados que no crean tiquets. En la
  revisión se puede descargar un reporte XLSX de conflictos (hojas Resumen y Detalle) con
  `tickets.create`, sin crear tiquets. Un
  administrador tiene control absoluto del inventario; si cambia inventario que gestiona otro
  usuario, se notifica al gestor.
- Quien atiende el tiquet necesita `tickets.attend`, la capacidad de gestión del módulo
  (`personnel.manage` para personas; `media.manage` para medios) y alcance sobre el recurso,
  incluidas las altas contra los datos y accesos solicitados; no hay cadena de aprobación de varios
  pasos. Al iniciar la atención la cuenta queda como responsable; una vez tomado, solo esa
  cuenta puede pausar, reanudar, rechazar o resolver. Si la cuenta responsable queda inactiva,
  pierde `tickets.attend` o la capacidad del módulo, o queda fuera de alcance sobre el recurso,
  otra cuenta con capacidad de atención y alcance vigente toma el relevo al pausar, reanudar,
  rechazar o resolver y pasa a ser la responsable (`attending_by`). Los tiquets abiertos pueden
  ser rechazados por cualquier cuenta con capacidad de atención. El solicitante puede cancelar
  su propio tiquet activo.
- El **alta y la modificación** de una persona incluyen sus datos base y, opcionalmente, sus
  **accesos autorizados** en la misma operación. Directo o por tiquet, los cambios se aplican
  en una sola transacción. Al resolver una modificación, quien atiende con `tickets.attend` +
  `personnel.manage` y alcance ve el resumen de solo lectura de los datos y accesos solicitados;
  el servidor aplica la solicitud tal cual. Un tiquet de modificación de solo accesos sigue
  siendo válido y se resuelve igual.
- Al resolver un **alta** o una **modificación**, quien tenga además `media.manage` puede
  asignar un medio de cada tipo requerido por los pisos seleccionados (disponible o creándolo
  con folio) en la misma transacción; en modificación solo se ofrecen los tipos requeridos que
  la persona aún no tiene asignados. Si no hay medio disponible o no se asigna, en un alta puede
  quitar los pisos de ese tipo y en ambos casos dejar la nota de resolución correspondiente; si
  quedan pisos sin medio, la resolución registra los tipos de medio faltantes. La asignación
  deja el medio `assigned`; la entrega, programación y responsiva siguen su flujo por separado.
- La **asignación de medio** a una persona activa puede solicitarse con `tickets.create`: se
  registra como tiquet de asignación con el tipo de medio solicitado y solo se permite si la
  persona ya tiene accesos autorizados de ese tipo; sirve para un medio faltante o adicional de
  un tipo con acceso. Si necesita agregar accesos, usa una modificación y asigna el medio al
  resolverla. Quien lo atiende con `tickets.attend` + `media.manage` y alcance sobre la persona
  y el medio elige un medio disponible del tipo solicitado o crea uno nuevo con folio y ejecuta
  la asignación.
- En un **tiquet de reposición**, el medio anterior solicitado es fijo; al resolver, quien
  atiende puede elegir otro medio disponible del mismo tipo y otro destino (`return`/`retire`)
  para el medio anterior si el original ya no sirve. Cambiar el medio anterior solicitado se
  rechaza. La solicitud creada por un solicitante solo indica persona, medio anterior y motivo
  (daño o pérdida); no elige el medio de reemplazo ni el destino del anterior.
- En una **solicitud de baja**, el solicitante indica persona y motivo u observaciones; el
  destino de los medios activos (`return`/`retire`) lo define quien atiende al resolver.
- Asignar directamente un medio concreto, programar, entregar, devolver, retirar o reactivar medios,
  registrar responsivas, catálogos, estructura, cuentas y roles quedan fuera del flujo de
  tiquets y requieren su capacidad específica.
- Estados y transiciones: **abierto** → en atención, rechazado o cancelado; **en atención** ↔
  pausado; en atención o pausado → resuelto, rechazado o cancelado. Resuelto, rechazado y
  cancelado son terminales; si hace falta más trabajo se crea un tiquet nuevo (no hay
  reapertura). Resolver ejecuta la acción de inventario y guarda el resultado estructurado y la
  nota de resolución; en un alta, quien resuelve puede corregir los datos y accesos solicitados
  antes de crear la persona, mientras que una modificación muestra la solicitud en solo lectura
  y solo permite asignar medios y capturar la nota. El resultado es un valor cerrado según el
  tipo: alta `created`
  (“Persona creada”), modificación `updated` (“Información actualizada”), bloqueo `blocked`
  (“Persona bloqueada”), baja `terminated` (“Persona dada de baja”), asignación `assigned`
  (“Medio asignado”), reposición `replaced` (“Medio repuesto”) y reporte de falla `repaired`
  (“Falla reparada”), `no_change` (“Sin cambio”) o `replaced` (“Medio repuesto”). En los tipos
  distintos de falla el servidor deriva el resultado de la acción, pero también aceptan
  `no_change` explícito para cerrar sin aplicar inventario cuando el estado cambió o la
  solicitud quedó obsoleta; en falla se elige y debe ser coherente con el medio de reemplazo.
  La nota de resolución es opcional y de texto libre. Rechazar y cancelar cierran sin cambiar
  el inventario. Pausar y rechazar guardan motivo.
- Al crear una acción que genera tiquet, si ya existe otro tiquet abierto del mismo tipo y
  destino se muestra un aviso con el existente y se permite continuar.
- Al abrir o resolver un tiquet, si el estado actual del recurso ya cambió o el cambio ya se
  aplicó directamente, se muestra un aviso y se permite continuar, resolver sin cambio,
  rechazar o cancelar. No hay cierres automáticos de tiquets.
- El listado y el tablero muestran antigüedad visual de los tiquets activos y métricas básicas
  por estado, tipo y tiempo, calculadas a partir de las fechas y eventos existentes.
- Un tiquet puede llevar comentarios/respuestas; solo participan el solicitante y cuentas que
  puedan atenderlo con su alcance.

---

## 8. Notificaciones

Son notificaciones internas de la aplicación, con leído/no leído y referencia al recurso o
tiquet. Cada cuenta puede eliminar sus propias notificaciones, una por una o todas. No hay
correo.

| Evento                                                       | Destinatario                                              |
| ------------------------------------------------------------ | --------------------------------------------------------- |
| Cambio directo de administrador en personal o medios         | Gestores/operadores con alcance sobre el recurso afectado |
| Cambio de inventario resultante de resolver un tiquet        | Gestores del alcance del recurso, además del solicitante  |
| Responsiva registrada o adjuntada                            | Gestor del alcance del medio/persona                      |
| Tiquet nuevo                                                 | Cuentas con capacidad de atender ese tipo y alcance       |
| Tiquet en atención, pausado, reanudado, resuelto o rechazado | Solicitante                                               |
| Tiquet cancelado por el solicitante                          | Quien lo tenga en atención                                |
| Comentario o respuesta nuevo en tiquet                       | La contraparte (solicitante o quien atiende)              |
| Cambio de rol o alcance de una cuenta                        | Cuenta afectada                                           |

---

## 9. Auditoría

- Es una bitácora de solo agregar y de ámbito amplio: toda modificación o movimiento de
  cuentas, roles y alcances, catálogos, personal, medios, asignaciones, responsivas, tiquets,
  transiciones, notificaciones relevantes y acciones de inventario.
- Cada evento guarda actor (cuenta), entidad, acción, fecha, datos del cambio (antes/después o
  diferencias) y referencia al tiquet o acción si aplica, en la misma transacción que el
  cambio. Sin secretos.
- Se conserva sin caducidad por defecto. Un administrador puede purgar eventos anteriores a
  una fecha o periodo; la purga queda registrada como evento y nunca se borra a sí misma.
- Solo cuentas con la capacidad de consulta de auditoría (roles administrativos) pueden verla.

---

## 10. Acceso provisional

- Un edificio tiene uno o más **medios de referencia**: tipos de medio que ya aplican al
  edificio (`media_type_buildings`) y que administración elige al editarlo con
  `structure.manage`. El personal de recepción no elige el medio.
- Un **registro de acceso provisional** vincula a una persona activa del inventario **o** a
  una persona externa que no forma parte de la plantilla general. La persona externa se captura
  en el propio registro con nombres, apellidos, número de empleado opcional y una unidad
  organizacional del alcance del actor; no crea ni modifica un expediente de personal. Todo
  registro guarda la ubicación completa de ingreso (edificio y piso del edificio), un motivo
  activo del catálogo y, opcionalmente, comentarios. En los registros históricos sin piso se
  conserva el dato vacío. Para una persona del inventario guarda un snapshot del estado del
  medio de referencia al momento del registro: sin medio, en proceso, pendiente de entrega,
  entregado o bloqueado; el snapshot se calcula en el servidor a partir de las asignaciones
  activas del tipo de medio y no se recalcula. Una persona externa no tiene medio de
  inventario y registra el estado **Sin medio**.
- El modal de registro muestra un solo formulario con los datos de la persona (nombres,
  apellidos, # empleado opcional y unidad organizacional) y busca coincidencias en el
  inventario al escribir. Si se elige una coincidencia, el registro queda vinculado, los campos
  de identidad se deshabilitan, se precargan edificio y piso base ajustables y se puede
  desvincular; si no se elige ninguna, se registra directamente como persona externa con los
  datos capturados y la unidad organizacional del alcance. El piso debe pertenecer al edificio
  seleccionado. Corregir un registro permite ajustar la ubicación y, si es externo, sus datos y
  unidad.
- El catálogo de motivos se administra con `catalogs.manage`; los motivos inactivos no se
  aceptan en registros ni pases nuevos. Un motivo en uso no se elimina.
- Un **pase temporal** es único por persona y tipo de medio, con token opaco aleatorio sin
  datos personales, y se genera desde el expediente de la persona con
  `provisional_access.manage`. El medio debe ser de referencia en algún edificio del alcance.
  El pase no caduca por fecha; se revoca manualmente o se elimina automáticamente al asignar o
  reemplazar un medio del mismo tipo a la persona, o al bloquearla o darla de baja.
- Escanear un pase con `provisional_access.register` registra el ingreso con el motivo y medio
  del pase en el edificio y piso elegidos, siempre que el edificio tenga ese medio como
  referencia, el piso pertenezca al edificio, la persona esté activa y no exista un registro de
  esa persona en los últimos 60 segundos. El pase se conserva tras el escaneo hasta su
  revocación. Los pases temporales siguen siendo solo para personas del inventario.
- Listado, métricas y exportación XLSX (Evidencia, Reincidencia y Detalle) requieren
  `provisional_access.view`, respetan los filtros de fecha, edificio, motivo, estado, unidad y
  búsqueda, y aplican el alcance sobre el edificio del registro y la unidad organizacional
  (de la persona del inventario o de la capturada en el registro externo). La exportación de
  detalle incluye edificio y piso. Los registros externos se cuentan de forma individual en las
  métricas al no tener vínculo con el inventario. Corregir o eliminar registros requiere
  `provisional_access.manage`.
- Todo registro, pase, corrección y revocación deja evento de auditoría en la misma
  transacción. El pase se comparte como PNG, enlace o correo preparado con `mailto:` usando la
  plantilla configurable de pase (marcadores `{nombre}`, `{motivo}`, `{medio}`, `{empleado}`,
  `{unidad}`, `{edificio}`, `{fecha}`, `{organizacion}` y `{enlace}`); el mensaje incluye el
  enlace del pase y el QR se adjunta manualmente.
- El escáner también reconoce el QR de verificación de visitas de Mi Oficina
  (`mioficina.nl.gob.mx/web/RegistroVisitas/VerificarVisita/<folio>`): el servidor consulta
  el servicio externo con timeout acotado y el resultado es de solo lectura (aceptada,
  rechazada, no existe o no verificable). No crea registros ni eventos de auditoría y no
  depende de edificios o medios de referencia; exige `provisional_access.register`.

---

## 11. Indicadores, vistas operativas y exportaciones

- El tablero de inicio resume conteos de personal, medios y tiquets calculados por el servidor
  a partir de los datos existentes. Cada bloque exige la capacidad de vista de su módulo y
  aplica el alcance del usuario; no hay cifras almacenadas ni tablas de agregados.
- El tablero compone perfiles según las capacidades reales (no por el nombre del rol):
  operación de tiquets, acceso provisional, gestión de personal y medios, solicitante y
  resumen general. El perfil ordena los bloques y decide cuáles son principales; los bloques
  generales siempre muestran el alcance del usuario (la instancia completa si es global).
- El tablero separa las métricas generales de la actividad de la cuenta: tiquets solicitados
  por la cuenta (`requested=me` en el listado) y tiquets en atención asignados a la cuenta.
  El solicitante ve primero sus tiquets, los conteos de personal y la cobertura de medios; el
  administrador conserva el resumen general y ve su actividad como bloque secundario.
- El resumen de acceso provisional del día exige `provisional_access.view`, aplica alcance y
  calcula la fecha con la zona horaria configurada.
- El tablero incluye el crecimiento de plantilla por rango de fechas y filtro opcional de tipo
  de medio: totales y desglose por unidad, edificio y piso según altas por `created_at` en la
  zona horaria configurada, con exportación XLSX que reproduce los mismos datos y respeta
  alcance y capacidad de personal.
- La vista **Por entregar** agrupa a las personas con medios asignados pendientes de entrega.
  Requiere al menos una de `personnel.view`, `media.view` o `tickets.view` y aplica el alcance;
  programar, registrar responsiva y entregar siguen exigiendo `media.manage`.
- Las exportaciones XLSX de personal, medios y por entregar se generan en el servidor con los
  mismos filtros, capacidad y alcance que sus listados. Personal y medios exportan una fila por
  registro; Por entregar, una fila por medio pendiente. En la exportación de personal se pueden
  elegir los tipos de medio cuyas columnas de acceso y resumen «Medios asignados» se incluyen;
  por defecto se incluyen todos los tipos activos y se requiere al menos uno. La exportación de acceso provisional
  usa sus propias hojas (Evidencia, Reincidencia y Detalle). Personal, directorio y por
  entregar pueden exportarse como libro con una hoja por unidad organizacional o como ZIP con
  un archivo por unidad; acceso provisional ofrece además un ZIP con un libro de tres hojas por
  unidad. Los ZIP solo incluyen unidades con datos y respetan filtros y alcance.
- Los listados de catálogos respetan el orden manual configurado; los folios de medios se
  ordenan en orden natural (por ejemplo `MED-2` antes de `MED-10`); la búsqueda de listados usa
  similitud difusa sobre el texto capturado. Los tipos de medio tienen un color de
  identificación visual sin efecto en permisos ni reglas.
- Los reportes XLSX de conflictos de importación de tiquets, personal y medios usan las hojas
  Resumen y Detalle, respetan capacidades y alcance, y no crean ni modifican registros.
- La migración temporal de datos desde la instancia anterior no es un flujo de negocio
  permanente: se ejecuta con el módulo `legacy_import` descrito en la
  [guía de migración](../start/migracion-legado.md) y se retira al cerrar el corte.

### Conteo de uso de medios

- La configuración vive en los ajustes de instancia: un tipo de medio de referencia (debe estar
  activo para operar) y un umbral de bajo uso entero entre 0 y 10000, con predeterminado 10. Se
  administran con `catalogs.manage` y se auditan como el resto de ajustes; consultarlos requiere
  `catalogs.view`.
- El conteo cruza un archivo XLSX de columnas `Folio` y `Conteo`, con columnas de fecha
  opcionales, contra los medios del tipo configurado que tienen asignación activa, aplicando el
  alcance de personal (edificio y unidad de la persona) y el de medios del actor. El archivo debe
  ser `.xlsx` de hasta 2 MiB y 5000 filas. No persiste archivos, resultados ni historial: la
  vista previa, el ajuste de umbral, los límites opcionales de fecha, la detección de duplicados
  y las exportaciones se calculan al momento.
- Los folios repetidos en el archivo (sin distinguir mayúsculas) suman su conteo y se
  informan como duplicados; los folios desconocidos o fuera de alcance quedan como no
  encontrados sin revelar datos. El nivel de uso
  se clasifica como sin uso (conteo 0), bajo (mayor a 0 y menor al umbral), moderado (mayor o
  igual al umbral y menor a 50) o alto (50 o más); el umbral puede cambiarse en resultados y
  aplica al conteo mostrado y a las exportaciones. Los límites opcionales de fecha excluyen
  filas modificadas después de la fecha de creación/modificación y calculan los días de
  inactividad desde el último registro hasta la fecha de inactividad.
- Requiere `media.view` y `personnel.view`: opciones, plantilla, vista previa, exportación XLSX
  y ZIP exigen ambas capacidades. La exportación XLSX incluye las hojas Resumen, Directorio con
  conteo, Bajo uso y No encontrados, y puede filtrarse por unidad organizacional; el ZIP agrupa
  un libro por unidad con coincidencias y se rechaza si no hay coincidencias. El conteo no crea
  ni modifica personas, medios, asignaciones, tiquets ni eventos de auditoría. En la interfaz, el
  botón **Conteo de uso** de Medios solo se muestra con ambas capacidades de vista.

---

## 12. Fuera de alcance por ahora

- Operación offline: la aplicación requiere conexión; la PWA puede ser instalable.
- Reportes analíticos y exportaciones de módulos distintos de los indicados en la sección 11.
- Delegación para actuar en nombre de otra cuenta.
- Recuperación de contraseña por correo, verificación de correo e invitaciones por correo.

---

[Volver al índice de documentación](../README.md)
