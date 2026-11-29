#!/usr/bin/env python3
"""Kartenwissen aus Forge (GPL-3, github.com/Card-Forge/forge) für den Spieltisch von TCG Multiversum.
Liest forge-gui/res/cardsfolder und tokenscripts und schreibt kompakte, nach Kartennamen verteilte JSON-Dateien:
  forge/NN.json  {name_klein: {A:[...], T:[...], S:{...}, K:[...], R:[...]}}   (NN = Hash % 64)
  forge/tokens.json {skript: {n, pt, t, c, k}}"""
import os, sys, json, re, glob

src = sys.argv[1]; out = sys.argv[2]
os.makedirs(f'{out}/forge', exist_ok=True)
DROP = re.compile(r'\s*\|\s*(SpellDescription|TriggerDescription|StackDescription|AILogic|AITgts|AIPreference|PrecostDesc|CostDesc|AiAttackController|IsCurse|AITgtOwn|AILifeThreshold)\$[^|]*')
def h(name):
    x = 5381
    for ch in name.lower(): x = ((x * 33) ^ ord(ch)) & 0xffffffff
    return x % 64
shards = [dict() for _ in range(64)]
n = 0
for f in glob.glob(f'{src}/cardsfolder/**/*.txt', recursive=True):
    try: lines = open(f, encoding='utf-8', errors='replace').read().split('\n')
    except Exception: continue
    faces, cur = [], {'A': [], 'T': [], 'S': {}, 'K': [], 'R': []}
    for ln in lines:
        ln = ln.strip()
        if ln == 'ALTERNATE': faces.append(cur); cur = {'A': [], 'T': [], 'S': {}, 'K': [], 'R': []}; continue
        if ln.startswith('Name:'): cur['n'] = ln[5:].strip()
        elif ln.startswith('A:'): cur['A'].append(DROP.sub('', ln[2:]))
        elif ln.startswith('T:'): cur['T'].append(DROP.sub('', ln[2:]))
        elif ln.startswith('S:'): cur['R'].append(DROP.sub('', ln[2:]))
        elif ln.startswith('K:'): cur['K'].append(ln[2:])
        elif ln.startswith('SVar:'):
            p = ln[5:].split(':', 1)
            if len(p) == 2 and (p[1].startswith(('DB$', 'AB$', 'SP$')) or re.match(r'^(Count\$|Number\$|TriggeredCard|Targeted)', p[1])): cur['S'][p[0]] = DROP.sub('', p[1])
    faces.append(cur)
    for fc in faces[:1]:
        name = fc.get('n');
        if not name: continue
        rec = {k: v for k, v in fc.items() if k != 'n' and v}
        if not rec: continue
        shards[h(name)][name.lower()] = rec; n += 1
for i, s in enumerate(shards):
    json.dump(s, open(f'{out}/forge/{i:02d}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
# Spielsteine
tok = {}
for f in glob.glob(f'{src}/tokenscripts/*.txt'):
    d = {}
    for ln in open(f, encoding='utf-8', errors='replace').read().split('\n'):
        if ':' in ln:
            k, v = ln.split(':', 1); d.setdefault(k.strip(), []).append(v.strip())
    key = os.path.basename(f)[:-4]
    tok[key] = {'n': (d.get('Name') or [key])[0], 'pt': (d.get('PT') or [''])[0], 't': (d.get('Types') or [''])[0], 'c': (d.get('Colors') or [''])[0], 'k': d.get('K', [])[:6], 'a': [DROP.sub('', a) for a in d.get('A', [])][:2]}
json.dump(tok, open(f'{out}/forge/tokens.json', 'w'), ensure_ascii=False, separators=(',', ':'))
json.dump({'v': 1, 'cards': n, 'tokens': len(tok), 'quelle': 'Forge (GPL-3) github.com/Card-Forge/forge'}, open(f'{out}/forge/info.json', 'w'))
print('Karten:', n, 'Spielsteine:', len(tok))
if n < 20000: sys.exit('zu wenige Karten')
