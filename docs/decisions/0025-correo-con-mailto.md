# 0025 — Envío de responsivas y pases con `mailto:`

---

## Contexto

Nexa es autoalojable y no debe depender de un servidor de correo propio ni de un proveedor
externo obligatorio. Hace falta compartir por correo las responsivas firmadas y los pases
temporales con QR, sin guardar credenciales de correo en la aplicación. Los usuarios finales
tienen su propio cliente de correo (por ejemplo Outlook conectado a Exchange), y crear un
envío SMTP obligaría a configurar infraestructura adicional o credenciales de trabajo.

---

## Alternativas

- **SMTP desde el servidor:** exige credenciales y un relay alcanzable; en entornos con
  Exchange suele requerir DavMail, VPN o políticas de TI, y guarda secretos de correo en el
  entorno del servidor.
- **Borrador `.eml` descargable:** adjunta el PDF o el QR automáticamente, pero el navegador no
  puede abrirlo directo en el cliente y en webmail o móvil no siempre se abre.
- **Menú de compartir del sistema (Web Share):** cómodo en móvil, pero no disponible en todos
  los navegadores de escritorio.
- **`mailto:` con descarga del archivo:** el servidor no envía ni almacena credenciales; el
  navegador descarga el PDF o el PNG y abre el cliente de correo con destinatario, asunto y
  cuerpo. El usuario adjunta el archivo y envía.

---

## Decisión

- Las responsivas y los pases temporales se envían con `mailto:` armado en la web. Antes de
  abrirlo se descarga el PDF de la responsiva o el PNG del QR; en el cuerpo del pase se incluye
  además el enlace público basado en el origen actual de la web.
- El destinatario es `personnel.email`. Si la persona no tiene correo registrado, un diálogo lo
  solicita y lo guarda antes de preparar el correo.
- Se agrega `PATCH /api/personnel/:id/email`, que solo actualiza el correo y lo registra en
  auditoría y acciones de inventario. Además de `personnel.manage`, lo permiten las capacidades
  que habilitan compartir responsivas o pases (`responsives.view`, `provisional_access.view`,
  `provisional_access.manage`) con el alcance de la persona, sin pasar por tiquet.
- El servidor expone `personEmail` en el listado de documentos firmados y en los pases, y
  `personName` en los documentos, para armar el correo en la web.

---

## Consecuencias

- No hay envío automático ni registro de auditoría del envío efectivo: el correo sale del
  cliente del usuario y el adjunto se agrega manualmente.
- El servidor no necesita configuración SMTP ni servicio externo; el enlace del QR requiere que
  la URL de Nexa sea alcanzable desde el dispositivo destinatario.
- Los clientes de correo pueden imponer límites al tamaño del `mailto:` en asuntos o cuerpos
  largos.
- Las cuentas que solo pueden solicitar cambios (`tickets.create`) no obtienen el guardado
  directo del correo si no tienen alguna de las capacidades anteriores.

---

## Forma de revertir

Retirar el botón y los endpoints no afecta datos existentes; el correo del personal sigue siendo
un campo opcional. Los eventos de auditoría de los correos guardados permanecen.

---

[Volver al índice de ADR](README.md)
