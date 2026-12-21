# Backups de TecPrendimiento

Documentación de cómo se respalda el proyecto, dónde quedan las copias y cómo
restaurarlas. Cubre el backup automático del VPS y el backup manual a tu PC.

Última actualización: 2026-11-21

---

## 1. Qué se respalda

| Qué | Dónde vive en producción | Copia automática en el VPS | Copia manual en tu PC |
|---|---|---|---|
| Base de datos MySQL | contenedor `tecprendimiento-db` (datos en `data/tecprendimiento-db`) | `~/backups/db/db-*.sql.gz` | `backups/tecprendimiento-db-*.sql(.gz)` |
| Fotos de clientes | `data/uploads` | `~/backups/uploads/uploads-*.tar.gz` | `backups/tecprendimiento-uploads-*.tar.gz` + carpeta extraída |
| Código | repositorio git | — | repo local |
| Certificados TLS | `letsencrypt/acme.json` | no | no |

**Qué no se respalda y conviene guardar aparte:**

- `.env` y `tecprendimientoAPI/.env`: contienen `KEYSECRET` y contraseñas de la
  base. No están en git ni en los backups. Guardalos en un gestor de
  contraseñas o en un archivo cifrado.
- `letsencrypt/acme.json`: no hace falta, Traefik lo regenera.

---

## 2. Mapa de rutas

### VPS (`ec2-user@52.44.84.239`)

```
/home/ec2-user/
├── TecPrendimientoCompose/          # proyecto v1 (abajo; conserva data y letsencrypt)
│   ├── data/
│   │   ├── tecprendimiento-db/      # datos de MySQL
│   │   └── uploads/                 # fotos (78 archivos, 8.6 MB)
│   ├── letsencrypt/
│   └── .env
├── bin/
│   └── backup-tecprendimiento.sh    # script del backup diario
└── backups/                         # permisos 700
    ├── db/                          # db-AAAAMMDD-HHMM.sql.gz
    ├── uploads/                     # uploads-AAAAMMDD-HHMM.tar.gz
    ├── backup.log
    └── backup.log.old
```

> Desde 2026-12-21 el stack activo es `~/tecprendimiento-v2`
> (`docker-compose.swap.yml`, proyecto `tecprendimiento-v2`).
> `~/TecPrendimientoCompose` queda como v1 apagada para rollback. Ambos usan
> los mismos `data/` y `letsencrypt/`.

### Tu PC

```
TecPrendimientoCompose/
├── scripts/
│   ├── backup-db.ps1                # backup de la base hacia tu PC
│   ├── backup-uploads.ps1           # backup de las fotos hacia tu PC
│   ├── remote-backup.sh             # helper que corre en el VPS
│   ├── remote-backup-uploads.sh     # helper que corre en el VPS
│   ├── vps-backup.sh                # backup diario (se instala en el VPS)
│   └── install-vps-backup.sh        # instalador del cron en el VPS
├── backups/                         # ignorado por git
│   ├── tecprendimiento-db-*.sql
│   ├── tecprendimiento-db-*.sql.gz
│   ├── tecprendimiento-uploads-*.tar.gz
│   └── uploads-*/                   # fotos ya extraídas
└── data-local/                      # datos del stack local (opcional)
```

---

## 3. Backup automático en el VPS

Corre **todas las noches** por `cron` y deja las copias en el mismo servidor.

### 3.1 Cómo verificar que está instalado

```bash
crontab -l
# 20 3 * * * /home/ec2-user/bin/backup-tecprendimiento.sh

systemctl is-active crond
# active

ls -l /home/ec2-user/bin/backup-tecprendimiento.sh
```

### 3.2 Horario

| Dato | Valor |
|---|---|
| Línea de cron | `20 3 * * *` |
| Zona horaria del VPS | UTC |
| Equivale a | 03:20 UTC = **00:20 en UTC-3** |

El servidor está en UTC. Para que corra a las 03:20 de tu hora (UTC-3), cambiá
la línea a `20 6 * * *`:

```bash
(crontab -l | sed 's#^20 3 #20 6 #') | crontab -
```

### 3.3 Qué hace cada corrida

1. Busca el contenedor `tecprendimiento-db` por nombre (no depende de la ruta
   del proyecto, así sigue funcionando si cambiás de carpeta).
2. Ejecuta `mysqldump` con `--single-transaction`, **sin bloquear** la
   aplicación. Incluye rutinas, triggers, eventos y el historial de Prisma
   (`_prisma_migrations`).
3. Valida que el dump exista y termine con `Dump completed`. Si algo falla, sale
   con error y **no guarda** el archivo (nunca pisa una copia buena con una rota).
4. Comprime la base en `db-AAAAMMDD-HHMM.sql.gz`.
5. Detecta la carpeta de fotos desde el mount del contenedor del API y la
   empaqueta en `uploads-AAAAMMDD-HHMM.tar.gz`.
6. Borra las copias con más de **14 días**.
7. Escribe todo en `~/backups/backup.log`.

### 3.4 Retención y espacio

- 14 días de base + 14 días de fotos.
- En régimen: ~12 KB × 14 + ~8.2 MB × 14 ≈ **120 MB**.
- El disco tiene 39 GB libres, así que sobra.
- El log rota a `backup.log.old` al llegar a 1 MB.

### 3.5 Ver que corrió

```bash
tail -20 ~/backups/backup.log
ls -lt ~/backups/db | head -5
ls -lt ~/backups/uploads | head -5
du -sh ~/backups

# opcional: historial de ejecuciones de cron
sudo grep backup-tecprendimiento /var/log/cron | tail -5
```

Salida esperada:

```
[2026-11-21 03:20:01] Dump de base de datos (tecprendimientocompose-tecprendimiento-db-1)
[2026-11-21 03:20:02] OK db-20261121-0320.sql.gz (12K)
[2026-11-21 03:20:03] OK uploads-20261121-0320.tar.gz (8.2M, 78 archivos)
[2026-11-21 03:20:03] Rotacion: se conservan 14 dias. DB: 14 copias, uploads: 14 copias
[2026-11-21 03:20:03] Backup terminado
```

### 3.6 Ejecutarlo a mano

```bash
~/bin/backup-tecprendimiento.sh
```

Escribe en pantalla y en el log al mismo tiempo.

### 3.7 Desinstalar o reinstalar

```bash
# desinstalar solo el cron
crontab -l | grep -v backup-tecprendimiento | crontab -
```

Reinstalar (idempotente: no duplica la línea):

```powershell
# desde tu PC
scp -i ..\TecprendimientoLS.pem `
  .\scripts\vps-backup.sh .\scripts\install-vps-backup.sh ec2-user@52.44.84.239:/tmp/
```

```bash
# en el VPS
sh /tmp/install-vps-backup.sh /tmp/vps-backup.sh
```

### 3.8 Limitación importante

Este backup vive **en el mismo disco** que la base. Sirve para errores humanos
(borrar algo, una migración que salió mal), pero **no** si se pierde la
instancia. Ver sección 8.

---

## 4. Backup manual desde tu PC

Baja la copia al equipo local por SSH. No detiene nada en producción.

### 4.1 Requisitos

- Windows con OpenSSH (viene de fábrica en Windows 10/11).
- La llave `TecprendimientoLS.pem` en la carpeta del proyecto.
- El usuario SSH es **`ec2-user`** (en este servidor `root` y `ubuntu` están
  deshabilitados).

Si Windows se queja de permisos de la llave (`UNPROTECTED PRIVATE KEY FILE`):

```powershell
icacls TecprendimientoLS.pem /inheritance:r
icacls TecprendimientoLS.pem /grant:r "$($env:USERNAME):(R)"
```

Si PowerShell bloquea los scripts (`ejecución de scripts está deshabilitada`):

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass -Force
```

### 4.2 Base de datos

```powershell
cd TecPrendimientoCompose
.\scripts\backup-db.ps1 -Server 52.44.84.239 -User ec2-user
```

Qué hace: sube `remote-backup.sh` al VPS, ejecuta el `mysqldump` usando las
variables de entorno del contenedor (la contraseña no se escribe en ningún
comando), valida el dump, lo comprime, lo descarga, compara **SHA256** y lo
descomprime.

### 4.3 Fotos

```powershell
.\scripts\backup-uploads.ps1 -Server 52.44.84.239 -User ec2-user
```

Qué hace: detecta `data/uploads` en el VPS, lo empaqueta, lo descarga, compara
**SHA256**, lo extrae y verifica que la cantidad de archivos coincida.

> El tar se genera con `--format=pax` a propósito. Sin eso, el `tar.exe` de
> Windows interpreta mal los nombres con acentos y `Romina_Acuña.jpg` termina
> como `Romina_Acu+¦a.jpg`. Con pax los nombres se conservan.

### 4.4 Qué queda en tu PC

```
backups/
  tecprendimiento-db-20261120-214628.sql         41 KB
  tecprendimiento-db-20261120-214628.sql.gz      11.6 KB
  tecprendimiento-uploads-20261120-215809.tar.gz 8.15 MB
  uploads-20261120-215809/                       78 jpg
```

- El nombre incluye fecha y hora (`AAAAMMDD-HHMMSS`), así que podés tener
  varias copias.
- `backups/` está en `.gitignore`: **nunca** se sube a git.
- El `.sql` contiene datos personales (nombres, teléfonos, emails). Tratalo
  como información confidencial.

### 4.5 Verificación manual

```powershell
# hash del archivo descargado
Get-FileHash .\backups\tecprendimiento-db-*.sql.gz -Algorithm SHA256

# contenido del tar
tar -tzf .\backups\tecprendimiento-uploads-*.tar.gz | Measure-Object -Line

# cuántos clientes hay en la base
Select-String -Path .\backups\tecprendimiento-db-*.sql -Pattern '^INSERT INTO `Client`'
```

---

## 5. Restaurar

### 5.1 Base de datos en el VPS

Restaurar **pisa** los datos actuales. Hacé un backup del estado actual antes.

```bash
# 1. bajar la API para que nadie escriba mientras se restaura
cd /home/ec2-user/tecprendimiento-v2
docker-compose -p tecprendimiento-v2 -f docker-compose.swap.yml stop tecprendimiento-api

# 2. restaurar
DB=$(docker ps --format '{{.Names}}' | grep -m1 tecprendimiento-db)
gunzip -c ~/backups/db/db-20261221-0131.sql.gz | \
  docker exec -i "$DB" sh -c 'exec mysql -uroot -p"$MYSQL_ROOT_PASSWORD" "$MYSQL_DATABASE"'

# 3. volver a levantar
docker-compose -p tecprendimiento-v2 -f docker-compose.swap.yml start tecprendimiento-api
docker-compose -p tecprendimiento-v2 -f docker-compose.swap.yml logs -f tecprendimiento-api
```

### 5.2 Fotos en el VPS

```bash
tar -xzf ~/backups/uploads/uploads-20261121-0320.tar.gz \
  -C /home/ec2-user/TecPrendimientoCompose/data
```

Sobrescribe los archivos con el mismo nombre y deja los demás intactos.

### 5.3 Todo en local (para probar la versión nueva)

```powershell
cd TecPrendimientoCompose

# 1. entorno: MYSQL_DATABASE tiene que ser tecprendimientoDB
Copy-Item .env.example .env
# editar .env y poner: MYSQL_DATABASE=tecprendimientoDB

# 2. base local
docker compose -f docker-compose.local.yml up -d tecprendimiento-db
# esperar a "ready for connections"

# 3. importar el dump
docker compose -f docker-compose.local.yml cp .\backups\tecprendimiento-db-20261120-214628.sql tecprendimiento-db:/tmp/restore.sql
docker compose -f docker-compose.local.yml exec tecprendimiento-db `
  sh -c 'exec mysql -uroot -p"$MYSQL_ROOT_PASSWORD" "$MYSQL_DATABASE" < /tmp/restore.sql'

# 4. fotos
New-Item -ItemType Directory -Force .\data-local\uploads | Out-Null
Copy-Item -Recurse .\backups\uploads-20261120-224026\* .\data-local\uploads\

# 5. levantar todo
docker compose -f docker-compose.local.yml up -d --build
```

Queda en <http://localhost:8081> (dashboard), <http://localhost:8080> (landing)
y <http://localhost:3001> (API). El 3001 se usa porque el 3000 suele estar
ocupado por `npm start` del API en modo desarrollo.

### 5.4 Checklist después de restaurar

- [ ] `/login` del dashboard funciona (los usuarios están en `Administrators`)
- [ ] La lista de clientes muestra los 55 registros
- [ ] Las fotos se ven (avatar de un cliente)
- [ ] El enlace público `/card/<userName>` abre
- [ ] La API responde: `curl https://api.tecprendimiento.com/listCards`

---

## 6. Estado de las copias al día de hoy

| Ubicación | Archivo | Tamaño |
|---|---|---|
| VPS | `~/backups/db/db-20261121-0118.sql.gz` | 12 KB |
| VPS | `~/backups/uploads/uploads-20261121-0118.tar.gz` | 8.2 MB |
| PC | `backups/tecprendimiento-db-20261120-214628.sql` | 41 KB |
| PC | `backups/tecprendimiento-uploads-20261120-224026.tar.gz` | 8.16 MB |

Contenido verificado de la base: **6 tablas** (`Administrators` 2,
`Client` 55, `card` 51, `component` 0, `repoComponents` 15,
`_prisma_migrations` 5). Las 78 fotos son JPEG válidos.

> Los nombres cambian con cada corrida. Esta tabla es solo una foto del momento.
>
> Nota de datos: 1 de los 55 clientes (`AlexanderFigueredo`) tiene la foto rota
> en producción porque su nombre tiene una seguidilla de espacios y la URL
> generada no coincide con el archivo. Es un dato previo, no afecta al backup ni
> a la migración.

---

## 7. Problemas comunes

| Síntoma | Causa | Solución |
|---|---|---|
| `Please login as the user "ec2-user"` | se intentó con `root` | usar `-User ec2-user` (o `ec2-user@IP`) |
| `Permission denied (publickey)` | llave o usuario incorrecto | revisar `-KeyPath` y el usuario `ec2-user` |
| `UNPROTECTED PRIVATE KEY FILE` | permisos del `.pem` | los dos `icacls` de la sección 4.1 |
| `la ejecución de scripts está deshabilitada` | política de PowerShell | `Set-ExecutionPolicy -Scope Process Bypass -Force` |
| El backup no aparece en la hora prevista | cron en UTC | ver sección 3.2 |
| `ERROR: no encontre el contenedor de MySQL` | el stack está caído | `cd ~/tecprendimiento-v2 && docker-compose -p tecprendimiento-v2 -f docker-compose.swap.yml up -d` |
| `ERROR: el dump quedo incompleto` | MySQL se reinició o disco lleno | revisar `docker-compose -p tecprendimiento-v2 -f docker-compose.swap.yml logs tecprendimiento-db` y `df -h` |
| `El SHA256 no coincide` | descarga cortada | volver a ejecutar el script |
| `mysqldump: [Warning] Using a password...` | normal | es solo un aviso, no un error |
| `Access denied for user 'root'` al importar en local | MySQL todavía inicializando | esperar a `ready for connections` |
| La base restaurada no tiene datos | importaste en otra base | `MYSQL_DATABASE=tecprendimientoDB` |
| Nombres con acentos salen como `+¦` al extraer | tar creado sin `--format=pax` | usar los scripts actuales (ya lo usan) o extraer con 7-Zip |

---

## 8. Buenas prácticas y pendientes

1. **Snapshots de Lightsail** (pendiente, recomendado): consola → instancia →
   *Snapshots* → activar automáticos. Cubre la pérdida total de la instancia,
   algo que el backup en disco no puede cubrir.
2. **Copia fuera del servidor**: bajar la copia a tu PC una vez por semana o por
   mes con los scripts de la sección 4. Eso ya te da una copia offsite.
3. **Probar la restauración** cada tanto (sección 5.3). Un backup que nunca se
   restauró es una promesa, no un backup.
4. **Secretos**: `.env` y `tecprendimientoAPI/.env` no están en ningún backup.
   Guardalos en un lugar seguro.
5. **Nunca** ejecutar `docker-compose down -v`: borra el volumen de MySQL.
6. **Rotar** la contraseña de la base y las credenciales que hayan circulado por
   chat o estén en `credenciales de proyecto Tec-prendimiento.txt`.

---

## 9. Referencia rápida

```bash
# ---- VPS ----
~/bin/backup-tecprendimiento.sh          # backup manual ahora
tail -f ~/backups/backup.log             # ver el log
crontab -l                               # ver el horario
du -sh ~/backups                         # espacio usado
ls -lt ~/backups/db                      # copias de la base
```

```powershell
# ---- PC ----
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass -Force
cd TecPrendimientoCompose
.\scripts\backup-db.ps1      -Server 52.44.84.239 -User ec2-user
.\scripts\backup-uploads.ps1 -Server 52.44.84.239 -User ec2-user
```

```bash
# ---- restaurar en el VPS ----
DB=$(docker ps --format '{{.Names}}' | grep -m1 tecprendimiento-db)
gunzip -c ~/backups/db/db-AAAAMMDD-HHMM.sql.gz | \
  docker exec -i "$DB" sh -c 'exec mysql -uroot -p"$MYSQL_ROOT_PASSWORD" "$MYSQL_DATABASE"'

tar -xzf ~/backups/uploads/uploads-AAAAMMDD-HHMM.tar.gz \
  -C /home/ec2-user/TecPrendimientoCompose/data
```
