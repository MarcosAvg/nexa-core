# Permisos y autorización

> **Estado:** criterios generales aprobados; los roles y alcances concretos están por definir.

## Criterios

- **La autorización vive en el servidor.** Ocultar botones o rutas en la web solo orienta; no
  sustituye las comprobaciones del servidor.
- **No hay RLS.** El servidor comprueba capacidades y alcance antes de leer o modificar datos;
  los repositorios aplican el alcance en SQL antes de devolver resultados.
- **Un recurso fuera de alcance no se revela.** Si un actor no puede ver un recurso, la
  respuesta es 404; si lo ve pero no puede modificarlo, 403.
- **Actos en nombre de otro** (si el dominio los aprueba) conservarán actor y sujeto por
  separado.
- Toda capacidad nueva lleva pruebas positivas y negativas de autorización.
- La propia cuenta y el último administrador están protegidos frente a cambios que dejen la
  instancia sin acceso.

## Estado actual del esqueleto

- Existe una cuenta administradora inicial (la primera cuenta creada); todavía no hay un modelo
  de roles tipado ni permisos granulares.
- Cualquier cuenta activa puede consultar su propia sesión y cerrarla; las rutas protegidas
  exigen sesión válida.
- Los roles funcionales (por ejemplo, solicitante, operador, aprobador, administrador) se
  definirán en [negocio](../concepts/negocio.md) antes de implementarse.
