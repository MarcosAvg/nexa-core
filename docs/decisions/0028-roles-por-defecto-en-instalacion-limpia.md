# 0028 — Roles por defecto en instalaciones limpias

---

## Contexto

Una instalación nueva solo crea la cuenta administradora inicial. Sin roles predefinidos, cada
instancia debe configurar a mano los permisos de gestores, operadores, consulta y solicitantes
antes de poder operar.

---

## Alternativas

1. No sembrar roles: la instalación queda vacía y depende de que alguien diseñe los roles desde
   cero.
2. Crear roles con nombres en código y no permitir editarlos: contradice la regla de roles
   configurables.
3. Sembrar cuatro roles por defecto editables, solo si no existen por nombre (elegida).

---

## Decisión

La migración `0034` crea, en instalaciones limpias y solo si falta su nombre sin distinguir
mayúsculas, los roles Gestor de accesos, Operador de tiquets, Consulta y Solicitante con las
capacidades descritas en la migración. No modifica roles existentes ni sus capacidades. El rol
Administrador se crea al dar de alta la primera cuenta administradora con todas las
capacidades.

---

## Consecuencias

- Las instalaciones nuevas tienen roles útiles desde el primer arranque y se pueden editar o
  eliminar como cualquier rol configurable.
- Si una instalación ya tiene un rol con el mismo nombre, la siembra lo deja intacto aunque sus
  capacidades difieran.
- El detalle de capacidades por rol vive en la migración y en la guía de
  [operación](../start/operacion.md#roles-y-alcance).

---

## Forma de revertir

Eliminar los roles sembrados desde la interfaz si no tienen cuentas asignadas, o retirar su
creación en una migración nueva. No hay datos de negocio que restaurar.

---

[Volver al índice de ADR](README.md)
