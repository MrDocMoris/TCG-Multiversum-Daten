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

# ----- Zweite Fassung (Ordner aus sys.argv[3]) für neuere App-Versionen: vollständiger, die erste bleibt unverändert -----
# Je Karte zusätzlich: E = Ersatzeffekte (R:-Zeilen), alle benutzten SVars, M = Art der Rückseite, F = weitere Seiten mit Kopfdaten.
# Spielsteine bekommen ihre Auslöser, Dauerwirkungen und SVars. Beschreibungstexte entfallen.
if len(sys.argv) > 3:
    out2 = sys.argv[3]; os.makedirs(f'{out2}/forge', exist_ok=True)
    DROP2 = re.compile(r'\s*\|\s*(?:SpellDescription|TriggerDescription|StackDescription|Description|TgtPrompt|SelectPrompt|ChoicePrompt|ChooserPrompt|VoteMessage|AILogic|AITgts|AIPreference|PrecostDesc|CostDesc|AiAttackController|IsCurse|AITgtOwn|AILifeThreshold|AIManaPref|AIPaymentPreference|AINoRecursiveCheck|AIPhyrexianPayment|AIValidTgts|AIMaxAmount|AIXMax|AIEvaluation\w*|NeedsToPlay\w*)\$[^|]*')
    KOPF = {'Name': 'n', 'ManaCost': 'mc', 'Types': 't', 'PT': 'pt', 'Loyalty': 'loy', 'Defense': 'def', 'Colors': 'c'}
    LISTE = {'A': 'A', 'T': 'T', 'S': 'R', 'R': 'E', 'K': 'K'}
    WORT = re.compile(r'[A-Za-z0-9_]+')
    NACH = re.compile(r'(?:GE|GT|LE|LT|EQ|NE)([A-Za-z0-9]+)')   # „SVarCompare$ GTY“ und „cmcLEX“ meinen die SVars Y und X, „…_P1P1_Anzahl“ die SVar Anzahl
    IMMER = {'GiftAbility', 'TrigNotTribute'}   # werden nur über ein Schlüsselwort benutzt
    def seiten(text):
        """Alle Seiten einer Kartendatei; von den SVars bleiben nur die, die irgendwo benutzt werden"""
        alle, cur, art = [], {}, ''
        for ln in text.split('\n'):
            ln = ln.strip()
            if ln == 'ALTERNATE': alle.append(cur); cur = {}; continue
            k, _, v = ln.partition(':'); v = v.strip()
            if not _: continue
            if k == 'AlternateMode': art = v
            elif k in KOPF: cur.setdefault(KOPF[k], v)
            elif k in LISTE: cur.setdefault(LISTE[k], []).append(DROP2.sub('', v))
            elif k == 'SVar':
                a, _, b = v.partition(':')
                if _: cur.setdefault('S', {})[a] = DROP2.sub('', b.strip())
            else: cur.setdefault('?', []).append((k, v))
        alle.append(cur)
        for f in alle:
            sv = f.get('S')
            if not sv: continue
            offen = [w for l in 'ATREK' for x in f.get(l, []) for w in WORT.findall(x)] + list(IMMER); da = set()
            while offen:
                w = offen.pop()
                for x in [w, *w.split('_'), *NACH.findall(w)]:
                    if x in sv and x not in da: da.add(x); offen.extend(WORT.findall(sv[x]))
            f['S'] = {k: v for k, v in sv.items() if k in da}
            if not f['S']: del f['S']
        return alle, art
    # Eine Seite ohne eigenen Namen ist der Nachdruck einer anderen Karte („Vorbereitet“): Eine ihrer Angaben nennt diese Karte, deren Vorderseite gilt dann auch hier
    karten = [seiten(open(f, encoding='utf-8', errors='replace').read()) for f in sorted(glob.glob(f'{src}/cardsfolder/**/*.txt', recursive=True))]
    vorn = {alle[0]['n'].lower(): alle[0] for alle, _ in karten if alle[0].get('n')}
    for alle, art in karten:
        for i, x in enumerate(alle[1:], 1):
            if x.get('n'): continue
            hier = {k: v for k, v in x.items() if k != '?'}; mehr = x.get('?', []); wie = next((vorn[v.lower()] for _, v in mehr if v.lower() in vorn), None)
            print('Seite ohne Namen:', alle[0].get('n'), art, mehr[:4], '->', wie['n'] if wie else 'nicht gefunden')
            if wie: alle[i] = {**{k: v for k, v in wie.items() if k != '?'}, **hier}
        for x in alle: x.pop('?', None)
    shards2, n2 = [dict() for _ in range(64)], 0
    for alle, art in karten:
        name = alle[0].get('n')
        if not name: continue
        rec = {k: v for k, v in alle[0].items() if k in 'ATRESK' and v}
        if len(alle) > 1: rec['M'] = art or '?'; rec['F'] = [{k: v for k, v in x.items() if v} for x in alle[1:]]
        if 'c' in alle[0]: rec['c'] = alle[0]['c']
        if not rec: continue
        shards2[h(name)][name.lower()] = rec; n2 += 1
    for i, s in enumerate(shards2):
        json.dump(s, open(f'{out2}/forge/{i:02d}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    tok2 = {}
    for f in sorted(glob.glob(f'{src}/tokenscripts/*.txt')):
        alle, art = seiten(open(f, encoding='utf-8', errors='replace').read()); d, key = alle[0], os.path.basename(f)[:-4]
        for x in alle: x.pop('?', None)
        t = {'n': d.get('n') or key, 'pt': d.get('pt', ''), 't': d.get('t', ''), 'c': d.get('c', ''), 'k': d.get('K', []), 'a': d.get('A', [])}
        t.update({k: d[k] for k in 'TRES' if d.get(k)})
        if len(alle) > 1: t['F'] = [{k: v for k, v in x.items() if v} for x in alle[1:]]
        tok2[key] = t
    json.dump(tok2, open(f'{out2}/forge/tokens.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    json.dump({'v': 2, 'cards': n2, 'tokens': len(tok2), 'quelle': 'Forge (GPL-3) github.com/Card-Forge/forge'}, open(f'{out2}/forge/info.json', 'w'))
    print('Fassung 2, Karten:', n2, 'Spielsteine:', len(tok2))
    if n2 < 20000: sys.exit('zu wenige Karten in Fassung 2')
