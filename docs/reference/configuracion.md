# Configuración

Los valores se leen del entorno y se validan con Zod al arrancar el servidor. No hay secretos
en el repositorio ni variables privadas en el bundle web.

## Archivos de entorno

| Archivo             | Uso                                                                  |
| ------------------- | -------------------------------------------------------------------- |
| `.env.example`      | Plantilla para una instancia self-hosted (copiar a `.env`).          |
| `.env.dev.example`  | Plantilla para desarrollo local (copiar a `.env.dev`).               |
| `.env.test.example` | Valores del PostgreSQL desechable de pruebas (copiar a `.env.test`). |

`.env`, `.env.dev` y `.env.test` no se versionan.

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
| `SESSION_COOKIE_NAME`                          | no             | Nombre de la cookie de sesión (por defecto `nexa_session`).                                                      |
| `SESSION_ABSOLUTE_TTL_HOURS`                   | no             | Vida absoluta de la sesión (168 h por defecto).                                                                  |
| `SESSION_IDLE_TTL_HOURS`                       | no             | Inactividad máxima (24 h por defecto).                                                                           |
| `LOGIN_MAX_ATTEMPTS` / `LOGIN_MAX_IP_ATTEMPTS` | no             | Límites de intentos por ventana.                                                                                 |
| `LOGIN_WINDOW_MINUTES`                         | no             | Ventana de intentos fallidos (15 min por defecto).                                                               |
| `PASSWORD_MIN_LENGTH`                          | no             | Longitud mínima de contraseña (12 por defecto).                                                                  |

`DATABASE_URL` y `MIGRATION_DATABASE_URL` deben usar `postgres://` o `postgresql://`. Las
contraseñas de base se generan en hexadecimal para poder insertarse en la URL sin escapes.

En desarrollo, si `.env.dev` define `POSTGRES_OWNER_PASSWORD`, `NEXA_APP_PASSWORD` y `DB_PORT`,
el servidor deriva `MIGRATION_DATABASE_URL` (rol `nexa_owner`) y `DATABASE_URL` (rol
`nexa_app`) sobre `127.0.0.1` y la base `nexa_dev`. En producción y contenedores las URLs se
pasan explícitamente.
