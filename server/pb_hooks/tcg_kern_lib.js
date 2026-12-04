// TCG Multiversum – Hilfsdatei für tcg_kern.pb.js
const HOOKS_VER = 2;
const LEGACY = /@request\.body\.invite = "([^"]*)"/;
const msg = (m) => { throw new Error(m); };
const legacyCode = (app) => {
  try { const c = app.findCollectionByNameOrId("tcg_spieler"); const m = String(c.createRule || "").match(LEGACY); return m ? m[1] : ""; }
  catch (e) { return ""; }
};
const list = (app, col, filter, sort, limit) => {
  try { return app.findRecordsByFilter(col, filter || "id != ''", sort || "", limit || 0, 0); } catch (e) { return []; }
};
const readText = (p) => { try { return toString($os.readFile(p)); } catch (e) { return ""; } };
const randCode = () => {
  const w = ["Drache", "Phoenix", "Golem", "Hydra", "Greif", "Kraken", "Titan", "Wyvern", "Sphinx", "Basilisk"];
  return w[Math.floor(Math.random() * w.length)] + (1000 + Math.floor(Math.random() * 9000));
};

module.exports = {
  HOOKS_VER: HOOKS_VER,
  adm: (e, fn) => {
    if (!e.auth || !e.auth.getBool("admin")) return e.json(403, { message: "Nur für den Admin" });
    try { return e.json(200, fn(module.exports, e.requestInfo().body || {})); }
    catch (err) { return e.json(400, { message: String(err && err.message || err).replace(/^Error: /, "") }); }
  },

  setup: (app, hooksDir) => {
    hooksDir = hooksDir || __hooks;
    // 1) Datenbank-Aufbau aus tcg_schema.json (wird beim App-Bau erzeugt); Registrier-Regel bleibt erhalten
    const raw = readText(hooksDir + "/tcg_schema.json");
    if (raw) {
      const S = JSON.parse(raw);
      let keep = null;
      try { keep = app.findCollectionByNameOrId("tcg_spieler").createRule; } catch (e) {}
      for (const c of S.collections) if (c.name === "tcg_spieler") c.createRule = keep == null ? null : String(keep);
      app.importCollections(S.collections, false);
      app.store().set("tcgSchema", S.ver);
      console.log("TCG Multiversum: Datenbank-Aufbau " + S.ver + " geprüft");
    }
    // 2) Sammel-Anfragen (schnelle Synchronisierung) + nächtliche Sicherung von pb_data (7 Stände)
    try {
      const s = app.settings();
      let ch = false;
      if (!s.batch.enabled) { s.batch.enabled = true; s.batch.maxRequests = 100; s.batch.timeout = 20; ch = true; }
      if (!s.backups.cron) { s.backups.cron = "0 3 * * *"; s.backups.cronMaxKeep = 7; ch = true; }
      if (ch) app.save(s);
    } catch (e) { console.log("TCG Multiversum: Einstellungen – " + e); }
    // 3) Es gibt immer einen Admin: sonst der älteste Spieler
    try {
      if (!list(app, "tcg_spieler", "admin = true", "", 1).length) {
        const first = list(app, "tcg_spieler", "", "created", 1)[0];
        if (first) { first.set("admin", true); app.save(first); console.log("TCG Multiversum: Admin ist " + first.getString("nick")); }
      }
    } catch (e) {}
  },

  info: (app) => ({ ok: true, hooks: HOOKS_VER, schema: app.store().get("tcgSchema") || 0, register: true, admin: true }),

  register: (app, b) => {
    const nick = String(b.nick || "").trim(), email = String(b.email || "").trim().toLowerCase(), pw = String(b.password || ""), code = String(b.code || "").trim();
    if (nick.length < 2 || nick.length > 40) msg("Anzeigename: 2 bis 40 Zeichen");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) msg("Bitte eine gültige E-Mail eintragen");
    if (pw.length < 8) msg("Passwort: mindestens 8 Zeichen");
    if (!code) msg("Bitte den Einladungscode eintragen");
    let inv = null;
    for (const r of list(app, "tcg_einladungen")) if (r.getString("code").toLowerCase() === code.toLowerCase()) inv = r;
    const leg = legacyCode(app);
    if (!inv && !(leg && leg.toLowerCase() === code.toLowerCase())) msg("Einladungscode ungültig");
    if (inv) {
      const max = inv.getInt("max"), uses = inv.getInt("uses");
      if (max > 0 && uses >= max) msg("Dieser Einladungscode wurde schon benutzt");
    }
    try { app.findFirstRecordByFilter("tcg_spieler", "nick = {:n}", { n: nick }); msg("Der Anzeigename ist schon vergeben"); } catch (e) { if (/vergeben/.test(String(e))) throw e; }
    try { app.findFirstRecordByFilter("tcg_spieler", "email = {:e}", { e: email }); msg("Zu dieser E-Mail gibt es schon ein Konto"); } catch (e) { if (/schon ein Konto/.test(String(e))) throw e; }
    const col = app.findCollectionByNameOrId("tcg_spieler");
    const r = new Record(col);
    r.set("nick", nick); r.set("email", email); r.set("emailVisibility", false); r.setPassword(pw);
    app.save(r);
    if (inv) { inv.set("uses", inv.getInt("uses") + 1); app.save(inv); }
    return { ok: true, id: r.id };
  },

  codes: (app) => {
    const out = list(app, "tcg_einladungen", "", "-created").map((r) => ({ id: r.id, code: r.getString("code"), max: r.getInt("max"), uses: r.getInt("uses"), note: r.getString("note"), created: String(r.getDateTime("created")) }));
    const leg = legacyCode(app);
    if (leg) out.push({ id: "legacy", code: leg, max: 0, uses: 0, note: "Alter Code aus der Einrichtung", legacy: true });
    return { items: out };
  },
  codeAdd: (app, b, by) => {
    let code = String(b.code || "").trim().replace(/["\\\s]/g, "") || randCode();
    if (code.length < 4) msg("Code: mindestens 4 Zeichen");
    for (const r of list(app, "tcg_einladungen")) if (r.getString("code").toLowerCase() === code.toLowerCase()) msg("Diesen Code gibt es schon");
    const r = new Record(app.findCollectionByNameOrId("tcg_einladungen"));
    r.set("code", code); r.set("max", Math.max(0, Math.floor(+b.max || 0))); r.set("uses", 0); r.set("note", String(b.note || "").slice(0, 120)); r.set("by", by);
    app.save(r);
    return { ok: true, id: r.id, code: code };
  },
  codeDel: (app, b) => {
    if (b.id === "legacy") { const c = app.findCollectionByNameOrId("tcg_spieler"); c.createRule = null; app.save(c); return { ok: true }; }
    app.delete(app.findRecordById("tcg_einladungen", String(b.id || "")));
    return { ok: true };
  },

  players: (app) => ({ items: list(app, "tcg_spieler", "", "created").map((r) => ({ id: r.id, nick: r.getString("nick"), email: r.getString("email"), admin: r.getBool("admin"), created: String(r.getDateTime("created")), seen: String(r.getDateTime("seen")) })) }),
  resetPw: (app, b) => {
    const pw = String(b.pw || "");
    if (pw.length < 8) msg("Passwort: mindestens 8 Zeichen");
    const r = app.findRecordById("tcg_spieler", String(b.id || ""));
    r.setPassword(pw); app.save(r);
    return { ok: true };
  },
  playerDel: (app, b, me) => {
    if (b.id === me) msg("Dein eigenes Konto löschst du unter „Konto verwalten“");
    app.delete(app.findRecordById("tcg_spieler", String(b.id || "")));
    return { ok: true };
  },
  playerAdmin: (app, b, me) => {
    if (b.id === me && !b.on) msg("Du kannst dir die Admin-Rechte nicht selbst nehmen");
    const r = app.findRecordById("tcg_spieler", String(b.id || ""));
    r.set("admin", !!b.on); app.save(r);
    return { ok: true };
  },
  feedback: (app) => {
    const nick = {};
    for (const p of list(app, "tcg_spieler")) nick[p.id] = p.getString("nick");
    return { items: list(app, "tcg_feedback", "", "-created", 300).map((r) => ({ id: r.id, owner: nick[r.getString("owner")] || "?", typ: r.getString("typ"), key: r.getString("key"), status: r.getString("status"), note: r.getString("note"), ver: r.getString("ver"), foto: r.getString("foto"), created: String(r.getDateTime("created")) })) };
  },

  status: (app) => {
    const out = { hooks: HOOKS_VER, schema: app.store().get("tcgSchema") || 0 };
    const t = parseInt(readText("/sys/class/thermal/thermal_zone0/temp"), 10);
    if (t) out.temp = Math.round(t / 100) / 10;
    const up = parseFloat(readText("/proc/uptime"));
    if (up) out.uptime = Math.round(up);
    const mem = readText("/proc/meminfo");
    const mm = (k) => { const m = mem.match(new RegExp(k + ":\\s+(\\d+)")); return m ? +m[1] : 0; };
    if (mem) { out.memTotal = mm("MemTotal"); out.memFree = mm("MemAvailable"); }
    const la = readText("/proc/loadavg");
    if (la) out.load = la.split(" ").slice(0, 3).join(" ");
    try {
      const df = toString($os.cmd("df", "-Pk", app.dataDir()).output()).trim().split("\n").pop().split(/\s+/);
      out.diskTotal = +df[1]; out.diskFree = +df[3];
    } catch (e) {}
    out.players = list(app, "tcg_spieler").length;
    try {
      const fs = app.newBackupsFilesystem();
      try {
        const files = fs.list("");
        let last = "";
        for (const f of files) { const d = String(f.modTime || ""); if (d > last) last = d; }
        out.backups = files.length; out.lastBackup = last;
      } finally { fs.close(); }
    } catch (e) {}
    try { out.backupCron = app.settings().backups.cron; } catch (e) {}
    try { $os.stat(__hooks + "/../tcg-web-update.sh"); out.script = true; } catch (e) { out.script = false; }
    out.updateLog = readText("/tmp/tcg-update.log").slice(-600);
    return out;
  },
  update: (app) => {
    const p = __hooks + "/../tcg-web-update.sh";
    try { $os.stat(p); } catch (e) { msg("Update-Skript fehlt auf dem Pi (einmalig per Terminal einrichten)"); }
    $os.cmd("sh", "-c", "nohup sh '" + p.replace(/'/g, "") + "' > /tmp/tcg-update.log 2>&1 &").run();
    return { ok: true, started: true };
  }
};
