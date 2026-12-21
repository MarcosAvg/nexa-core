# Negocio (borrador)

> **Estado:** borrador. Las reglas y flujos de negocio **no están aprobados** y pueden cambiar.
> Este documento inventaría lo que la aplicación actual comprende y deja explícito lo que falta
> decidir. No uses este archivo para justificar reglas no confirmadas.

## 1. propósito

Nexa es una plataforma de gestión general para controlar accesos, administrar personal
operativo, gestionar medios de acceso (tarjetas y similares), atender solicitudes internas y
mantener una auditoría confiable, con capacidad multiusuario y autoalojamiento.

## 2. Capacidades actuales (referencia funcional)

La versión anterior de la aplicación (Svelte + Supabase) cubre:

- **Gestión de personal:** expedientes, estados por edificio, actividades y accesos.
- **Control de accesos:** medios de acceso (P2000, KONE, AccessPRO), inventario, asignación,
  reposición y desvinculación.
- **Solicitudes y tiquets:** programación, firma de responsivas, altas, bajas,
  modificaciones y reportes de falla.
- **Inventario de medios:** tarjetas/medios disponibles, asignados y dados de baja.
- **Auditoría:** historial granular de acciones agrupado por flujo.
- **Reportes:** exportación a Excel y PDF.
- **Modularidad:** funcionalidades opcionales habilitadas por instalación.
- **Multiusuario:** administradores, operadores y consultores (en revisión).
- **Acceso temporal:** QR de acceso temporal y verificación de visitas.
- **Registro sin tarjeta:** registro de accesos sin medio físico.

Esta lista es una referencia de alcance, no una especificación de reglas.

## 3. Flujos a rediseñar

Los siguientes temas requieren decisión explícita antes de implementarse:

1. **Modelo de usuarios y actores:** separar identidad (cuenta) de persona operativa; roles y
   alcances (por edificio, dependencia o proceso).
2. **Solicitudes internas:** quién puede solicitar, qué tipos existen, qué estados y
   transiciones tienen, quién atiende y quién aprueba.
3. **Tiquets operativos:** si convergen con las solicitudes internas o forman un flujo distinto.
4. **Auditoría:** qué eventos son obligatorios, quién puede consultarlos y por cuánto tiempo.
5. **Permisos por edificio/dependencia** y delegación (actuar en nombre de otro).
6. **Offline:** qué operaciones deben funcionar sin red y cómo se sincronizan.
7. **Reportes e importaciones:** formatos, plantillas y autorización.
8. **Acceso temporal y registro sin tarjeta:** vigencia, verificación y límites.

Las decisiones se documentarán en este archivo y en ADRs antes de escribir código de dominio.
