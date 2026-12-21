# Límites y decisiones abiertas

Este documento reúne lo que está pendiente o deliberadamente fuera de la base actual. No es una
lista de deseos: cada punto se resuelve con una decisión aprobada (y ADR si aplica) antes de
implementarse.

## Decisiones abiertas de negocio

- Modelo de usuarios y roles: separar cuenta de persona operativa, roles concretos y alcances
  por edificio/dependencia.
- Diseño del flujo de solicitudes internas y su relación con tiquets operativos.
- Reglas de permisos por edificio, piso, dependencia y delegación.
- Necesidad real de operación offline (solo lectura cacheada vs. escritura con sincronización).
- Alcance de auditoría (eventos obligatorios, retención, consulta).
- Reportes e importaciones (formatos, plantillas, autorización).
- Acceso temporal con QR y registro sin tarjeta.
- Migración de datos desde la aplicación anterior: **descartada por ahora**; si se retoma, será
  un proyecto aparte con ETL y validación.

## Límites técnicos del esqueleto actual

- Sin tablas de dominio, sin flujo de solicitudes y sin pantallas funcionales de negocio.
- Sin roles/permisos granulares: solo existe la primera cuenta administradora.
- Sin SSE, adjuntos, almacenamiento de archivos, reportes, importaciones ni QR.
- Sin sincronización offline; solo shell PWA.
- Sin recuperación de contraseña por correo ni envío de correos.
- Sin verificación de correo electrónico.
- La migración de arranque usa el rol dueño; el rol de aplicación tiene permisos limitados
  pero la separación de privilegios todavía no cubre objetos de dominio.
- Registro de intentos de acceso básico; no hay bloqueo de cuenta configurable todavía.
