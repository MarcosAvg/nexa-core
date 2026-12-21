# Dominio

Vocabulario de Nexa. No contiene reglas: las reglas aprobadas viven en
[negocio](negocio.md). Mientras el dominio esté en definición, este es el punto de partida y
puede cambiar.

## Términos

| Término                  | Significado                                                                                                |
| ------------------------ | ---------------------------------------------------------------------------------------------------------- |
| **Cuenta / usuario**     | Identidad que inicia sesión en la plataforma.                                                              |
| **Actor**                | Cuenta (o sujeto en nombre de quien se actúa) que ejecuta una acción.                                      |
| **Rol**                  | Conjunto de capacidades asignadas a una cuenta. Los roles concretos están por definir.                     |
| **Alcance**              | Delimitación de lo que un actor puede ver o modificar (edificio, dependencia, etc.).                       |
| **Persona / personal**   | Individuo del padrón operativo, con expediente y posibles accesos. Puede no tener cuenta.                  |
| **Edificio**             | Sede física donde se ubican personas, pisos y medios de acceso.                                            |
| **Dependencia**          | Área administrativa a la que pertenece una persona o un recurso.                                           |
| **Piso**                 | Nivel dentro de un edificio.                                                                               |
| **Medio de acceso**      | Soporte físico o lógico que habilita un acceso (tarjeta, credencial, QR).                                  |
| **Tipo de medio**        | Categoría del medio (por ejemplo, tecnología o proveedor).                                                 |
| **Asignación**           | Vínculo entre un medio de acceso y una persona, con su vigencia y permisos.                                |
| **Permiso de acceso**    | Autorización concreta sobre un edificio, piso u origen/destino.                                            |
| **Solicitud**            | Petición interna de un usuario para que se realice una gestión. Su flujo está por definir.                 |
| **Tiquet**               | Registro de una solicitud o incidencia sujeta a seguimiento. Su relación con "solicitud" está por definir. |
| **Flujo / transición**   | Pasos y cambios de estado permitidos para una solicitud o tiquet.                                          |
| **Evento**               | Hecho ocurrido sobre una entidad, base de la bitácora y de la auditoría.                                   |
| **Auditoría**            | Consulta del historial inmutable de eventos con su actor y contexto.                                       |
| **Responsiva**           | Documento con el que una persona se hace responsable de un medio o acceso.                                 |
| **Acceso temporal**      | Autorización acotada en el tiempo, verificable (por ejemplo mediante QR).                                  |
| **Registro sin tarjeta** | Registro de ingreso o solicitud cuando no se usa un medio físico.                                          |

## Principios de diseño del dominio

- La identidad (cuenta) y la persona operativa son conceptos separados.
- Los estados cambian mediante acciones del servidor, con bitácora de eventos.
- Todo dato de negocio pertenece a un alcance autorizado.
- El vocabulario de código y base de datos es en inglés; los textos de interfaz en español.
