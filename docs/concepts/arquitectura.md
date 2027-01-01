# Arquitectura

Nexa Core es una PWA autoalojable: un servidor Fastify sirve la API y el SPA, PostgreSQL conserva
los registros y un volumen privado contiene las responsivas, los fondos de plantillas y los
demás archivos privados. Una base corresponde a una instancia.

---

## Componentes y límites

| Componente    | Responsabilidad                                                               |
| ------------- | ----------------------------------------------------------------------------- |
| `apps/web`    | SPA/PWA con Vite, React y TypeScript. Habla solo con `/api` del mismo origen. |
| `apps/server` | Fastify 5: API, sesiones, autorización, salud y ejecución de migraciones SQL. |
| PostgreSQL 17 | Datos, sesiones, identidades, esquema de dominio, bitácora y restricciones.   |
| Compose       | Base y app; la app aplica las migraciones pendientes al arrancar.             |

La web no necesita SSR ni SEO detrás del acceso. Los componentes usan `features/*/api`; cada
feature expone su `index.ts` a los demás. Router organiza rutas y Query coordina datos del
servidor; Zod valida la frontera HTTP. No hay paquete compartido de contratos en esta base: el
servidor valida entradas y las pruebas de frontera detectan divergencias.

Tailwind y las primitivas de shadcn/ui comparten tokens semánticos y temas. Los formularios usan
React Hook Form y Zod. La lógica propia mantiene los límites de las
[convenciones](../reference/convenciones-codigo.md).

La interfaz usa un armazón responsive: en escritorio (`lg+`) una barra lateral flotante y
colapsable con navegación agrupada, y una barra superior con ruta, búsqueda de módulos,
notificaciones, tema y cuenta; por debajo de `lg`, una barra superior compacta y una barra
inferior con tres destinos primarios y una hoja «Más» con el resto. Los detalles de persona,
medio y tiquet ocultan la barra inferior y muestran sus acciones primarias en una barra fija.
La navegación se filtra por capacidades en el cliente y el servidor vuelve a autorizar cada
solicitud.

Las listas de dominio usan una tabla densa en escritorio y tarjetas en móvil, con filtros en
popover o hoja inferior y chips activos. El tablero de inicio resume conteos reales de los
módulos permitidos. Los catálogos respetan el orden manual configurado, los folios de medios se
ordenan en orden natural (`0038`) y la búsqueda de listados tolera acentos y errores de captura
mediante `unaccent` y `pg_trgm` (`0020`). El modo de color (claro, oscuro o sistema) se guarda
en el navegador y aplica los tokens semánticos compartidos.

---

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
[permisos](../reference/permisos.md). La base incluye el esquema de dominio (`0003`–`0039`); el
servidor expone autenticación, autorización, estructura, personal, medios, responsivas,
entregas pendientes, tiquets, notificaciones, auditoría, acceso provisional, exportaciones
XLSX, tablero y el módulo temporal `legacy_import`; la web consume esos módulos.

---

## Persistencia y migraciones

Las migraciones SQL de `apps/server/db/migrations/` son la única definición ejecutable del
esquema. Drizzle ejecuta SQL parametrizado y transacciones con tipos explícitos de resultado; no
hay un esquema TypeScript paralelo generado por introspección.

El rol dueño (`MIGRATION_DATABASE_URL`) ejecuta las migraciones y puede hacer DDL; el rol de
aplicación (`nexa_app`) tiene permisos limitados y no es dueño de objetos. Cada archivo se aplica
bajo advisory lock; los SQL ya integrados no se editan. El runner verifica hashes del historial.

---

## Tiempo real y archivos

El almacenamiento privado en volumen (`FILES_DIR`) guarda responsivas generadas o adjuntadas,
fondos de plantillas y documentos del módulo temporal de migración. SSE sigue previsto pero
**no implementado**; las notificaciones se consultan por API y el contador de no leídas se
refresca periódicamente. La operación offline queda fuera por ahora; no agregues infraestructura
de sincronización offline sin una decisión aprobada.

---

## Pruebas

- Vitest sin base: configuración, contratos, formularios y lógica pura.
- Vitest contra PostgreSQL real: migraciones, sesiones, autorización y rutas HTTP críticas.
- Playwright: flujos de usuario críticos (`@smoke`).

---

[Volver al índice de documentación](../README.md)
