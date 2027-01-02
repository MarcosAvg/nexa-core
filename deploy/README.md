# Instalar Nexa Core

Este procedimiento prepara una instancia nueva con Docker Compose, PostgreSQL 17 y la aplicación
en un solo contenedor, detrás de un proxy HTTPS.

---

## Requisitos

- Linux con Docker Engine y Docker Compose v2.
- Un proxy inverso o túnel que publique HTTPS y apunte a `127.0.0.1:3100` (o al puerto de
  `APP_PORT`).
- `openssl` para generar secretos.

---

## 1. Configurar el entorno

Copia `compose.yaml` y `.env.example` a un directorio del servidor (no necesitas el código
fuente si vas a usar la imagen publicada):

```bash
cp .env.example .env
openssl rand -hex 32   # úsalo como POSTGRES_OWNER_PASSWORD
openssl rand -hex 32   # úsalo como NEXA_APP_PASSWORD
```

Edita `.env` y guarda los dos valores. `NEXA_APP_PASSWORD` se usa para crear el rol limitado
`nexa_app` en la primera migración. No reutilices la contraseña del dueño.

La imagen se publica en GHCR como paquete privado. Genera un token de GitHub con permiso
`read:packages` y autentícate en el servidor:

```bash
echo '<TOKEN>' | docker login ghcr.io -u <usuario-github> --password-stdin
```

En `.env`, fija `NEXA_IMAGE=ghcr.io/marcosavg/nexa-core:<tag>` para desplegar una versión
concreta; si lo omites se usa `latest`.

---

## 2. Descargar la imagen y arrancar

```bash
docker compose pull
docker compose up -d
```

El contenedor de la app aplica las migraciones pendientes con el rol dueño antes de arrancar el
servidor y después quita esas variables del proceso del servidor. La configuración del
contenedor conserva las credenciales del dueño y son visibles con `docker inspect`; limita el
acceso a Docker a personal de confianza. Verifica el estado:

```bash
docker compose ps
curl http://127.0.0.1:3100/api/health/ready
```

### Construir desde el código fuente

Si trabajas desde el repositorio y quieres construir la imagen localmente:

```bash
docker compose -f compose.yaml -f compose.build.yaml up -d --build
```

Las imágenes se publican solo al crear un tag `v*` o al ejecutar manualmente el workflow
**Docker** de GitHub Actions; cada publicación incluye tags de versión y el SHA corto.

---

## 3. Proxy HTTPS

Configura tu proxy (Caddy, Nginx, Traefik, etc.) para reenviar el dominio de la instancia a
`http://127.0.0.1:3100` conservando el encabezado `Host`. La app ya confía en `TRUST_PROXY=true`
para obtener la IP real del cliente.

---

## 4. Primer administrador

Abre la URL pública. Mientras la base no tenga cuentas, la pantalla de acceso pedirá crear la
cuenta administradora inicial. Esa ruta se cierra automáticamente después del primer alta.

---

## 5. Respaldos

La base vive en el volumen `nexa_db_data` y los archivos privados (responsivas, fondos de
plantillas y documentos de la migración temporal) en `nexa_files_data`. Un respaldo de ambos:

```bash
docker compose exec -T db pg_dump -U nexa_owner -d nexa -Fc > nexa-$(date +%F).dump
docker run --rm -v nexa_nexa_files_data:/data -v "$PWD":/backup alpine \
  tar czf /backup/nexa-files-$(date +%F).tar.gz -C /data .
```

Guarda también `.env` en un lugar seguro fuera del repositorio.

### Restaurar

Detén la aplicación antes de reemplazar los datos y hazlo sobre una instancia de pruebas antes
de tocar producción:

```bash
docker compose stop app
docker compose exec -T db pg_restore -U nexa_owner -d nexa --clean --if-exists < nexa-AAA-MM-DD.dump
docker run --rm -v nexa_nexa_files_data:/data -v "$PWD":/backup alpine \
  sh -c 'rm -rf /data/* && tar xzf /backup/nexa-files-AAA-MM-DD.tar.gz -C /data'
docker compose start app
```

Verifica `/api/health/ready` y prueba el acceso con una cuenta conocida. Los archivos del
volumen no se borran al reconstruir la base; restaura ambos respaldos de la misma fecha.

---

## Actualizar y revertir

Cambia `NEXA_IMAGE` al tag nuevo y ejecuta:

```bash
docker compose pull
docker compose up -d
```

La app aplica las migraciones pendientes al arrancar. Las migraciones son incrementales y no se
revierten automáticamente: respalda base y archivos antes de actualizar y, si una versión falla,
vuelve `NEXA_IMAGE` al tag anterior, descarga y arranca de nuevo; si hace falta, restaura el
respaldo previo. Revisa las variables nuevas o eliminadas en
[configuración](../docs/reference/configuracion.md).

---

[Volver al índice de documentación](../docs/README.md)
