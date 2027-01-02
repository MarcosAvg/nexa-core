# Permisos y autorización

> **Estado:** modelo aprobado e implementado en servidor y web (roles por capacidades y alcance
> por usuario).

---

## Criterios

- **La autorización vive en el servidor.** Ocultar botones o rutas en la web solo orienta; no
  sustituye las comprobaciones del servidor.
- **No hay RLS.** El servidor comprueba capacidades y alcance antes de leer o modificar datos;
  los repositorios aplican el alcance en SQL antes de devolver resultados.
- **Un recurso fuera de alcance no se revela.** Si un actor no puede ver un recurso, la
  respuesta es 404; si lo ve pero no puede modificarlo, 403.
- **Excepción de detección de duplicados:** el aviso de alta y los candidatos de creación
  buscan en todo el personal para detectar posibles duplicados; los candidatos fuera de
  alcance solo exponen identificación y contexto, no habilitan el detalle ni medios, y en
  importación bloquean la fila sin mostrar sus datos. El resto de búsquedas, listados y
  resoluciones de personas aplican el alcance.
- Toda capacidad nueva lleva pruebas positivas y negativas de autorización.
- La propia cuenta y el último administrador están protegidos frente a cambios que dejen la
  instancia sin acceso.

---

## Modelo

- **Capacidades:** catálogo fijo que define la aplicación para sus vistas y acciones. No se
  crean capacidades desde la interfaz; cada módulo nuevo agrega las suyas.
- **Roles:** subconjuntos configurables de capacidades. Se pueden crear, modificar, eliminar y
  asignar a cuentas. Un rol no incluye alcance.
- **Alcance:** configuración por usuario, independiente del rol. Referencia edificios y/o
  unidades organizacionales; un edificio incluye sus pisos y accesos especiales. Si la cuenta
  tiene edificios y unidades asignados, el recurso debe cumplir ambos; dentro de cada tipo
  basta con coincidir con alguno de los asignados. La unidad asignada cubre su subárbol.
- **Medios y tiquets de medios:** el alcance de ubicación se evalúa contra los edificios del
  tipo de medio y el organizacional contra la asignación activa de la persona; si la cuenta
  tiene ambos, el medio debe cumplir ambos y los medios sin asignar quedan fuera de su alcance.
  Los tiquets con medio destino usan el alcance del medio resultante, y los catálogos y
  selectores de tipos de medio se filtran por los edificios del alcance.
- **Accesos autorizados de la persona:** viven en el perfil y los administra
  `personnel.manage`, directo o dentro de un alta/modificación por tiquet; validan que el tipo
  de medio aplique al edificio y cubra ese piso o acceso especial, y que el actor tenga alcance
  sobre ese edificio, tanto al solicitar como al resolver. El alcance de gestión no otorga
  accesos por sí mismo.
- **Configuración del tipo de medio:** edificios aplicables, pisos y accesos especiales que
  cubre, y banderas funcionales se administran con `catalogs.manage`; no otorga permisos a
  personas.
- Los roles administrativos reciben las capacidades de administración de cuentas y roles, la
  consulta de auditoría y el control del inventario. Una cuenta debe conservar al menos una
  capacidad administrativa efectiva (protección del último administrador).
- Las cuentas se crean solo con la capacidad correspondiente; no hay registro público,
  invitaciones ni integraciones.

### Capacidades vigentes

El catálogo es fijo y se siembra por migración; cada módulo nuevo agrega las suyas:

- **Cuentas y autorización:** `users.view`, `users.manage`, `roles.view`, `roles.manage`.
- **Catálogos y estructura:** `catalogs.view`, `catalogs.manage`, `structure.view`,
  `structure.manage`.
- **Personal y medios:** `personnel.view`, `personnel.manage`, `media.view`, `media.manage`,
  `responsives.view`, `responsives.manage`.
- **Tiquets:** `tickets.view`, `tickets.create`, `tickets.attend`.
- **Auditoría:** `audit.view`, `audit.purge`.
- **Acceso provisional:** `provisional_access.view`, `provisional_access.register`,
  `provisional_access.manage`.
- **Migración temporal:** `legacy_import.manage` (se retira al cerrar la migración).

---

## Casos

- **Cambios directos o por tiquet:** cada acción de alta, modificación, bloqueo, baja,
  asignación de medio, reporte de falla y reposición sigue su flujo. Si la cuenta tiene la
  capacidad de gestión del módulo, el servidor ejecuta el cambio directo; si solo tiene
  `tickets.create`, crea el tiquet con los datos validados. El alta y la modificación aceptan
  `access` opcional y aplican persona y accesos en una sola transacción. Tener ambas
  capacidades elige el cambio directo; un recurso fuera de alcance responde 404 y no cae al
  modo tiquet. El reporte
  de falla y la solicitud de asignación siempre crean tiquet: el reporte puede solicitarlo
  quien tenga `tickets.create` o `media.manage`; la solicitud de asignación requiere
  `tickets.create` y solo permite tipos para los que la persona ya tiene accesos autorizados
  (se valida al solicitar y al resolver); la asignación directa requiere `media.manage`.
- **Importación de tiquets:** descargar la plantilla, previsualizar, confirmar y descargar el
  reporte de conflictos exige `tickets.create`; confirmar siempre crea tiquets, incluso para
  cuentas con capacidad de gestión directa, mientras que el reporte no crea ni modifica
  tiquets. El servidor valida cada fila con el alcance del actor, resuelve candidatos dentro
  del alcance y rechaza con 403 a cuentas sin `tickets.create`; las filas fuera de alcance no
  revelan recursos.
- **Importación directa de personal:** descargar la plantilla, previsualizar, confirmar y
  descargar el reporte exige `personnel.manage`; crea personas y accesos sin tiquets, valida
  cada fila con el alcance del actor y no actualiza personas existentes. Las filas fuera de
  alcance se marcan como `out_of_scope` y el reporte no las incluye.
- **Importación de inventario de medios:** descargar la plantilla, previsualizar, confirmar y
  descargar el reporte exige `media.manage`; la plantilla solo lista tipos activos del alcance.
  Un tipo inexistente, inactivo o fuera de alcance se reporta como no encontrado sin revelar su
  existencia; crea medios `available` sin asignarlos ni modificar medios existentes.
- **Atención de tiquets:** todas las transiciones y la resolución exigen `tickets.attend`
  más la capacidad del módulo (`personnel.manage` para personas, `media.manage` para medios)
  y alcance sobre el recurso. Las altas se evalúan contra los datos y accesos solicitados. En
  un alta o modificación, asignar medios durante la resolución exige además `media.manage`;
  quien no la tiene puede resolver sin medios y anotar la resolución. La resolución de una
  modificación muestra los datos y accesos solicitados en solo lectura.
  Quien inicia
  atención queda como responsable y solo esa cuenta puede pausar, reanudar, rechazar o
  resolver el tiquet ya tomado; un tiquet abierto aún puede rechazarse por una cuenta con
  capacidad de atención. El solicitante puede cancelar su propio tiquet activo.
- **Acciones restringidas:** editar, retirar o reactivar medios, asignar directamente, programar,
  entregar, devolver, responsivas, catálogos, estructura, cuentas, roles y auditoría no tienen
  flujo de tiquet y exigen su capacidad específica; las asignaciones directas exigen alcance
  sobre el medio y la persona. Los accesos autorizados se solicitan junto con los datos en el
  alta o la modificación: sin `personnel.manage`, con `tickets.create` se crea un tiquet que
  requiere `tickets.attend` + `personnel.manage` y alcance para resolverse; un tiquet legado de
  solo accesos sigue resolviéndose y puede asignar medios de los tipos requeridos si quien
  atiende tiene `media.manage`. La solicitud de asignación de medio requiere `tickets.create`,
  exige accesos autorizados vigentes del tipo solicitado y se resuelve con `tickets.attend` +
  `media.manage` y alcance sobre la persona y el medio elegido.
- **Directorio de contactos:** listar, buscar, preparar correo a contactos y exportar exige
  `personnel.view`; agregar y quitar personas del directorio exige `personnel.manage`. Todas
  las operaciones aplican el alcance de personal del actor y un recurso fuera de alcance
  responde 404 opaco. No hay capacidades nuevas y la pertenencia no altera el registro de
  personal.
- **Comentarios:** solo pueden agregarlos el solicitante y cuentas que puedan atender el
  tiquet con su alcance.
- **Auditoría:** solo visible con la capacidad de consulta de auditoría; la purga por periodo
  es una acción administrativa explícita y queda registrada.
- **Notificaciones:** cada cuenta solo ve, marca y elimina las suyas.
- **Responsivas:** descarga, envío preparado por correo y registro requieren sesión, capacidad
  y alcance sobre el recurso.
- **Plantillas de correo:** `GET /api/mail-templates` requiere solo sesión para preparar
  `mailto:` en responsivas y pases; editarlas requiere `catalogs.manage` (se guardan en los
  ajustes de instancia y se auditan). Los ajustes generales consultados con
  `GET /api/instance-settings` siguen exigiendo `catalogs.view`.
- **Correo del personal:** guardar solo el correo de una persona (`PATCH
/api/personnel/:id/email`) se permite con `personnel.manage` o con una capacidad que habilite
  compartir responsivas o pases (`responsives.view`, `provisional_access.view`,
  `provisional_access.manage`) y alcance sobre la persona; escribe de inmediato sin tiquet y
  solo modifica `email`.
- **Opciones y formularios:** el alta, la atención y los formularios operativos de personal y
  medios cargan las opciones de estructura con su capacidad de módulo y alcance, sin exigir
  `structure.view`; la sección Estructura y sus escrituras siguen requiriendo esa capacidad.
- **Por entregar:** la vista de personas con medios pendientes de entrega requiere al menos una
  de `personnel.view`, `media.view` o `tickets.view` y aplica el alcance configurado; las
  acciones de programación, responsiva y entrega siguen exigiendo `media.manage`.
- **Exportaciones por unidad y ZIP:** las opciones `group=unit` y `format=zip` exigen la misma
  capacidad de vista y alcance que la exportación plana de cada módulo; una combinación
  inválida (`format=zip` sin `group=unit`) responde 400 y un recurso fuera de alcance no se
  incluye.
- **Conteo de uso de medios:** descargar la plantilla, consultar opciones, previsualizar y
  exportar XLSX o ZIP exige `media.view` y `personnel.view`; todas las operaciones aplican el
  alcance de personal y de medios del actor, y los folios fuera de alcance se reportan como no
  encontrados sin revelar datos. Configurar el tipo de medio y el umbral de bajo uso se guarda en
  los ajustes de instancia y exige `catalogs.manage` (consultarlos, `catalogs.view`). La interfaz
  muestra el botón solo con ambas capacidades de vista. No hay capacidades nuevas.
- **Tablero:** cada bloque de métricas exige la capacidad de vista de su módulo
  (`personnel.view`, `media.view`, `tickets.view`, `provisional_access.view`) y calcula sus
  agregados dentro del alcance del usuario. El perfil del tablero se deriva de las
  capacidades y no del nombre del rol. El resumen de acceso provisional del día usa la zona
  horaria configurada y exige `provisional_access.view`. Las métricas propias de tiquets
  (solicitados y en atención por la cuenta) se calculan por identidad de la cuenta; el
  listado acepta `requested=me` además de `attending=me`. El crecimiento de plantilla y su
  exportación XLSX exigen `personnel.view` y aplican el alcance de personal.
- **Cuentas:** crear, modificar, cambiar rol o alcance y eliminar cuentas exige
  `users.manage`; consultar exige `users.view`. No se puede eliminar la propia cuenta ni dejar
  la instancia sin una cuenta administradora. Una cuenta con historial se conserva como cuenta
  eliminada sin acceso ni vínculo operativo, y su correo queda disponible para una cuenta
  nueva; una cuenta sin historial se borra físicamente. Ambos casos revocan sesiones y
  desvinculan al personal.
- **Migración temporal:** el módulo `legacy_import` exige `legacy_import.manage` y alcance
  global. La capacidad se concede por migración a los roles que ya tienen `users.manage` y
  `roles.manage`; no se muestra en la navegación de quien no la tiene.
- **Acceso provisional:** ver listado, métricas, motivos y exportación exige
  `provisional_access.view`; registrar ingresos y escanear pases exige
  `provisional_access.register`; generar y revocar pases, corregir o eliminar registros exige
  `provisional_access.manage`. El listado, las métricas y la exportación aplican el alcance
  sobre el edificio del registro y la unidad organizacional efectiva (de la persona del
  inventario o de la capturada en el registro externo); un registro fuera de alcance responde 404. Registrar una persona del inventario exige alcance sobre el edificio, el piso y la unidad
  de la persona, y que la persona esté activa. Registrar una persona externa exige alcance
  sobre el edificio, el piso y la unidad organizacional elegida (la unidad debe estar en el
  alcance del actor) y no requiere vínculo con personal. Los medios de referencia del edificio
  se configuran con `structure.manage`; el catálogo de motivos se administra con
  `catalogs.manage`. Un usuario con solo `provisional_access.register` puede consultar
  edificios, pisos y unidades de su alcance para operar el módulo, sin acceso a las escrituras
  de estructura. La verificación de un QR externo de Mi Oficina exige
  `provisional_access.register`; es de solo lectura, no crea registros ni exige alcance sobre
  un edificio.

---

## Estado actual

- Roles, capacidades, alcance por usuario y protección del último administrador implementados.
- La primera cuenta administradora se crea al iniciar una instancia sin cuentas; el alta
  posterior queda cerrada.
- Las rutas y acciones del servidor comprueban sesión, capacidad y alcance; la web orienta con
  la misma navegación por capacidades.

---

[Volver al índice de documentación](../README.md)
