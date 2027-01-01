# Seguridad

---

## Reportar una vulnerabilidad

No abras un issue público con detalles explotables. Contacta de forma privada a quien mantiene
el repositorio indicando versión/commit, descripción, impacto y pasos de reproducción.

---

## Principios

- La autorización vive en el servidor; no hay RLS ni acceso directo del navegador a la base.
- Las contraseñas se derivan con Argon2id y las sesiones usan tokens opacos guardados como hash.
- Las cookies de sesión son `HttpOnly`, `SameSite=Lax` y `Secure` en producción.
- Las mutaciones con cookie comprueban el origen cuando el navegador lo envía.
- Los secretos solo viven en el entorno; nunca en el repositorio ni en logs.
- Las dependencias nuevas deben ser oficiales, mantenidas y con licencia compatible.

Consulta [`docs/reference/permisos.md`](docs/reference/permisos.md) y
[`docs/decisions/0003-sql-fuente-de-verdad-autorizacion-servidor.md`](docs/decisions/0003-sql-fuente-de-verdad-autorizacion-servidor.md).

---

[Volver al índice de documentación](docs/README.md)
