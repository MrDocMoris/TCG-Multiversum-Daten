/// <reference path="../pb_data/types.d.ts" />
// TCG Multiversum – Server-Kern: Datenbank-Aufbau automatisch beim Start, Registrierung mit Einladungscodes,
// Admin-Bereich (Codes, Spieler, Server-Status, Update-Knopf), Rückmeldungen. Hilfsfunktionen in tcg_kern_lib.js.

// Beim Start: Tabellen anlegen/aktualisieren, Sammel-Anfragen + nächtliche Sicherung einschalten, Admin festlegen
onBootstrap((e) => {
  e.next();
  try { require(`${__hooks}/tcg_kern_lib.js`).setup(e.app, __hooks); }
  catch (err) { console.log("TCG Multiversum: Einrichtung fehlgeschlagen – " + err); }
});

// Öffentlich: Version/Fähigkeiten des Servers (die App erkennt daran, dass sie nichts mehr selbst einrichten muss)
routerAdd("GET", "/api/tcg/info", (e) => {
  return e.json(200, require(`${__hooks}/tcg_kern_lib.js`).info(e.app));
});

// Öffentlich: Konto anlegen – nur mit gültigem Einladungscode
routerAdd("POST", "/api/tcg/register", (e) => {
  const L = require(`${__hooks}/tcg_kern_lib.js`);
  const b = e.requestInfo().body || {};
  try { return e.json(200, L.register(e.app, b)); }
  catch (err) { return e.json(400, { message: String(err && err.message || err).replace(/^Error: /, "") }); }
});

// ----- Admin (Spieler mit admin = true) – Prüfung in tcg_kern_lib.adm (Handler laufen getrennt, keine gemeinsamen Variablen) -----
routerAdd("GET", "/api/tcg/admin/status", (e) => require(`${__hooks}/tcg_kern_lib.js`).adm(e, (L) => L.status(e.app)), $apis.requireAuth("tcg_spieler"));
routerAdd("GET", "/api/tcg/admin/codes", (e) => require(`${__hooks}/tcg_kern_lib.js`).adm(e, (L) => L.codes(e.app)), $apis.requireAuth("tcg_spieler"));
routerAdd("POST", "/api/tcg/admin/codes", (e) => require(`${__hooks}/tcg_kern_lib.js`).adm(e, (L, b) => L.codeAdd(e.app, b, e.auth.id)), $apis.requireAuth("tcg_spieler"));
routerAdd("POST", "/api/tcg/admin/codes/del", (e) => require(`${__hooks}/tcg_kern_lib.js`).adm(e, (L, b) => L.codeDel(e.app, b)), $apis.requireAuth("tcg_spieler"));
routerAdd("GET", "/api/tcg/admin/players", (e) => require(`${__hooks}/tcg_kern_lib.js`).adm(e, (L) => L.players(e.app)), $apis.requireAuth("tcg_spieler"));
routerAdd("POST", "/api/tcg/admin/players/pw", (e) => require(`${__hooks}/tcg_kern_lib.js`).adm(e, (L, b) => L.resetPw(e.app, b)), $apis.requireAuth("tcg_spieler"));
routerAdd("POST", "/api/tcg/admin/players/del", (e) => require(`${__hooks}/tcg_kern_lib.js`).adm(e, (L, b) => L.playerDel(e.app, b, e.auth.id)), $apis.requireAuth("tcg_spieler"));
routerAdd("POST", "/api/tcg/admin/players/admin", (e) => require(`${__hooks}/tcg_kern_lib.js`).adm(e, (L, b) => L.playerAdmin(e.app, b, e.auth.id)), $apis.requireAuth("tcg_spieler"));
routerAdd("GET", "/api/tcg/admin/feedback", (e) => require(`${__hooks}/tcg_kern_lib.js`).adm(e, (L) => L.feedback(e.app)), $apis.requireAuth("tcg_spieler"));
routerAdd("POST", "/api/tcg/admin/update", (e) => require(`${__hooks}/tcg_kern_lib.js`).adm(e, (L) => L.update(e.app)), $apis.requireAuth("tcg_spieler"));
routerAdd("POST", "/api/tcg/admin/backup", (e) => require(`${__hooks}/tcg_kern_lib.js`).adm(e, (L) => L.backupNow(e.app)), $apis.requireAuth("tcg_spieler"));
