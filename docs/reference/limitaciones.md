# Límites y decisiones abiertas

Este documento reúne lo que está pendiente o deliberadamente fuera de la base actual. No es una
lista de deseos: cada punto se resuelve con una decisión aprobada (y ADR si aplica) antes de
implementarse.

## Fuera de alcance por ahora

- Operación offline: la aplicación requiere conexión; solo la PWA base es instalable.
- Acceso temporal con QR y registro sin tarjeta.
- Reportes, exportaciones (Excel/PDF) e importaciones.
- Migración de datos desde la aplicación anterior: no es prioritaria ahora; si se retoma, será
  un proyecto aparte con ETL y validación.
- Delegación para actuar en nombre de otra cuenta.

## Detalles de diseño por definir

- Catálogo final de capacidades por módulo (hay una siembra inicial en la migración `0005`).
- Estructura exacta del alcance por usuario y cómo se combina entre nodos físicos y unidades
  organizacionales según el módulo.
- Horarios con varios rangos o turnos partidos por persona; el esquema actual considera un
  rango diario con días seleccionados.
- Si el número de empleado debe ser único (hoy es opcional y no único) y si el folio de medio
  debe ser obligatorio para ciertos tipos.
- Límites y validación de archivos adjuntos y responsivas (tamaño máximo, tipos permitidos,
  resguardo en respaldo del volumen).
- Administración y versionado detallado de plantillas de responsiva (el esquema guarda versión
  y snapshot legal).
- Entrega de notificaciones en tiempo real (SSE) frente a consulta periódica; las
  notificaciones internas ya están definidas como evento, pero SSE no está implementado.
- Reglas finas de transición de tiquetes (quién puede pausar, rechazar o cancelar en cada
  estado) y formato de los comentarios/respuestas.
- Política detallada de purga de auditoría (periodo, confirmación y alcance); el rol de
  aplicación no tiene DELETE sobre la bitácora y falta la función/acción administrativa.
- Asignación del rol administrador inicial al crear la primera cuenta (el esquema ya tiene
  `users.role_id`; el servidor actual aún no lo asigna).

## Límites técnicos del esqueleto actual

- El esquema de dominio existe en migraciones `0003`–`0011`, pero no hay servicios, rutas ni
  pantallas funcionales de negocio.
- Sin enforcement de roles/permisos en el servidor todavía: solo existe la primera cuenta
  administradora y el esquema de autorización.
- Sin SSE, adjuntos operativos, almacenamiento de archivos, reportes, importaciones ni QR.
- Sin sincronización offline; solo shell PWA.
- Sin recuperación de contraseña por correo ni envío de correos.
- Sin verificación de correo electrónico.
- El rol de aplicación tiene permisos limitados en el esquema de dominio (bitácora y documentos
  firmados solo INSERT/SELECT, sin DELETE en varias tablas); falta implementar las acciones del
  servidor que los usan y la función de purga de auditoría.
- Registro de intentos de acceso básico; no hay bloqueo de cuenta configurable todavía.
