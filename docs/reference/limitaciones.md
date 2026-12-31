# Límites y decisiones abiertas

Este documento reúne lo que está pendiente o deliberadamente fuera de la base actual. No es una
lista de deseos: cada punto se resuelve con una decisión aprobada (y ADR si aplica) antes de
implementarse.

## Fuera de alcance por ahora

- Operación offline: la aplicación requiere conexión; solo la PWA base es instalable.
- Acceso temporal con QR y registro sin tarjeta.
- Reportes analíticos, exportaciones de otros módulos (Excel/PDF) e importación de inventario
  de medios; las exportaciones XLSX de personal, medios y por entregar sí están disponibles.
- Migración de datos desde la aplicación anterior: no es prioritaria ahora; si se retoma, será
  un proyecto aparte con ETL y validación.
- Delegación para actuar en nombre de otra cuenta.

## Detalles de diseño por definir

- Catálogo final de capacidades por módulo (hay una siembra inicial en la migración `0005`).
- Cómo se combina el alcance por edificios y unidades organizacionales en cada módulo.
- Horarios con varios rangos o turnos partidos por persona; el esquema actual considera un
  rango diario con días seleccionados.
- Si el número de empleado debe ser único (hoy es opcional y no único).
- Límites y validación de responsivas: las cargas viajan como JSON en
  base64 sujetas al `BODY_LIMIT_BYTES` global (1 MiB por defecto); no hay límites por tipo MIME
  ni antivirus. Evaluar multipart/streaming si se requieren archivos mayores.
- Las responsivas generadas usan una hoja limpia con encabezado de lugar y fecha, párrafos y
  bloque de firma; no hay logotipo, imagen de fondo ni plantillas visuales con diseño de marca.
  Los ajustes de instancia se limitan a organización, ciudad, monto de reposición y zona
  horaria.
- Entrega de notificaciones en tiempo real (SSE) frente a consulta periódica; las
  notificaciones internas ya están definidas como evento, el contador de no leídas se refresca
  periódicamente y SSE no está implementado.
- Reglas finas de transición de tiquets (quién puede pausar, rechazar o cancelar en cada
  estado) y formato de los comentarios/respuestas.
- Política detallada de purga de auditoría (periodo, confirmación y alcance); la función
  administrativa ya existe y queda registrada, pero falta definir la política de operación.

## Límites técnicos actuales

- El esquema de dominio, la API de servidor y las pantallas de dominio del frontend existen.
- Sin SSE ni notificaciones en tiempo real; las notificaciones se consultan por API y el
  contador de no leídas se refresca cada 60 segundos.
- Sin reportes ni QR; la importación de tiquets XLSX y las exportaciones XLSX de personal,
  medios y por entregar están disponibles. Las exportaciones generan el archivo en el servidor
  y respetan los filtros y el alcance del actor.
- Sin sincronización offline; solo shell PWA.
- Sin recuperación de contraseña por correo ni envío de correos.
- Sin verificación de correo electrónico.
- La importación de tiquets XLSX admite como máximo 2 MiB y 500 filas por archivo; no importa
  inventario de medios.
- La búsqueda global (`Ctrl/Cmd+K`) solo navega entre módulos; no busca tiquets ni otros
  registros.
- La purga de auditoría usa una función `security definer`; el rol de aplicación no tiene
  DELETE sobre la bitácora y conserva permisos limitados en tablas de solo agregar.
- Registro de intentos de acceso básico; no hay bloqueo de cuenta configurable todavía.
