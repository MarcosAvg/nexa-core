# Configuración

Los valores se leen del entorno y se validan con Zod al arrancar el servidor. No hay secretos
en el repositorio ni variables privadas en el bundle web.

---

## Archivos de entorno

| Archivo             | Uso                                                                  |
| ------------------- | -------------------------------------------------------------------- |
| `.env.example`      | Plantilla para una instancia self-hosted (copiar a `.env`).          |
| `.env.dev.example`  | Plantilla para desarrollo local (copiar a `.env.dev`).               |
| `.env.test.example` | Valores del PostgreSQL desechable de pruebas (copiar a `.env.test`). |

`.env`, `.env.dev` y `.env.test` no se versionan.

---

## Variables del servidor

| Variable                                       | Obligatoria    | Descripción                                                                                                      |
| ---------------------------------------------- | -------------- | ---------------------------------------------------------------------------------------------------------------- |
| `NODE_ENV`                                     | no             | `development`, `test` o `production` (por defecto `development`).                                                |
| `HOST`                                         | no             | Interfaz de escucha (por defecto `0.0.0.0`).                                                                     |
| `PORT`                                         | no             | Puerto HTTP (por defecto `3100`).                                                                                |
| `DATABASE_URL`                                 | sí             | Conexión del rol de aplicación (por defecto `nexa_app`).                                                         |
| `MIGRATION_DATABASE_URL`                       | migraciones    | Conexión del rol dueño que ejecuta migraciones.                                                                  |
| `LEGACY_DATABASE_URL`                          | solo migración | Conexión de solo lectura a la base anterior para el módulo temporal de importación; no se expone ni se registra. |
| `NEXA_APP_PASSWORD`                            | primera vez    | Contraseña con la que el runner crea el rol `nexa_app`.                                                          |
| `STATIC_DIR`                                   | producción     | Directorio con el SPA compilado que sirve el servidor.                                                           |
| `FILES_DIR`                                    | no             | Volumen privado de responsivas (por defecto `data/files`).                                                       |
| `LOG_LEVEL`                                    | no             | Nivel de logs de Fastify (por defecto `info`).                                                                   |
| `TRUST_PROXY`                                  | no             | Confiar en cabeceras del proxy inverso.                                                                          |
| `BODY_LIMIT_BYTES`                             | no             | Límite del cuerpo HTTP (1 MiB por defecto).                                                                      |
| `HEALTH_TIMEOUT_MS`                            | no             | Tiempo máximo de la verificación de salud de la base (2 s por defecto).                                          |
| `SESSION_COOKIE_NAME`                          | no             | Nombre de la cookie de sesión (por defecto `nexa_session`).                                                      |
| `SESSION_ABSOLUTE_TTL_HOURS`                   | no             | Vida absoluta de la sesión (168 h por defecto).                                                                  |
| `SESSION_IDLE_TTL_HOURS`                       | no             | Inactividad máxima (24 h por defecto).                                                                           |
| `SESSION_TOUCH_INTERVAL_SECONDS`               | no             | Intervalo mínimo para actualizar la última actividad de la sesión (60 s por defecto).                            |
| `LOGIN_MAX_ATTEMPTS` / `LOGIN_MAX_IP_ATTEMPTS` | no             | Límites de intentos por ventana.                                                                                 |
| `LOGIN_WINDOW_MINUTES`                         | no             | Ventana de intentos fallidos (15 min por defecto).                                                               |
| `PASSWORD_MIN_LENGTH`                          | no             | Longitud mínima de contraseña (12 por defecto).                                                                  |
| `NEXA_ENV_FILE`                                | solo scripts   | Ruta alternativa al archivo de entorno de desarrollo; `/dev/null` desactiva su carga (lo usan las pruebas E2E).  |

`DATABASE_URL` y `MIGRATION_DATABASE_URL` deben usar `postgres://` o `postgresql://`. Las
contraseñas de base se generan en hexadecimal para poder insertarse en la URL sin escapes.

En desarrollo, si `.env.dev` define `POSTGRES_OWNER_PASSWORD`, `NEXA_APP_PASSWORD` y `DB_PORT`,
el servidor deriva `MIGRATION_DATABASE_URL` (rol `nexa_owner`) y `DATABASE_URL` (rol
`nexa_app`) sobre `127.0.0.1` y la base `nexa_dev`. En producción y contenedores las URLs se
pasan explícitamente.

---

## Variables de Compose

`compose.yaml` y `compose.dev.yaml` leen variables adicionales del archivo `.env`. La imagen
publicada se descarga de GHCR; para construir desde el código fuente se usa el override
`compose.build.yaml` (`docker compose -f compose.yaml -f compose.build.yaml up -d --build`).

| Variable                                                                                                                                     | Uso                                                                                     |
| -------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `POSTGRES_DB` / `POSTGRES_OWNER_USER`                                                                                                        | Nombre de la base y del rol dueño (por defecto `nexa` / `nexa_owner`).                  |
| `POSTGRES_OWNER_PASSWORD`                                                                                                                    | Contraseña del rol dueño; obligatoria en producción.                                    |
| `NEXA_APP_PASSWORD`                                                                                                                          | Contraseña del rol limitado `nexa_app`; la usa el runner de migraciones la primera vez. |
| `APP_PORT`                                                                                                                                   | Puerto publicado en `127.0.0.1` para el proxy inverso (3100 por defecto).               |
| `NEXA_IMAGE`                                                                                                                                 | Imagen de la aplicación en Compose (por defecto `ghcr.io/marcosavg/nexa-core:latest`).  |
| `NEXA_VERSION` / `NEXA_REVISION`                                                                                                             | Solo al construir localmente con `compose.build.yaml`; se guardan como labels OCI.      |
| `POSTGRES_SHARED_BUFFERS`, `POSTGRES_EFFECTIVE_CACHE_SIZE`, `POSTGRES_WORK_MEM`, `POSTGRES_MAINTENANCE_WORK_MEM`, `POSTGRES_MAX_CONNECTIONS` | Ajustes opcionales de PostgreSQL.                                                       |
| `SESSION_COOKIE_NAME`, `BODY_LIMIT_BYTES`, `LOG_LEVEL`                                                                                       | Los reenvía el servicio `app` al contenedor.                                            |

El contenedor de la aplicación recibe también `MIGRATION_DATABASE_URL` y `NEXA_APP_PASSWORD`
para ejecutar las migraciones al arrancar. Quedan en la configuración del contenedor, visibles
con `docker inspect`; no los expongas a usuarios sin acceso a Docker.

---

[Volver al índice de documentación](../README.md)
