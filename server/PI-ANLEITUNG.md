# TCG Multiversum – Pi-Anleitung (Stand Dezember 2026)

## 1. Einmalig: Update-Skript holen (Terminal)
```
cd ~/pocketbase
wget -O tcg-web-update.sh https://git.mrdocmoris-multiversum.de/maurice/TCG-Multiversum-Daten/raw/branch/main/server/tcg-web-update.sh
sh tcg-web-update.sh
```
Danach lädt das Skript jede Nacht (Cron 4:30) die Server-Erweiterungen (`pb_hooks`).
Die eigenständige Browser-Veröffentlichung (MAIN unter `/`, DEV unter `/dev/`) ist pausiert. Das Skript verändert die vorhandenen Browser-Dateien nicht; die Android-Update-Dateien unter `app/` und die älteren Rohdateien unter `docs/` bleiben erhalten. Die Pause gilt nach Übernahme dieses Skripts auf dem Pi. Falls die Browser-Veröffentlichung später ausdrücklich wieder benötigt wird, kann sie mit `TCG_ENABLE_BROWSER_DEPLOY=1 sh tcg-web-update.sh` einmalig aktiviert werden.
PocketBase lädt neue Erweiterungen selbst neu. Das geht auch per Knopf: App → Konto verwalten → Admin-Bereich → „Server aktualisieren“.

Die Erweiterungen richten die Datenbank beim Start selbst ein, schalten die nächtliche Sicherung von pb_data ein (3 Uhr, 7 Stände, zu finden im PocketBase-Admin unter Settings → Backups) und machen den ältesten Spieler zum Admin.

## 2. Admin-Oberfläche /_/ absichern (Cloudflare Access)
Cloudflare Zero Trust → Access → Applications → Add → Self-hosted:
- Domain `multiversum.mrdocmoris-multiversum.de`, Pfad `_/`
- Regel: Allow, nur deine E-Mail-Adresse
Dann fragt Cloudflare vor dem PocketBase-Admin nach einem E-Mail-Code. Die App selbst ist davon nicht betroffen.

## 3. SD-Karte schonen
```
echo "deb [signed-by=/usr/share/keyrings/azlux-archive-keyring.gpg] http://packages.azlux.fr/debian/ bookworm main" | sudo tee /etc/apt/sources.list.d/azlux.list
sudo wget -O /usr/share/keyrings/azlux-archive-keyring.gpg https://azlux.fr/repo.gpg
sudo apt update && sudo apt install log2ram
sudo journalctl --vacuum-time=7d
```
log2ram hält die Systemprotokolle im Arbeitsspeicher und schreibt sie nur einmal am Tag auf die Karte. Neustart danach.

## 4. Überwachung (Meldung bei Ausfall)
Kostenlos z. B. mit UptimeRobot: neuen „HTTP(s)“-Monitor auf `https://multiversum.mrdocmoris-multiversum.de/api/health` anlegen, Benachrichtigung per E-Mail oder App.

## 5. Schneller & stabiler: USB-SSD und Netzwerkkabel
- **Netzwerkkabel** statt WLAN: einfach einstecken, der Pi nutzt es automatisch.
- **USB-SSD**: Mit dem „Raspberry Pi Imager“ das System auf die SSD schreiben (oder `rpi-clone` von der laufenden SD-Karte), dann in `sudo raspi-config` → Advanced Options → Boot Order → USB Boot. Der Pi 3B startet von USB, wenn keine SD-Karte steckt (bei sehr alten 3B einmalig `program_usb_boot_mode=1` in `/boot/config.txt`).
Vorher eine Sicherung von `pb_data` machen (Admin-Bereich → Server zeigt die letzte Sicherung).
