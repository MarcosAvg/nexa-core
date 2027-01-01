# 0024 — Verificación de QR externo de Mi Oficina

---

## Contexto

En recepción llegan visitantes con un QR de verificación de visitas de Mi Oficina
(`https://mioficina.nl.gob.mx/web/RegistroVisitas/VerificarVisita/<folio>`). La app anterior
lo leía con el mismo escáner del acceso provisional y consultaba el servicio externo en modo
solo lectura, mostrando si la visita estaba aceptada, rechazada o no existía.

El CSP de Nexa Core solo permite conexiones al mismo origen (`connectSrc: 'self'`), así que el
navegador no puede consultar directamente el host externo. Además el núcleo debe seguir
funcionando completo sin esa plataforma.

---

## Alternativas

- Llamar al servicio externo desde el navegador: lo bloquea el CSP y expondría una excepción
  de seguridad para un solo proveedor.
- Guardar las visitas verificadas en una tabla: la verificación es de solo lectura y no forma
  parte del inventario ni de la bitácora de accesos provisionales.
- Hacer configurable la URL del servicio: el formato del QR y la respuesta pertenecen a una
  plataforma concreta; configurarla añade superficie sin necesidad actual.

---

## Decisión

- El servidor expone `POST /api/provisional-access/visits/verify` con `{ folio }`; exige
  `provisional_access.register`, valida el folio y consulta siempre
  `https://mioficina.nl.gob.mx/ws/api/RegistroVisitas/Verificar/<folio>` con timeout de 12 s.
- La respuesta se mapea a un resultado estructurado (`accepted`, `rejected`, `not_found`,
  `invalid_response`) con los campos de la visita; nunca se reenvía la respuesta cruda ni se
  escribe en la base o auditoría.
- El escáner web reconoce exactamente las URLs de Mi Oficina (HTTPS, host y ruta), verifica
  por el servidor y muestra la tarjeta de solo lectura “QR externo · Mi Oficina”; no crea
  registros. Los demás QR siguen el flujo de pases internos.
- El escáner mantiene la cámara disponible aunque no haya edificios con medios de referencia:
  sin edificio solo se bloquean los pases internos con un aviso, no la verificación externa.

---

## Consecuencias

- Verificar requiere conexión a internet desde el servidor; si el servicio externo falla o tarda
  se muestra un resultado `invalid_response` con mensaje, sin afectar los registros internos.
- Cambios en la URL o el contrato de Mi Oficina requieren actualizar el proxy y el parser.
- No se guarda historial de visitas verificadas en Nexa.

---

## Forma de revertir

Se puede retirar la ruta, los archivos de verificación y el reconocimiento en el escáner sin
migración de datos; no se agregaron tablas ni columnas.

---

[Volver al índice de ADR](README.md)
