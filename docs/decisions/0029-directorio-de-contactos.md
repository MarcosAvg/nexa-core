# 0029 — Directorio de contactos

---

## Contexto

La aplicación anterior tenía una sección de enlaces administrativos asociada a una extensión
telefónica. En Nexa Core el teléfono ya vive en `personnel.phone` y la extensión como campo
aparte no tiene equivalente. Se necesita una lista configurable de personas del inventario
para consultar y contactar sin duplicar datos ni depender de cuentas vinculadas.

---

## Alternativas

1. Reutilizar el campo `phone` como membresía implícita: no permite distinguir quién está en el
   directorio y mezcla datos de contacto con la decisión de listarlo.
2. Agregar un booleano `is_directory_contact` en `personnel`: modifica el inventario por una
   lista de consulta y mezcla responsabilidades.
3. Tabla de pertenencia `directory_contacts` con `person_id` único y FK cascade (elegida).
4. Mostrar el alcance de la cuenta vinculada: las personas sin cuenta quedarían sin dato y se
   aleja del objetivo simple de consulta; se muestra la ubicación actual de la persona.

Para autorización se evalúo crear capacidades nuevas; se decidió reutilizar `personnel.view` y
`personnel.manage` y aplicar el alcance de personal del actor, consistente con el resto del
inventario. Un directorio global sería una excepción que requeriría regla propia.

---

## Decisión

- La pertenencia vive en `directory_contacts` (`0040_create_directory_contacts.sql`), solo con
  `person_id` y `created_at`; al eliminar una persona se elimina su pertenencia.
- El directorio lee nombre, unidad organizacional, ubicación, teléfono y correo directamente de
  `personnel`; no guarda copias ni extensión separada.
- Consultar, listar, preparar correo y exportar exigen `personnel.view`; agregar y quitar
  exigen `personnel.manage`. Todas las operaciones aplican alcance de personal y auditoría.
- La membresía inicia vacía; la migración desde la aplicación anterior convirtió los enlaces
  en `personnel.phone` y no permite reconstruir la lista.

---

## Consecuencias

- No se duplican datos de personal ni se crean personas desde el directorio.
- Cambiar unidad, ubicación, teléfono o correo de una persona se refleja automáticamente en el
  directorio.
- Un usuario con alcance limitado solo ve y gestiona contactos dentro de su alcance.
- Agregar o quitar del directorio no cambia accesos, medios ni situación de la persona.

---

## Forma de revertir

Retirar la ruta, la navegación, la API y el feature web en una migración/commit nuevo y
eliminar la tabla `directory_contacts`; no hay datos de personal que restaurar.

---

[Volver al índice de ADR](README.md)
