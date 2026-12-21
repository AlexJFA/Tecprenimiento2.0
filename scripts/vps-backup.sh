#!/bin/sh
# ==============================================================================
# vps-backup.sh
# Backup diario de TecPrendimiento (base de datos + fotos) en el propio VPS.
#
# Instalacion (una sola vez, en el VPS):
#   mkdir -p ~/bin
#   cp vps-backup.sh ~/bin/backup-tecprendimiento.sh
#   chmod +x ~/bin/backup-tecprendimiento.sh
#   (crontab -l 2>/dev/null; echo "20 3 * * * /home/ec2-user/bin/backup-tecprendimiento.sh") | crontab -
#
# Probar sin esperar al cron:
#   ~/bin/backup-tecprendimiento.sh
#
# Restaurar:
#   gunzip -c ~/backups/db/db-AAAAMMDD-HHMM.sql.gz | \
#     docker exec -i <contenedor-db> sh -c 'exec mysql -uroot -p"$MYSQL_ROOT_PASSWORD" "$MYSQL_DATABASE"'
#   tar -xzf ~/backups/uploads/uploads-AAAAMMDD-HHMM.tar.gz -C ~/TecPrendimientoCompose/data
# ==============================================================================
set -eu
# cron arranca con un PATH minimo; docker/grep/tar viven aca en Amazon Linux
PATH=/usr/local/bin:/usr/bin:/bin
export PATH

HOME_DIR=/home/ec2-user
BASE="$HOME_DIR/backups"
DB_DIR="$BASE/db"
UP_DIR="$BASE/uploads"
RETENTION_DAYS=14
STAMP=$(date +%Y%m%d-%H%M)

mkdir -p "$DB_DIR" "$UP_DIR"
chmod 700 "$BASE" 2>/dev/null || true

# Rotacion del log (1 MB es muchisimo para este uso)
if [ -f "$BASE/backup.log" ] && [ "$(stat -c %s "$BASE/backup.log")" -gt 1048576 ]; then
  mv -f "$BASE/backup.log" "$BASE/backup.log.old"
fi

# Todo lo que se imprima por stderr queda en el log (ej: warnings de mysqldump)
exec 2>>"$BASE/backup.log"

log() {
  line="[$(date '+%Y-%m-%d %H:%M:%S')] $*"
  printf '%s\n' "$line" >> "$BASE/backup.log"
  printf '%s\n' "$line"
}

# --- 1. Base de datos ---------------------------------------------------------
C=$(docker ps --format '{{.Names}}' | grep -m1 'tecprendimiento-db' || true)
[ -n "$C" ] || { log "ERROR: no encontre el contenedor de MySQL"; exit 1; }

log "Dump de base de datos ($C)"
TMP="$DB_DIR/.tmp-db.sql"
docker exec "$C" sh -c 'exec mysqldump -uroot -p"$MYSQL_ROOT_PASSWORD" --single-transaction --quick --routines --triggers --events --hex-blob --set-gtid-purged=OFF "$MYSQL_DATABASE"' > "$TMP"

[ -s "$TMP" ] || { log "ERROR: el dump salio vacio"; rm -f "$TMP"; exit 1; }
tail -n 1 "$TMP" | grep -q 'Dump completed' || { log "ERROR: el dump quedo incompleto"; rm -f "$TMP"; exit 1; }

gzip -c "$TMP" > "$DB_DIR/db-$STAMP.sql.gz"
rm -f "$TMP"
log "OK db-$STAMP.sql.gz ($(du -h "$DB_DIR/db-$STAMP.sql.gz" | cut -f1))"

# --- 2. Fotos ----------------------------------------------------------------
A=$(docker ps --format '{{.Names}}' | grep -m1 'tecprendimiento-api' || true)
SRC=""
if [ -n "$A" ]; then
  SRC=$(docker inspect "$A" --format '{{range .Mounts}}{{if eq .Destination "/app/src/uploads"}}{{.Source}}{{end}}{{end}}')
fi
if [ -z "$SRC" ] || [ ! -d "$SRC" ]; then
  SRC="$HOME_DIR/TecPrendimientoCompose/data/uploads"
fi

if [ -d "$SRC" ]; then
  # --format=pax: nombres en UTF-8, para que Windows no los mangle al extraer.
  tar --format=pax -czf "$UP_DIR/uploads-$STAMP.tar.gz" -C "$(dirname "$SRC")" "$(basename "$SRC")"
  log "OK uploads-$STAMP.tar.gz ($(du -h "$UP_DIR/uploads-$STAMP.tar.gz" | cut -f1), $(find "$SRC" -type f | wc -l) archivos)"
else
  log "AVISO: no encontre $SRC, se omite uploads"
fi

# --- 3. Rotacion -------------------------------------------------------------
find "$DB_DIR" -name 'db-*.sql.gz' -type f -mtime +$RETENTION_DAYS -delete
find "$UP_DIR" -name 'uploads-*.tar.gz' -type f -mtime +$RETENTION_DAYS -delete
log "Rotacion: se conservan $RETENTION_DAYS dias. DB: $(ls -1 "$DB_DIR" | wc -l) copias, uploads: $(ls -1 "$UP_DIR" | wc -l) copias"
log "Backup terminado"
