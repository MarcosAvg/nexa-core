# Operación de la instancia

Guía práctica para usar Nexa Core en el día a día. Las reglas completas viven en
[negocio](../concepts/negocio.md); los criterios de autorización, en
[permisos](../reference/permisos.md).

---

## Acceso y cuentas

- No hay registro público. La primera cuenta administradora se crea desde la pantalla de acceso
  cuando la base no tiene cuentas; después el alta de cuentas queda solo para quien tenga
  `users.manage`.
- Cada cuenta tiene un rol (capacidades) y un alcance independiente por edificios y/o unidades
  organizacionales. Si se asignan ambos tipos, el recurso debe estar en los dos.
- Las cuentas pueden eliminarse desde **Usuarios**. Si tienen historial se conservan como
  cuenta eliminada, sin acceso ni vínculo con personal, y su correo queda libre; si no tienen
  historial se borran físicamente. No se puede eliminar la propia cuenta ni dejar la instancia
  sin una cuenta administradora.
- La sesión usa cookie `HttpOnly`; en producción es obligatorio publicar la instancia por
  HTTPS. Los parámetros de sesión y contraseña se describen en
  [configuración](../reference/configuracion.md).
- No hay recuperación de contraseña por correo ni verificación de correo.

---

## Roles y alcance

Una instalación limpia recibe el rol **Administrador** al crear la primera cuenta y estos roles
por defecto (`0034`), que se pueden editar o eliminar:

| Rol                 | Enfoque principal                                                        |
| ------------------- | ------------------------------------------------------------------------ |
| Administrador       | Todas las capacidades y alcance global.                                  |
| Gestor de accesos   | Personal, medios, responsivas y tiquets de su alcance.                   |
| Operador de tiquets | Atiende tiquets y gestiona personal y medios de su alcance.              |
| Consulta            | Solo lectura de inventario, tiquets, responsivas y auditoría.            |
| Solicitante         | Crea y da seguimiento a sus tiquets; ve personal y medios de su alcance. |

El catálogo de capacidades vigente está en [permisos](../reference/permisos.md#capacidades-vigentes).
El alcance se configura por usuario en **Usuarios**; los edificios incluyen sus pisos y accesos
especiales, y las unidades organizacionales incluyen su subárbol.

---

## Configuración inicial

1. **Organización:** crea edificios con sus pisos y accesos especiales, unidades
   organizacionales y horarios. El orden de los catálogos se ajusta manualmente.
2. **Tipos de medio:** define edificios aplicables, pisos y accesos especiales que cubre cada
   tipo, si requiere programación, responsiva e identificador, su color y su orden.
3. **Plantillas de responsiva:** en **Estructura → Plantillas** redacta el texto legal con
   párrafos y marcadores, vincula como máximo una plantilla por tipo de medio y, si se necesita,
   agrega un fondo PNG/JPG.
4. **Ajustes de instancia:** en **Estructura → Ajustes** se editan en pestañas separadas los
   datos generales (organización, ciudad o lugar, monto de reposición y zona horaria, usados
   para autollenar responsivas y fechas), **Correo de pase** (asunto y cuerpo con marcadores;
   el enlace solo aplica a esta plantilla), **Correo de responsiva** (asunto y cuerpo con sus
   marcadores) y **Conteo de uso** (tipo de medio activo y umbral de bajo uso).
5. **Acceso provisional:** configura los medios de referencia en cada edificio y administra el
   catálogo de motivos.

---

## Tareas frecuentes

- **Personal:** alta y modificación con datos base, edificio y piso base, horario y accesos
  autorizados por tipo de medio. Bloquear, desbloquear, dar de baja y reactivar siguen las
  reglas de [negocio](../concepts/negocio.md#4-personal). La situación de acceso y el indicador
  «En proceso» son derivados. La exportación XLSX respeta filtros y alcance y permite hoja
  única, libro separado por unidad o ZIP por unidad; en el menú **Exportar** se eligen los
  tipos de medio cuyas columnas de acceso y resumen se incluyen (por defecto todos los activos,
  al menos uno). La importación directa desde la hoja
  Altas requiere `personnel.manage`, crea personas y accesos sin tiquets, marca los conflictos
  sin importar esas filas y permite descargar el reporte de conflictos.
- **Directorio de contactos:** agrega personas existentes para consultar su unidad
  organizacional, ubicación (edificio y piso base), teléfono y correo; permite copiar o
  preparar correo, enviar a todos con CCO y exportar XLSX por hoja única, libro por unidad o
  ZIP por unidad respetando filtros y alcance. Agregar y quitar requiere `personnel.manage`.
- **Medios:** inventario, asignación directa o creación con folio, programación, entrega con
  responsiva, devolución, baja reversible y reposición. El historial de responsivas muestra
  tipo de medio, folio y fecha; la vista previa de una responsiva firmada permite descargarla y
  enviarla por correo. La vista **Por entregar** agrupa los
  medios asignados pendientes de entrega y permite exportar el filtro actual o un ZIP por
  unidad. La importación XLSX de inventario requiere `media.manage`, usa las columnas Tipo y
  Folio, crea medios disponibles y marca los conflictos sin importar esas filas.
- **Conteo de uso de medios:** configura primero el tipo de medio activo y el umbral de bajo uso
  (0–10000, predeterminado 10) en **Estructura → Ajustes → Conteo de uso** con
  `catalogs.manage`. En **Medios**, el botón **Conteo de uso** (solo con `media.view` y
  `personnel.view`) abre un modal para descargar la plantilla (`Folio`, `Conteo` y fechas
  opcionales), seleccionar un archivo `.xlsx` de hasta 2 MiB y 5000 filas y revisar
  coincidencias, duplicados agregados, folios no encontrados, estadísticas y nivel de uso. Los
  límites opcionales de fecha filtran por creación/modificación y calculan días de inactividad;
  el umbral puede cambiarse en resultados y el filtro de unidad organizacional aplica a la vista
  y a la exportación. Exporta un XLSX (hojas Resumen, Directorio con conteo, Bajo uso y No
  encontrados) o un ZIP con un libro por unidad con coincidencias. El archivo no se guarda en el
  servidor.
- **Responsivas:** se generan al firmar en pantalla o se adjuntan como PDF firmado; quedan
  inmutables en el volumen privado. La descarga y el envío preparado con `mailto:` requieren
  sesión, capacidad y alcance.
- **Tiquets:** nacen de las acciones de personal y medios según la capacidad de la cuenta, no
  de una creación manual genérica. Quien atiende inicia la atención, puede pausar, reanudar,
  rechazar o resolver según el estado y las capacidades. Los comentarios solo los agregan el
  solicitante y quien puede atender. La plantilla XLSX permite crear tiquets en lote; antes de
  descargarla se eligen los tipos de medio activos a incluir (por defecto todos, al menos uno)
  y solo se generan sus columnas de acceso y catálogos. En la revisión se puede descargar el
  reporte XLSX de conflictos sin crear tiquets.
- **Acceso provisional:** registra ingresos sin medio por edificio y piso, motivo y persona. En
  el modal se capturan nombres, apellidos, # empleado opcional y una unidad organizacional del
  alcance; al escribir se muestran coincidencias del personal del inventario para vincular la
  persona (precargando su edificio y piso base, ajustables, y deshabilitando los datos de
  identidad, con opción **Desvincular**). Si no se selecciona una coincidencia, el registro se
  guarda directamente como persona externa. Genera pases temporales con QR y escanea pases
  (eligiendo edificio y piso) o verificaciones de Mi Oficina. La exportación XLSX genera las
  hojas Evidencia, Reincidencia y Detalle (con edificio y piso); también puede generar un ZIP
  con un libro de tres hojas por unidad.
- **Notificaciones:** internas, con leído/no leído; cada cuenta ve y elimina solo las suyas. El
  contador de no leídas se actualiza periódicamente (sin SSE).
- **Auditoría:** bitácora de solo agregar visible con `audit.view`. Muestra cada evento con
  usuario, actividad en lenguaje natural, módulo, referencias y detalles legibles; los datos
  técnicos quedan en un desplegable. Incluye buscador por usuario, persona, medio, folio o
  tiquet, y filtros por módulo, acción, usuario, referencia con o sin tiquet y fechas. La purga
  por periodo es una acción administrativa explícita con `audit.purge` y queda registrada.
- **Búsqueda global:** `Ctrl/Cmd+K` busca módulos, personal por nombre/correo/teléfono y
  medios por folio/persona dentro del alcance; seleccionar un resultado abre su detalle.
- **Tablero de inicio:** conteos de personal, medios y tiquets de los módulos permitidos y
  dentro del alcance. La tarjeta de crecimiento de plantilla permite elegir rango de fechas y
  tipo de medio, muestra totales y desglose por unidad, edificio y piso, y exporta el mismo
  análisis en XLSX.

---

## Operación técnica

- Instalación, primer administrador, proxy HTTPS, respaldo, restauración y actualización:
  [deploy/README.md](../../deploy/README.md).
- Variables y secretos: [configuración](../reference/configuracion.md).
- Migración temporal desde la instancia anterior:
  [guía de migración](migracion-legado.md).
- Límites y decisiones abiertas: [limitaciones](../reference/limitaciones.md).

---

[Volver al índice de documentación](../README.md)
