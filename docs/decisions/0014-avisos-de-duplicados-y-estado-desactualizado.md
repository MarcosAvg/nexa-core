# 0014 — Avisos de duplicados y estado desactualizado

---

## Contexto

Las acciones de personal y medios generan tiquets sin formulario de registro previo. Podían
crearse varios tiquets abiertos del mismo tipo para el mismo destino, y un cambio directo
podía dejar un tiquet obsoleto sin que quien lo abriera o resolviera lo supiera.

---

## Decisión

- Al crear un tiquet, el servidor busca tiquets activos del mismo tipo y destino y los
  devuelve como `duplicates` en la respuesta de la acción. La interfaz muestra un aviso, pero
  permite continuar.
- El detalle del tiquet expone `warnings` calculados contra el estado actual: persona ya
  bloqueada o dada de baja, cambios o accesos ya aplicados, medios de reposición cambiados o
  medio retirado, y alta con datos similares ya existentes.
- La detección de personas con datos similares (aviso de alta, tiquets y candidatos de
  importación) compara nombre y apellido normalizados y tolera una diferencia de un carácter
  en cada campo; los nombres de una o dos letras exigen igualdad exacta.
- La detección de duplicados en altas busca en todo el personal sin aplicar el alcance del
  actor para evitar duplicados en cualquier ubicación. Los candidatos fuera de alcance se
  muestran solo como identificación y contexto, sin habilitar el detalle ni exponer medios; en
  importación bloquean la fila sin mostrar los datos del candidato. La resolución de personas
  existentes en tiquets e importaciones sigue aplicando el alcance.
- La resolución de bloqueo y baja es idempotente cuando el estado final ya se alcanzó y
  guarda `alreadyApplied` en `resolution_data`; los demás tipos conservan sus validaciones.
- Los tipos distintos de reporte de falla también aceptan `no_change` explícito para resolver
  sin aplicar inventario cuando el estado cambió o la solicitud quedó obsoleta. La interfaz
  ofrece esa acción cuando el tiquet tiene avisos y no es un reporte de falla.
- No hay cierres automáticos ni fusión de tiquets: quien tiene capacidad decide continuar,
  resolver sin cambio, rechazar o cancelar.

---

## Alternativas y consecuencias

Se descartó bloquear la creación de duplicados porque el aviso debe orientar, no impedir una
segunda gestión legítima. Se descartó cerrar tiquets automáticamente al detectar un cambio
directo porque borraría la decisión del solicitante y del resolutor; el aviso mantiene la
trazabilidad y deja la decisión explícita.

---

## Forma de revertir

Retirar el cálculo de `warnings` y `duplicates` de las respuestas y volver a las validaciones
estrictas de bloqueo/baja. No requiere migración de datos.

---

[Volver al índice de ADR](README.md)
