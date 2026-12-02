#!/bin/sh
# TCG Multiversum: Browser-Version auf dem eigenen Server (PocketBase-Ordner pb_public) laden bzw. aktualisieren.
# Aufruf im Ordner, in dem „pocketbase“ liegt:  sh tcg-web-update.sh
set -e
BASE=https://raw.githubusercontent.com/MrDocMoris/cardscan-daten/main/docs
DIR="$(dirname "$0")/pb_public"
mkdir -p "$DIR/data"
for f in index.html vision.js capacitor.js manifest.webmanifest sw.js icon-192.png icon-512.png data/ygo.bin data/ygo-prices.json; do
  wget -q -O "$DIR/$f.neu" "$BASE/$f" && mv "$DIR/$f.neu" "$DIR/$f"
done
echo "TCG Multiversum Browser-Version aktualisiert ($(date '+%d.%m.%Y %H:%M'))"
