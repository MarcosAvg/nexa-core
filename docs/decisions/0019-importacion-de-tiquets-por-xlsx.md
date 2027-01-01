# 0019 — Importación de tiquets por XLSX

---

## Contexto

La operación anterior permitía cargar una plantilla Excel para crear tiquets en lote, pero su
modelo guardaba un `payload` libre y escribía directo a la base sin validación de servidor ni
alcance. El modelo actual de tiquets es estricto: cada tipo tiene un contrato en
`request_data`, un destino único y validaciones reutilizadas por `createTicket`. Se necesita
una plantilla nueva y una vista previa que permita revisar filas, catálogos, personas y
duplicados antes de confirmar.

---

## Alternativas

1. Parsear el XLSX en el navegador y enviar filas al servidor: reutiliza el enfoque anterior,
   pero parte el contrato de la plantilla entre web y servidor y obliga a duplicar catálogos.
2. Parsear y generar la plantilla en servidor con ExcelJS (elegida): una sola fuente para
   columnas, catálogos y validación; la web solo presenta el resultado de la vista previa.
3. Ejecutar cambios directos cuando la cuenta tiene capacidad de gestión: contradice el
   propósito de importar tiquets y mezcla dos flujos de autorización.
4. Procesar el lote en una transacción atómica: una fila mala revierte todas las buenas y
   dificulta explicar resultados por fila.

---

## Decisión

- La plantilla se genera en servidor desde los catálogos visibles para el actor, con hojas
  `Altas`, `Modificaciones`, `Bajas`, `Bloqueos`, `Asignaciones`, `Reportes de falla`,
  `Reposiciones`, `Instrucciones` y `Catálogos`; la plantilla anterior no se reconoce.
- `GET /api/tickets/import/template`, `POST /api/tickets/import/preview` y
  `POST /api/tickets/import/commit` exigen `tickets.create`.
- La vista previa parsea y valida cada fila contra catálogos, alcance, contratos de tiquet y
  duplicados; las decisiones de persona se reenvían al servidor para recalcular la fila.
- La confirmación deduplica las filas seleccionadas y crea cada tiquet con `createTicket` en
  su propia transacción; devuelve resultados individuales y no deshace éxitos por fallos
  posteriores. Siempre crea tiquets, nunca cambios directos de inventario.
- Se agrega `exceljs@^4.4.0` (MIT) solo al servidor. Sin migración de base de datos.
- Límites iniciales: 2 MiB de archivo, 500 filas y cuerpo de ruta de 4 MiB.

---

## Consecuencias

- La plantilla queda acoplada a los catálogos actuales: cada tipo de medio genera columnas
  de pisos y accesos especiales por cada edificio visible que cubra, con una acción por tipo
  que solo aplica a las columnas de edificio con contenido; los nombres se validan contra el
  alcance del actor y el alcance configurado del tipo.
- La modificación captura acciones (`Reemplazar`, `Agregar`, `Quitar`) y el servidor calcula
  el perfil de accesos final; el alta no pide medios sin pisos (se solicitan como asignación).
- Los errores de captura se corrigen en el Excel y se vuelve a subir; solo las ambigüedades de
  persona y duplicados se resuelven en el modal.
- Importar muchas filas genera notificaciones y auditoría por cada tiquet creado.

---

## Forma de revertir

Retirar las rutas de importación, el modal y los componentes de la vista de Tiquets, eliminar
la dependencia `exceljs` del servidor y borrar la documentación de la plantilla nueva. No hay
datos de esquema que revertir; los tiquets creados siguen siendo tiquets normales.

---

[Volver al índice de ADR](README.md)
