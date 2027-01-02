# 0034 — Tablero por perfil de capacidades

---

## Contexto

El tablero de inicio mostraba la misma composición y jerarquía para todas las cuentas, aunque
ocultaba bloques sin capacidad de vista. Los roles son configurables y solo agrupan
capacidades, por lo que el nombre del rol no es una fuente estable para decidir qué mostrar.
Además, las métricas generales de tiquets (calculadas por alcance) se mezclaban con los
tiquets atendidos por la cuenta, y no había seguimiento de los tiquets solicitados.

---

## Decisión

- El perfil del tablero se deriva de las capacidades reales: operación de tiquets
  (`tickets.attend` + `tickets.view`), acceso provisional (`provisional_access.view`),
  gestión de personal o medios (`personnel.manage` o `media.manage`), solicitante
  (`tickets.create`) y resumen general. El perfil decide orden, bloques principales y textos.
- Las métricas generales conservan la semántica de alcance (instancia completa para alcance
  global, alcance del usuario en otro caso). La actividad de la cuenta se expone aparte:
  tiquets solicitados (`requester_id`) y tiquets en atención (`attending_by`).
- El listado de tiquets acepta `requested=me`, simétrico a `attending=me`.
- El resumen diario de acceso provisional se calcula en el servidor con la zona horaria
  configurada y requiere `provisional_access.view`.
- El solicitante ve primero sus tiquets, los conteos de personal y la cobertura de medios; el
  administrador conserva el resumen general completo y ve su actividad como bloque
  secundario.

---

## Alternativas y consecuencias

Se descartaron plantillas configurables por rol y tableros personalizables por usuario en esta
etapa porque agregan persistencia y configuración sin resolver el valor por defecto. No hay
migración de datos; los nuevos campos de tiquets se calculan al consultar. Los bloques siguen
exigiendo capacidad de vista y aplicando alcance en el servidor.

---

## Forma de revertir

Retirar la derivación de perfiles y la composición por perfil en la web, volver a la
composición fija y retirar los campos `mine` del tablero de tiquets, el filtro `requested=me` y
el endpoint de resumen provisional. No requiere migración.

---

[Volver al índice de ADR](README.md)
