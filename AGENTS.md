# Nexa Core — Guía para asistentes de código

Nexa es una plataforma propia y autónoma para la **gestión general de accesos, personal
operativo, medios de acceso, solicitudes internas, auditoría y reportes**: multiusuario, con
roles y alcances, PWA (escritorio y móvil), autoalojable y open source.

Este archivo orienta a asistentes que trabajan en el repositorio. No define reglas de negocio:
la autoridad es la [especificación](docs/concepts/negocio.md), el vocabulario está en
[dominio](docs/concepts/dominio.md) y el estilo en
[convenciones](docs/reference/convenciones-codigo.md).

---

## 1. Independencia del núcleo

- El núcleo funciona completo por sí solo, sin plataformas externas ni una segunda fuente de
  verdad obligatoria.
- Infraestructura prevista: PostgreSQL 17 autoalojado y un único servidor Fastify. La web habla
  solo con `/api` del mismo origen; el modelo de datos es Postgres estándar.
- **Estado:** reglas, flujos, esquema SQL, API de servidor y pantallas de dominio
  implementados. No inventes reglas fuera de la documentación aprobada: si algo no está
  documentado, pregunta o regístralo en [limitaciones](docs/reference/limitaciones.md).

---

## 2. Modo de trabajo

- Elige la opción más simple y reversible. Si la decisión importa (librería, estructura,
  patrón), regístrala en `docs/decisions/NNNN-titulo.md`.
- Trabaja en ciclos pequeños: una tarea, sus pruebas y su commit.
- No inventes reglas de negocio ni de seguridad. Si una regla no está documentada, pregunta
  antes de asumirla.
- No debilites ni borres pruebas, reglas de lint o de tipos para conseguir un resultado verde.
- Las pruebas, el linter y el verificador de tipos son la comprobación. Nada está terminado
  hasta que pasan; muestra su salida real y no afirmes que algo funciona sin ejecutarlo.
- Siempre actualiza la versión de desarrollo al terminar un cambio: aplica las migraciones a
  la base de desarrollo con `pnpm --filter @nexa/server db:migrate`, sin hacer reset ni borrar
  datos.

---

## 3. Stack

- Monorepo pnpm (no uses npm ni yarn): `apps/web`, `apps/server`, `deploy/`, `docs/`.
- Frontend: Vite + React + TypeScript (SPA/PWA). Sin meta-framework.
- UI: Tailwind + shadcn/ui. Gráficas: Recharts (componente `chart` de shadcn/ui). No uses
  ECharts.
- Datos: TanStack Router (rutas por carpetas), TanStack Query, TanStack Table.
- Formularios: React Hook Form + Zod.
- Backend: PostgreSQL 17 + Drizzle + Fastify 5 + TypeScript; autenticación local con sesiones
  opacas, SSE y almacenamiento privado en volumen.
- Pruebas: Vitest contra PostgreSQL real (servidor y base), Vitest (web) y Playwright (flujos).
- Offline: pendiente de definición. No introduzcas Dexie/outbox ni sincronización hasta tener
  una decisión aprobada; la PWA base solo cubre el shell.

---

## 4. Comandos

| Comando                                                          | Qué hace                                                                      |
| ---------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `pnpm dev`                                                       | Servidor de desarrollo (web + API)                                            |
| `pnpm lint` / `pnpm typecheck` / `pnpm test:unit` / `pnpm build` | Chequeos individuales                                                         |
| `pnpm test:e2e:smoke`                                            | Flujos críticos de Playwright (`@smoke`)                                      |
| `pnpm check:docs`                                                | Enlaces relativos de la documentación                                         |
| `pnpm db:start` / `pnpm db:reset` / `pnpm db:seed`               | PostgreSQL local / reconstruir base local / datos ficticios                   |
| `pnpm test:db:start` / `pnpm test:db`                            | PostgreSQL desechable de pruebas / integración contra PostgreSQL real         |
| `pnpm check:fast`                                                | Ciclo local: lint + typecheck + unitarias                                     |
| `pnpm check:static`                                              | Docs, fronteras de dependencias y knip                                        |
| `pnpm check`                                                     | Compuerta completa: lint + tipos + estáticos + unitarias + PostgreSQL + build |

---

## 5. Reglas de oro (no negociables)

1. Todo cambio de base de datos es una migración en `apps/server/db/migrations/`. Nunca edites
   una migración ya integrada a `main`: agrega otra.
2. No hay RLS: la autorización vive en el servidor (`can`/alcance en servicios y repositorios).
   Toda tabla y consulta nueva lleva pruebas de permisos positivas y negativas.
3. Los secretos de base y sesión jamás van al frontend, al repositorio ni a los logs.
4. Los componentes no llaman a `/api` directamente: usan `features/*/api`. Un feature solo
   importa el `index.ts` de otro.
5. La lógica de negocio va en servicios del servidor y funciones puras, con pruebas.
6. Nunca inventes datos. Los valores desconocidos se guardan como `NULL`.
7. Fechas en `timestamptz`; zona horaria configurable, nunca fija en el código.
8. Código, tablas y columnas en inglés. Textos de interfaz y documentación en español (es-MX).
9. Actualiza la documentación en el mismo commit que cambia el comportamiento.
10. Estilo y límites: `docs/reference/convenciones-codigo.md`. Negocio y flujos:
    `docs/concepts/negocio.md`.

---

## 6. Límites: requieren confirmación explícita

Nunca, sin que quien mantiene el proyecto lo pida claramente en la sesión:

- `git push --force`, `git reset --hard` con trabajo sin confirmar, borrar ramas remotas.
- `rm -rf` fuera del proyecto, `sudo`, instalar paquetes globales, `curl ... | sh`.
- Leer, mostrar o registrar el contenido de `.env` o de cualquier clave.
- Tocar producción o la nube real: despliegues, DNS, servidor, bases gestionadas.
- Debilitar o borrar pruebas, reglas de lint o de tipos para que algo pase.
- Añadir una dependencia sin verificar que existe en el registro, que es la oficial, que está
  mantenida y que su licencia es compatible (MIT, Apache-2.0, BSD, ISC), y sin justificarla en
  el commit.

---

## 7. Cómo verificar

- Durante el desarrollo corre `pnpm check:fast`; no repitas la compuerta completa tras cada
  edición.
- Antes de cada merge a `main` corre `pnpm check` completo una vez. Para migraciones, ejecuta
  toda la integración de PostgreSQL.
- Para librerías que cambian rápido (TanStack Router, shadcn/ui, Drizzle, Fastify,
  vite-plugin-pwa): no confíes en la memoria. Revisa los tipos instalados en `node_modules` o
  la documentación oficial de la versión instalada.
- Si un comando falla, lee el error completo. Tras 3 intentos sin avance, cambia de enfoque o
  registra el bloqueo. Todo bug corregido lleva una prueba que lo reproduce.

---

## 8. Proceso por tarea

1. Lee la especificación, las convenciones y los límites vigentes.
2. Crea una rama (`feat/...`, `fix/...`, `docs/...`, `refactor/...`, `chore/...`) y haz commits
   pequeños con Conventional Commits.
3. Escribe o actualiza pruebas, implementa y corre las pruebas afectadas.
4. Antes de integrar, corre `pnpm check` completo una vez. Integra a `main` solo con la
   compuerta en verde.
5. Actualiza la documentación y limitaciones cuando cambie el comportamiento o un pendiente.

---

## 9. Documentos del proyecto

- `README.md`: presentación y entradas principales.
- `docs/start/desarrollo.md`: entorno local, pruebas y solución de problemas.
- `docs/concepts/negocio.md`: alcance y reglas de negocio (borrador por definir).
- `docs/concepts/dominio.md`: vocabulario del dominio.
- `docs/concepts/datos.md`: principios y estado del modelo de datos.
- `docs/concepts/arquitectura.md`: componentes, decisiones y límites técnicos.
- `docs/reference/convenciones-codigo.md`: estructura, estilo, pruebas, SQL y git.
- `docs/reference/limitaciones.md`: límites conocidos y decisiones abiertas.
- `docs/reference/permisos.md`: criterios de autorización, alcance y capacidades.
- `docs/reference/configuracion.md`: variables de entorno y Compose.
- `docs/start/operacion.md`: guía de uso y operación diaria.
- `docs/start/migracion-legado.md`: módulo temporal de migración.
- `docs/decisions/`: decisiones de arquitectura (ADR).
- `deploy/README.md`: instalación, respaldo, restauración y actualización.
- `prompts/`: prompts de arranque y definición para asistentes.
