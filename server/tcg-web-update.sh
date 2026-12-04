#!/bin/sh
# TCG Multiversum: Browser-Version (normal unter /, DEV unter /dev/) und Server-Erweiterungen (pb_hooks)
# auf dem eigenen Server laden bzw. aktualisieren.
# Aufruf im Ordner, in dem „pocketbase“ liegt:  sh tcg-web-update.sh
# Läuft nachts per Cron und auf Knopfdruck im Admin-Bereich der App.
set -e
RAW=https://raw.githubusercontent.com/MrDocMoris/cardscan-daten/main
HERE="$(cd "$(dirname "$0")" && pwd)"
DIR="$HERE/pb_public"
FILES="index.html vision.js capacitor.js manifest.webmanifest sw.js icon-192.png icon-512.png data/ygo.bin data/ygo-prices.json"
for SUB in "" "dev/"; do
  mkdir -p "$DIR/${SUB}data"
  for f in $FILES; do
    wget -q -O "$DIR/$SUB$f.neu" "$RAW/docs/$SUB$f" && mv "$DIR/$SUB$f.neu" "$DIR/$SUB$f" || rm -f "$DIR/$SUB$f.neu"
  done
done

# Server-Erweiterungen (pb_hooks): PocketBase lädt sie bei Änderungen automatisch neu.
# Ordner: --hooksDir des laufenden PocketBase, sonst „pb_hooks“ neben dem Programm.
HOOKS="$HERE/pb_hooks"
ARGS="$(ps -eo args 2>/dev/null | grep '[p]ocketbase serve' | head -1)"
case "$ARGS" in *--hooksDir*) HOOKS="$(echo "$ARGS" | sed -n 's/.*--hooksDir[= ]\([^ ]*\).*/\1/p')";; esac
mkdir -p "$HOOKS"
LIST="$(wget -q -O - "$RAW/server/pb_hooks/LISTE.txt" || true)"
[ -n "$LIST" ] || LIST="tcg_kern.pb.js tcg_kern_lib.js tcg_schema.json tcg_preise.pb.js tcg_preise_lib.js"
# Hilfsdateien zuerst, *.pb.js zuletzt (damit beim Neuladen schon alles da ist)
for f in $(echo $LIST | tr ' ' '\n' | grep -v '\.pb\.js$') $(echo $LIST | tr ' ' '\n' | grep '\.pb\.js$'); do
  if wget -q -O "$HOOKS/$f.neu" "$RAW/server/pb_hooks/$f"; then
    if cmp -s "$HOOKS/$f.neu" "$HOOKS/$f"; then rm -f "$HOOKS/$f.neu"; else mv "$HOOKS/$f.neu" "$HOOKS/$f"; echo "neu: $f"; fi
  else rm -f "$HOOKS/$f.neu"; fi
done

# Skript selbst aktuell halten
wget -q -O "$0.neu" "$RAW/server/tcg-web-update.sh" && mv "$0.neu" "$0" || rm -f "$0.neu"
echo "TCG Multiversum aktualisiert: Browser-Version (normal + DEV) und Server-Erweiterungen ($(date '+%d.%m.%Y %H:%M'))"
