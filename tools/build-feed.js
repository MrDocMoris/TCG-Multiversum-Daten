// Neuigkeiten-Feed: News der drei Spiele aus RSS-Feeds sammeln → data/news-feed.json (täglich per GitHub Actions)
const fs = require('fs');
const FEEDS = {
  mtg: [['Wizards of the Coast', 'https://magic.wizards.com/en/rss/rss.xml'], ['MTGGoldfish', 'https://www.mtggoldfish.com/feed'], ['EDHREC', 'https://edhrec.com/articles/feed'], ['Hipsters of the Coast', 'https://www.hipstersofthecoast.com/feed/'], ['r/magicTCG', 'https://www.reddit.com/r/magicTCG/top/.rss?t=day']],
  ygo: [['Yu-Gi-Oh! (Konami)', 'https://www.yugioh-card.com/eu/de/feed/'], ['YGOrganization', 'https://ygorganization.com/feed/'], ['YGOPRODeck', 'https://ygoprodeck.com/feed/'], ['r/yugioh', 'https://www.reddit.com/r/yugioh/top/.rss?t=day']],
  pkm: [['Pokémon', 'https://www.pokemon.com/de/pokemon-news/rss'], ['PokeBeach', 'https://www.pokebeach.com/feed'], ['Bisafans', 'https://www.bisafans.de/rss.xml'], ['Pokéguardian', 'https://www.pokeguardian.com/feed'], ['PkmnCards', 'https://pkmncards.com/feed/'], ['r/PokemonTCG', 'https://www.reddit.com/r/PokemonTCG/top/.rss?t=day']]
};
const dec = s => String(s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
const tag = (x, t) => { const m = x.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`, 'i')); return m ? dec(m[1]).trim() : ''; };
const strip = s => dec(String(s || '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
async function get(url){
  const c = new AbortController(); const t = setTimeout(() => c.abort(), 20000);
  try{ const r = await fetch(url, {signal:c.signal, headers:{'User-Agent':'Mozilla/5.0 (TCG Multiversum News; +https://github.com/MrDocMoris/cardscan-daten)', Accept:'application/rss+xml, application/xml, text/xml, */*'}}); return r.ok ? await r.text() : ''; }
  catch(e){ return ''; } finally{ clearTimeout(t); }
}
(async () => {
  const out = {upd:new Date().toISOString(), items:[], sources:{}};
  for(const [g, list] of Object.entries(FEEDS)){
    let items = [];
    for(const [src, url] of list){
      const x = await get(url);
      const parts = x.match(/<item[\s>][\s\S]*?<\/item>|<entry[\s>][\s\S]*?<\/entry>/gi) || [];
      out.sources[src] = parts.length;
      for(const p of parts.slice(0, 15)){
        const t = strip(tag(p, 'title')); if(!t) continue;
        let u = tag(p, 'link'); if(!u || !/^http/.test(u)){ const m = p.match(/<link[^>]+href="([^"]+)"/i); u = m ? m[1] : ''; }
        const d = new Date(tag(p, 'pubDate') || tag(p, 'published') || tag(p, 'updated') || tag(p, 'dc:date'));
        const body = tag(p, 'content:encoded') || tag(p, 'description') || tag(p, 'summary') || tag(p, 'content');
        let img = ''; const mi = p.match(/<media:(?:content|thumbnail)[^>]+url="([^"]+)"/i) || p.match(/<enclosure[^>]+url="([^"]+\.(?:jpe?g|png|webp)[^"]*)"/i) || body.match(/<img[^>]+src="([^"]+)"/i);
        if(mi) img = dec(mi[1]);
        if(!/^https?:\/\//.test(u)) continue;
        items.push({g, src, t:t.slice(0, 180), u, d:isNaN(d) ? '' : d.toISOString(), img:/^https:\/\//.test(img) ? img : '', s:strip(body).slice(0, 240)});
      }
    }
    items.sort((a, b) => (b.d || '').localeCompare(a.d || ''));
    out.items.push(...items.slice(0, 40));
  }
  console.log('Quellen:', JSON.stringify(out.sources));
  if(out.items.length < 5){ console.log('Zu wenige Einträge – Datei bleibt'); return; }
  fs.writeFileSync('data/news-feed.json', JSON.stringify(out));
  console.log(out.items.length + ' Neuigkeiten gespeichert');
})();
