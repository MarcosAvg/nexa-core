# 0030 — Plantillas de correo configurables

---

## Contexto

El envío de responsivas y pases temporales se prepara con `mailto:` en el cliente. Los textos de
asunto y cuerpo estaban fijos en el código, por lo que cada instancia no podía ajustar su
redacción ni incluir datos como el motivo, el edificio o el folio. Se necesita que un
administrador configure esos textos sin duplicar datos ni introducir un servicio de correo.

---

## Alternativas

1. Tabla separada de plantillas de correo: agrega una entidad y consultas propias para un
   único juego de textos por instancia, sin necesidad de versionado ni historial.
2. Reutilizar las plantillas de responsiva PDF: mezcla el documento legal inmutable con el
   mensaje de correo y obliga a versionar textos que no forman parte del documento firmado.
3. Cuatro columnas en `instance_settings` (elegida): reutiliza la fila única existente, su
   lectura y su auditoría; los cambios se guardan junto con los demás ajustes.
4. Renderizar el mensaje en el servidor: agrega un endpoint que devuelve texto generado cuando
   el cliente ya tiene los datos disponibles para armar el `mailto:`.
5. Exigir `catalogs.view` para leer las plantillas: impediría preparar correos a cuentas que
   pueden compartir responsivas o pases pero no administrar catálogos.

---

## Decisión

- La migración `0041_add_email_templates.sql` agrega `qr_email_subject`, `qr_email_body`,
  `responsiva_email_subject` y `responsiva_email_body` a `instance_settings`, con valores por
  defecto y restricciones de texto no vacío.
- `GET /api/mail-templates` devuelve organización, zona horaria y las dos plantillas a
  cualquier cuenta con sesión. La edición sigue en `PUT /api/instance-settings` y exige
  `catalogs.manage`; el cambio queda auditado en la misma transacción.
- El render es puro en la web (`apps/web/src/lib/email-templates.ts`): sustituye los
  marcadores conocidos, conserva los desconocidos, vacía valores nulos y formatea `{fecha}` con
  la zona horaria configurada.
- Los marcadores del pase son `{nombre}`, `{motivo}`, `{medio}`, `{empleado}`, `{unidad}`,
  `{edificio}`, `{fecha}`, `{organizacion}` y `{enlace}`; los de responsiva son `{nombre}`,
  `{tipo}`, `{folio}`, `{empleado}`, `{unidad}`, `{fecha}` y `{organizacion}`.
- Las responsivas y los pases usan los textos renderizados al preparar el correo con `mailto:`;
  el adjunto se sigue agregando manualmente.

---

## Consecuencias

- Cambiar asunto o cuerpo no requiere desplegar ni migrar datos distintos de los ajustes.
- Las plantillas son texto plano compatible con `mailto:`; no hay HTML enriquecido, envío
  automático ni plantillas por usuario o por tipo de medio.
- Un marcador desconocido se conserva visible en el mensaje en lugar de fallar; un valor
  ausente se muestra vacío.
- Las pruebas cubren guardado, lectura con sesión, renderizado de marcadores y fecha con zona
  horaria.

---

## Forma de revertir

Retirar el uso de la API y del renderizador en la web, eliminar las pruebas y las columnas de
plantillas en una migración nueva, y restaurar los textos fijos anteriores en los componentes
de responsiva y pase. Los textos configurados se pierden.

---

[Volver al índice de ADR](README.md)
