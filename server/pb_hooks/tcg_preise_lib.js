// TCG Multiversum – nächtliche Preise (Hilfsdatei für tcg_preise.pb.js)
// Liest je Spieler die Karten-Liste aus „tcg_preise“, holt die aktuellen Preise
// (Cardmarket-Preisliste für Magic/Pokémon, Druckpreise für Yu-Gi-Oh aus cardscan-daten)
// und schreibt Preise + Wertverlauf zurück. Die App übernimmt das beim nächsten Öffnen.
module.exports = {
  run: (app, onlyOwner) => {
    const CM = "https://git.mrdocmoris-multiversum.de/maurice/TCG-Multiversum-Daten/raw/branch/data-cm/cm/";
    const YGO = "https://git.mrdocmoris-multiversum.de/maurice/TCG-Multiversum-Daten/raw/branch/main/data/ygo-prices.json";
    const get = (url) => {
      try {
        const r = $http.send({ url: url, method: "GET", timeout: 120 });
        return r.statusCode === 200 ? r.json : null;
      } catch (e) { return null; }
    };
    const shards = {};
    let ygo = undefined;
    const cmRow = (game, id) => {
      const k = game + ":" + (id % 64);
      if (!(k in shards)) shards[k] = get(CM + game + "/" + ((id % 64) < 10 ? "0" : "") + (id % 64) + ".json");
      const o = shards[k];
      return o && o.p ? o.p[String(id)] || null : null;
    };
    const parse = (rec, f) => {
      try { const s = rec.getString(f); return s ? JSON.parse(s) : null; } catch (e) { return null; }
    };
    const filter = onlyOwner ? "owner = {:o}" : "id != ''";
    const recs = app.findRecordsByFilter("tcg_preise", filter, "", 0, 0, { o: onlyOwner || "" });
    const day = new Date().toISOString().slice(0, 10);
    let n = 0;
    for (const rec of recs) {
      const items = parse(rec, "items") || [];
      const prices = {};
      let total = 0, found = 0;
      for (const it of items) {
        // [key, game, cmid, foil, qty, set, rarity]
        const key = it[0], game = it[1], cmid = it[2], foil = !!it[3], qty = +it[4] || 1;
        let p = null;
        if (cmid && (game === "mtg" || game === "pkm")) {
          const r = cmRow(game, cmid);
          if (r) p = foil ? (r[4] != null ? r[4] : r[0]) : r[0];
        } else if (game === "ygo" && it[5] && it[6]) {
          if (ygo === undefined) ygo = get(YGO);
          const e = ygo && ygo.p ? ygo.p[it[5] + "|" + it[6]] : null;
          if (e) p = e[4] === 2 ? e[0] : (e[0] != null ? e[0] : e[1]);
        }
        if (p != null) { prices[key] = p; total += p * qty; found++; }
      }
      total = Math.round(total * 100) / 100;
      let hist = parse(rec, "hist") || [];
      if (hist.length && hist[hist.length - 1][0] === day) hist[hist.length - 1] = [day, total, found];
      else hist.push([day, total, found]);
      if (hist.length > 3000) hist = hist.slice(-3000);
      rec.set("prices", prices);
      rec.set("hist", hist);
      rec.set("upd", new Date().toISOString());
      app.save(rec);
      n++;
    }
    return n;
  }
};
