# Desplegar la versión nueva sin duplicar el stack

El VPS no aguanta dos stacks a la vez: cada build de Angular pica 1–2 GB de RAM,
cada MySQL 8 usa ~350 MB en reposo y hay dos Traefik. En 1–2 GB no entra.

La estrategia es **una sola stack corriendo siempre** y **el servidor nunca
compila**: las imágenes se construyen en tu PC, se copian al VPS y el corte dura
lo que tarden en arrancar los contenedores.

Archivos que intervienen:

| Archivo | Para qué |
|---|---|
| `docker-compose.local.yml` | validar la versión nueva en tu PC con datos reales |
| `scripts/build-and-ship.ps1` | construir imágenes y enviarlas al VPS |
| `docker-compose.swap.yml` | stack de producción con imágenes ya construidas |
| `dashboard/Dockerfile` | ahora acepta `--build-arg API_URL=...` |

---

## Paso 0 — Validar en tu PC (cero riesgo, cero carga en el VPS)

Requisito: Docker Desktop.

```powershell
cd TecPrendimientoCompose

# 1) entorno
Copy-Item .env.example .env            # ajusta las claves
#    importante: MYSQL_DATABASE=tecprendimientoDB (asi se llama en el servidor)
Copy-Item tecprendimientoAPI\.env.example tecprendimientoAPI\.env

# 2) base de datos local
docker compose -f docker-compose.local.yml up -d tecprendimiento-db
# espera a "ready for connections"

# 3) cargar el dump de producción (cópialo antes desde el VPS)
docker compose -f docker-compose.local.yml cp .\v1.sql tecprendimiento-db:/tmp/v1.sql
docker compose -f docker-compose.local.yml exec tecprendimiento-db `
  sh -c 'exec mysql -uroot -p"$MYSQL_ROOT_PASSWORD" "$MYSQL_DATABASE" < /tmp/v1.sql'

# 4) construir y levantar todo
docker compose -f docker-compose.local.yml up -d --build
```

- Dashboard: <http://localhost:8081>
- Landing: <http://localhost:8080>
- API: <http://localhost:3001> (el 3000 suele estar ocupado por `npm start`)

Prueba login, alta de cliente con foto, tarjetas y el enlace `/card/<userName>`.
Esto valida además **las migraciones de Prisma nuevas** contra una copia real,
que es el único riesgo serio del corte.

Para traer el dump y las imágenes subidas desde el VPS:

```bash
# en el VPS
cd ~/TecPrendimientoCompose
docker-compose exec -T tecprendimiento-db \
  sh -c 'exec mysqldump -uroot -p"$MYSQL_ROOT_PASSWORD" --single-transaction --routines --triggers "$MYSQL_DATABASE"' > ~/v1.sql
tar -czf ~/uploads.tgz -C data uploads
```

```powershell
# en tu PC
scp -i ..\TecprendimientoLS.pem ec2-user@<IP>:~/v1.sql .
scp -i ..\TecprendimientoLS.pem ec2-user@<IP>:~/uploads.tgz .
tar -xzf .\uploads.tgz -C .\data-local\
```

---

## Paso 1 — Construir y enviar las imágenes

```powershell
cd TecPrendimientoCompose

# comprueba arquitectura del VPS antes: ssh ... "uname -m"
# x86_64 -> linux/amd64 (por defecto), aarch64 -> linux/arm64

.\scripts\build-and-ship.ps1 -Tag v2 -Server <IP> -KeyPath ..\TecprendimientoLS.pem -Ship
```

Qué hace: `docker build` de landing, dashboard y API (con
`--platform linux/amd64`), `docker save`, `scp` y `docker load` en el VPS.
El `apiUrl` del dashboard queda compilado como
`https://api.tecprendimiento.com/` (el valor de producción), así que el corte no
requiere cambiar código.

Si prefieres separar los pasos, ejecútalo sin `-Ship` y copia el `.tar.gz`
manualmente:

```bash
tar -xzf /tmp/tecprendimiento-v2.tar.gz -O | docker load
docker images tecprendimiento
```

---

## Paso 2 — Preparar la carpeta del corte en el VPS

No hace falta subir el código completo: las imágenes ya lo contienen. Solo
necesitas el compose y los `.env`.

```bash
# en tu PC
ssh -i ..\TecprendimientoLS.pem ec2-user@<IP> `
  "mkdir -p ~/tecprendimiento-v2/tecprendimientoAPI"

scp -i ..\TecprendimientoLS.pem `
  docker-compose.swap.yml ec2-user@<IP>:~/tecprendimiento-v2/
# OJO: no subir los .env locales (tienen claves de desarrollo).
# En el VPS se copian los .env reales de v1 y se agregan las claves del swap.
```

```bash
# en el VPS
cd ~/tecprendimiento-v2
# usar los .env reales de v1 (no subir los .env locales de desarrollo)
cp ~/TecPrendimientoCompose/.env .env
cp ~/TecPrendimientoCompose/tecprendimientoAPI/.env tecprendimientoAPI/.env
cat >> .env <<'EOF'
IMAGE_TAG=v2
DATA_DIR=/home/ec2-user/TecPrendimientoCompose/data
LETSENCRYPT_DIR=/home/ec2-user/TecPrendimientoCompose/letsencrypt
PUBLIC_API_URL=https://api.tecprendimiento.com
EOF
echo "MIGRATION_MODE=auto" >> tecprendimientoAPI/.env
```

> `DATA_DIR` y `LETSENCRYPT_DIR` apuntan a v1 a propósito: la base no se copia y
> Traefik reutiliza `acme.json`, así **no se vuelven a pedir certificados** (hay
> límite de 5 duplicados por semana en Let's Encrypt).

---

## Paso 3 — Corte (unos minutos de mantenimiento)

Antes de tocar nada:

1. **Snapshot de la instancia** en la consola de Lightsail (rollback total).
2. **Dump de seguridad** de la base.

```bash
cd ~/TecPrendimientoCompose
docker-compose exec -T tecprendimiento-db \
  sh -c 'exec mysqldump -uroot -p"$MYSQL_ROOT_PASSWORD" --single-transaction --routines --triggers "$MYSQL_DATABASE"' \
  > ~/backup-$(date +%F-%H%M).sql
ls -lh ~/backup-*.sql
```

Corte:

```bash
# 1) bajar v1 (SIN -v: los datos quedan intactos en data/)
cd ~/TecPrendimientoCompose
docker-compose down

# 2) subir v2 con las imagenes ya construidas
cd ~/tecprendimiento-v2
docker-compose -p tecprendimiento-v2 -f docker-compose.swap.yml up -d

# 3) ver la migracion y el arranque
docker-compose -p tecprendimiento-v2 -f docker-compose.swap.yml logs -f tecprendimiento-api
```

Verificación:

```bash
curl -I https://tecprendimiento.com
curl -I https://web.tecprendimiento.com
curl    https://api.tecprendimiento.com/listCards
docker stats --no-stream
```

---

## Rollback

```bash
# 1) apagar v2
cd ~/tecprendimiento-v2
docker-compose -p tecprendimiento-v2 -f docker-compose.swap.yml down

# 2) volver a v1
cd ~/TecPrendimientoCompose
docker-compose up -d
```

Si la migración nueva dejó el esquema incompatible con v1, restaura el dump
**antes** de levantar v1:

```bash
cd ~/TecPrendimientoCompose
docker-compose up -d tecprendimiento-db
cat ~/backup-XXXX.sql | docker-compose exec -T tecprendimiento-db \
  sh -c 'exec mysql -uroot -p"$MYSQL_ROOT_PASSWORD" "$MYSQL_DATABASE"'
docker-compose up -d
```

Y si algo salió muy mal, restaurar el snapshot de Lightsail deja todo como
estaba (instancia, volúmenes y certificados).

---

## Opción: paralelo real con una segunda instancia

Si necesitas probar con los dominios reales y usuarios reales sin tocar
producción, la forma limpia es crear **otra instancia Lightsail** temporal
(~7 USD/mes prorrateado):

1. Mismo blueprint (Ubuntu) con Docker instalado.
2. Copiar `data/` y `letsencrypt/` (o solo el dump + uploads).
3. Levantar ahí la versión nueva y probarla con un subdominio o por IP.
4. Corte: en Lightsail, **desasociar la IP estática de la instancia vieja y
   asociarla a la nueva**. El tráfico cambia en segundos y los certificados ya
   están en `acme.json`.
5. Rollback: reasociar la IP a la instancia vieja (sigue encendida).

La instancia vieja no recibe carga extra y puedes apagarla unos días después.

---

## Puntos finos

> En este VPS el comando es `docker-compose` (binario v2.29.2); no esta instalado
> el plugin `docker compose`. En tu PC con Docker Desktop si se usa `docker compose`.

- **`KEYSECRET`**: copia el `.env` real, no el de ejemplo. Si cambia, todos los
  usuarios pierden la sesión.
- **MySQL**: mantén `mysql:8.0` a ambos lados. Cambiar de versión mayor requiere
  un upgrade aparte, no un simple cambio de imagen.
- **`.env` del API**: `MIGRATION_MODE=auto` es lo correcto; aplica solo las
  migraciones pendientes sobre la base existente.
- **Uploads**: `DATA_DIR/uploads` es el mismo directorio de v1, así que las fotos
  siguen visibles sin copiar nada.
- **3306**: `docker-compose.swap.yml` ya no publica el puerto de MySQL. Si
  necesitas un cliente externo, usa un túnel SSH.
- **Si el cambio es solo de frontends** (sin migraciones), puedes hacer un
  despliegue por servicio: cargar la imagen y
  `docker-compose -p ... up -d landing dashboard`. Sin downtime de la API ni de
  la base.
- **Mayusculas en las migraciones (clave)**: la tabla se llama `Client` (con
  mayuscula). En el VPS MySQL usa `lower_case_table_names=0`, asi que un
  `ALTER TABLE \`client\`` falla con `Table ... doesn't exist` y la API no
  arranca tras el swap. En Windows el MySQL de Docker usa
  `lower_case_table_names=2` (insensible) y el error no aparece en las pruebas
  locales. Al generar migraciones nuevas con `prisma migrate dev`, revisar que
  el SQL use `Client`; para probarlas de verdad, usar un volumen nombrado de
  Docker (sistema de archivos sensible a mayusculas) y correr
  `npx prisma migrate deploy` contra una copia del dump.
- **Migraciones v2**: las dos nuevas son aditivas (`phone2`, `phone3`,
  `customLinks`), asi que v1 sigue funcionando sobre el esquema migrado y el
  rollback de codigo no requiere restaurar la base. Probadas el 20-dic-2026
  sobre un MySQL con `lower_case_table_names=0` y la copia real del dump.
