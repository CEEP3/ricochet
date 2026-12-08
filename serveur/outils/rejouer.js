// Vérification de la reprise : rejoue toutes les manches exportées de Supabase dans le nouveau calcul
// (ricochet_logique.js) et compare le résultat aux profils de Supabase. Une seule différence = échec.
// Usage : node serveur/outils/rejouer.js donnees.json
'use strict';
const fs = require('fs');
const crypto = require('crypto');
const L = require('../pb_hooks/ricochet_logique.js');

const md5 = (s) => crypto.createHash('md5').update(s).digest('hex');
const d = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const CHAMPS = ['xp', 'coins', 'rating', 'peak', 'rounds', 'wins', 'total_score', 'best', 'streak', 'best_streak', 'last_win_day', 'badges'];
const items = Object.fromEntries(d.shop_items.map((s) => [s.id, s]));
let ecarts = 0;
const ecart = (msg) => { ecarts++; console.log('  ÉCART : ' + msg); };

for (const vrai of d.profiles) {
  const uid = vrai.id;
  // Les événements du joueur dans l'ordre : manches et achats
  const evts = d.rounds.filter((r) => r.user_id === uid).map((r) => ({ t: Date.parse(r.created_at), r }))
    .concat(d.owned_items.filter((o) => o.user_id === uid).map((o) => ({ t: Date.parse(o.bought_at), achat: o.item_id })))
    .sort((a, b) => a.t - b.t);
  let prof = L.profilNeuf();
  const manches = []; const reclames = []; const possede = new Set();
  for (const e of evts) {
    if (e.achat) {
      prof.coins = L.acheter(prof, items[e.achat], possede.has(e.achat));
      possede.add(e.achat);
      continue;
    }
    const r = e.r;
    const p = { mode: r.mode, start: r.start_title, target: r.target_title, path: r.path, clicks: r.clicks,
      elapsed: r.elapsed_ms, cheats: r.cheats, won: r.won, rank: r.rank, players: r.players };
    const depuisHeure = e.t - 3600000;
    const out = L.soumettreManche(p, {
      prof, manches, reclames, defs: d.quest_defs, maintenant: e.t, md5,
      nbDerniereHeure: manches.filter((m) => m.t > depuisHeure).length,
      nbDailyGagnees: manches.filter((m) => m.won && m.mode === 'daily').length,
      nbSansRetour: manches.filter((m) => m.won && m.clicks === m.path.length - 1 && L.PERSO.indexOf(m.mode) < 0).length,
    });
    if (out.manche.score !== r.score) ecart(`${vrai.pseudo}, manche ${r.id} : score ${out.manche.score} au lieu de ${r.score}`);
    if (out.manche.day !== r.day) ecart(`${vrai.pseudo}, manche ${r.id} : jour ${out.manche.day} au lieu de ${r.day}`);
    if (out.manche.rank !== r.rank || out.manche.players !== r.players) ecart(`${vrai.pseudo}, manche ${r.id} : rang/joueurs`);
    prof = out.prof;
    manches.push(Object.assign({ t: e.t }, out.manche));
    reclames.push(...out.reclamations);
  }
  for (const c of CHAMPS) {
    const a = JSON.stringify(c === 'badges' ? [...prof[c]].sort() : prof[c] || null);
    const b = JSON.stringify(c === 'badges' ? [...vrai[c]].sort() : vrai[c] || null);
    if (a !== b) ecart(`${vrai.pseudo} : ${c} = ${a} au lieu de ${b}`);
  }
  const vraisDefis = d.quest_claims.filter((q) => q.user_id === uid).map((q) => q.quest_key + '|' + q.period_start).sort();
  if (JSON.stringify([...reclames].sort()) !== JSON.stringify(vraisDefis)) {
    ecart(`${vrai.pseudo} : défis validés ${JSON.stringify([...reclames].sort())} au lieu de ${JSON.stringify(vraisDefis)}`);
  }
  console.log(`${vrai.pseudo} : ${manches.length} manches rejouées, XP ${prof.xp}, Liens ${prof.coins}, cote ${prof.rating}`);
}
console.log(ecarts ? `\nÉCHEC : ${ecarts} écart(s).` : '\nOK : tout correspond à Supabase.');
process.exit(ecarts ? 1 : 0);
