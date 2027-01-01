# 0003 — SQL como fuente de verdad y autorización en el servidor

---

## Contexto

En la aplicación anterior la seguridad dependía de RLS y la lógica se repartía entre el cliente,
funciones PL/pgSQL y el servidor. Para un entorno autoalojado con reglas cambiantes se necesita
una única frontera clara.

---

## Alternativas

1. Mantener RLS como frontera principal (segura por defecto, pero difícil de probar y de
   evolucionar con lógica de servidor).
2. Un ORM como definición del esquema con migraciones generadas (pierde objetos SQL y
   restricciones que el ORM no representa).
3. SQL versionado como definición ejecutable del esquema, Drizzle para consultas tipadas y
   autorización en el servidor (elegida).

---

## Decisión

- Las migraciones SQL en `apps/server/db/migrations/` son la única definición del esquema; no
  se editan migraciones ya integradas.
- El rol dueño ejecuta migraciones; `nexa_app` es el rol limitado de la aplicación.
- No hay RLS: los servicios y repositorios aplican autorización y alcance antes de leer o
  modificar, y las pruebas cubren casos positivos y negativos.
- Fechas en `timestamptz`, estados por acciones del servidor y bitácora de solo agregar.

---

## Consecuencias

- El servidor es la única vía de acceso a datos; la web no conoce credenciales de base.
- Hay que escribir pruebas de permisos para cada tabla/ruta nueva.
- Revertir requeriría introducir RLS y duplicar reglas en la base; no se prevé.

---

[Volver al índice de ADR](README.md)
