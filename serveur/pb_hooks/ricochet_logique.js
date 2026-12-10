// Ricochet : les calculs du serveur (gains, défis, badges, boutique), sans accès à la base.
// Copie fidèle des fonctions SQL de Supabase (supabase.sql + supabase-correctif-defis.sql).
// Utilisé par ricochet.pb.js (dans PocketBase) et par outils/rejouer.js (vérification avec Node).
// Le hachage md5 est fourni par l'appelant ($security.md5 dans PocketBase, crypto dans Node).

const MODES = ['facile', 'normal', 'expert', 'daily', 'custom', 'challenge', 'multi', 'multi-custom'];
const PERSO = ['custom', 'challenge', 'multi-custom']; // parcours choisis à la main : rapportent peu
const EMPLACEMENTS = ['trail', 'theme', 'frame', 'title', 'effect'];
const PSEUDO_RE = /^[A-Za-z0-9_-]{3,20}$/;

class ErreurJeu extends Error {}
const refuser = (msg) => { throw new ErreurJeu(msg); };

// ---------- Dates (fuseau Europe/Paris, sans Intl) ----------
const pad = (n) => (n < 10 ? '0' : '') + n;
const isoJour = (d) => d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
function dernierDimanche(annee, mois) { // mois 0-11, renvoie le jour du mois
  const fin = new Date(Date.UTC(annee, mois + 1, 0));
  return fin.getUTCDate() - fin.getUTCDay();
}
function decalageParis(ms) { // heure d'été : du dernier dimanche de mars 1 h UTC au dernier dimanche d'octobre 1 h UTC
  const a = new Date(ms).getUTCFullYear();
  const debut = Date.UTC(a, 2, dernierDimanche(a, 2), 1);
  const fin = Date.UTC(a, 9, dernierDimanche(a, 9), 1);
  return (ms >= debut && ms < fin ? 2 : 1) * 3600000;
}
const jourParis = (ms) => isoJour(new Date(ms + decalageParis(ms)));
function ajouterJours(jour, n) {
  const d = new Date(jour + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return isoJour(d);
}
function lundi(jour) { // date_trunc('week', …) : la semaine commence le lundi
  const j = new Date(jour + 'T00:00:00Z').getUTCDay();
  return ajouterJours(jour, -((j + 6) % 7));
}

// ---------- Petits calculs ----------
const niveau = (xp) => Math.max(1, Math.floor((1 + Math.sqrt(1 + Number(xp) / 62.5)) / 2));
// round() de PostgreSQL : sur un nombre à virgule flottante, arrondi « au pair » ; sur un numeric, arrondi loin de zéro.
function arrondiPair(x) {
  const r = Math.round(x);
  return Math.abs(x % 1) === 0.5 && r % 2 !== 0 ? r - 1 : r;
}
const arrondiNumeric = (x) => Math.sign(x) * Math.round(Math.abs(x));
const div = (a, b) => Math.trunc(a / b); // division entière de PostgreSQL

function periodeDe(q, jour) { return q.period === 'day' ? jour : lundi(jour); }

// active_quests() : 3 défis du jour et 3 de la semaine, tirés par md5(clé || date)
function defisActifs(defs, jour, md5) {
  const tirer = (periode, graine) => defs.filter((q) => q.period === periode)
    .map((q) => ({ q, h: md5(q.key + graine) }))
    .sort((a, b) => (a.h < b.h ? -1 : a.h > b.h ? 1 : 0))
    .slice(0, 3).map((x) => x.q);
  return tirer('day', jour).concat(tirer('week', lundi(jour)));
}

// quest_progress() : manches est la liste des manches du joueur (au moins depuis le lundi)
function progression(q, manches, jour) {
  const depuis = periodeDe(q, jour);
  const lim = /^[0-9]+$/.test(q.param || '') ? parseInt(q.param, 10) : 0;
  const page = q.param || '';
  let n = 0;
  for (const r of manches) {
    if (r.day < depuis) continue;
    const normal = PERSO.indexOf(r.mode) < 0;
    switch (q.kind) {
      case 'wins': if (r.won && normal) n++; break;
      case 'fast': if (r.won && r.clicks <= lim && normal) n++; break;
      case 'quick': if (r.won && r.elapsed_ms <= lim * 1000 && normal) n++; break;
      case 'points': if (normal) n += r.score; break;
      case 'daily': if (r.won && r.mode === 'daily') n++; break;
      case 'multi': if (r.mode === 'multi' || r.mode === 'multi-custom') n++; break;
      case 'multi_first': if (r.won && r.rank === 1 && r.players > 1 && (r.mode === 'multi' || r.mode === 'multi-custom')) n++; break;
      case 'noback': if (r.won && r.clicks === r.path.length - 1 && normal) n++; break;
      case 'hard': if (r.won && (r.mode === 'normal' || r.mode === 'expert')) n++; break;
      case 'visit': if (r.path.indexOf(page) >= 0) n++; break;
      default: break;
    }
  }
  return Math.min(n, 2000000000);
}

function entier(v) { // (p ->> 'x')::int : refuse ce qui n'est pas un entier
  if (v === undefined || v === null) return null;
  const s = String(v).trim();
  if (!/^[+-]?\d+$/.test(s)) refuser('Valeur incorrecte.');
  return parseInt(s, 10);
}

function profilNeuf() {
  return { xp: 0, coins: 0, rating: 1000, peak: 1000, rounds: 0, wins: 0, total_score: 0, best: 0, streak: 0,
    best_streak: 0, last_win_day: '', badges: [], equipped: {} };
}

// ---------- Cote d'une manche classée ----------
// Victoire : (score − 3500) ÷ 60, mais jamais moins de +2 (une victoire ne fait jamais perdre de points).
// Abandon : −20, moins 1 point par « effort » (un clic, au plus un toutes les 10 s), 10 points de réduction au plus.
// Barème validé le 8/12/2026 (proposition « Ricochet : cote plus juste… » du dépôt Studio). Même calcul dans ricochet.js.
function coteManche(score, gagne, clics, ms) {
  if (gagne) return Math.max(2, arrondiNumeric((score - 3500) / 60));
  const effort = Math.min(clics, Math.floor(ms / 10000));
  return -20 + Math.min(10, effort);
}

// ---------- submit_round ----------
// ctx = { prof, manches (du joueur, depuis le lundi au moins, avant cette manche), nbDerniereHeure,
//         nbDailyGagnees, nbSansRetour (avant cette manche, depuis toujours), reclames (clés « quest_key|période »),
//         defs, maintenant (ms), md5 }
// Renvoie { prof, manche, reclamations, resultat } : à enregistrer par l'appelant.
function soumettreManche(p, ctx) {
  p = p || {};
  const prof = JSON.parse(JSON.stringify(ctx.prof));
  prof.badges = prof.badges || []; prof.equipped = prof.equipped || {};
  const mode = p.mode;
  const debut = String(p.start == null ? '' : p.start).slice(0, 200);
  const cible = String(p.target == null ? '' : p.target).slice(0, 200);
  const clics = Math.max(0, entier(p.clicks) || 0);
  const ms = Math.max(0, entier(p.elapsed) || 0);
  const triches = Math.max(0, Math.min(50, entier(p.cheats) || 0));
  const gagne = p.won === true || p.won === 'true';
  let rang = entier(p.rank) || null;
  const joueurs = entier(p.players) || null;
  // Retard sur le premier arrivé (multijoueur) ; absent = ancienne version du jeu : place en entier.
  const ecart = p.gap == null ? null : Math.max(0, entier(p.gap) || 0);
  // Plafond : score du joueur arrivé juste avant, moins 1 (l'ordre d'arrivée reste l'ordre des scores).
  const plafond = p.cap == null ? null : Math.max(0, entier(p.cap) || 0);
  const aujourdhui = jourParis(ctx.maintenant);
  const semaine = lundi(aujourdhui);

  if (MODES.indexOf(mode) < 0) refuser('Mode inconnu.');
  const chemin = (Array.isArray(p.path) ? p.path : []).slice(0, 300)
    .map((x) => (typeof x === 'string' ? x : JSON.stringify(x)).slice(0, 200));
  if (chemin.length < 1) refuser('Chemin manquant.');
  if (chemin[0] !== debut) refuser('Chemin incohérent.');
  if (gagne && (chemin.length < 2 || chemin[chemin.length - 1] !== cible)) refuser('Chemin incohérent.');
  if (clics < chemin.length - 1 || clics > 1000) refuser('Nombre de clics incohérent.');
  if (gagne && ms < Math.max(500, clics * 150)) refuser('Partie trop rapide pour être honnête.');
  if (ctx.nbDerniereHeure >= 80) refuser('Trop de parties en une heure : fais une pause !');
  const perso = PERSO.indexOf(mode) >= 0;

  // Score (même barème que le jeu)
  let score = 0;
  if (gagne) {
    const tf = Math.min(1, Math.max(0.4, 1 - (ms / 1000 - 20) / 600));
    const cf = Math.max(0.5, 1 - 0.01 * Math.max(0, clics - 3));
    if ((mode === 'multi' || mode === 'multi-custom') && rang !== null && joueurs !== null && joueurs > 1) {
      rang = Math.min(Math.max(rang, 1), joueurs);
      const retard = ecart === null ? 1 : Math.min(1, Math.min(ecart, ms) / 60000);
      score = arrondiPair((3000 * (1 - (rang - 1) / joueurs * retard) + 2000 * tf) * cf * Math.pow(0.9, triches));
      if (rang > 1 && plafond !== null) score = Math.min(score, plafond);
    } else {
      score = arrondiPair(5000 * tf * cf * Math.pow(0.9, triches));
    }
  }

  let xp = 0; let liens = 0; let delta = 0;
  if (perso) {
    xp = gagne ? div(score, 50) : 0;
  } else {
    xp = gagne ? div(score, 10) : 10;
    liens = gagne ? Math.min(50, div(score, 100)) : 0;
    delta = coteManche(score, gagne, clics, ms);
    if (mode === 'daily' && ctx.manches.some((r) => r.mode === 'daily' && r.day === aujourdhui)) {
      delta = 0; liens = 0; xp = div(xp, 5); // seule la première tentative du jour compte
    }
  }

  const manche = { day: aujourdhui, mode, start_title: debut, target_title: cible, path: chemin, clicks: clics,
    elapsed_ms: ms, cheats: triches, won: gagne, rank: rang, players: joueurs, score };
  const manches = ctx.manches.concat([manche]);

  // Série : jours consécutifs avec au moins une manche gagnée (hors parcours perso)
  let bonus = 0;
  if (gagne && !perso && (!prof.last_win_day || prof.last_win_day < aujourdhui)) {
    prof.streak = prof.last_win_day === ajouterJours(aujourdhui, -1) ? prof.streak + 1 : 1;
    prof.best_streak = Math.max(prof.best_streak, prof.streak);
    prof.last_win_day = aujourdhui;
    bonus = Math.min(prof.streak, 7) * 5;
    liens += bonus;
  }
  const ancienNiveau = niveau(prof.xp);
  prof.xp += xp;
  prof.coins += liens;
  prof.rating = Math.max(0, prof.rating + delta);
  prof.peak = Math.max(prof.peak, prof.rating);
  prof.rounds += 1;
  prof.wins += gagne ? 1 : 0;
  prof.total_score += score;
  if (!perso) prof.best = Math.max(prof.best, score);

  // Défis terminés
  const reclamations = []; const finis = [];
  for (const q of defisActifs(ctx.defs, aujourdhui, ctx.md5)) {
    const per = periodeDe(q, aujourdhui);
    const cle = q.key + '|' + per;
    if (ctx.reclames.indexOf(cle) < 0 && reclamations.indexOf(cle) < 0 && progression(q, manches, aujourdhui) >= q.goal) {
      reclamations.push(cle);
      prof.coins += q.reward_coins; prof.xp += q.reward_xp;
      liens += q.reward_coins; xp += q.reward_xp;
      finis.push({ label: q.label, coins: q.reward_coins, xp: q.reward_xp });
    }
  }
  // Montée de niveau : 50 Liens × niveau gagné
  const nouveauNiveau = niveau(prof.xp);
  for (let i = ancienNiveau + 1; i <= nouveauNiveau; i++) { prof.coins += 50 * i; liens += 50 * i; }

  // Badges
  const sansRetour = gagne && clics === chemin.length - 1 && !perso;
  const candidats = [
    gagne && 'premiere',
    gagne && !perso && ms < 30000 && 'eclair',
    gagne && !perso && clics <= 3 && 'trois-clics',
    gagne && !perso && score >= 5000 && 'cinq-mille',
    prof.rounds >= 100 && 'centurion',
    prof.streak >= 7 && 'serie7',
    gagne && (mode === 'multi' || mode === 'multi-custom') && rang === 1 && joueurs > 1 && 'podium',
    nouveauNiveau >= 10 && 'niveau10',
    ctx.nbDailyGagnees + (gagne && mode === 'daily' ? 1 : 0) >= 7 && 'fidele',
    ctx.nbSansRetour + (sansRetour ? 1 : 0) >= 10 && 'sans-retour',
  ];
  const nouveaux = [];
  for (const b of candidats) if (b && prof.badges.indexOf(b) < 0) { prof.badges.push(b); nouveaux.push(b); }

  return {
    prof, manche, reclamations,
    resultat: { score, xp, coins: liens, streak_bonus: bonus, rating_delta: delta, rating: prof.rating,
      level: nouveauNiveau, level_up: nouveauNiveau > ancienNiveau, quests: finis, badges: nouveaux, custom: perso },
  };
}

// ---------- Boutique ----------
const debloque = (prof, it) => niveau(prof.xp) >= it.min_level && (!it.badge || (prof.badges || []).indexOf(it.badge) >= 0);

function acheter(prof, it, possede) { // renvoie le nouveau solde
  if (!it) refuser('Objet inconnu.');
  if (it.price <= 0) refuser('Cet objet ne s\'achète pas : il se débloque.');
  if (possede) refuser('Tu as déjà cet objet.');
  if (!debloque(prof, it)) refuser('Niveau ou badge requis pour cet objet.');
  if (prof.coins < it.price) refuser('Pas assez de Liens.');
  return prof.coins - it.price;
}

function equiper(prof, k, it, possede) { // it = null pour retirer ; renvoie le nouvel « equipped »
  if (EMPLACEMENTS.indexOf(k) < 0) refuser('Emplacement inconnu.');
  const eq = Object.assign({}, prof.equipped || {});
  if (!it) { delete eq[k]; return eq; }
  if (it.kind !== k) refuser('Objet inconnu.');
  if (!((it.price > 0 && possede) || (it.price <= 0 && debloque(prof, it)))) refuser('Objet pas encore débloqué.');
  eq[k] = it.id;
  return eq;
}

// Points de la semaine (classement hebdomadaire et amis)
const pointsSemaine = (manches, semaine) => manches
  .filter((r) => r.day >= semaine && PERSO.indexOf(r.mode) < 0).reduce((s, r) => s + r.score, 0);

module.exports = {
  ErreurJeu, PSEUDO_RE, PERSO, EMPLACEMENTS, jourParis, lundi, ajouterJours, niveau, defisActifs, progression,
  profilNeuf, soumettreManche, coteManche, acheter, equiper, debloque, pointsSemaine, arrondiPair, arrondiNumeric,
};
