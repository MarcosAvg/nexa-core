# 0009 — Accesos por perfil de persona y ámbito del tipo de medio

> Reemplazada por [0010](0010-edificios-pisos-y-perfil-de-accesos.md): se retiran los nodos
> genéricos y el ámbito por nodos; el perfil se agrupa por edificio, piso y tipo de medio.

---

## Contexto

El modelo inicial guardaba los permisos de acceso en cada medio (`media_access_permissions`).
Eso permitía que dos medios del mismo tipo habilitaran ubicaciones distintas y que los
permisos viajaran con el medio al devolverlo o reasignarlo. En la operación real el acceso
pertenece al perfil de la persona y el tipo de medio solo delimita dónde puede utilizarse.

---

## Alternativas

1. Mantener permisos por medio y copiarlos al asignar o reasignar. Conserva una tabla pero
   deja dos fuentes de verdad y permite configuraciones arbitrarias por medio.
2. Guardar los permisos en cada asignación. Resuelve la propiedad del acceso, pero duplica el
   perfil en cada asignación y obliga a sincronizar cambios.
3. Separar los accesos autorizados de la persona del ámbito de cada tipo de medio y derivar el
   acceso efectivo. El medio físico no guarda permisos.

---

## Decisión

Se elige la alternativa 3.

- `person_access_nodes` guarda los nodos autorizados del perfil de una persona.
- `media_type_access_nodes` guarda los nodos donde puede utilizarse un tipo de medio.
- El acceso efectivo es la intersección de ambos para los medios activos, entregados y no
  bloqueados de la persona.
- La situación de acceso compara los accesos efectivos contra los accesos autorizados:
  sin acceso si no hay autorizados o efectivos; parcial si falta alguno; completo si todos
  están cubiertos.
- El edificio y el piso base no definen accesos ni se agregan automáticamente.
- Los accesos del perfil los administra `personnel.manage`; el ámbito del tipo se configura
  con `catalogs.manage`.

La migración `0013_create_profile_access.sql` crea las tablas nuevas, toma el ámbito inicial
de cada tipo de la unión de permisos de sus medios y los accesos de cada persona de la unión
de permisos de sus asignaciones activas, y retira `media_access_permissions`. El acceso
efectivo existente se conserva porque los ámbitos incluyen todos los nodos antes configurados
y los perfiles incluyen los nodos de las asignaciones activas. Los accesos de medios sin
asignación activa no pasan a ningún perfil.

---

## Consecuencias

- Cambiar o reemplazar un medio no pierde los accesos del perfil.
- Un tipo restringido nunca habilita nodos fuera de su ámbito.
- Cambiar el perfil o el ámbito modifica el acceso efectivo de las asignaciones existentes,
  sin editar medio por medio.
- Los permisos por medio desaparecen de la API y la interfaz.
- No se guarda una copia del acceso efectivo en la asignación; la auditoría registra los
  cambios de perfil, de ámbito y de asignación.

---

## Forma de revertir

La migración elimina `media_access_permissions`, por lo que revertir el código sin restaurar
datos perdería la relación por medio. Para volver atrás se requiere una migración nueva que
recree la tabla y copie en cada medio los nodos de su ámbito que estén en el perfil de su
persona asignada, o el ámbito completo si el medio no tiene persona. El historial de
auditoría permite reconstruir los cambios posteriores.

---

[Volver al índice de ADR](README.md)
