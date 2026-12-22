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
- Límites y validación de archivos adjuntos y responsivas: las cargas viajan como JSON en
  base64 sujetas al `BODY_LIMIT_BYTES` global (1 MiB por defecto); no hay límites por tipo MIME
  ni antivirus. Evaluar multipart/streaming si se requieren archivos mayores.
- Administración y versionado detallado de plantillas de responsiva (el esquema guarda versión
  y snapshot legal).
- Entrega de notificaciones en tiempo real (SSE) frente a consulta periódica; las
  notificaciones internas ya están definidas como evento, el contador de no leídas se refresca
  periódicamente y SSE no está implementado.
- Reglas finas de transición de tiquetes (quién puede pausar, rechazar o cancelar en cada
  estado) y formato de los comentarios/respuestas.
- Política detallada de purga de auditoría (periodo, confirmación y alcance); la función
  administrativa ya existe y queda registrada, pero falta definir la política de operación.

## Límites técnicos actuales

- El esquema de dominio, la API de servidor y las pantallas de dominio del frontend existen.
- Sin SSE ni notificaciones en tiempo real; las notificaciones se consultan por API y el
  contador de no leídas se refresca cada 60 segundos.
- Sin reportes, exportaciones, importaciones ni QR.
- El selector para asignar un medio desde el detalle de personal muestra hasta 100 medios disponibles y no tiene búsqueda paginada.
- Sin sincronización offline; solo shell PWA.
- Sin recuperación de contraseña por correo ni envío de correos.
- Sin verificación de correo electrónico.
- La búsqueda global (`Ctrl/Cmd+K`) solo navega entre módulos; no busca tiquetes ni otros
  registros.
- La purga de auditoría usa una función `security definer`; el rol de aplicación no tiene
  DELETE sobre la bitácora y conserva permisos limitados en tablas de solo agregar.
- Registro de intentos de acceso básico; no hay bloqueo de cuenta configurable todavía.
