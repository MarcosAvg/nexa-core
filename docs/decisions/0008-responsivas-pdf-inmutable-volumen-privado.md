# 0008 — Responsivas como PDF inmutable en volumen privado

---

## Contexto

La aplicación anterior guardaba la responsiva como JSON con firma en base64 y un hash calculado
en el navegador para ahorrar almacenamiento; el PDF se generaba al vuelo y no se conservaba. En
una instancia autoalojada se puede conservar el PDF firmado y evitar depender de un hash que el
cliente controla.

---

## Alternativas

1. Conservar el registro JSON y hash de cliente: ocupa poco, pero es mutable, no conserva el
   artefacto mostrado y el hash no prueba nada frente a un cliente malicioso.
2. Firmar con proveedor externo de firma electrónica certificada: daría valor legal, pero
   contradice el autoalojamiento y queda fuera de alcance.
3. Guardar el PDF firmado como artefacto inmutable en volumen privado, con metadatos y
   `file_sha256` del servidor (elegida).

---

## Decisión

- Las responsivas son PDF inmutables: generados en servidor con firma capturada en pantalla o
  PDF adjuntado de un documento físico firmado.
- La base guarda metadatos de solo agregar: persona, medio, asignación, tipo, plantilla y
  versión, snapshot de campos y texto legal, ruta, `file_sha256`, fecha y cuenta que registró.
- Se elimina el hash de contenido calculado en el cliente; el servidor calcula el SHA-256 del
  archivo. No se presenta como firma electrónica certificada.
- La entrega del medio depende de la responsiva; un fallo de archivo o registro no marca
  entregado. No hay edición ni borrado.

---

## Consecuencias

- Los respaldos deben incluir el volumen privado además de la base.
- Se necesita validación de tipo y tamaño de PDF y control de acceso a la descarga.
- La migración de responsivas antiguas queda fuera por ahora como el resto de la migración de
  datos.
- Revertir implicaría volver a guardar JSON y perder el PDF como evidencia, lo que no se
  recomienda.

---

[Volver al índice de ADR](README.md)
