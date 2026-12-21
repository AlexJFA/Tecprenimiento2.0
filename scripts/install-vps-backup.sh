#!/bin/sh
# ==============================================================================
# install-vps-backup.sh
# Instala el backup diario en el VPS (script + linea de cron). Es idempotente:
# si la linea ya existe, no la duplica.
#
# Uso en el VPS:
#   sh install-vps-backup.sh /tmp/vps-backup.sh
# ==============================================================================
set -eu

SRC="${1:-./vps-backup.sh}"
DEST="$HOME/bin/backup-tecprendimiento.sh"
LINE="20 3 * * * $DEST"

[ -f "$SRC" ] || { echo "ERROR: no encuentro $SRC"; exit 1; }

mkdir -p "$HOME/bin" "$HOME/backups"
cp "$SRC" "$DEST"
chmod +x "$DEST"
echo "Script instalado en: $DEST"

if crontab -l 2>/dev/null | grep -Fq "$DEST"; then
  echo "cron: ya estaba instalado, no se duplica"
else
  ( crontab -l 2>/dev/null || true; echo "$LINE" ) | crontab -
  echo "cron: instalado -> $LINE"
fi

echo "--- crontab del usuario:"
crontab -l
echo "--- servicio crond:"
systemctl is-active crond 2>/dev/null || echo "crond no esta activo"
