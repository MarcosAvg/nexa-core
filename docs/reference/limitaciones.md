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

- Si una cuenta puede tener uno o varios roles y qué comportamiento tiene eliminar un rol con
  cuentas asignadas.
- Comportamiento de eliminación de catálogos o nodos en uso (bloquear o desactivar).
- Catálogo final de capacidades por módulo.
- Estructura exacta del alcance por usuario y cómo se combina entre nodos físicos y unidades
  organizacionales según el módulo.
- Horarios con varios rangos o turnos partidos por persona; el modelo aprobado considera un
  rango diario con días seleccionados.
- Si el número de empleado debe ser único o solo opcional; unicidad del folio cuando existe.
- Límites y validación de archivos adjuntos y responsivas (tamaño máximo, tipos permitidos,
  resguardo en respaldo del volumen).
- Administración y versionado detallado de plantillas de responsiva.
- Entrega de notificaciones en tiempo real (SSE) frente a consulta periódica; las
  notificaciones internas ya están definidas como evento, pero SSE no está implementado.
- Reglas finas de transición de tiquetes (quién puede pausar, rechazar o cancelar en cada
  estado) y formato de los comentarios/respuestas.
- Política detallada de purga de auditoría (periodo, confirmación y alcance).

## Límites técnicos del esqueleto actual

- Sin tablas de dominio, sin flujo de tiquetes y sin pantallas funcionales de negocio.
- Sin roles ni permisos granulares: solo existe la primera cuenta administradora.
- Sin SSE, adjuntos, almacenamiento de archivos, reportes, importaciones ni QR.
- Sin sincronización offline; solo shell PWA.
- Sin recuperación de contraseña por correo ni envío de correos.
- Sin verificación de correo electrónico.
- La migración de arranque usa el rol dueño; el rol de aplicación tiene permisos limitados
  pero la separación de privilegios todavía no cubre objetos de dominio.
- Registro de intentos de acceso básico; no hay bloqueo de cuenta configurable todavía.
