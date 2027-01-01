# 0020 — Exportaciones XLSX en servidor y filtros multi-valor

---

## Contexto

La aplicación anterior generaba exportaciones Excel en el navegador con los datos ya cargados
en la vista. En Nexa Core la autorización y el alcance viven en el servidor y las listas ya
usan filtros en la URL; se necesitan exportaciones de personal, medios y por entregar que
respeten esos mismos filtros y el alcance del actor, además de filtros multi-selección.

---

## Alternativas

1. Exportar en el navegador desde los datos de la página: solo cubriría la página visible y
   obligaría a duplicar la lógica de alcance y filtros en la web.
2. Generar el XLSX en servidor reutilizando los servicios de listado (elegida): una sola
   consulta autorizada y filtrada; la web solo descarga el archivo.
3. Añadir una capa genérica de reportes: excede lo pedido y agrega abstracción antes de tener
   más exportaciones.

---

## Decisión

- Los filtros de listas aceptan valores separados por coma en la query; servidor y web los
  normalizan a arreglos y aplican `IN` en SQL (o filtro equivalente).
- `GET /api/personnel/export`, `GET /api/access-media/export` y
  `GET /api/pending-deliveries/export` generan el XLSX en servidor con ExcelJS, aplican los
  mismos esquemas de filtro que los listados y las mismas reglas de capacidad y alcance.
- Por entregar exporta una fila por medio pendiente; personal y medios exportan una fila por
  registro. El estilo se comparte en `apps/server/src/exports/workbook.ts`.
- La búsqueda de tiquets cubre persona objetivo, solicitante y folio de medio; los filtros de
  unidad/edificio/piso miran la persona objetivo y, en altas, los datos de la solicitud.

---

## Consecuencias

- Las exportaciones no tienen paginación y cargan el resultado filtrado en memoria; aceptable
  para el volumen operativo actual.
- Los filtros de personal por situación de acceso y en proceso se calculan tras cargar las
  filas; si crece el volumen conviene moverlos a SQL.
- Los filtros de unidad/edificio/piso en tiquets excluyen tiquets de falla o reposición que no
  tienen persona objetivo, salvo que se ajuste explícitamente el criterio.

---

## Forma de revertir

Retirar las rutas de exportación, los módulos `exports`, `personnel/export`, `media/export` y
`deliveries/export`, los botones de las tres vistas y volver los esquemas de filtro a valores
únicos. No hay cambios de base de datos que revertir.

---

[Volver al índice de ADR](README.md)
