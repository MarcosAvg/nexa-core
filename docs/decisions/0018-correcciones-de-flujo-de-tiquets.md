# 0018 — Correcciones de flujo de tiquets

---

## Contexto

La auditoría del flujo de tiquets detectó bloqueos: una reposición quedaba atada al medio de
reemplazo y al destino solicitados aunque ya no sirvieran; un tiquet con el estado del recurso
ya cambiado no podía cerrarse sin aplicar inventario; un responsable inactivo, sin capacidad o
fuera de alcance impedía continuar; la cuenta vinculada duplicada respondía con el error del
folio de medio; y la resolución de una modificación combinada solo permitía agregar una nota.

---

## Decisión

- En reposición, el medio anterior solicitado sigue fijo; el resolutor puede elegir otro medio
  de reemplazo disponible del mismo tipo y otro destino (`return`/`retire`) si el original ya
  no sirve.
- Cualquier tipo de tiquet acepta `outcome: 'no_change'` explícito del resolutor; en tipos
  distintos de `failure_report` no ejecuta inventario, solo cierra el tiquet como resuelto con
  resultado `no_change`. El resolutor puede usarlo cuando el estado del recurso ya cambió u
  obsoleto.
- Si la cuenta en `attending_by` está inactiva, perdió `tickets.attend`, perdió la capacidad
  del módulo o perdió alcance sobre el objetivo, otra cuenta con capacidad y alcance puede
  tomar el relevo al pausar, reanudar, rechazar o resolver. Si el responsable sigue siendo
  elegible, la regla actual no cambia (403).
- `personnel.user_id` duplicado responde 409 `account_already_linked`; el folio de medio
  duplicado conserva 409 `identifier_taken`.
- La resolución de modificación combinada permite corregir datos base, cuenta vinculada y
  accesos solicitados antes de resolver; la modificación de solo accesos sigue usando su
  formulario actual.

---

## Alternativas y consecuencias

Se descartó permitir cambiar el medio anterior porque la solicitud identifica la asignación
que se repone; cambiar solo el reemplazo y el destino conserva la trazabilidad. Se descartó
cerrar tiquets automáticamente al detectar un cambio previo porque borraría la decisión del
resolutor; `no_change` explícito la conserva. El relevo solo aplica cuando el responsable ya no
es elegible, para no debilitar la exclusividad mientras sigue pudiendo atender.

---

## Forma de revertir

Restaurar las validaciones estrictas de reemplazo y destino en la resolución de reposición,
rechazar `no_change` fuera de fallas, recuperar el 403 ante cualquier responsable distinto,
volver a mapear toda violación de unicidad a `identifier_taken` y retirar la edición del
formulario de modificación combinada. Para restaurar la restricción estricta del resultado hay
que revertir la migración `0030_allow_ticket_no_change_outcome.sql` con una migración nueva que
vuelva a crear el check anterior, y antes limpiar o convertir los tiquets de tipos distintos de
`failure_report` que ya tengan `resolution_outcome = 'no_change'` para que cumplan la
restricción restaurada.

---

[Volver al índice de ADR](README.md)
