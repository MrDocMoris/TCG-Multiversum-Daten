/// <reference path="../pb_data/types.d.ts" />
// TCG Multiversum – Preise jede Nacht auf dem Server aktualisieren (06:00 Uhr deutscher Zeit)
cronAdd("tcg_preise", "0 5 * * *", () => {
  const n = require(`${__hooks}/tcg_preise_lib.js`).run($app);
  console.log("TCG Multiversum: Preise für " + n + " Spieler aktualisiert");
});
// Sofort für den angemeldeten Spieler (Knopf in der App) – zeigt der App auch, dass die Server-Preise eingerichtet sind
routerAdd("POST", "/api/tcg/preise", (e) => {
  const n = require(`${__hooks}/tcg_preise_lib.js`).run($app, e.auth.id);
  return e.json(200, { ok: true, n: n });
}, $apis.requireAuth("tcg_spieler"));
// Für alle (nur Server-Besitzer)
routerAdd("POST", "/api/tcg/preise-alle", (e) => {
  const n = require(`${__hooks}/tcg_preise_lib.js`).run($app);
  return e.json(200, { ok: true, n: n });
}, $apis.requireSuperuserAuth());
