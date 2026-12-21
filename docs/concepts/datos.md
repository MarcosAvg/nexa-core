# Datos

> **Estado:** base de plataforma únicamente. El modelo de dominio (personal, medios de acceso,
> asignaciones, solicitudes, auditoría) se definirá a partir de
> [negocio](negocio.md). No existe migración de datos desde la aplicación anterior.

## Principios

- SQL en `apps/server/db/migrations/` es la definición ejecutable del esquema.
- Tablas en plural, columnas `snake_case`, claves `id` / `<singular>_id`, índices descriptivos.
- Fechas en `timestamptz`; la zona horaria es configurable y nunca se fija en el código.
- Claves foráneas y restricciones en la base; no se confía solo en validaciones de aplicación.
- La autorización no se implementa con RLS: los repositorios aplican alcance en SQL/Servicios.
- Tablas de bitácora son de solo agregar; los eventos se escriben en la misma transacción que
  el cambio que describen.
- Los estados del dominio no se editan por SQL ad hoc: se cambian mediante acciones del servidor.
- Valores desconocidos se guardan como `NULL`; nunca se inventan datos.
- Rutas de archivos relativas en base; los archivos viven fuera de la base.

## Esquema

### Plataforma (existente)

- `public.users`: cuentas locales (`id uuid`, `email` único, `full_name`, `password_hash`,
  `is_active`, `created_at`, `updated_at`).
- `public.sessions`: sesiones opacas (`id`, `user_id`, `token_hash` único, `created_at`,
  `last_seen_at`, `expires_at`, `revoked_at`).
- `public.login_attempts`: intentos de acceso para límites y auditoría básica.
- `nexa_migrations.schema_migrations`: control interno del runner de migraciones (no es API).

Los roles y permisos se agregarán como datos del servidor cuando se defina el modelo de
autorización. No agregues tablas de dominio sin actualizar [negocio](negocio.md) y este archivo.
