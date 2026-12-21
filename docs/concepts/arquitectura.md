# Arquitectura

Nexa Core es una PWA autoalojable: un servidor Fastify sirve la API y el SPA, PostgreSQL conserva
los registros y un volumen privado conservará responsivas y adjuntos cuando se implementen. Una
base corresponde a una instancia.

## Componentes y límites

| Componente    | Responsabilidad                                                                                  |
| ------------- | ------------------------------------------------------------------------------------------------ |
| `apps/web`    | SPA/PWA con Vite, React y TypeScript. Habla solo con `/api` del mismo origen.                    |
| `apps/server` | Fastify 5: API, sesiones, autorización, salud y ejecución de migraciones SQL.                    |
| PostgreSQL 17 | Datos, sesiones, identidades y dominio (documentado, por implementar), bitácora y restricciones. |
| Compose       | Base y app; la app aplica las migraciones pendientes al arrancar.                                |

La web no necesita SSR ni SEO detrás del acceso. Los componentes usan `features/*/api`; cada
feature expone su `index.ts` a los demás. Router organiza rutas y Query coordina datos del
servidor; Zod valida la frontera HTTP. No hay paquete compartido de contratos en esta base: el
servidor valida entradas y las pruebas de frontera detectan divergencias.

Tailwind y las primitivas de shadcn/ui comparten tokens semánticos y temas. Los formularios usan
React Hook Form y Zod. La lógica propia mantiene los límites de las
[convenciones](../reference/convenciones-codigo.md).

## Solicitud, sesión y autorización

1. La cookie opaca identifica una sesión; el servidor carga la cuenta y su estado actual.
2. La autorización vive en el servidor; no hay RLS ni consultas directas desde el navegador.
3. Las contraseñas locales se derivan con Argon2id. La cookie contiene un token aleatorio y la
   base solo su hash SHA-256; es `HttpOnly`, `SameSite=Lax` y `Secure` en producción.
4. Las sesiones tienen vencimiento absoluto e inactividad, actualización de uso acotada y
   revocación.
5. El primer administrador se crea bajo bloqueo cuando no hay cuentas; el alta se cierra después.
6. Las mutaciones con cookie comprueban el origen público; no se guarda un token de
   autenticación en `localStorage`.
7. Los límites de intentos de acceso se aplican por cuenta e IP.

El modelo de roles, capacidades y alcance está definido en
[permisos](../reference/permisos.md); la base todavía solo tiene las tablas de cuentas, sesiones
e intentos de acceso de plataforma.

## Persistencia y migraciones

Las migraciones SQL de `apps/server/db/migrations/` son la única definición ejecutable del
esquema. Drizzle ejecuta SQL parametrizado y transacciones con tipos explícitos de resultado; no
hay un esquema TypeScript paralelo generado por introspección.

El rol dueño (`MIGRATION_DATABASE_URL`) ejecuta las migraciones y puede hacer DDL; el rol de
aplicación (`nexa_app`) tiene permisos limitados y no es dueño de objetos. Cada archivo se aplica
bajo advisory lock; los SQL ya integrados no se editan. El runner verifica hashes del historial.

## Tiempo real y archivos

SSE y almacenamiento privado en volumen están previstos en la arquitectura, pero **no
implementados** en esta base. El dominio ya define responsivas y adjuntos de tiquetes que usarán
el volumen privado cuando se implementen. La operación offline queda fuera por ahora; no agregues
infraestructura de sincronización offline sin una decisión aprobada.

## Pruebas

- Vitest sin base: configuración, contratos, formularios y lógica pura.
- Vitest contra PostgreSQL real: migraciones, sesiones, autorización y rutas HTTP críticas.
- Playwright: flujos de usuario críticos (`@smoke`).
