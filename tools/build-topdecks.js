// Aktuelle Top-Decks: Commander (EDHREC, Durchschnittsdecks der beliebtesten Commander), Yu-Gi-Oh (YGOPRODeck Turnier-Meta),
// Pokémon (Limitless, letzte Turniere) → data/topdecks.json (täglich per GitHub Actions)
const fs = require('fs');
const UA = {'User-Agent':'Mozilla/5.0 (TCG Multiversum; +https://github.com/MrDocMoris/cardscan-daten)', Accept:'application/json'};
async function getJ(url){
  const c = new AbortController(); const t = setTimeout(() => c.abort(), 30000);
  try{ const r = await fetch(url, {signal:c.signal, headers:UA}); return r.ok ? await r.json() : null; } catch(e){ return null; } finally{ clearTimeout(t); }
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
function findStrLines(o, out = []){ if(Array.isArray(o)){ if(o.length > 20 && o.every(x => typeof x === 'string' && /^\d+\s+\S/.test(x))) out.push(o); else o.forEach(x => findStrLines(x, out)); } else if(o && typeof o === 'object') Object.values(o).forEach(x => findStrLines(x, out)); return out; }
async function edhrec(){
  const res = [];
  const top = await getJ('https://json.edhrec.com/pages/commanders/month.json') || await getJ('https://json.edhrec.com/pages/commanders/year.json');
  const views = []; const walk = o => { if(Array.isArray(o)) o.forEach(walk); else if(o && typeof o === 'object'){ if(o.sanitized && o.name && (o.num_decks || o.inclusion)) views.push(o); Object.values(o).forEach(walk); } };
  walk(top); const seen = new Set();
  console.log('EDHREC Übersicht:', top ? Object.keys(top).join(',') : 'nicht geladen', '· Commander gefunden:', views.length);
  if(!views.length && top){ const w2 = o => { if(Array.isArray(o)) o.forEach(w2); else if(o && typeof o === 'object'){ if(o.sanitized && o.name) views.push(o); Object.values(o).forEach(w2); } }; w2(top); }
  for(const v of views){
    if(seen.has(v.sanitized) || res.length >= 20) continue; seen.add(v.sanitized);
    const avg = await getJ(`https://json.edhrec.com/pages/average-decks/${v.sanitized}.json`); await sleep(400);
    let lines = findStrLines(avg)[0];
    if(!lines && avg){ const cl = (((avg.container || {}).json_dict || {}).cardlists) || []; const names = []; cl.forEach(l => (l.cardviews || []).forEach(c => { if(c.name && !names.includes(c.name)) names.push(c.name); })); if(names.length > 30) lines = names.map(n => '1 ' + n); }
    if(!lines){ if(!res.length && !edhrec._dbg){ edhrec._dbg = 1; console.log('Durchschnittsdeck', v.sanitized, avg ? JSON.stringify(avg).slice(0, 600) : 'nicht geladen'); } continue; }
    const cards = lines.map(l => { const m = l.match(/^(\d+)\s+(.+)$/); return [+m[1], m[2].replace(/\s*\(.*$/, '').trim()]; });
    res.push({g:'mtg', fmt:'Commander', name:v.name, src:'EDHREC', info:(v.num_decks || '') + ' Decks', url:`https://edhrec.com/commanders/${v.sanitized}`, cmd:v.name, cards});
  }
  return res;
}
async function ygo(){
  const res = [];
  const decks = await getJ('https://ygoprodeck.com/api/decks/getDecks.php?format=Tournament%20Meta%20Decks&limit=20&offset=0');
  if(!Array.isArray(decks)) return res;
  const ids = new Set(); const parse = s => { try{ return (typeof s === 'string' ? JSON.parse(s) : s) || []; }catch(e){ return []; } };
  for(const d of decks) for(const k of ['main_deck', 'extra_deck', 'side_deck']) parse(d[k]).forEach(i => ids.add(String(i)));
  const names = {}; const arr = [...ids];
  for(let i = 0; i < arr.length; i += 50){ const j = await getJ('https://db.ygoprodeck.com/api/v7/cardinfo.php?id=' + arr.slice(i, i + 50).join(',')); (j && j.data || []).forEach(c => { names[String(c.id)] = c.name; (c.card_images || []).forEach(im => names[String(im.id)] = c.name); }); await sleep(300); }
  for(const d of decks){
    const cnt = {}; const sec = {};
    for(const [k, s] of [['main_deck', 'Main'], ['extra_deck', 'Extra'], ['side_deck', 'Side']]) parse(d[k]).forEach(i => { const n = names[String(i)]; if(!n) return; const key = s + '|' + n; cnt[key] = (cnt[key] || 0) + 1; });
    const cards = Object.entries(cnt).map(([k, q]) => [q, k.split('|')[1], k.split('|')[0]]);
    if(cards.length < 10) continue;
    res.push({g:'ygo', fmt:'TCG', name:d.deck_name || 'Deck', src:'YGOPRODeck', info:[d.tournamentName || d.tournament || '', d.submit_date || ''].filter(Boolean).join(' · ').slice(0, 80), url:d.pretty_url ? 'https://ygoprodeck.com/deck/' + d.pretty_url : '', cards});
  }
  return res;
}
async function pkm(){
  const res = [];
  const ts = await getJ('https://play.limitlesstcg.com/api/tournaments?game=PTCG&format=STANDARD&limit=8');
  if(!Array.isArray(ts)) return res;
  for(const t of ts){
    if(res.length >= 15) break;
    const st = await getJ(`https://play.limitlesstcg.com/api/tournaments/${t.id}/standings`); await sleep(500);
    if(!Array.isArray(st)) continue;
    for(const p of st.slice(0, 3)){
      const dl = p.decklist; if(!dl) continue;
      const cards = []; for(const k of ['pokemon', 'trainer', 'energy']) (dl[k] || []).forEach(c => cards.push([c.count, c.name, k]));
      if(cards.length < 5) continue;
      res.push({g:'pkm', fmt:'Standard', name:(p.deck && p.deck.name) || 'Deck', src:'Limitless', info:`Platz ${p.placing || '?'} · ${t.name}`.slice(0, 90), url:`https://play.limitlesstcg.com/tournament/${t.id}/standings`, cards});
    }
  }
  return res;
}
(async () => {
  const out = {upd:new Date().toISOString(), decks:[]};
  for(const [n, f] of [['Commander', edhrec], ['Yu-Gi-Oh', ygo], ['Pokémon', pkm]]){
    let r = []; try{ r = await f(); }catch(e){ console.log(n, 'Fehler', e.message); }
    console.log(n + ': ' + r.length + ' Decks'); out.decks.push(...r);
  }
  if(!out.decks.length){ console.log('Keine Decks – Datei bleibt'); return; }
  let old = null; try{ old = JSON.parse(fs.readFileSync('data/topdecks.json', 'utf8')); }catch(e){}
  if(old) for(const g of ['mtg', 'ygo', 'pkm']) if(!out.decks.some(d => d.g === g)) out.decks.push(...old.decks.filter(d => d.g === g)); // fehlende Quelle: alten Stand behalten
  fs.writeFileSync('data/topdecks.json', JSON.stringify(out));
})();
