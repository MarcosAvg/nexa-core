# Instalar Nexa Core

Este procedimiento prepara una instancia nueva con Docker Compose, PostgreSQL 17 y la aplicación
en un solo contenedor, detrás de un proxy HTTPS.

## Requisitos

- Linux con Docker Engine y Docker Compose v2.
- Un proxy inverso o túnel que publique HTTPS y apunte a `127.0.0.1:3100` (o al puerto de
  `APP_PORT`).
- `openssl` para generar secretos.

## 1. Configurar el entorno

Desde el repositorio:

```bash
cp .env.example .env
openssl rand -hex 32   # úsalo como POSTGRES_OWNER_PASSWORD
openssl rand -hex 32   # úsalo como NEXA_APP_PASSWORD
```

Edita `.env` y guarda los dos valores. `NEXA_APP_PASSWORD` se usa para crear el rol limitado
`nexa_app` en la primera migración. No reutilices la contraseña del dueño.

## 2. Construir y arrancar

```bash
docker compose up -d --build
```

El contenedor de la app aplica las migraciones pendientes con el rol dueño antes de arrancar el
servidor y después descarta esas credenciales de su proceso. Verifica el estado:

```bash
docker compose ps
curl http://127.0.0.1:3100/api/health/ready
```

## 3. Proxy HTTPS

Configura tu proxy (Caddy, Nginx, Traefik, etc.) para reenviar el dominio de la instancia a
`http://127.0.0.1:3100` conservando el encabezado `Host`. La app ya confía en `TRUST_PROXY=true`
para obtener la IP real del cliente.

## 4. Primer administrador

Abre la URL pública. Mientras la base no tenga cuentas, la pantalla de acceso pedirá crear la
cuenta administradora inicial. Esa ruta se cierra automáticamente después del primer alta.

## 5. Respaldos

La base vive en el volumen `nexa_db_data` y las responsivas/adjuntos en `nexa_files_data`. Un
respaldo mínimo:

```bash
docker compose exec -T db pg_dump -U nexa_owner -d nexa -Fc > nexa-$(date +%F).dump
docker run --rm -v nexa_nexa_files_data:/data -v "$PWD":/backup alpine \
  tar czf /backup/nexa-files-$(date +%F).tar.gz -C /data .
```

Guarda también `.env` en un lugar seguro fuera del repositorio. Prueba periódicamente la
restauración en una instancia de pruebas.

## Actualizar

```bash
git pull
docker compose up -d --build
```

La app aplica las migraciones pendientes al arrancar. Antes de actualizar en producción, haz un
respaldo de la base.
