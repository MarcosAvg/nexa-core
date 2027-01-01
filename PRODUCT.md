# Product

<!-- impeccable:product-schema 1 -->

---

## Platform

web

---

## Users

- **Personal operativo y gestores con alcance**: administran personas, medios de acceso, responsivas y tiquets de los edificios y unidades organizacionales que tienen asignados.
- **Cuentas administrativas**: gestionan cuentas, roles, capacidades, catálogos, estructura y auditoría.
- **Solicitantes con `tickets.create`**: piden altas, modificaciones, bloqueos, bajas, asignación o reposición de medios y reportan fallas; siguen sus tiquets y comentan.
- En el detalle de un tiquet, el usuario principal es **quien atiende** (revisa datos, resuelve, pausa o rechaza); el solicitante es lector secundario y da seguimiento.

---

## Product Purpose

Nexa es una plataforma autoalojable para gestionar el registro de accesos, el personal operativo, los medios de acceso, las responsivas, los tiquets de cambio, las notificaciones internas y la auditoría de una instancia. Es multiusuario, con roles y alcances configurables, PWA instalable y sin dependencia obligatoria de servicios externos.

Nexa no opera ni sincroniza sistemas de control de acceso: es agnóstica a ellos y lleva el registro de qué medio tiene qué permisos y quién lo tiene asignado. El éxito es que cada cambio de inventario quede autorizado, ejecutado, trazado y auditable.

---

## Positioning

Núcleo autónomo y agnóstico a proveedores y tecnologías de control de acceso: funciona completo por sí solo sobre PostgreSQL autoalojado y un único servidor Fastify, sin plataformas externas ni una segunda fuente de verdad obligatoria.

El alcance por edificios y unidades organizacionales se configura por usuario y está separado del rol, que agrupa un subconjunto del catálogo fijo de capacidades. Toda acción de inventario deja evento de auditoría en la misma transacción.

---

## Operating Context

- La instancia gestiona una organización con estructura física (edificios que contienen pisos y accesos especiales) y estructura organizacional independiente (unidades con jerarquía opcional y adscripción obligatoria del personal).
- Los cambios de inventario pueden ejecutarse directo con la capacidad de gestión del módulo o mediante tiquets individuales por persona o medio. Quien atiende un tiquet necesita `tickets.attend`, la capacidad del módulo y alcance sobre el recurso; no hay cadena de aprobación de varios pasos.
- Las responsivas se guardan como PDF inmutable en volumen privado con `file_sha256` calculado en el servidor. Las notificaciones son internas, sin correo. La auditoría es de solo agregar y admite purga administrativa registrada.
- PWA instalable para escritorio y móvil; el uso actual requiere conexión y la web habla solo con `/api` del mismo origen.
- Código, tablas y columnas en inglés; interfaz y documentación en español es-MX.

---

## Capabilities and Constraints

- Cuentas locales creadas solo por administradores; sin registro público, invitaciones por correo ni integraciones externas. La primera cuenta administradora se crea al iniciar una instancia sin cuentas.
- Roles como subconjuntos del catálogo fijo de capacidades; alcance por usuario sobre nodos físicos y unidades organizacionales, donde el alcance sobre un nodo cubre su subárbol. Sin RLS: la autorización vive en el servidor y un recurso fuera de alcance responde 404.
- Personal con estado administrativo activo, bloqueado o baja; situación de acceso derivada (sin acceso, parcial, completo) y el indicador derivado "en proceso". El edificio y piso base son ubicación administrativa, no accesos autorizados.
- Medios con ciclo disponible → asignado → entregado → disponible o baja (reversible mediante reactivación); una asignación activa por medio; la entrega respeta programación y responsiva según el tipo de medio; la reposición deja el medio anterior disponible o en baja.
- Tiquets individuales con tipos inmutables (alta, modificación, baja, bloqueo, asignación de medio, reporte de falla, reposición) y transiciones abiertas → en atención ↔ pausado → resuelto, rechazado o cancelado; sin reapertura ni vínculos entre tiquets.
- Responsivas generadas en la aplicación o adjuntadas como PDF firmado, sin edición ni borrado; la versión de plantilla y el texto legal quedan congelados en cada documento.
- Notificaciones internas con leído/no leído; sin SSE, el contador de no leídas se refresca periódicamente.
- Acceso provisional: medios de referencia por edificio, catálogo de motivos, registro de ingresos sin medio con snapshot de estado, pase temporal con QR interno por persona y tipo de medio (revocado al asignar/reemplazar el medio o al bloquear/dar de baja), verificación de solo lectura del QR externo de Mi Oficina, métricas y exportación XLSX dentro del alcance; sin PDF de pase. Responsivas y pases se pueden preparar por correo con `mailto:` (descarga del adjunto y envío en el cliente del usuario), guardando el correo de la persona si faltaba.
- Fuera de alcance por ahora: operación offline y sincronización, QR externo de otras plataformas distintas de Mi Oficina, reportes analíticos generales, migración de datos desde la aplicación anterior, delegación de cuenta, recuperación de contraseña por correo y verificación de correo.
- Límites técnicos vigentes: las cargas de responsivas viajan como JSON en base64 sujetas al `BODY_LIMIT_BYTES` global (1 MiB por defecto), sin límites por tipo MIME ni antivirus; el número de empleado es opcional y no único; el horario considera un rango diario con días seleccionados. El envío de correo no sale del servidor: el cliente de correo del usuario agrega el adjunto manualmente.

---

## Brand Commitments

- Nombre: Nexa (Nexa Core). Voz de interfaz operativa, clara y sobria, en español es-MX.
- No hay identidad visual externa confirmada ni activos de marca adicionales en el repositorio más allá del sistema visual implementado en la aplicación.

---

## Evidence on Hand

- Especificación de negocio aprobada en `docs/concepts/negocio.md`; vocabulario en `docs/concepts/dominio.md`; principios y estado del modelo de datos en `docs/concepts/datos.md`; arquitectura en `docs/concepts/arquitectura.md`.
- Convenciones de código en `docs/reference/convenciones-codigo.md`, criterios de autorización en `docs/reference/permisos.md`, límites y decisiones abiertas en `docs/reference/limitaciones.md`, entorno local en `docs/start/desarrollo.md` y despliegue en `deploy/README.md`.
- Implementación real de dominio en `apps/server` y `apps/web`, con migraciones SQL, pruebas Vitest contra PostgreSQL real y flujos Playwright.
- No hay clientes, testimonios, métricas de producto ni casos de estudio reales que puedan citarse como evidencia comercial. Los datos de semillas y pruebas son ficticios.

---

## Product Principles

- El núcleo funciona completo por sí solo; ninguna plataforma externa es obligatoria.
- Elegir la solución más simple y reversible que cumpla el requisito; no inventar reglas de negocio ni de seguridad.
- Nunca inventar datos: los valores desconocidos se guardan como `NULL` y no hay secretos en frontend, repositorio ni logs.
- Toda modificación de inventario se autoriza por capacidad y alcance y se registra en la auditoría dentro de la misma transacción.
- Los estados derivados se calculan y no se almacenan; las fechas usan `timestamptz` con zona horaria configurable.
- La documentación se actualiza en el mismo commit que cambia el comportamiento.

---

## Accessibility & Inclusion

- Las convenciones de interfaz exigen etiquetas, teclado, foco visible, contraste, texto alternativo y objetivos táctiles de 44 px en controles de interfaz.
- La aplicación ofrece tema claro, oscuro y automático mediante tokens CSS, y respeta `prefers-reduced-motion`.
- No se ha definido un estándar formal de accesibilidad (por ejemplo WCAG) ni requisitos de localización adicionales más allá del español es-MX.

---

[Volver al índice de documentación](docs/README.md)
