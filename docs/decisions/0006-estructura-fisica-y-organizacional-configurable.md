# 0006 — Estructura física y organizacional con catálogos configurables

> Reemplazada por [0010](0010-edificios-pisos-y-perfil-de-accesos.md): la estructura física
> queda en edificios, pisos y accesos especiales; el acceso vive en el perfil de la persona.

---

## Contexto

Los edificios tienen pisos, áreas y accesos especiales, no todos con control de acceso. El
vocabulario cambia por instancia: "dependencia" o "tarjeta" no son universales. Se quiere
extender áreas más específicas sin rediseñar el esquema, sin complejidad innecesaria.

---

## Alternativas

1. Modelo fijo edificio → piso → acceso especial con tablas cerradas y "dependencia" como
   entidad fija: simple, pero limita áreas futuras y fija el vocabulario.
2. Un solo árbol mezclando ubicaciones físicas y adscripción organizacional: unifica consultas,
   pero confunde conceptos y complica los permisos.
3. Árbol físico genérico con tipos configurables y semántica fija, más una estructura
   organizacional separada, ambas con etiquetas configurables (elegida).

---

## Decisión

- Nodos físicos en árbol con tipos configurables (`edificio`, `piso`, `acceso_especial`,
  `otra_area` como semántica fija) y atributo de control de acceso. Pisos y accesos especiales
  comparten nivel jerárquico bajo el edificio, pero son conceptos distintos.
- Solo los nodos con control de acceso son destino de permisos de medio; los permisos son
  explícitos por nodo y sin herencia. El permiso al edificio es acceso general.
- La adscripción del personal vive en una estructura aparte de unidades organizacionales con
  tipos y nombres configurables; toda persona requiere una. Área/equipo y puesto son texto libre.
- Tipos de medio y plantillas también son catálogos configurables; el código no fija
  proveedores ni nombres visibles.

---

## Consecuencias

- Se pueden agregar áreas o jerarquías nuevas como nodos o tipos sin migrar el esquema.
- El alcance de gestión de usuarios sí puede heredar del subárbol; los permisos de acceso de
  medios no.
- Las consultas de subárbol usan CTE recursivas; no se introduce `ltree` ni closure table sin
  evidencia.
- Revertir exigiría fijar un esquema tipado y migrar catálogos y nodos existentes.

---

[Volver al índice de ADR](README.md)
