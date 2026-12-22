# Permisos y autorización

> **Estado:** modelo aprobado e implementado en servidor y web (roles por capacidades y alcance
> por usuario).

## Criterios

- **La autorización vive en el servidor.** Ocultar botones o rutas en la web solo orienta; no
  sustituye las comprobaciones del servidor.
- **No hay RLS.** El servidor comprueba capacidades y alcance antes de leer o modificar datos;
  los repositorios aplican el alcance en SQL antes de devolver resultados.
- **Un recurso fuera de alcance no se revela.** Si un actor no puede ver un recurso, la
  respuesta es 404; si lo ve pero no puede modificarlo, 403.
- Toda capacidad nueva lleva pruebas positivas y negativas de autorización.
- La propia cuenta y el último administrador están protegidos frente a cambios que dejen la
  instancia sin acceso.

## Modelo

- **Capacidades:** catálogo fijo que define la aplicación para sus vistas y acciones. No se
  crean capacidades desde la interfaz; cada módulo nuevo agrega las suyas.
- **Roles:** subconjuntos configurables de capacidades. Se pueden crear, modificar, eliminar y
  asignar a cuentas. Un rol no incluye alcance.
- **Alcance:** configuración por usuario, independiente del rol. Referencia nodos físicos y/o
  unidades organizacionales; asignar un nodo cubre su subárbol para la gestión.
- **Accesos autorizados de la persona:** son otra cosa, viven en el perfil y los administra
  `personnel.manage`; solo aceptan nodos con control de acceso dentro del alcance del actor.
  El alcance de gestión no otorga accesos por sí mismo.
- **Ámbito del tipo de medio:** se configura en el catálogo con `catalogs.manage` y limita
  dónde puede habilitar accesos un tipo; no es un permiso por medio ni sustituye al perfil.
- Los roles administrativos reciben las capacidades de administración de cuentas y roles, la
  consulta de auditoría y el control del inventario. Una cuenta debe conservar al menos una
  capacidad administrativa efectiva (protección del último administrador).
- Las cuentas se crean solo con la capacidad correspondiente; no hay registro público,
  invitaciones ni integraciones.

## Casos

- **Cambios directos o por tiquete:** un usuario con la capacidad de la acción sobre el
  inventario puede ejecutarla directo; sin ella puede crear un tiquete para que lo atienda
  quien tenga la capacidad y el alcance.
- **Atención de tiquetes:** requiere la capacidad de atender el tipo de tiquete y alcance
  sobre el recurso; no hay aprobación en cadena.
- **Auditoría:** solo visible con la capacidad de consulta de auditoría; la purga por periodo
  es una acción administrativa explícita y queda registrada.
- **Notificaciones:** cada cuenta solo ve las suyas.
- **Responsivas y adjuntos:** descarga y registro requieren sesión, capacidad y alcance sobre
  el recurso.
- **Opciones de tiquetes:** el alta y la atención cargan personas, medios y estructura con la
  capacidad de tiquetes y el alcance del usuario, sin exigir capacidades de otros módulos.

## Estado actual

- Roles, capacidades, alcance por usuario y protección del último administrador implementados.
- La primera cuenta administradora se crea al iniciar una instancia sin cuentas; el alta
  posterior queda cerrada.
- Las rutas y acciones del servidor comprueban sesión, capacidad y alcance; la web orienta con
  la misma navegación por capacidades.
