#!/bin/sh
# TCG Multiversum: Browser-Version (normal unter /, DEV unter /dev/) auf dem eigenen Server (PocketBase-Ordner pb_public) laden bzw. aktualisieren.
# Aufruf im Ordner, in dem „pocketbase“ liegt:  sh tcg-web-update.sh
set -e
BASE=https://raw.githubusercontent.com/MrDocMoris/cardscan-daten/main/docs
DIR="$(cd "$(dirname "$0")" && pwd)/pb_public"
FILES="index.html vision.js capacitor.js manifest.webmanifest sw.js icon-192.png icon-512.png data/ygo.bin data/ygo-prices.json"
for SUB in "" "dev/"; do
  mkdir -p "$DIR/${SUB}data"
  for f in $FILES; do
    wget -q -O "$DIR/$SUB$f.neu" "$BASE/$SUB$f" && mv "$DIR/$SUB$f.neu" "$DIR/$SUB$f" || rm -f "$DIR/$SUB$f.neu"
  done
done
# Skript selbst aktuell halten
wget -q -O "$0.neu" https://raw.githubusercontent.com/MrDocMoris/cardscan-daten/main/server/tcg-web-update.sh && mv "$0.neu" "$0" || rm -f "$0.neu"
echo "TCG Multiversum Browser-Version (normal + DEV) aktualisiert ($(date '+%d.%m.%Y %H:%M'))"
