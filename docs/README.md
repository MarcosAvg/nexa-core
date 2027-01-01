<div align="center">

# Documentación de Nexa Core

**Guías por tarea, reglas de negocio y referencia técnica**

[![CI](https://github.com/MarcosAvg/nexa-core/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/MarcosAvg/nexa-core/actions/workflows/ci.yml)
[![Licencia](https://img.shields.io/badge/licencia-MIT-green.svg)](../LICENSE)
[![Documentación](https://img.shields.io/badge/documentaci%C3%B3n-es--MX-blue.svg)](README.md)

</div>

---

Elegir la guía según la tarea. Cada tema tiene una referencia principal; los pasos de instalación,
las variables y las reglas no se repiten en varios manuales.

---

## Instalar, usar y mantener una instancia

| Tarea                                                       | Documento                                        |
| ----------------------------------------------------------- | ------------------------------------------------ |
| Instalar con Docker Compose y crear el primer administrador | [Instalación](../deploy/README.md)               |
| Respaldar, restaurar, actualizar y revertir                 | [Instalación](../deploy/README.md)               |
| Entornos, variables y secretos                              | [Configuración](reference/configuracion.md)      |
| Operar la instancia: roles, flujos y tareas frecuentes      | [Operación](start/operacion.md)                  |
| Migrar datos desde la instancia anterior (módulo temporal)  | [Migración de legado](start/migracion-legado.md) |
| Preparar el entorno de desarrollo y ejecutar pruebas        | [Desarrollo](start/desarrollo.md)                |

---

## Entender el sistema

| Tema                                    | Fuente principal                          |
| --------------------------------------- | ----------------------------------------- |
| Alcance funcional y reglas de negocio   | [Negocio](concepts/negocio.md)            |
| Vocabulario del dominio                 | [Dominio](concepts/dominio.md)            |
| Componentes y decisiones técnicas       | [Arquitectura](concepts/arquitectura.md)  |
| Principios del modelo de datos          | [Datos](concepts/datos.md)                |
| Autorización y alcance                  | [Permisos](reference/permisos.md)         |
| Resumen de producto                     | [Producto](../PRODUCT.md)                 |
| Límites conocidos y decisiones abiertas | [Limitaciones](reference/limitaciones.md) |

---

## Desarrollar y contribuir

| Tarea                                  | Documento                                        |
| -------------------------------------- | ------------------------------------------------ |
| Estructura, estilo, SQL, pruebas y git | [Convenciones](reference/convenciones-codigo.md) |
| Ciclo de trabajo y compuertas          | [Desarrollo](start/desarrollo.md)                |
| Decisiones de arquitectura             | [ADR](decisions/README.md)                       |

---

## Documentos históricos

- `prompts/`: consignas de arranque y definición de las fases iniciales. Conservan rutas locales
  y decisiones ya superadas; no son instrucciones vigentes.
- `docs/superpowers/`: planes y especificaciones de trabajo interno de incrementos ya
  implementados. No forman parte de la referencia canónica.

---

## Mantenimiento de la documentación

La especificación expresa las reglas aprobadas; las guías describen la implementación disponible.
Una diferencia se registra como pendiente en [limitaciones](reference/limitaciones.md), sin
alterar la regla ni afirmar que ya está resuelta. Las decisiones importantes se registran como
ADR en [decisions](decisions/README.md). El índice de ADR debe conservarse completo y marcar los
documentos reemplazados.
