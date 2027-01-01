# 0026 — Migración temporal de datos desde la instancia anterior

## Contexto

La instancia anterior (Supabase) contiene datos operativos que deben pasar al
modelo actual: catálogos, personal con sus accesos, medios, asignaciones,
responsivas firmadas, teléfonos, cuentas y dos tiquets abiertos. El esquema
nuevo no debe adaptarse para imitar el viejo y la migración debe ejecutarse
desde producción sin depender de scripts puntuales fuera de la aplicación.

## Alternativas

1. Script ETL externo ejecutado por soporte: se descartó porque en producción no
   se quiere depender de herramientas externas al despliegue.
2. Adaptar el esquema nuevo para recibir tablas/columnas viejas: se descartó
   porque contamina el modelo y el dominio actuales.
3. Módulo temporal dentro de la app con snapshot inmutable, resolución de
   conflictos y eliminación posterior (elegida).

## Decisión

- La migración vive en un módulo temporal aislado (`legacy_import`) con su
  propio esquema SQL, rutas, pantalla y capacidad `legacy_import.manage`.
- El servidor lee el origen por `LEGACY_DATABASE_URL` (solo lectura, TLS) y
  copia las tablas necesarias a un snapshot inmutable dentro del esquema
  temporal; el navegador nunca recibe la cadena de conexión.
- Los conflictos se resuelven en la app antes de importar. Los 125 registros
  sin área o puesto se completan con `"No especificado"` y se reportan.
- Se agregan al núcleo tres capacidades permanentes necesarias:
  - `personnel.phone` opcional (viene de `enlaces`);
  - fondo PNG/JPG configurable por plantilla de responsiva, con el formato
    visual de la app anterior;
  - `signed_documents.kind = 'legacy'` sin archivo para entregas históricas.
- Se siembran por migración los roles por defecto de un despliegue limpio
  (Gestor de accesos, Operador de tiquets, Consulta y Solicitante).
- Reglas de datos acordadas:
  - acceso provisional se arranca desde cero;
  - KONE = elevadores de Torre; P2000 = edificios y accesos especiales; ZKBIO =
    Biblioteca con Sótano + piso base;
  - accesos especiales únicos pasan a P2000;
  - 104 medios bloqueados con evidencia de “Baja Definitiva” pasan a baja;
  - solo se generan PDF para los 1,300 documentos existentes; las entregas
    `legacy` se representan sin archivo;
  - se importan 2 tiquets abiertos y se omiten los 12 de firma;
  - los nombres/apellidos y áreas/puestos totalmente en mayúsculas se normalizan a
    formato de nombre u oración durante la importación, conservando las siglas
    institucionales detectadas (`OIC`, `DCBS`, `SII`, `SSA`, `ATN`, `SUSPE`,
    `FIDEURB`, `FASP`, `UANL`, `RH`, `R.H.`, `RPBI`, `PMO`, `KONE`, `NL`,
    `FIDEPROES`, `ISSSTELEON`) y abreviaturas (`COORD.`, `CTRL.`, `C.`, `2DO`,
    `3ERO`). Los valores ya combinados, catálogos, documentos firmados y tiquets
    históricos no se alteran.
- Al terminar la migración se retiran las carpetas `legacy-import`, su ruta,
  navegación, variable de entorno y se agrega una migración posterior que
  elimina el esquema `legacy_import` y la capacidad temporal.

## Consecuencias

- El núcleo consulta solo el esquema público; retirar el módulo no afecta las
  capacidades permanentes ni los datos migrados.
- El snapshot temporal contiene datos personales y firmas hasta la limpieza;
  debe tratarse como información sensible y eliminarse al cerrar.
- Los datos que no existen en el origen (fechas de programación/entrega,
  versión por documento, historial de auditoría viejo) se marcan como
  aproximados o exclusiones en el reporte de importación.

## Revertir

Borrar el módulo, revertir las migraciones permanentes solo si aún no hay datos
migrados y conservar la base anterior como respaldo de solo lectura. La
migración de limpieza del módulo temporal no toca `phone`, fondos de plantilla
ni documentos `legacy`.
