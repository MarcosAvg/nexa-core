# Datos

> **Estado:** modelo conceptual definido a partir de las reglas de [negocio](negocio.md). La
> base actual solo contiene tablas de plataforma; las migraciones de dominio están pendientes.
> No existe migración de datos desde la aplicación anterior.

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
- Valores desconocidos se guardan como `NULL`; nunca se inventan datos.
- Rutas de archivos relativas en base; los archivos viven fuera de la base en un volumen privado.

## Esquema

### Plataforma (existente)

- `public.users`: cuentas locales (`id uuid`, `email` único, `full_name`, `password_hash`,
  `is_active`, `created_at`, `updated_at`).
- `public.sessions`: sesiones opacas (`id`, `user_id`, `token_hash` único, `created_at`,
  `last_seen_at`, `expires_at`, `revoked_at`).
- `public.login_attempts`: intentos de acceso para límites y auditoría básica.
- `nexa_migrations.schema_migrations`: control interno del runner de migraciones (no es API).

### Autorización (conceptual)

- `capabilities`: catálogo fijo de capacidades de la aplicación, definido con cada módulo;
  cada capacidad corresponde a una vista o acción.
- `roles`: nombre y descripción; su conjunto de capacidades sale de una relación
  `role_capabilities`.
- `user_roles` (o rol único por cuenta): asignación de roles a cuentas. Está pendiente decidir
  si una cuenta puede tener más de un rol.
- `user_scope_assignments`: alcance configurado por usuario; referencia un nodo físico o una
  unidad organizacional. Para gestión, asignar un nodo cubre su subárbol.

### Catálogos y estructura (conceptual)

- `location_node_types`: catálogo configurable de tipos de nodo físico con `name` visible por
  instancia y una **semántica fija** en código (`building`, `floor`, `special_access`,
  `other_area`).
- `location_nodes`: árbol físico (`id`, `parent_id`, `node_type_id`, `name`,
  `has_access_control`, `is_active`, timestamps). Los edificios son raíces; pisos, áreas y
  accesos especiales cuelgan de su edificio. Solo los nodos con control de acceso pueden ser
  destino de permisos de medio.
- `organizational_unit_types`: catálogo configurable de tipos de unidad organizacional
  (dependencia, dirección, secretaría, subsecretaría, etc.).
- `organizational_units`: estructura separada del árbol físico (`id`, `parent_id` opcional,
  `unit_type_id`, `name`, `is_active`, timestamps). Cada persona requiere una unidad.
- `media_types`: catálogo configurable de tipos de medio, sin proveedor ni tecnología fijos.
- `document_templates`: plantillas de responsiva con su texto legal y versión vigente; cada
  versión queda identificada y los documentos firmados conservan el texto exacto.

### Personal (conceptual)

- `personnel`: `id`, nombres, apellidos, `employee_number` opcional, `organizational_unit_id`
  obligatorio, `area_team` (texto libre), `position` (texto libre), `building_node_id`,
  `base_floor_node_id`, horario estructurado (días seleccionados y hora de entrada/salida),
  `administrative_status` (`active` | `blocked` | `terminated`), `user_id` opcional y único si
  existe (vínculo cuenta ↔ persona), timestamps.
- La **situación de acceso** (sin acceso, parcial, completo) y **en proceso** se calculan a
  partir de medios, permisos y tiquetes; no son columnas.
- El estado administrativo solo cambia por acciones del servidor, que escriben su evento.

### Medios y accesos (conceptual)

- `access_media`: `id`, `media_type_id`, `identifier` opcional y único cuando existe (folio o
  serie, normalizado), estado (`available` | `assigned` | `delivered` | `blocked` | `retired`),
  notas, timestamps. Una baja definitiva (`retired`) es terminal.
- `media_access_permissions`: vínculo explícito `media_id` ↔ `location_node_id` (solo nodos con
  control de acceso). Sin herencia: el permiso al edificio es acceso general y no incluye áreas.
- `media_assignments`: historial de asignaciones (`media_id`, `person_id`, fechas de
  asignación, entrega, devolución o baja y motivo). Regla de integridad: como máximo una
  asignación activa por medio; la devolución o baja desasigna y permite reasignar conservando
  el historial.
- `access_media.status` pasa a `blocked` cuando se bloquea a la persona y vuelve a su estado
  anterior (asignado o entregado) al desbloquearla. En la baja se elige baja definitiva o
  disponible, desasignando en ambos casos.

### Responsivas y archivos (conceptual)

- `signed_documents` (solo agregar): `id`, `person_id`, `access_media_id`, `assignment_id`,
  `kind` (`generated` | `uploaded`), `template_id` y `template_version` cuando es generada,
  snapshot de campos (`content`) y del texto legal (`legal_snapshot`), `file_path`,
  `file_sha256`, `signed_at`, `recorded_by` (cuenta que opera), `created_at`. Sin UPDATE ni
  DELETE desde la aplicación; las correcciones son documentos o eventos nuevos.
- El PDF se guarda en el volumen privado; el servidor lo genera en las responsivas generadas o
  valida el PDF adjuntado, y calcula `file_sha256` al guardarlo. La entrega del medio se marca
  junto con la responsiva y su evento; un fallo no deja el medio entregado.
- `ticket_attachments`: adjuntos de tiquetes con `ticket_id`, `file_path`, tipo MIME, tamaño,
  quién lo subió y fecha; mismo volumen privado y control de acceso.

### Tiquetes (conceptual)

- `tickets`: `id`, `type` inmutable (`creation` | `modification` | `termination` | `block` |
  `failure_report` | `replacement`), `status` (`open` | `in_progress` | `paused` | `resolved` |
  `rejected` | `cancelled`), `requester_id`, destino individual (o una persona
  `target_person_id` o un medio `target_media_id`, exactamente uno), `description`,
  `resolution_outcome`, `pause_reason`, `rejection_reason`, timestamps. Sin vínculos entre
  tiquetes ni reapertura.
- `ticket_comments`: comentarios/respuestas de solicitante y quien atiende.
- `inventory_actions`: acciones concretas de inventario (`id`, `ticket_id` opcional,
  `action_type`, `actor_id`, destino, datos del cambio, `executed_at`). El cambio de inventario,
  la acción, el evento de auditoría y las notificaciones aplicables se escriben en la misma
  transacción. Un cambio directo ejecuta la misma acción sin tiquete.
- `ticket_status_transitions` o eventos de bitácora describen la historia de estados; las
  transiciones fuera de las reglas de [negocio](negocio.md) se rechazan en el servidor.

### Notificaciones y auditoría (conceptual)

- `notifications`: `id`, `user_id` destinatario, tipo de evento, referencia al recurso o
  tiquete, `read_at`, `created_at`. Los eventos y destinatarios son los de
  [negocio](negocio.md).
- `audit_events` (solo agregar): `id`, `actor_id`, `entity_type`, `entity_id`, `action`,
  `data` (antes/después o diferencias), `ticket_id` / `inventory_action_id` opcionales,
  `created_at`. El rol de aplicación solo tiene INSERT/SELECT; la purga por periodo es una
  acción administrativa explícita que también registra un evento.

## Invariantes

- Una cuenta no necesita persona y una persona no necesita cuenta; el vínculo es opcional 1:1.
- Cada persona tiene una unidad organizacional, un edificio y un piso base válidos; el piso
  pertenece al edificio.
- Solo los nodos con control de acceso reciben permisos de medio; los permisos no heredan.
- Un medio tiene como máximo una asignación activa y no se marca entregado sin responsiva.
- Las personas bloqueadas y sus medios activos quedan bloqueados; la baja desasigna medios.
- Los tiquetes son individuales; un tiquete resuelto, rechazado o cancelado no cambia de estado.
- La bitácora y los documentos firmados no se editan ni se borran desde la aplicación; los
  archivos viven en el volumen privado y la base solo guarda rutas relativas.
