# Negocio

> **Estado:** reglas y flujos aprobados en la definición de dominio. El esquema SQL, la API de
> servidor y las pantallas de dominio están implementados. Cualquier cambio de regla se
> registra aquí y, si es estructural, en un ADR antes de escribir código.

## 1. Propósito

Nexa es una plataforma autoalojable para **gestionar el registro de accesos, el personal
operativo, los medios de acceso, las responsivas, los tiquetes de cambio y la auditoría** de
una instancia. Multiusuario, con roles y alcances configurables, PWA instalable y sin
dependencia obligatoria de servicios externos.

Nexa **no** opera ni sincroniza sistemas de control de acceso: es agnóstica a ellos. Lleva el
registro de qué medio tiene qué permisos y quién lo tiene asignado.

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
  subárbol.
- La cuenta administradora inicial y cualquier cambio que deje la instancia sin una cuenta con
  capacidad de administrar cuentas y roles están protegidos.

## 3. Estructura física y organizacional

### 3.1 Estructura física

- Los edificios y sus áreas forman un árbol de nodos con **tipos configurables** (edificio,
  piso, área, acceso especial, etc.); el nombre visible de cada tipo lo define la instancia.
- Cada tipo de nodo tiene una semántica fija en código para las reglas, por ejemplo `edificio`,
  `piso`, `acceso_especial` u `otra_area`. Los pisos y los accesos especiales cuelgan al mismo
  nivel bajo el edificio, pero son conceptos distintos.
- Cada nodo indica si **tiene control de acceso**. El catálogo de pisos y áreas existe también
  sin control de acceso, porque de ahí se toma la ubicación de las personas. Solo los nodos con
  control de acceso pueden ser destino de un permiso de medio.
- Un edificio puede tener un solo control general en su entrada o controles separados por
  área/piso/acceso especial; el modelo admite ambos casos.

### 3.2 Estructura organizacional

- La adscripción del personal es una estructura **separada** del árbol físico: unidades
  organizacionales con tipos y nombres configurables (por ejemplo dependencia, dirección,
  secretaría, subsecretaría), con jerarquía opcional.
- Cada persona pertenece **obligatoriamente** a una unidad organizacional.
- El área o equipo dentro de la dependencia y el puesto o función son texto libre del registro
  de personal; no son catálogos.

## 4. Personal

### 4.1 Datos base

Nombres, apellidos, número de empleado opcional, unidad organizacional (dependencia), área o
equipo (texto libre), puesto o función (texto libre), edificio y piso base dentro de ese
edificio, y horario estructurado con días seleccionados y hora de entrada y salida. El horario
no es texto libre.

### 4.2 Estado administrativo

El estado administrativo lo cambian acciones del servidor, por tiquete o por gestión directa
de un administrador desde la vista de la persona:

- **Activo**.
- **Bloqueado**: reversible; conserva el registro y sus medios asignados, pero la persona y
  sus medios activos pasan a estado bloqueado y no otorgan acceso efectivo. Al desbloquear,
  los medios vuelven a su estado anterior (asignado o entregado).
- **Baja**: reversible; al darla se elige si cada medio activo pasa a baja definitiva o vuelve a
  disponible. En ambos casos los medios se desasignan de la persona. Al reactivar a la persona
  no se reasignan medios automáticamente.

### 4.3 Situación de acceso (derivada)

No es un estado almacenado. Cada persona tiene **accesos autorizados** a nodos físicos con
control de acceso. Su **acceso efectivo** es la unión de los nodos autorizados que quedan
cubiertos por sus medios activos, entregados y cuyo tipo permite ese nodo.

- **Sin acceso**: no tiene accesos autorizados o ninguno queda cubierto por sus medios.
- **Parcial**: tiene al menos un acceso efectivo, pero le falta cubrir algún acceso autorizado.
- **Completo**: tiene accesos autorizados y todos quedan cubiertos.

El edificio y el piso base de la persona son datos de ubicación administrativa; no definen por
sí mismos los accesos requeridos ni se agregan automáticamente al perfil.

Una persona activa puede tener situación parcial o sin acceso; el estado administrativo y la
situación de acceso son dimensiones independientes. Un medio bloqueado no cuenta como acceso
efectivo.

**En proceso** es otro indicador calculado (tiene un tiquete abierto o un medio asignado sin
entregar), no un estado. "No activo" no es un estado: es el filtro sobre estado administrativo
distinto de activo.

## 5. Medios de acceso

- El **tipo de medio** es un catálogo configurable y agnóstico a proveedores o tecnologías
  (por ejemplo tarjeta RFID, credencial, QR); no hay tipos fijos en código.
- Cada tipo de medio define su **ámbito de ubicaciones**: nodos físicos con control de acceso
  donde ese tipo puede utilizarse. El ámbito es del tipo, no de cada medio.
- Un medio tiene identificador/folio opcional y único cuando existe, estado y notas. El medio
  no tiene permisos de acceso propios: al asignarse y entregarse habilita los accesos
  autorizados de la persona que su tipo permite.
- **Acceso efectivo**: intersección entre los accesos autorizados de la persona y el ámbito de
  los tipos de sus medios activos entregados. Un medio bloqueado no otorga acceso.
- **Ciclo de vida**: disponible → asignado → entregado (cuando existe responsiva firmada) →
  disponible por devolución o baja definitiva; un medio bloqueado conserva la asignación pero
  no otorga acceso. Una baja definitiva es terminal. Un medio puede devolverse y reasignarse
  conservando su historial. Solo existe una asignación activa por medio.
- Una persona puede tener **varios medios activos** a la vez, incluso de edificios donde no
  radica. Su acceso efectivo es la unión de lo que habilitan sus medios entregados y activos.
  Cambiar o reemplazar un medio no altera los accesos autorizados del perfil.

## 6. Responsivas

- Una responsiva es un documento firmado asociado a la entrega de un medio y a la persona.
  Puede ser **generada** en la aplicación (firma dibujada en pantalla → PDF) o **adjuntada**
  como PDF de un documento físico firmado.
- Se guarda como PDF inmutable en el volumen privado; la base conserva metadatos de solo
  agregar: persona, medio, asignación, tipo, plantilla y su versión, snapshot de campos y texto
  legal, ruta del archivo, `file_sha256` calculado en el servidor, fecha y cuenta que la
  registró. No hay edición ni borrado; la corrección es un documento o evento nuevo.
- El texto legal exacto y la versión de plantilla quedan congelados en cada responsiva; cambios
  posteriores de plantilla no alteran lo firmado.
- La entrega del medio (asignado → entregado) depende de que exista la responsiva; si falla el
  guardado del archivo o del registro, el medio no se marca entregado.
- La firma capturada en pantalla no es firma electrónica certificada ni comprueba por sí sola
  la identidad del firmante; se registra separadamente quién opera la entrega (`recorded_by`).
- La descarga requiere sesión y capacidad/alcance sobre el recurso.

## 7. Tiquetes

- "Solicitud" y "tiquete" son el mismo concepto; en interfaz se usa **tiquete**.
- Cada tiquete es **individual**: se refiere a una persona o a un medio, no a varios.
- Tipos (motivo inmutable): alta, modificación, baja, bloqueo, reporte de falla y reposición.
- El **motivo** (lo que se pide) y el **resultado** (lo que se hace) están separados. Al
  atender el tiquete se ejecutan acciones de inventario; un reporte de falla puede resolverse
  como reparado, sin cambio o con una reposición dentro del mismo tiquete, sin crear otro.
  No hay tiquetes derivados ni vínculos entre tiquetes; si surge una gestión independiente se
  crea un tiquete nuevo.
- Un cambio de inventario puede hacerse **directo** o **vía tiquete** según las capacidades del
  rol del usuario. Un administrador tiene control absoluto del inventario; si cambia
  inventario que gestiona otro usuario, se notifica al gestor.
- Quien atiende el tiquete lo resuelve si su rol tiene la capacidad y su alcance cubre el
  recurso; no hay cadena de aprobación de varios pasos.
- Estados y transiciones: **abierto** → en atención, rechazado o cancelado; **en atención** ↔
  pausado; en atención o pausado → resuelto, rechazado o cancelado. Resuelto, rechazado y
  cancelado son terminales; si hace falta más trabajo se crea un tiquete nuevo (no hay
  reapertura). Resolver ejecuta la acción de inventario y guarda el resultado; rechazar y
  cancelar cierran sin cambiar el inventario. Pausar y rechazar guardan motivo.
- Un tiquete puede llevar comentarios/respuestas y archivos adjuntos; los adjuntos viven en el
  volumen privado con permisos de acceso.

## 8. Notificaciones

Son notificaciones internas de la aplicación, con leído/no leído y referencia al recurso o
tiquete. No hay correo.

| Evento                                                        | Destinatario                                              |
| ------------------------------------------------------------- | --------------------------------------------------------- |
| Cambio directo de administrador en personal o medios          | Gestores/operadores con alcance sobre el recurso afectado |
| Cambio de inventario resultante de resolver un tiquete        | Gestores del alcance del recurso, además del solicitante  |
| Responsiva registrada o adjuntada                             | Gestor del alcance del medio/persona                      |
| Tiquete nuevo                                                 | Cuentas con capacidad de atender ese tipo y alcance       |
| Tiquete en atención, pausado, reanudado, resuelto o rechazado | Solicitante                                               |
| Tiquete cancelado por el solicitante                          | Quien lo tenga en atención                                |
| Comentario, respuesta o adjunto nuevo en tiquete              | La contraparte (solicitante o quien atiende)              |
| Cambio de rol o alcance de una cuenta                         | Cuenta afectada                                           |

## 9. Auditoría

- Es una bitácora de solo agregar y de ámbito amplio: toda modificación o movimiento de
  cuentas, roles y alcances, catálogos, personal, medios, asignaciones, responsivas, tiquetes,
  transiciones, notificaciones relevantes y acciones de inventario.
- Cada evento guarda actor (cuenta), entidad, acción, fecha, datos del cambio (antes/después o
  diferencias) y referencia al tiquete o acción si aplica, en la misma transacción que el
  cambio. Sin secretos.
- Se conserva sin caducidad por defecto. Un administrador puede purgar eventos anteriores a
  una fecha o periodo; la purga queda registrada como evento y nunca se borra a sí misma.
- Solo cuentas con la capacidad de consulta de auditoría (roles administrativos) pueden verla.

## 10. Fuera de alcance por ahora

- Operación offline: la aplicación requiere conexión; la PWA puede ser instalable.
- Acceso temporal con QR y registro sin tarjeta.
- Reportes, exportaciones (Excel/PDF) e importaciones.
- Migración de datos desde la aplicación anterior.
- Delegación para actuar en nombre de otra cuenta.

## 11. Capacidades priorizadas y criterios de aceptación

Sin implementar todavía; orden propuesto para los incrementos:

1. **Roles, capacidades y alcance.** Catálogo de capacidades, CRUD de roles, asignación a
   cuentas y alcance por usuario. Aceptación: permisos positivos y negativos por capacidad y
   por alcance; no se puede dejar la instancia sin administrador; un recurso fuera de alcance
   responde 404.
2. **Catálogos y estructura.** Tipos y árbol de nodos físicos, unidades organizacionales,
   tipos de medio y plantillas. Aceptación: nombres y tipos editables por instancia; permisos
   de acceso solo sobre nodos con control de acceso; borrado/desactivación preserva
   referencias.
3. **Personal.** Alta y mantenimiento de los datos base, horario estructurado, vínculo
   opcional a cuenta, accesos autorizados, estados administrativos y situación de acceso
   calculada. Aceptación: transiciones válidas con evento; bloqueo/desbloqueo y
   baja/reactivación con el efecto acordado sobre medios; filtros por estado, situación y
   "en proceso".
4. **Medios y asignaciones.** Inventario por tipo, folio, ámbito de ubicaciones por tipo,
   ciclo disponible/asignado/entregado/bloqueado/baja, devolución y reasignación con
   historial. Aceptación: una asignación activa por medio; solo se entrega con responsiva; el
   acceso efectivo de la persona refleja la intersección de sus accesos autorizados con los
   tipos de sus medios entregados activos.
5. **Responsivas.** Generación de PDF en servidor y adjunto de PDF firmado, almacenamiento
   privado inmutable, plantilla versionada y snapshot legal. Aceptación: fallo de archivo o
   registro no marca entregado; no hay edición/borrado; descarga autorizada; `file_sha256`
   verificable.
6. **Tiquetes y acciones de inventario.** Tipos, estados, comentarios, adjuntos, resolución
   con acción y resultado, y cambio directo con la misma acción. Aceptación: transiciones
   inválidas rechazadas; falla resuelta con reposición sin tiquete nuevo; cambios y evento de
   auditoría en la misma transacción; permisos positivos y negativos.
7. **Notificaciones.** Generación y consulta de las notificaciones acordadas, con leído/no
   leído. Aceptación: cada evento notifica al destinatario correcto y solo a él.
8. **Auditoría.** Consulta con capacidad y purga por periodo registrada. Aceptación: bitácora
   sin UPDATE/DELETE desde la aplicación; eventos completos y consultables solo con permiso.
