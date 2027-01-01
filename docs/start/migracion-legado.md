# Migración de datos desde la instancia anterior

Módulo temporal para pasar catálogos, personal, medios, responsivas y tiquets abiertos desde la
base anterior. Las decisiones de diseño están en el
[ADR 0026](../decisions/0026-migracion-datos-legado.md); los límites, en
[limitaciones](../reference/limitaciones.md). No forma parte del flujo permanente y se retira
después del corte.

---

## Requisitos

- Capacidad `legacy_import.manage` y alcance global. La migración `0037` concede la capacidad a
  los roles que ya tienen `users.manage` y `roles.manage`; la pantalla aparece en la navegación
  como **Migración** solo para esas cuentas.
- Variable `LEGACY_DATABASE_URL` en el servidor apuntando a la base anterior; se usa en modo de
  solo lectura y el navegador nunca recibe la cadena de conexión.
- Respaldo previo de la base destino y del volumen de archivos (`FILES_DIR`).
- Una ventana sin cambios en el origen: el snapshot congela el contenido, pero los cambios
  posteriores en la instancia anterior no se importan.

---

## Procedimiento

1. **Probar conexión.** Confirma que el servidor alcanza el origen y revisa los conteos por
   tabla.
2. **Crear snapshot inmutable.** Copia las tablas necesarias al esquema temporal
   `legacy_import`. Solo se puede crear o recrear antes de iniciar la importación; después queda
   bloqueado.
3. **Diagnosticar conflictos.** Revisa la lista de conflictos pendientes y resuélvelos o
   márcalos como omitidos. Los conflictos de área o puesto vacíos se pueden completar con
   «No especificado» en bloque.
4. **Ejecutar los pasos en orden.** Cada paso se ejecuta por separado y es transaccional:
   - **Catálogos:** catálogos, ajustes, plantillas y fondos.
   - **Cuentas:** cuentas y roles; las contraseñas temporales se muestran una sola vez en la
     respuesta del paso.
   - **Personal:** personal, accesos y teléfonos.
   - **Medios:** medios y asignaciones.
   - **Responsivas:** documentos generados (PDF en el volumen privado) y entregas históricas
     `legacy` sin archivo.
   - **Tiquets:** tiquets abiertos.
   - **Validación final:** genera el reporte con conteos e incidencias.
5. **Revisar el reporte y cerrar.** El cierre (**Finalizar**) exige que todos los pasos estén
   completados y marca la migración como cerrada. No se puede reabrir.

Si un paso falla, revisa el detalle, corrige la causa y repite ese paso; los pasos ya
completados no se rehacen automáticamente. Cada paso y conflicto resuelto deja evento de
auditoría.

---

## Reglas de datos acordadas para el corte

- El acceso provisional se arranca desde cero.
- KONE = elevadores de Torre; P2000 = edificios y accesos especiales; ZKBIO = Biblioteca con
  Sótano + piso base.
- Los accesos especiales únicos pasan a P2000.
- Los 104 medios bloqueados con evidencia de «Baja Definitiva» pasan a baja.
- Solo se generan PDF para los 1,300 documentos existentes; las entregas `legacy` se representan
  sin archivo.
- Se importan 2 tiquets abiertos y se omiten los 12 de firma.
- Los nombres, apellidos, áreas y puestos totalmente en mayúsculas se normalizan a formato de
  nombre u oración conservando las siglas institucionales detectadas (`OIC`, `DCBS`, `SII`,
  `SSA`, `ATN`, `SUSPE`, `FIDEURB`, `FASP`, `UANL`, `RH`, `R.H.`, `RPBI`, `PMO`, `KONE`, `NL`,
  `FIDEPROES`, `ISSSTELEON`) y abreviaturas (`COORD.`, `CTRL.`, `C.`, `2DO`, `3ERO`). Los
  valores ya combinados, catálogos, documentos firmados y tiquets históricos no se alteran.
- Los 125 registros sin área o puesto se completan con «No especificado» y se reportan.
- No se importan el historial general de la aplicación anterior, los documentos huérfanos, las
  asignaciones sin medio ni los ajustes sin equivalente.
- Las fechas de programación o entrega ausentes y la versión por documento se registran como
  aproximadas o exclusiones en el reporte.

---

## Cierre y limpieza

- El snapshot temporal contiene datos personales y firmas. Trátalo como información sensible y
  elimínalo al cerrar el corte.
- Al terminar el corte se retiran el módulo, la navegación, `LEGACY_DATABASE_URL` y la
  capacidad mediante una migración de limpieza posterior (pendiente; ver
  [limitaciones](../reference/limitaciones.md)).

---

[Volver al índice de documentación](../README.md)
