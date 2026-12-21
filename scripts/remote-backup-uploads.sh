#!/bin/sh
# ==============================================================================
# remote-backup-uploads.sh
# Se ejecuta EN el VPS (lo sube scripts/backup-uploads.ps1). Empaqueta la
# carpeta de fotos de clientes en /tmp/tecprendimiento-uploads.tar.gz
#
# Uso manual en el VPS:
#   sh remote-backup-uploads.sh [/ruta/a/data/uploads]
# ==============================================================================
set -e

SRC="${1:-}"
if [ -z "$SRC" ]; then
  A=$(docker ps --format '{{.Names}}' | grep -m1 'tecprendimiento-api' || true)
  [ -n "$A" ] || { echo "ERROR: no encontre el contenedor del API"; exit 1; }
  SRC=$(docker inspect "$A" --format '{{range .Mounts}}{{if eq .Destination "/app/src/uploads"}}{{.Source}}{{end}}{{end}}')
fi

[ -n "$SRC" ] || { echo "ERROR: no pude detectar el directorio de uploads"; exit 1; }
[ -d "$SRC" ] || { echo "ERROR: no existe el directorio $SRC"; exit 1; }

echo "Origen: $SRC"
COUNT=$(find "$SRC" -type f | wc -l)
echo "Archivos: $COUNT"
[ "$COUNT" -gt 0 ] || { echo "ERROR: la carpeta esta vacia"; exit 1; }

rm -f /tmp/tecprendimiento-uploads.tar.gz
# --format=pax guarda los nombres en UTF-8 y evita que Windows los mangle al
# extraer (por ejemplo "Acuña" -> "Acu+¦a").
tar --format=pax -czf /tmp/tecprendimiento-uploads.tar.gz -C "$(dirname "$SRC")" "$(basename "$SRC")"

echo "LISTO"
ls -l /tmp/tecprendimiento-uploads.tar.gz
sha256sum /tmp/tecprendimiento-uploads.tar.gz
