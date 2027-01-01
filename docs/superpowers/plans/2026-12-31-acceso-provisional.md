# Acceso provisional — plan de implementación

**Objetivo:** módulo de acceso provisional con medios de referencia por edificio, catálogo de motivos, pases temporales con QR interno, registros, métricas y exportación XLSX.

**Arquitectura:** PostgreSQL (migración 0032), módulo Fastify `provisional-access` con autorización por capacidades y alcance, snapshot de estado calculado en servidor, revocación automática de pases en acciones de inventario/personal, y feature web `provisional-access` con TanStack Query/Router, Recharts y exportación del servidor.

**Alcance:** sin QR externo ni ZIP por dependencia; registros siempre ligados a `personnel`.

## Tareas

- [x] 1. Migración 0032: capacidades, medios de referencia por edificio, motivos, pases y registros.
- [x] 2. Servidor: configuración de medios de referencia en edificios, motivos, estado, pases, registros, métricas, exportación y rutas; revocación en asignación/reemplazo/baja/bloqueo.
- [x] 3. Pruebas: unitarias de estado y de integración de permisos/alcance/flujos, métricas y exportación.
- [x] 4. Web: feature `provisional-access`, ruta/navegación, configuración en edificio, sección de pase temporal en persona (generar/ver/revocar QR) y escáner.
- [x] 5. Documentación (ADR, negocio, dominio, datos, permisos, limitaciones) y verificación completa.
