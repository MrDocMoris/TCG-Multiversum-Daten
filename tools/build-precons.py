#!/usr/bin/env python3
"""Fertigdecks für TCG Multiversum: Magic (MTGJSON, alle vorgefertigten Decks inkl. Commander)
und Yu-Gi-Oh (Structure/Starter Decks über YGOPRODeck). Ausgabe: precon/index.json + je Deck eine Datei."""
import json, os, sys, time, zipfile, io, re, urllib.request, urllib.parse

out = sys.argv[1] if len(sys.argv) > 1 else '/tmp/out'
os.makedirs(f'{out}/precon/mtg', exist_ok=True); os.makedirs(f'{out}/precon/ygo', exist_ok=True)
UA = {'User-Agent': 'TCG-Multiversum-Precons/1.0 (github.com/MrDocMoris)', 'Accept': 'application/json'}
def get(url, tries=3):
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120) as r: return r.read()
        except Exception as e:
            if i == tries - 1: raise
            time.sleep(3 * (i + 1))
index = []
SKIP_T = {'Secret Lair Drop', 'MTGO Redemption', 'Bundle Land Pack', 'Arena Starter Deck', 'MTGO Theme Deck', 'Spellslinger Starter Kit'}

# ---- Magic: MTGJSON AllDeckFiles ----
try:
    z = zipfile.ZipFile(io.BytesIO(get('https://mtgjson.com/api/v5/AllDeckFiles.zip')))
    for name in z.namelist():
        if not name.endswith('.json'): continue
        try: d = json.loads(z.read(name))['data']
        except Exception: continue
        fid = re.sub(r'[^A-Za-z0-9_-]', '_', os.path.basename(name)[:-5])
        cards = []
        for sec, key in (('C', 'commander'), ('M', 'mainBoard'), ('S', 'sideBoard')):
            for c in d.get(key) or []:
                sid = (c.get('identifiers') or {}).get('scryfallId')
                cards.append([sid or '', c.get('name', ''), int(c.get('count') or 1), sec, c.get('setCode', ''), c.get('number', '')])
        if not cards or (d.get('type') or '') in SKIP_T: continue
        json.dump({'n': d.get('name'), 't': d.get('type'), 'cards': cards}, open(f'{out}/precon/mtg/{fid}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
        index.append({'g': 'mtg', 'i': fid, 'n': d.get('name'), 's': d.get('code', ''), 'd': d.get('releaseDate') or '', 't': d.get('type') or '', 'c': sum(c[2] for c in cards if c[3] != 'S')})
    print('Magic:', sum(1 for x in index if x['g'] == 'mtg'), 'Decks')
except Exception as e:
    print('Magic fehlgeschlagen:', e)

# ---- Yu-Gi-Oh: Structure/Starter Decks ----
try:
    sets = json.loads(get('https://db.ygoprodeck.com/api/v7/cardsets.php'))
    pick = [s for s in sets if re.search(r'Structure Deck|Starter Deck|Speed Duel Starter|Starter Set|Deck Build Pack|Legendary Decks|Saga of Blue-Eyes|Egyptian God Deck|Duelist Pack', s.get('set_name', ''), re.I) and not re.search(r'Deck Build Pack|Duelist Pack', s.get('set_name', ''), re.I)]
    n = 0
    for s in pick:
        time.sleep(0.12)
        try: r = json.loads(get('https://db.ygoprodeck.com/api/v7/cardinfo.php?' + urllib.parse.urlencode({'cardset': s['set_name']})))
        except Exception: continue
        cards = []
        for c in r.get('data') or []:
            cnt = sum(1 for x in c.get('card_sets') or [] if x.get('set_name') == s['set_name']) or 1
            extra = bool(re.search(r'Fusion|Synchro|XYZ|Link', c.get('type', '')))
            cards.append([c['id'], c['name'], cnt, 'E' if extra else 'M'])
        if not cards: continue
        fid = re.sub(r'[^A-Za-z0-9_-]', '_', s.get('set_code') or s['set_name'])[:40]
        json.dump({'n': s['set_name'], 't': 'Structure Deck', 'cards': cards}, open(f'{out}/precon/ygo/{fid}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
        index.append({'g': 'ygo', 'i': fid, 'n': s['set_name'], 's': s.get('set_code', ''), 'd': s.get('tcg_date') or '', 't': 'Structure Deck', 'c': sum(c[2] for c in cards)}); n += 1
    print('Yu-Gi-Oh:', n, 'Decks')
except Exception as e:
    print('Yu-Gi-Oh fehlgeschlagen:', e)

index.sort(key=lambda x: x['d'] or '', reverse=True)
json.dump({'v': 1, 'date': time.strftime('%Y-%m-%d'), 'decks': index}, open(f'{out}/precon/index.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print('Gesamt:', len(index))
if len(index) < 50: sys.exit('zu wenige Decks – nichts veröffentlicht')
