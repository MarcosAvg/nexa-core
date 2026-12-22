# Datos

> **Estado:** esquema de dominio (`0003`–`0012`), capa de servidor (servicios y rutas de
> dominio) y pantallas de dominio implementados. No existe migración de datos desde la
> aplicación anterior.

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
  `is_active`, `role_id`, `has_global_scope`, `created_at`, `updated_at`). `role_id` es
  nullable solo para bootstrap/transición; el servidor asigna un rol al crear cuentas y el
  primer administrador recibe el rol `Administrador` con todas las capacidades y alcance
  global. Una cuenta tiene un rol.
- `public.sessions`: sesiones opacas (`id`, `user_id`, `token_hash` único, `created_at`,
  `last_seen_at`, `expires_at`, `revoked_at`).
- `public.login_attempts`: intentos de acceso para límites y auditoría básica.
- `nexa_migrations.schema_migrations`: control interno del runner de migraciones (no es API).

### Autorización (`0005_create_authorization.sql`)

- `capabilities`: catálogo fijo de capacidades (`code`, `description`), sembrado por migración.
- `roles`: nombre único, descripción, `is_active`; `role_capabilities` relaciona el rol con
  capacidades con FK. El borrado de un rol asignado a cuentas queda bloqueado por FK.
- `user_scope_assignments`: alcance por usuario; referencia un nodo físico o una unidad
  organizacional (check de exactamente uno). Para gestión, asignar un nodo cubre su subárbol.

### Estructura física (`0003_create_location_structure.sql`)

- `location_node_types`: catálogo configurable con `name` visible por instancia y
  `semantic_kind` fijo (`building`, `floor`, `special_access`, `other_area`).
- `location_nodes`: árbol físico (`parent_id`, `node_type_id`, `name`, `has_access_control`,
  `is_active`). Triggers validan que solo los edificios sean raíz, que los nodos no edificio
  tengan padre y que no haya ciclos. Solo los nodos con control de acceso pueden ser destino
  de accesos autorizados o formar parte del ámbito de un tipo de medio.

### Estructura organizacional (`0004_create_organizational_structure.sql`)

- `organizational_unit_types`: catálogo configurable de tipos (dependencia, dirección,
  secretaría, etc.).
- `organizational_units`: árbol separado del físico (`parent_id` opcional, `unit_type_id`,
  `name`, `is_active`), con validación de ciclos. Cada persona requiere una unidad.

### Personal (`0006_create_personnel.sql`)

- `personnel`: nombres, apellidos, `employee_number` opcional (no único por ahora),
  `organizational_unit_id` obligatorio, `area_team` y `position` como texto libre,
  `building_node_id` y `base_floor_node_id`, `schedule_start_time`/`schedule_end_time`,
  `administrative_status` (`active` | `blocked` | `terminated`) y `user_id` opcional y único
  (vínculo 1:1 cuenta ↔ persona). Triggers validan que el edificio sea tipo edificio, que el
  piso sea tipo piso y que el piso base pertenezca al edificio.
- `personnel_schedule_days`: días seleccionados (`day_of_week` 1..7, ISO: lunes = 1) con PK
  compuesta por persona y día; el horario actual tiene un rango diario de entrada y salida.
- `person_access_nodes`: accesos autorizados del perfil (`person_id` ↔
  `location_node_id`), solo nodos con control de acceso.
- La **situación de acceso** (sin acceso, parcial, completo) y **en proceso** se calculan a
  partir de accesos autorizados, medios entregados, ámbitos de tipo y tiquetes; no son
  columnas.

### Medios y accesos (`0007_create_access_media.sql`)

- `media_types`: catálogo configurable sin proveedor ni tecnología fijos.
- `access_media`: tipo, `identifier` opcional y único normalizado (case-insensitive cuando
  existe), estado (`available` | `assigned` | `delivered` | `blocked` | `retired`), notas.
- `media_type_access_nodes`: ámbito del tipo (`media_type_id` ↔ `location_node_id`). Un tipo
  solo puede utilizarse en esos nodos; el medio individual no guarda permisos.
- El acceso efectivo de una persona es la intersección de `person_access_nodes` con
  `media_type_access_nodes` de sus asignaciones activas cuyo medio esté entregado. No se copia
  a una tabla.
- Triggers exigen nodos con control de acceso e impiden desactivarlo mientras estén
  referenciados por un perfil o un ámbito de tipo.
- `media_assignments`: historial de asignaciones (`media_id`, `person_id`, `assigned_at`,
  `delivered_at`, `ended_at`, `end_reason`). Índice único parcial garantiza como máximo una
  asignación activa por medio; checks validan consistencia del cierre y que la entrega no sea
  posterior al cierre. Incluye restricción única `(id, media_id, person_id)` para la
  consistencia de responsivas.

### Responsivas y archivos (`0008_create_signed_documents.sql`)

- `document_templates`: plantilla de responsiva con texto legal, `version` e `is_active`.
- `signed_documents` (solo agregar para `nexa_app`): persona, medio y asignación consistentes
  mediante FK compuesta; `kind` (`generated` | `uploaded`); plantilla y versión; `content`
  jsonb; `legal_snapshot`; `file_path` relativo; `file_sha256` hexadecimal de 64; `signed_at`;
  `recorded_by`. El check de documentos generados exige plantilla, versión y texto legal.
- Un trigger impide marcar un medio como `delivered` sin una responsiva de su asignación
  activa. Los PDF viven en el volumen privado; el servidor calcula el SHA-256 al guardarlos.

### Tiquetes (`0009_create_tickets.sql`)

- `tickets`: `type` inmutable (`creation` | `modification` | `termination` | `block` |
  `failure_report` | `replacement`), `status` (`open` | `in_progress` | `paused` | `resolved` |
  `rejected` | `cancelled`), solicitante, un solo destino (persona o medio), `request_data`
  jsonb y motivos/resultado. Un tiquete de alta no tiene destino existente y guarda los datos
  de la persona en `request_data`; los demás exigen exactamente una persona o un medio. Checks
  exigen motivo al pausar/rechazar y resultado al resolver.
- `ticket_comments` y `ticket_attachments` (solo agregar para `nexa_app`); los adjuntos guardan
  ruta relativa, tipo MIME y tamaño.
- `inventory_actions`: acciones concretas (`action_type`, `ticket_id` opcional, actor, un solo
  destino, `payload`, fecha); solo agregar. El cambio de inventario, la acción, el evento de
  auditoría y las notificaciones aplicables van en la misma transacción.

### Notificaciones y auditoría (`0010`, `0011`)

- `notifications`: destinatario, tipo de evento, referencia a recurso o tiquete, `read_at`;
  `nexa_app` puede insertar, consultar y marcar como leídas, no borrar.
- `audit_events` (solo agregar): actor, entidad, acción, datos (jsonb), referencias opcionales a
  tiquete y acción de inventario, fecha. `nexa_app` solo tiene SELECT e INSERT; la purga por
  periodo usa la función `security definer` `purge_audit_events` (`0012`) previa comprobación
  de la capacidad `audit.purge` y registra su propio evento.

## Migraciones

- `0001`–`0002`: plataforma y grants iniciales.
- `0003`–`0011`: dominio, con sus grants en cada migración. Las pruebas de integración cubren
  restricciones, triggers y permisos positivos/negativos del rol `nexa_app`.
- `0012`: alcance global en cuentas, datos de solicitud en tiquetes y función de purga de
  auditoría.
- `0013`: accesos autorizados por persona, ámbito de tipos de medio y retiro de los permisos
  por medio; incluye la migración de datos existentes.

## Invariantes

- Una cuenta no necesita persona y una persona no necesita cuenta; el vínculo es opcional 1:1.
- Una cuenta tiene un solo rol y no se elimina un rol asignado.
- Cada persona tiene una unidad organizacional, un edificio y un piso base válidos; el piso
  pertenece al edificio.
- Solo los nodos con control de acceso reciben accesos de perfil o ámbito de tipo; no heredan
  y no se puede quitar el control a un nodo referenciado por alguno.
- Un medio tiene como máximo una asignación activa y no se marca entregado sin responsiva.
- Los tiquetes son individuales; los estados terminales exigen el motivo o resultado acordado.
- La bitácora y los documentos firmados no se editan ni se borran desde la aplicación; los
  archivos viven en el volumen privado y la base solo guarda rutas relativas.
