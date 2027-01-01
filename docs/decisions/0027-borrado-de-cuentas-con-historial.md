# 0027 — Borrado de cuentas con historial

---

## Contexto

Las cuentas son el actor de la auditoría y están referenciadas por tiquets, responsivas y otros
registros. El borrado físico de una cuenta con historial rompe esas referencias; conservarla
activa o visible bloquea su correo y confunde los listados. La regla de negocio pide eliminar
la cuenta, liberar el correo y no dejar la instancia sin administrador.

---

## Alternativas

1. Desactivar la cuenta para siempre: conserva referencias, pero el correo queda ocupado y la
   cuenta eliminada sigue apareciendo en el listado.
2. Anonimizar la fila: libera el correo, pero se pierde la trazabilidad del actor en auditoría y
   otros registros.
3. Borrar en cascada: rompe tiquets, responsivas y la bitácora.
4. Borrar físicamente si no hay historial y conservar una fila marcada si lo hay (elegida).

---

## Decisión

- Si la cuenta no tiene referencias que impidan el borrado, se elimina físicamente.
- Si tiene historial, se conserva la fila con `deleted_at`, `is_active = false` y `role_id =
null`, se revocan sus sesiones, se desvincula del personal, se eliminan su alcance y sus
  notificaciones y se registra el evento de auditoría.
- La unicidad del correo se aplica solo sobre cuentas no eliminadas mediante un índice parcial,
  por lo que el correo queda libre para una cuenta nueva.
- Siguen vigentes las protecciones para no eliminar la propia cuenta ni dejar la instancia sin
  una cuenta administradora. La capacidad requerida es `users.manage`.

---

## Consecuencias

- La auditoría y los documentos históricos conservan el identificador de la cuenta eliminada,
  aunque la cuenta ya no pueda iniciar sesión ni aparecer en listados.
- Las consultas de cuentas, alcance y administradores deben filtrar `deleted_at is null`.
- La base conserva la marca de eliminación; no hay borrado físico de cuentas con historial.

---

## Forma de revertir

Agregar una migración que elimine `deleted_at` y restablezca el índice único de correo sobre
todas las cuentas. Antes hay que resolver las colisiones de correo entre cuentas activas y
eliminadas y decidir si esas cuentas se conservan desactivadas o se borran.

---

[Volver al índice de ADR](README.md)
