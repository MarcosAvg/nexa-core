# 0005 — Cuenta separada de personal, roles por capacidades y alcance por usuario

---

## Contexto

Nexa la operan unas cuantas cuentas, mientras el inventario de personal es mucho mayor y la
mayoría de las personas no inicia sesión. Los roles con alcance incluido multiplicarían roles
por cada edificio o área, y la anterior aplicación fijaba roles y conceptos.

---

## Alternativas

1. Unir cuenta y persona: obliga a inventar cuentas para todo el personal y mezcla inventario
   con autenticación.
2. Roles fijos en código y alcance dentro del rol: simple al inicio, pero necesita un rol por
   combinación de permisos y zona.
3. Cuenta separada de persona con vínculo opcional, roles configurables sobre un catálogo fijo
   de capacidades y alcance configurado por usuario (elegida).

---

## Decisión

- Cuentas locales creadas solo por administradores; primer administrador al iniciar; sin
  registro público, invitaciones ni integraciones.
- La cuenta es la identidad de acceso y el actor de auditoría; el registro de personal existe
  sin cuenta y el vínculo es opcional 1:1.
- Un rol es un subconjunto del catálogo fijo de capacidades (vistas y acciones); se administra
  desde la aplicación. El alcance vive en el usuario y cubre el subárbol de los nodos
  asignados.
- Se protege la instancia de quedar sin una cuenta con capacidad administrativa.

---

## Consecuencias

- El catálogo de capacidades se mantiene en código y crece con cada módulo; las pruebas de
  permisos son obligatorias por capacidad y alcance.
- Los roles no se multiplican por edificio o área.
- Revertir sería mover el alcance a los roles o unir cuenta y persona; ambas cambiarían el
  modelo de autorización y requerirían migración.

---

[Volver al índice de ADR](README.md)
