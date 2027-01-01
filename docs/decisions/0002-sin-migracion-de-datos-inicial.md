# 0002 — Sin migración de datos en la base inicial

> **Nota:** la migración de datos se retomó después como módulo temporal fuera de la base
> inicial; ver [0026](0026-migracion-datos-legado.md).

---

## Contexto

La base actual de Nexa contiene datos operativos, pero los flujos y reglas de negocio se van a
rediseñar. Migrar antes de definir el dominio obligaría a mapear tablas que probablemente
cambien.

---

## Alternativas

1. Migrar datos ahora con un ETL desde el esquema actual (mayor esfuerzo y riesgo de rehacerlo).
2. Diseñar un esquema compatible con el actual (limita el rediseño).
3. No migrar datos en esta fase; sentar primero plataforma, convenciones y dominio (elegida).

---

## Decisión

La base inicial no migra datos ni replica el esquema anterior. Si más adelante se decide migrar,
se hará como proyecto aparte: snapshot inmutable, ETL idempotente con `legacy_id`, ensayos sobre
copia anonimizada, validación y corte con ventana de mantenimiento.

---

## Consecuencias

- El esqueleto solo contiene tablas de plataforma (cuentas, sesiones, intentos de acceso).
- Ninguna decisión de esquema queda condicionada por el modelo viejo.
- La app anterior permanece intacta como referencia y respaldo funcional.
- Revertir: la decisión no bloquea una migración futura; solo la pospone.

---

[Volver al índice de ADR](README.md)
