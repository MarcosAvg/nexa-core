# 0031 — Exportaciones por unidad y crecimiento de plantilla

---

## Contexto

Las exportaciones XLSX de personal, directorio, por entregar y acceso provisional entregaban
un solo libro plano. La operación necesita separar los datos por unidad organizacional o
recibirlos en un ZIP con un archivo por unidad, sin perder filtros, alcance ni capacidades. El
tablero también requiere mostrar el crecimiento de plantilla por rango de fechas y tipo de
medio, con su exportación.

---

## Alternativas

1. Endpoints nuevos por cada formato: duplica rutas, contratos y pruebas por módulo.
2. Parámetros `group=unit` y `format=zip` sobre las rutas de exportación existentes (elegida):
   conserva la exportación actual sin parámetros, reutiliza autorización, filtros y pruebas,
   y permite rechazar `format=zip` sin `group=unit` con validación.
3. Generar el ZIP en el cliente: obligaría a descargar o exponer datos sin filtrar y duplicaría
   la lógica de agrupación; el servidor ya conoce alcance, filtros y nombres válidos.
4. Agrupar por nombre plano de unidad: dos unidades con el mismo nombre colisionarían; se usa
   la ruta jerárquica de `loadUnitPathMap` y nombres de hoja/archivo saneados y únicos.
5. Calcular el crecimiento en el navegador: requeriría cargar todo el personal; se calcula en
   PostgreSQL con alcance, zona horaria y filtro de tipo de medio, sin tablas de agregados.

---

## Decisión

- `exports/options.ts` resuelve `group=unit` y `format=zip`; `exports/units.ts` concentra
  `loadUnitPathMap`, nombres seguros de hoja/archivo, `zipBuffers` y el MIME de ZIP.
- Se agrega `jszip` como dependencia directa del servidor (versión del registro 3.10.2,
  licencia MIT o GPL-3.0-or-later; se elige la opción MIT, compatible).
- Personal, directorio y por entregar exponen libro agrupado y ZIP; acceso provisional expone
  ZIP con un libro de tres hojas (`Evidencia`, `Reincidencia`, `Detalle`) por unidad. Los ZIP
  solo incluyen unidades con datos y conservan los filtros combinados, el alcance y la
  capacidad de vista de cada módulo. Los medios mantienen su exportación plana.
- El menú web `ExportMenu` ofrece las variantes disponibles por módulo; la exportación sin
  opciones conserva nombre, hojas, columnas y contenido.
- El crecimiento de plantilla se expone en `GET /api/dashboard/personnel/growth` y
  `/export` con `personnel.view` y alcance de personal. Cuenta altas por `created_at` en la
  zona configurada, filtro opcional por asignación activa de tipo de medio, y desglose por
  unidad, edificio y piso actuales; `initial = 0` devuelve porcentaje nulo. La tarjeta del
  tablero muestra filtros, KPIs, desglose y exportación XLSX equivalente.
- No hay migración ni tablas nuevas: las exportaciones y el crecimiento se calculan al
  consultar.

---

## Consecuencias

- Las integraciones existentes que no envían parámetros siguen recibiendo el mismo libro plano.
- Los ZIP no contienen archivos vacíos; las hojas se truncan a 31 caracteres y evitan
  colisiones; los archivos usan partes saneadas y únicas.
- El crecimiento no descuenta bajas ni reconstruye ubicaciones históricas: refleja la
  ubicación y unidad actuales y limitaciones documentadas.
- La exportación de crecimiento reproduce los mismos totales y desgloses que la tarjeta, con
  porcentajes como fracción formateada o `—` cuando no hay base inicial.

---

## Forma de revertir

Retirar las opciones y variantes agrupadas/ZIP de rutas, exportadores y menús; eliminar las
rutas, cálculos, tarjeta y pruebas de crecimiento, y retirar la dependencia `jszip` en un
commit nuevo. No hay datos ni esquema que restaurar.

---

[Volver al índice de ADR](README.md)
