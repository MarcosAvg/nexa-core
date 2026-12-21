# Documentación de Nexa Core

Elegir la guía según la tarea. Cada tema tiene una referencia principal; los pasos de instalación,
las variables y las reglas no se repiten en varios manuales.

## Instalar y mantener una instancia

| Tarea                                                       | Documento                                   |
| ----------------------------------------------------------- | ------------------------------------------- |
| Instalar con Docker Compose y crear el primer administrador | [Instalación](../deploy/README.md)          |
| Entornos, variables y secretos                              | [Configuración](reference/configuracion.md) |
| Preparar el entorno de desarrollo y ejecutar pruebas        | [Desarrollo](start/desarrollo.md)           |

## Entender el sistema

| Tema                                             | Fuente principal                          |
| ------------------------------------------------ | ----------------------------------------- |
| Alcance funcional y reglas de negocio (borrador) | [Negocio](concepts/negocio.md)            |
| Vocabulario del dominio                          | [Dominio](concepts/dominio.md)            |
| Componentes y decisiones técnicas                | [Arquitectura](concepts/arquitectura.md)  |
| Principios del modelo de datos                   | [Datos](concepts/datos.md)                |
| Autorización y alcance                           | [Permisos](reference/permisos.md)         |
| Límites conocidos y decisiones abiertas          | [Limitaciones](reference/limitaciones.md) |

## Desarrollar y contribuir

| Tarea                                  | Documento                                        |
| -------------------------------------- | ------------------------------------------------ |
| Estructura, estilo, SQL, pruebas y git | [Convenciones](reference/convenciones-codigo.md) |
| Ciclo de trabajo y compuertas          | [Desarrollo](start/desarrollo.md)                |
| Decisiones de arquitectura             | [ADR](decisions/README.md)                       |
| Prompts de arranque y definición       | [Prompts](../prompts/)                           |

## Mantenimiento de la documentación

La especificación expresa las reglas aprobadas; las guías describen la implementación disponible.
Una diferencia se registra como pendiente en [limitaciones](reference/limitaciones.md), sin
alterar la regla ni afirmar que ya está resuelta. Las decisiones importantes se registran como
ADR en [decisions](decisions/README.md).
