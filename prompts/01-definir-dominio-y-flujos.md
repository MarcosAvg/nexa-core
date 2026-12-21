# Definir dominio y flujos de Nexa

Actúa como analista de producto y arquitecto de software. Trabaja en
`/home/marcosv/repos/nexa-core` **sin escribir código de aplicación**: el objetivo es dejar
aprobadas las reglas de negocio y el modelo de datos antes de implementar.

## Contexto

- El esqueleto técnico ya existe (Fastify + PostgreSQL + React/PWA) y no tiene tablas de dominio.
- La app anterior en `/home/marcosv/repos/nexa` sirve como inventario funcional: gestión de
  personal, medios de acceso, asignaciones, inventario, solicitudes/tiquets, auditoría,
  reportes, QR temporales y registro sin tarjeta. No copies su modelo: los flujos pueden cambiar.
- Proyecto hermano de referencia de estructura (no de dominio): `/home/marcosv/repos/axia`.

## Objetivo

Entrevistar a la persona responsable y producir, con su aprobación explícita:

1. `docs/concepts/negocio.md`: actores, capacidades, flujos de solicitudes/tiquets (estados,
   transiciones, responsables, aprobaciones), reglas de negocio y no-goals.
2. `docs/concepts/dominio.md`: glosario actualizado.
3. `docs/concepts/datos.md`: modelo conceptual (entidades, relaciones, restricciones,
   invariantes).
4. `docs/reference/permisos.md`: roles, capacidades y alcances (edificio/dependencia),
   delegación si aplica.
5. ADRs para cada decisión estructural (por ejemplo, separar cuenta de persona o unificar
   solicitudes y tiquets).
6. Lista priorizada de capacidades y criterios de aceptación, sin implementar.

## Método

- Haz una pregunta a la vez; primero lo que más cambia el diseño (quién solicita, quién atiende,
  quién aprueba, qué se comparte por edificio/dependencia).
- Separa hechos actuales de decisiones nuevas; marca cada regla como aprobada o abierta.
- No inventes reglas: si falta una respuesta, déjala en `docs/reference/limitaciones.md`.
- Al terminar cada documento, pide revisión antes de pasar al siguiente.
- Cuando el dominio esté aprobado, propón el plan de migraciones SQL y de implementación por
  incrementos, todavía sin escribir código.
