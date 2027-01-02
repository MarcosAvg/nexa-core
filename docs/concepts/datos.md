# Datos

> **Estado:** esquema de dominio (`0003`–`0042`), capa de servidor (servicios y rutas de
> dominio) y pantallas de dominio implementados. La migración desde la aplicación anterior
> existe solo como módulo temporal `legacy_import` (`0037`).

---

## Principios

- SQL en `apps/server/db/migrations/` es la definición ejecutable del esquema.
- Tablas en plural, columnas `snake_case`, claves `id` / `<singular>_id`, índices descriptivos.
- Fechas en `timestamptz`; la zona horaria es configurable y nunca se fija en el código.
- Claves foráneas y restricciones en la base; no se confía solo en validaciones de aplicación.
- La autorización no se implementa con RLS: los repositorios aplican alcance en SQL/Servicios.
- Tablas de bitácora son de solo agregar; los eventos se escriben en la misma transacción que
  el cambio que describen.
- Los estados del dominio no se editan por SQL ad hoc: se cambian mediante acciones del servidor.
- Los estados derivados (situación de acceso, indicador de proceso) se calculan; no se copian a
  columnas.
- Las exportaciones, el crecimiento de plantilla y el conteo de uso de medios se calculan al
  consultar; no agregan tablas ni columnas de agregados. Las importaciones directas de personal y
  medios tampoco agregan tablas: usan los servicios de alta existentes y sus transacciones. El
  conteo de uso solo guarda su configuración (tipo de medio y umbral) en `instance_settings`.
- Valores desconocidos se guardan como `NULL`; nunca se inventan datos.
- Rutas de archivos relativas en base; los archivos viven fuera de la base en un volumen privado.

---

## Esquema

### Plataforma (existente)

- `public.users`: cuentas locales (`id uuid`, `email`, `full_name`, `password_hash`,
  `is_active`, `role_id`, `has_global_scope`, `created_at`, `updated_at`, `deleted_at`).
  `email` es único en minúsculas entre cuentas no eliminadas; una cuenta con historial
  eliminada conserva la fila con `deleted_at`, queda inactiva, sin rol, sin sesiones
  vigentes, desvinculada del personal y con su alcance y notificaciones retirados, de modo
  que su correo puede reutilizarse. Sin historial se borra físicamente. `role_id` solo es
  nulo en cuentas eliminadas o durante el bootstrap; el servidor asigna un rol al crear
  cuentas y el primer administrador recibe el rol `Administrador` con todas las capacidades
  y alcance global. Una cuenta vigente tiene un solo rol.
- `public.sessions`: sesiones opacas (`id`, `user_id`, `token_hash` único, `created_at`,
  `last_seen_at`, `expires_at`, `revoked_at`).
- `public.login_attempts`: intentos de acceso para límites y auditoría básica.
- `nexa_migrations.schema_migrations`: control interno del runner de migraciones (no es API).

### Autorización (`0005_create_authorization.sql`)

- `capabilities`: catálogo fijo de capacidades (`code`, `description`), sembrado por migración.
- `roles`: nombre único, descripción, `is_active`; `role_capabilities` relaciona el rol con
  capacidades con FK. El borrado de un rol asignado a cuentas queda bloqueado por FK.
- `user_scope_assignments`: alcance por usuario; referencia un edificio o una unidad
  organizacional (check de exactamente uno). Un edificio incluye sus pisos y accesos
  especiales.

### Estructura física (`0003_create_location_structure.sql`)

- `buildings`: nombre único, activo y orden.
- `floors`: piso con `building_id` obligatorio, nombre único dentro del edificio y activo.
- `special_accesses`: acceso especial con `building_id` obligatorio, nombre único dentro del
  edificio y activo.
- Un edificio contiene sus pisos y accesos especiales. Ya no existe un árbol genérico de
  nodos ni tipos de ubicación para permisos.

### Estructura organizacional (`0004_create_organizational_structure.sql`)

- `organizational_units`: árbol separado del físico (`parent_id` opcional, `name`,
  `sort_order`, `is_active`), con validación de ciclos. Cada persona requiere una unidad. Los
  tipos de unidad se eliminaron en `0025_drop_organizational_unit_types.sql`.

### Personal (`0006_create_personnel.sql`)

- `personnel`: nombres, apellidos, `employee_number`, `email` y `phone` opcionales (no únicos
  por ahora), `organizational_unit_id` obligatorio, `area_team` y `position` como texto libre,
  `building_id` y `base_floor_id`, `schedule_id` al catálogo de horarios,
  `schedule_start_time`/`schedule_end_time`,
  `administrative_status` (`active` | `blocked` | `terminated`) y `user_id` opcional y único
  (vínculo 1:1 cuenta ↔ persona). Una FK compuesta valida que el piso base pertenezca al
  edificio.
- `schedules` (`0018_create_schedules.sql`): catálogo de horarios con nombre único, días
  laborables preestablecidos (`days` 1..7, ISO: lunes = 1) y orden manual (`sort_order`,
  `0026`). La FK de `personnel` impide eliminar un horario en uso; el rango de entrada y
  salida vive en cada persona.
- `person_floor_access`: pisos autorizados por la persona, agrupados por tipo de medio
  (`person_id`, `floor_id`, `media_type_id`). Un trigger valida que el tipo aplique al
  edificio del piso y habilite pisos.
- `person_special_access`: accesos especiales autorizados por tipo de medio (`person_id`,
  `special_access_id`, `media_type_id`).
- La **situación de acceso** (sin acceso, parcial, completo) y **en proceso** se calculan a
  partir de esos accesos, las banderas del tipo, los medios listos y los tiquets; no son
  columnas.

### Directorio de contactos (`0040_create_directory_contacts.sql`)

- `directory_contacts`: pertenencia de una persona del inventario al directorio de contactos
  (`person_id` PK/FK cascade a `personnel`, `created_at`). Solo guarda la pertenencia; nombre,
  unidad, ubicación, teléfono y correo se leen de `personnel`. `nexa_app` tiene select, insert
  y delete.

### Medios y accesos (`0007_create_access_media.sql`)

- `buildings`: edificios. `floors` y `special_accesses` pertenecen obligatoriamente a un
  edificio. `personnel` guarda `building_id` y `base_floor_id` con FK compuesta para exigir
  que el piso base sea del mismo edificio.
- `media_types`: catálogo configurable con `requires_programming`,
  `requires_responsiva`, `requires_identifier`, `is_active`, color de identificación
  visual (`color`, `0015`) y orden manual (`sort_order`, `0026`).
- `media_type_buildings`: edificios donde aplica un tipo. No concede permisos por sí misma.
- `media_type_floors` y `media_type_special_accesses`: destinos concretos que cubre un tipo
  dentro de sus edificios aplicables. Una persona solo puede tener los destinos así
  configurados.
- `access_media`: tipo, `identifier` normalizado cuando existe, estado
  (`available` | `assigned` | `delivered` | `blocked` | `retired`). El identificador es
  único en minúsculas dentro de su tipo (`0016`) y se ordena con la colación natural
  `media_identifier_natural` (`0038`). No guarda permisos, persona ni notas (`0017`).
- `media_assignments`: historial de asignaciones (`media_id`, `person_id`, `origin`,
  `assigned_at`, `programmed_at`, `delivered_at`, `ended_at`, `end_reason`). `origin` distingue
  una asignación normal (`assignment`) de una reposición (`replacement`). Una sola asignación
  activa por medio; checks validan consistencia del cierre. La programación y la entrega viven
  en la asignación, no en el medio físico.

### Responsivas y archivos (`0008_create_signed_documents.sql`)

- `document_templates`: plantilla de responsiva con texto legal por párrafos, `version`,
  `is_active`, orden manual (`sort_order`, `0026`), `media_type_id` opcional único por tipo de
  medio (`0027`) y `background_file_path` opcional para el fondo PNG/JPG del volumen privado
  (`0035`).
- `signed_documents` (solo agregar para `nexa_app`): persona, medio y asignación consistentes
  mediante FK compuesta; `kind` (`generated` | `uploaded` | `legacy`); plantilla y versión;
  `content` jsonb; `legal_snapshot`; `file_path` relativo; `file_sha256` hexadecimal de 64;
  `signed_at`; `recorded_by`. Los documentos generados exigen plantilla, versión y texto
  legal; los `legacy` no tienen archivo (`0036`).
- Un trigger impide marcar un medio como `delivered` sin una responsiva de su asignación
  activa. Los PDF viven en el volumen privado; el servidor calcula el SHA-256 al guardarlos.
- `instance_settings` (`0027`, `0041`, `0042`): fila única con organización, ciudad o lugar,
  monto de reposición, zona horaria, plantillas de correo de pase y responsiva (asunto y cuerpo
  con texto no vacío), y configuración de conteo de uso: `usage_media_type_id` opcional (FK a
  `media_types`, `on delete set null`) y `usage_threshold` entero no nulo con predeterminado 10
  y check entre 0 y 10000. El rol de aplicación solo puede leerla y actualizarla. Se usa para
  autollenar responsivas, fechas, mensajes de correo y conteo de uso.

### Acceso provisional (`0032_provisional_access.sql`)

- `building_reference_media_types`: medios de referencia por edificio; FK compuesta a
  `media_type_buildings` para exigir que el tipo aplique al edificio.
- `provisional_access_reasons`: catálogo de motivos con nombre único, `is_active` y orden.
- `temporary_access_passes`: pase temporal con `token` único opaco, persona, tipo de medio,
  motivo y creador; único por persona y tipo de medio. Solo se elimina.
- `provisional_access_entries`: registro con persona del inventario **o** datos externos
  (`external_first_name`, `external_last_name`, `external_employee_number` opcional,
  `external_organizational_unit_id`), edificio y `floor_id` con FK compuesta al edificio
  (opcional solo en registros históricos), tipo de medio opcional (en pases), motivo,
  comentarios, `status_at_registration` inmutable en la práctica (`without_media` |
  `in_process` | `pending_delivery` | `delivered` | `blocked`), pase de origen opcional, cuenta
  que registra y fecha. Un check exige exactamente una modalidad: personal del inventario o
  persona externa con nombres, apellidos y unidad. Las métricas se calculan sobre estas filas.

### Tiquets (`0009_create_tickets.sql`)

- `tickets`: `type` inmutable (`creation` | `modification` | `termination` | `block` |
  `failure_report` | `replacement`), `status` (`open` | `in_progress` | `paused` | `resolved` |
  `rejected` | `cancelled`), solicitante, un solo destino (persona o medio), `request_data`
  jsonb y motivos/resultado. Un tiquet de alta no tiene destino existente y guarda los datos
  de la persona y, opcionalmente, `access` en `request_data`; los demás exigen exactamente una
  persona o un medio. El servidor valida `request_data` con el contrato estricto de la acción
  (`creation`: `personnelCreateSchema` con `access` opcional; `modification`:
  `personnelUpdateSchema` con `access` opcional, que también acepta `{ access: ... }` legado;
  `termination`: `mediaAction` opcional; `replacement`: medio anterior y motivo opcional, con
  reemplazo y destino opcionales que se deciden al resolver). La
  resolución de un alta guarda la `access` aplicada, los `mediaAssignments` asignados y los
  `unassignedMediaTypes` faltantes en `resolution_data`. Checks exigen motivo al
  pausar/rechazar y resultado al resolver.
- La importación XLSX no agrega tablas: la de tiquets reutiliza `tickets.request_data`,
  `ticket_comments` y `inventory_actions` a través de `createTicket`; la directa de personal y
  la de medios usan `createPersonnel` y `createMedia`. Cada fila se crea en su propia
  transacción.
- `ticket_comments` (solo agregar para `nexa_app`).
- `inventory_actions`: acciones concretas (`action_type`, `ticket_id` opcional, actor, un solo
  destino, `payload`, fecha); solo agregar. El cambio de inventario, la acción, el evento de
  auditoría y las notificaciones aplicables van en la misma transacción.

### Notificaciones y auditoría (`0010`, `0011`)

- `notifications`: destinatario, tipo de evento, referencia a recurso o tiquet, `read_at`;
  `nexa_app` puede insertar, consultar, marcar como leídas y eliminar (`0029`).
- `audit_events` (solo agregar): actor, entidad, acción, datos (jsonb), referencias opcionales a
  tiquet y acción de inventario, fecha. `nexa_app` solo tiene SELECT e INSERT; la purga por
  periodo usa la función `security definer` `purge_audit_events` (`0012`) previa comprobación
  de la capacidad `audit.purge` y registra su propio evento.

---

## Migraciones

- `0001`–`0002`: plataforma y grants iniciales.
- `0003`–`0011`: dominio, con sus grants en cada migración. Las pruebas de integración cubren
  restricciones, triggers y permisos positivos/negativos del rol `nexa_app`.
- `0012`: alcance global en cuentas, datos de solicitud en tiquets y función de purga de
  auditoría.
- `0013`: accesos autorizados por persona y retiro de permisos por medio.
- `0014`: edificios, pisos y accesos especiales; perfil de pisos por tipo de medio, accesos
  especiales, edificios aplicables por tipo, banderas funcionales y programación por
  asignación. Reemplaza el árbol genérico de ubicaciones.
- `0015`: color de identificación visual en `media_types`.
- `0016`: identificador de medio único por tipo en lugar de único en todo el inventario.
- `0017`: retiro de `access_media.notes`.
- `0018`: catálogo de horarios con días laborables preestablecidos.
- `0019`: correo opcional en `personnel`.
- `0020`: extensiones `unaccent` y `pg_trgm` para búsqueda tolerante a acentos y errores de
  captura en los listados.
- `0021`: retiro de `ticket_attachments`; los tiquets conservan solo comentarios y el resultado
  de la acción.
- `0022`: responsable que toma el tiquet y datos estructurados de resolución.
- `0023`: resultados de resolución estructurados y acotados por tipo; los valores históricos
  de texto libre se conservan como nota de resolución.
- `0024`: tipo de tiquet `assignment` (asignación de medio) y sus datos de solicitud.
- `0025`: retiro de los tipos de unidad organizacional.
- `0026`: `sort_order` para unidades organizacionales, horarios, tipos de medio y plantillas;
  el orden manual se guarda por grupo (edificios; pisos y accesos dentro de su edificio;
  unidades entre hermanas) y los registros nuevos se agregan al final.
- `0027`: `media_type_id` en plantillas de responsiva (único cuando existe) y tabla
  `instance_settings` para los datos de autollenado.
- `0028`: origen de la asignación (`assignment` | `replacement`), backfill de reposiciones
  históricas desde `inventory_actions` e índice para entregas pendientes.
- `0029`: permiso de `nexa_app` para eliminar notificaciones propias.
- `0030`: resultado `no_change` permitido para cerrar tiquets sin aplicar inventario.
- `0031`: alcance de destinos por tipo de medio (`media_type_floors`,
  `media_type_special_accesses`), retiro de `has_floors` y acceso especial por tipo en
  `person_special_access`.
- `0032`: acceso provisional; medios de referencia por edificio, catálogo de motivos, pases
  temporales, registros con snapshot y capacidades `provisional_access.view`,
  `provisional_access.register` y `provisional_access.manage`.
- `0033`: teléfono opcional en `personnel`.
- `0034`: siembra de roles por defecto para instalaciones limpias (solo crea los ausentes).
- `0035`: `document_templates.background_file_path` para fondo opcional del volumen privado.
- `0036`: documentos `signed_documents.kind = 'legacy'` sin archivo para entregas históricas.
- `0037`: esquema temporal `legacy_import` y capacidad temporal `legacy_import.manage` para la
  migración desde la instancia anterior; se retiran con una migración de limpieza posterior.
- `0038`: colación ICU `media_identifier_natural` para ordenar folios de forma natural.
- `0039`: `users.deleted_at` para conservar cuentas con historial eliminadas y liberar su
  correo.
- `0040`: tabla `directory_contacts` para la pertenencia al directorio de contactos.
- `0041`: columnas de plantillas de correo de pase y responsiva en `instance_settings`.
- `0042`: tipo de medio y umbral de bajo uso para el conteo de uso en `instance_settings`.
- `0043`: acceso provisional con persona externa opcional (`personnel` nulo y datos externos) y
  ubicación completa (`floor_id` con FK compuesta a `floors` del edificio).

---

## Invariantes

- Una cuenta no necesita persona y una persona no necesita cuenta; el vínculo es opcional 1:1.
- Una cuenta tiene un solo rol y no se elimina un rol asignado.
- Una cuenta eliminada con historial conserva su fila (`deleted_at`), sin sesiones, rol,
  alcance, notificaciones ni vínculo con personal; su correo puede usarse en una cuenta nueva.
- Cada persona tiene una unidad organizacional, un edificio y un piso base válidos; el piso
  pertenece al edificio.
- La pertenencia al directorio no altera el registro de personal ni sus accesos.
- Pisos y accesos especiales pertenecen a un edificio. Los accesos del perfil solo pueden usar
  tipos que apliquen al edificio y que tengan configurado ese destino concreto.
- Una persona puede tener varios medios activos; un medio solo una asignación activa.
- La programación y la entrega pertenecen a la asignación; el medio no guarda permisos.
- Un medio tiene como máximo una asignación activa y no se marca entregado sin responsiva.
- Los tiquets son individuales; los estados terminales exigen el motivo o resultado acordado.
- La bitácora y los documentos firmados no se editan ni se borran desde la aplicación; los
  archivos viven en el volumen privado y la base solo guarda rutas relativas.

---

[Volver al índice de documentación](../README.md)
