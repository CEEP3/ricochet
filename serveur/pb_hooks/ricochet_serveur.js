// Ricochet : les routes /api/ricochet/<fonction> (mêmes noms et mêmes réponses que les fonctions SQL de Supabase).
// Appelé par ricochet.pb.js ; les calculs sont dans ricochet_logique.js.
const L = require(`${__hooks}/ricochet_logique.js`);

const PERSO_SQL = "('custom','challenge','multi-custom')";
const quand = (ms) => new Date(ms).toISOString().replace('T', ' ');
const json = (r, f, def) => { const s = r.getString(f); try { return s ? JSON.parse(s) : def; } catch (_) { return def; } };

function rows(app, sql, params, modele) {
  const out = arrayOf(new DynamicModel(modele));
  app.db().newQuery(sql).bind(params || {}).all(out);
  return out.map((m) => { const o = {}; for (const k in modele) o[k] = m[k]; return o; });
}
const nombre = (app, sql, params) => rows(app, sql, params, { n: 0 })[0].n;

function joueur(e, msg) {
  const a = e.auth;
  if (!a || a.collection().name !== 'users') throw new UnauthorizedError(msg || 'Connecte-toi d\'abord.');
  return a;
}

function profilVersObjet(r, pseudo) {
  return {
    id: r.getString('user'), pseudo, created_at: r.getString('created'),
    xp: r.getInt('xp'), coins: r.getInt('coins'), rating: r.getInt('rating'), peak: r.getInt('peak'),
    rounds: r.getInt('rounds'), wins: r.getInt('wins'), total_score: r.getInt('total_score'), best: r.getInt('best'),
    streak: r.getInt('streak'), best_streak: r.getInt('best_streak'), last_win_day: r.getString('last_win_day') || null,
    badges: json(r, 'badges', []) || [], equipped: json(r, 'equipped', {}) || {},
  };
}
function objetVersProfil(r, p) {
  for (const k of ['xp', 'coins', 'rating', 'peak', 'rounds', 'wins', 'total_score', 'best', 'streak', 'best_streak']) r.set(k, p[k]);
  r.set('last_win_day', p.last_win_day || '');
  r.set('badges', p.badges || []);
  r.set('equipped', p.equipped || {});
}

// Le profil Ricochet du joueur, créé à sa première visite (le compte du studio existe déjà)
function profil(app, uid) {
  try {
    return app.findFirstRecordByFilter('ricochet_profils', 'user = {:u}', { u: uid });
  } catch (_) {
    const r = new Record(app.findCollectionByNameOrId('ricochet_profils'));
    r.set('user', uid);
    objetVersProfil(r, L.profilNeuf());
    app.save(r);
    return app.findRecordById('ricochet_profils', r.id);
  }
}

function boutique(app) {
  return app.findRecordsByFilter('ricochet_boutique', '1=1', 'sort', 0, 0).map((r) => ({
    id: r.getString('cle'), kind: r.getString('kind'), name: r.getString('name'), price: r.getInt('price'),
    min_level: r.getInt('min_level'), badge: r.getString('badge') || null, sort: r.getInt('sort'),
  }));
}
function objet(app, cle) {
  const it = boutique(app).find((x) => x.id === cle);
  return it || null;
}
function defs(app) {
  return app.findRecordsByFilter('ricochet_defis', '1=1', 'cle', 0, 0).map((r) => ({
    key: r.getString('cle'), period: r.getString('period'), label: r.getString('label'), kind: r.getString('kind'),
    goal: r.getInt('goal'), param: r.getString('param') || null, reward_coins: r.getInt('reward_coins'), reward_xp: r.getInt('reward_xp'),
  }));
}
function manchesDepuis(app, uid, jour) {
  return app.findRecordsByFilter('ricochet_manches', 'user = {:u} && day >= {:d}', 'quand', 0, 0, { u: uid, d: jour }).map((r) => ({
    day: r.getString('day'), mode: r.getString('mode'), path: json(r, 'path', []) || [], clicks: r.getInt('clicks'),
    elapsed_ms: r.getInt('elapsed_ms'), won: r.getBool('won'), rank: r.getInt('rank') || null,
    players: r.getInt('players') || null, score: r.getInt('score'), quand: r.getString('quand'),
  }));
}
function reclames(app, uid, depuis) {
  return app.findRecordsByFilter('ricochet_defis_valides', 'user = {:u} && period_start >= {:d}', '', 0, 0, { u: uid, d: depuis })
    .map((r) => r.getString('quest_key') + '|' + r.getString('period_start'));
}
function possede(app, uid, cle) {
  return nombre(app, 'SELECT COUNT(*) AS n FROM ricochet_objets WHERE user = {:u} AND item = {:i}', { u: uid, i: cle }) > 0;
}
function userParPseudo(app, p) {
  const r = rows(app, 'SELECT id, pseudo FROM users WHERE pseudo = {:p} COLLATE NOCASE LIMIT 1', { p: String(p || '').trim() }, { id: '', pseudo: '' });
  return r[0] || null;
}

const md5 = (s) => $security.md5(s);

const F = {
  // Le profil du joueur connecté et ses objets achetés
  moi(e, app) {
    const a = joueur(e);
    const p = profil(app, a.id);
    const owned = app.findRecordsByFilter('ricochet_objets', 'user = {:u}', '', 0, 0, { u: a.id }).map((r) => r.getString('item'));
    return { profile: profilVersObjet(p, a.getString('pseudo')), owned };
  },

  boutique(e, app) { return boutique(app); },

  pseudo_available(e, app, b) {
    const p = String(b.p || '');
    return L.PSEUDO_RE.test(p) && !userParPseudo(app, p);
  },

  submit_round(e, app, b) {
    const a = joueur(e, 'Connecte-toi pour enregistrer tes parties.');
    let res;
    app.runInTransaction((tx) => {
      const pr = profil(tx, a.id);
      const maintenant = Date.now();
      const jour = L.jourParis(maintenant);
      const semaine = L.lundi(jour);
      const out = L.soumettreManche(b.p, {
        prof: profilVersObjet(pr, ''), manches: manchesDepuis(tx, a.id, semaine), reclames: reclames(tx, a.id, semaine),
        defs: defs(tx), maintenant, md5,
        nbDerniereHeure: nombre(tx, 'SELECT COUNT(*) AS n FROM ricochet_manches WHERE user = {:u} AND quand > {:t}', { u: a.id, t: quand(maintenant - 3600000) }),
        nbDailyGagnees: nombre(tx, "SELECT COUNT(*) AS n FROM ricochet_manches WHERE user = {:u} AND won = 1 AND mode = 'daily'", { u: a.id }),
        nbSansRetour: nombre(tx, 'SELECT COUNT(*) AS n FROM ricochet_manches WHERE user = {:u} AND won = 1 AND clicks = json_array_length(path) - 1 AND mode NOT IN ' + PERSO_SQL, { u: a.id }),
      });
      const m = new Record(tx.findCollectionByNameOrId('ricochet_manches'));
      m.load(Object.assign({}, out.manche, { user: a.id, quand: quand(maintenant), rank: out.manche.rank || 0, players: out.manche.players || 0 }));
      tx.save(m);
      const col = tx.findCollectionByNameOrId('ricochet_defis_valides');
      for (const c of out.reclamations) {
        const [k, per] = c.split('|');
        const r = new Record(col);
        r.load({ user: a.id, quest_key: k, period_start: per, quand: quand(maintenant) });
        tx.save(r);
      }
      objetVersProfil(pr, out.prof);
      tx.save(pr);
      res = out.resultat;
    });
    return res;
  },

  buy_item(e, app, b) {
    const a = joueur(e, 'Connecte-toi pour acheter.');
    let coins;
    app.runInTransaction((tx) => {
      const pr = profil(tx, a.id);
      const it = objet(tx, b.item);
      coins = L.acheter(profilVersObjet(pr, ''), it, it && possede(tx, a.id, it.id));
      pr.set('coins', coins);
      tx.save(pr);
      const r = new Record(tx.findCollectionByNameOrId('ricochet_objets'));
      r.load({ user: a.id, item: it.id, quand: quand(Date.now()) });
      tx.save(r);
    });
    return { coins };
  },

  equip_item(e, app, b) {
    const a = joueur(e, 'Connecte-toi d\'abord.');
    let eq;
    app.runInTransaction((tx) => {
      const pr = profil(tx, a.id);
      const vide = b.item === null || b.item === undefined || b.item === '';
      const it = vide ? null : objet(tx, b.item);
      if (!vide && !it) throw new L.ErreurJeu(L.EMPLACEMENTS.indexOf(b.k) < 0 ? 'Emplacement inconnu.' : 'Objet inconnu.');
      eq = L.equiper(profilVersObjet(pr, ''), b.k, it, it && possede(tx, a.id, it.id));
      pr.set('equipped', eq);
      tx.save(pr);
    });
    return eq;
  },

  my_quests(e, app) {
    const a = e.auth && e.auth.collection().name === 'users' ? e.auth : null;
    const jour = L.jourParis(Date.now());
    const semaine = L.lundi(jour);
    const manches = a ? manchesDepuis(app, a.id, semaine) : [];
    const deja = a ? reclames(app, a.id, semaine) : [];
    return L.defisActifs(defs(app), jour, md5).map((q) => {
      const per = q.period === 'day' ? jour : semaine;
      return { key: q.key, period: q.period, label: q.label, goal: q.goal,
        progress: a ? Math.min(L.progression(q, manches, jour), q.goal) : 0,
        reward_coins: q.reward_coins, reward_xp: q.reward_xp, claimed: deja.indexOf(q.key + '|' + per) >= 0 };
    });
  },

  add_friend(e, app, b) {
    const a = joueur(e, 'Connecte-toi pour ajouter des amis.');
    const f = userParPseudo(app, b.p);
    if (!f) throw new L.ErreurJeu(`Aucun joueur ne s'appelle « ${String(b.p || '').trim()} ».`);
    if (f.id === a.id) throw new L.ErreurJeu('C\'est toi !');
    if (nombre(app, 'SELECT COUNT(*) AS n FROM amis WHERE user = {:u}', { u: a.id }) >= 200) throw new L.ErreurJeu('Tu as déjà 200 amis.');
    if (nombre(app, 'SELECT COUNT(*) AS n FROM amis WHERE user = {:u} AND ami = {:f}', { u: a.id, f: f.id }) === 0) {
      const r = new Record(app.findCollectionByNameOrId('amis'));
      r.load({ user: a.id, ami: f.id });
      app.save(r);
    }
    return f.pseudo;
  },

  remove_friend(e, app, b) {
    const a = joueur(e, 'Non connecté.');
    const f = userParPseudo(app, b.p);
    if (f) app.db().newQuery('DELETE FROM amis WHERE user = {:u} AND ami = {:f}').bind({ u: a.id, f: f.id }).execute();
    return null;
  },

  my_friends(e, app) {
    const a = e.auth && e.auth.collection().name === 'users' ? e.auth : null;
    if (!a) return [];
    const semaine = L.lundi(L.jourParis(Date.now()));
    return rows(app, `
      SELECT u.pseudo AS pseudo, COALESCE(p.equipped, '{}') AS equipped, COALESCE(p.xp, 0) AS xp, COALESCE(p.rating, 1000) AS rating,
        COALESCE(p.rounds, 0) AS rounds, COALESCE(p.wins, 0) AS wins, COALESCE(p.streak, 0) AS streak,
        COALESCE((SELECT MAX(m.quand) FROM ricochet_manches m WHERE m.user = u.id), '') AS last_played,
        COALESCE((SELECT SUM(m.score) FROM ricochet_manches m WHERE m.user = u.id AND m.day >= {:s} AND m.mode NOT IN ${PERSO_SQL}), 0) AS week_points,
        EXISTS (SELECT 1 FROM amis b WHERE b.user = u.id AND b.ami = {:me}) AS follows_me
      FROM amis f JOIN users u ON u.id = f.ami LEFT JOIN ricochet_profils p ON p.user = u.id
      WHERE f.user = {:me} ORDER BY COALESCE(p.rating, 1000) DESC`, { me: a.id, s: semaine },
    { pseudo: '', equipped: '', xp: 0, rating: 0, rounds: 0, wins: 0, streak: 0, last_played: '', week_points: 0, follows_me: false })
      .map((o) => Object.assign(o, { equipped: JSON.parse(o.equipped || '{}'), last_played: o.last_played ? o.last_played.replace(' ', 'T') : null, follows_me: !!o.follows_me }));
  },

  // Classement général : les 100 meilleures cotes (joueurs ayant joué au moins une manche)
  classement(e, app) {
    return rows(app, `SELECT u.pseudo AS pseudo, p.rating AS rating, p.xp AS xp, p.rounds AS rounds, p.total_score AS total_score, p.equipped AS equipped
      FROM ricochet_profils p JOIN users u ON u.id = p.user WHERE p.rounds > 0 ORDER BY p.rating DESC, p.xp DESC LIMIT 100`, {},
    { pseudo: '', rating: 0, xp: 0, rounds: 0, total_score: 0, equipped: '' })
      .map((o) => Object.assign(o, { equipped: JSON.parse(o.equipped || '{}') }));
  },

  weekly_board(e, app) {
    const semaine = L.lundi(L.jourParis(Date.now()));
    return rows(app, `SELECT u.pseudo AS pseudo, COALESCE(p.equipped, '{}') AS equipped, SUM(m.score) AS points, COUNT(*) AS rounds
      FROM ricochet_manches m JOIN users u ON u.id = m.user LEFT JOIN ricochet_profils p ON p.user = m.user
      WHERE m.day >= {:s} AND m.mode NOT IN ${PERSO_SQL} GROUP BY m.user ORDER BY points DESC LIMIT 50`, { s: semaine },
    { pseudo: '', equipped: '', points: 0, rounds: 0 })
      .map((o) => Object.assign(o, { equipped: JSON.parse(o.equipped || '{}') }));
  },

  // Défi du jour : la première tentative de chacun. Les trajets ne sont envoyés qu'à un joueur connecté qui a déjà
  // fait le défi du jour (réussi ou abandonné) : sinon on pourrait recopier la solution.
  daily_board(e, app) {
    const jour = L.jourParis(Date.now());
    const a = e.auth && e.auth.collection().name === 'users' ? e.auth : null;
    const aJoue = !!a && nombre(app, `SELECT COUNT(*) AS n FROM ricochet_manches WHERE user = {:u} AND mode = 'daily' AND day = {:d}`,
      { u: a.id, d: jour }) > 0;
    return rows(app, `SELECT u.pseudo AS pseudo, COALESCE(p.equipped, '{}') AS equipped, m.score AS score, m.clicks AS clicks,
        m.elapsed_ms AS elapsed_ms, m.path AS path
      FROM ricochet_manches m JOIN users u ON u.id = m.user LEFT JOIN ricochet_profils p ON p.user = m.user
      WHERE m.mode = 'daily' AND m.day = {:d}
        AND m.quand = (SELECT MIN(m2.quand) FROM ricochet_manches m2 WHERE m2.user = m.user AND m2.mode = 'daily' AND m2.day = {:d})
      GROUP BY m.user`, { d: jour },
    { pseudo: '', equipped: '', score: 0, clicks: 0, elapsed_ms: 0, path: '' })
      .map((o) => Object.assign(o, { equipped: JSON.parse(o.equipped || '{}'),
        path: aJoue ? JSON.parse(o.path || '[]') : [], path_hidden: !aJoue }));
  },

  delete_my_account(e, app) {
    const a = joueur(e, 'Non connecté.');
    app.delete(app.findRecordById('users', a.id)); // les données de Ricochet et les amis partent avec (suppression en cascade)
    return null;
  },
};

function appel(e) {
  const fn = e.request.pathValue('fn');
  if (!Object.prototype.hasOwnProperty.call(F, fn)) throw new NotFoundError('Fonction inconnue.');
  let b = {};
  if (e.request.method === 'POST') { try { b = e.requestInfo().body || {}; } catch (_) { b = {}; } }
  try {
    const r = F[fn](e, e.app, b);
    return e.json(200, r === undefined ? null : r);
  } catch (err) {
    if (err instanceof L.ErreurJeu) throw new BadRequestError(err.message);
    throw err;
  }
}

// Ménage du multijoueur : messages de plus de 6 heures
function menageSalons(app) {
  app.db().newQuery('DELETE FROM ricochet_salons WHERE created < {:t}').bind({ t: quand(Date.now() - 6 * 3600000) }).execute();
}

module.exports = { appel, menageSalons };
