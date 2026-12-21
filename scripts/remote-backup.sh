#!/bin/sh
# ==============================================================================
# remote-backup.sh
# Se ejecuta EN el VPS (lo sube scripts/backup-db.ps1). Genera un dump
# comprimido en /tmp/tecprendimiento-db.sql.gz sin detener la base.
#
# Uso manual en el VPS:
#   sh remote-backup.sh [nombre-del-contenedor]
# ==============================================================================
set -e

C="${1:-}"
if [ -z "$C" ]; then
  C=$(docker ps --format '{{.Names}}' | grep -m1 'tecprendimiento-db' || true)
fi
[ -n "$C" ] || { echo "ERROR: no encontre un contenedor de MySQL en ejecucion"; exit 1; }
echo "Contenedor: $C"

echo "Volcando base de datos..."
docker exec "$C" sh -c 'exec mysqldump -uroot -p"$MYSQL_ROOT_PASSWORD" --single-transaction --quick --routines --triggers --events --hex-blob --set-gtid-purged=OFF "$MYSQL_DATABASE"' > /tmp/tecprendimiento-db.sql

SIZE=$(stat -c %s /tmp/tecprendimiento-db.sql)
[ "$SIZE" -gt 1000 ] || { echo "ERROR: el dump salio vacio o invalido"; rm -f /tmp/tecprendimiento-db.sql; exit 1; }

tail -n 1 /tmp/tecprendimiento-db.sql | grep -q "Dump completed" || {
  echo "ERROR: el dump quedo incompleto"
  exit 1
}

rm -f /tmp/tecprendimiento-db.sql.gz
tar -czf /tmp/tecprendimiento-db.sql.gz -C /tmp tecprendimiento-db.sql
rm -f /tmp/tecprendimiento-db.sql

echo "LISTO"
ls -l /tmp/tecprendimiento-db.sql.gz
sha256sum /tmp/tecprendimiento-db.sql.gz
