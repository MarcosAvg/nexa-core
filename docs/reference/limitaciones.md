# Límites y decisiones abiertas

Este documento reúne lo que está pendiente o deliberadamente fuera de la base actual. No es una
lista de deseos: cada punto se resuelve con una decisión aprobada (y ADR si aplica) antes de
implementarse.

---

## Fuera de alcance por ahora

- Operación offline: la aplicación requiere conexión; solo la PWA base es instalable.
- Reportes analíticos y exportaciones de otros módulos (Excel/PDF); las exportaciones XLSX de
  personal, medios, por entregar y acceso provisional, las exportaciones del conteo de uso de
  medios (XLSX y ZIP), y las importaciones XLSX de tiquets, personal y medios sí están
  disponibles.
- Delegación para actuar en nombre de otra cuenta.

---

## Límites del acceso provisional

- El pase temporal se comparte como imagen PNG, enlace copiado o correo preparado con
  `mailto:` (con el enlace en el cuerpo y el QR descargado para adjuntar); no genera PDF
  firmado ni lo envía el servidor.
- El escáner reconoce el QR de Mi Oficina y lo verifica mediante el servidor (solo lectura,
  sin historial). Otras plataformas externas no están soportadas.
- La verificación de Mi Oficina depende de que el servidor tenga acceso a internet y de que el
  servicio externo responda en un máximo de 12 s; el host y el contrato están fijados a esa
  plataforma.
- La exportación de acceso provisional es un libro XLSX de tres hojas; no incluye el ZIP por
  dependencia de la aplicación anterior.
- Las métricas se calculan al consultar los registros, sin tablas de agregados.
- La persona externa no crea un expediente ni un catálogo reutilizable de visitantes: sus
  datos se guardan en cada registro y las métricas cuentan cada registro externo como una
  persona propia.
- El piso es obligatorio en registros nuevos (manuales y escaneo de pase); los registros
  históricos anteriores a la migración `0043` pueden conservarse sin piso y se muestran con
  «—».

---

## Límites del conteo de uso de medios

- No hay historial persistido: no se guarda el archivo ni los resultados, y no se pueden comparar
  cargas entre sí.
- El archivo debe ser `.xlsx` de hasta 2 MiB y 5000 filas; las peticiones aceptan hasta 4 MiB
  de cuerpo JSON base64 con un límite por ruta.
- Se cruza un solo tipo de medio configurado a la vez; no hay análisis de varios tipos
  simultáneos.
- Las exportaciones repetidas y los cambios de umbral reparsean el archivo y recalculan al
  momento.
- El cruce solo considera medios del tipo configurado con asignación activa; no incluye medios
  disponibles sin asignar ni otros tipos.

---

## Detalles de diseño por definir

- Horarios con varios rangos o turnos partidos por persona; el esquema actual considera un
  rango diario con días seleccionados.
- Si el número de empleado debe ser único (hoy es opcional y no único).
- Límites y validación de responsivas: las cargas viajan como JSON en
  base64 sujetas al `BODY_LIMIT_BYTES` global (1 MiB por defecto); no hay límites por tipo MIME
  ni antivirus. Evaluar multipart/streaming si se requieren archivos mayores.
- Las responsivas generadas usan el formato carta con encabezado de lugar y fecha, título,
  párrafos, firma y un fondo PNG/JPG opcional por plantilla (puede incluir logos); no hay
  editor visual por coordenadas ni múltiples capas de imagen. Los ajustes de instancia se
  limitan a organización, ciudad, monto de reposición, zona horaria, plantillas de correo de
  pase y responsiva (asunto y cuerpo en texto plano con marcadores), y tipo de medio y umbral de
  bajo uso del conteo de uso.
- La migración temporal desde la instancia anterior vive en el módulo `legacy_import`, se
  opera según la [guía de migración](../start/migracion-legado.md) y se retirará después del
  corte; el origen se configura con `LEGACY_DATABASE_URL` de solo lectura. El snapshot temporal
  contiene datos personales y firmas hasta su limpieza. No se importan el acceso provisional
  viejo (se arranca desde cero), el historial general de la app anterior, los documentos
  huérfanos, las asignaciones sin medio ni los ajustes sin equivalente; las fechas de
  programación/entrega ausentes y la versión por documento se registran como aproximadas o
  limitaciones en el reporte.
- Entrega de notificaciones en tiempo real (SSE) frente a consulta periódica; las
  notificaciones internas ya están definidas como evento, el contador de no leídas se refresca
  periódicamente y SSE no está implementado.
- Política detallada de purga de auditoría (periodo, confirmación y alcance); la función
  administrativa ya existe y queda registrada, pero falta definir la política de operación.
- Limpieza del esquema temporal `legacy_import` y de la capacidad `legacy_import.manage` al
  cerrar la migración; requiere una migración de retiro posterior.

---

## Límites técnicos actuales

- El esquema de dominio, la API de servidor y las pantallas de dominio del frontend existen.
- Sin SSE ni notificaciones en tiempo real; las notificaciones se consultan por API y el
  contador de no leídas se refresca cada 60 segundos.
- Sin reportes analíticos generales ni QR externo; el acceso provisional incluye QR temporal
  interno y exportación XLSX de evidencia, reincidencia y detalle. Las exportaciones XLSX de
  personal, medios y por entregar, las exportaciones del conteo de uso de medios y las
  importaciones XLSX de tiquets, personal y medios están disponibles; las exportaciones generan
  el archivo en el servidor y respetan los filtros y el alcance del actor.
- Sin sincronización offline; solo shell PWA.
- Sin recuperación de contraseña por correo ni envío automático desde el servidor: los correos
  de responsivas y pases se preparan con `mailto:` en el cliente del usuario usando las
  plantillas configurables, y los adjuntos se agregan a mano.
- Sin verificación de correo electrónico.
- Las importaciones XLSX de tiquets, personal y medios admiten como máximo 2 MiB y 500 filas
  por archivo; la de tiquets no importa inventario de medios (esa carga tiene su propio flujo).
  Las importaciones directas de personal y medios solo crean registros nuevos: no actualizan
  existentes, no crean tiquets y la de medios no asigna ni cambia estados. Todas ofrecen reporte
  XLSX de conflictos (hojas Resumen y Detalle) sin crear registros.
- La búsqueda global (`Ctrl/Cmd+K`) busca módulos, personal por nombre/correo/teléfono y
  medios por folio/persona dentro del alcance; sigue sin buscar tiquets ni otros registros.
- El crecimiento de plantilla solo cuenta altas por `created_at`; usa la unidad, edificio y
  piso base actuales de cada persona y no descuenta bajas ni cambios históricos.
- La purga de auditoría usa una función `security definer`; el rol de aplicación no tiene
  DELETE sobre la bitácora y conserva permisos limitados en tablas de solo agregar.
- Registro de intentos de acceso básico; no hay bloqueo de cuenta configurable todavía.

---

[Volver al índice de documentación](../README.md)
