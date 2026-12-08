// Reprise des données de Ricochet exportées de Supabase (fichier donnees.json, voir serveur/README.md).
// Peut être relancée : les joueurs déjà repris sont retrouvés (supabase_id) et leurs données remplacées
// par celles de l'export, qui fait foi jusqu'à la bascule.
// Les mots de passe sont repris sous leur forme chiffrée (bcrypt, même format dans les deux systèmes).

function reprendre(app, chemin) {
  if (!chemin) throw new Error('Indique le fichier exporté : pocketbase ricochet-reprise /chemin/donnees.json');
  const d = JSON.parse(toString($os.readFile(chemin)));
  const iso = (t) => new Date(Date.parse(t)).toISOString().replace('T', ' ');
  const users = d.users.reduce((m, u) => { m[u.id] = u; return m; }, {});
  const ids = {}; // identifiant Supabase → identifiant PocketBase
  const bilan = { comptes: 0, nouveaux: 0, manches: 0, objets: 0, defis: 0, amis: 0 };

  app.runInTransaction((tx) => {
    const colUsers = tx.findCollectionByNameOrId('users');
    const colProfils = tx.findCollectionByNameOrId('ricochet_profils');
    const col = (n) => tx.findCollectionByNameOrId(n);

    for (const p of d.profiles) {
      const u = users[p.id];
      if (!u || !/^\$2[aby]\$/.test(u.hash || '')) throw new Error(`Compte ${p.pseudo} : mot de passe absent ou dans un format inconnu.`);
      let prof = null;
      try { prof = tx.findFirstRecordByFilter('ricochet_profils', 'supabase_id = {:s}', { s: p.id }); } catch (_) { /* pas encore repris */ }
      let user;
      if (prof) {
        user = tx.findRecordById('users', prof.getString('user'));
      } else {
        const meme = arrayOf(new DynamicModel({ id: '' }));
        tx.db().newQuery('SELECT id FROM users WHERE pseudo = {:p} COLLATE NOCASE').bind({ p: p.pseudo }).all(meme);
        if (meme.length) throw new Error(`Le pseudo ${p.pseudo} est déjà pris par un compte créé sur le serveur : à régler à la main.`);
        user = new Record(colUsers);
        user.set('pseudo', p.pseudo);
        bilan.nouveaux++;
      }
      user.setRaw('password', u.hash);
      user.refreshTokenKey(); // les anciennes sessions éventuelles sont fermées
      tx.saveNoValidate(user);
      if (!prof) {
        prof = new Record(colProfils);
        prof.set('user', user.id);
        prof.set('supabase_id', p.id);
      }
      for (const k of ['xp', 'coins', 'rating', 'peak', 'rounds', 'wins', 'total_score', 'best', 'streak', 'best_streak']) prof.set(k, Number(p[k]));
      prof.set('last_win_day', p.last_win_day || '');
      prof.set('badges', p.badges || []);
      prof.set('equipped', p.equipped || {});
      tx.save(prof);
      ids[p.id] = user.id;
      bilan.comptes++;
    }

    // Les données des joueurs repris sont remplacées par celles de l'export
    const liste = Object.keys(ids).map((k) => ids[k]);
    for (const t of ['ricochet_manches', 'ricochet_objets', 'ricochet_defis_valides']) {
      for (const uid of liste) tx.db().newQuery(`DELETE FROM ${t} WHERE user = {:u}`).bind({ u: uid }).execute();
    }
    for (const uid of liste) tx.db().newQuery('DELETE FROM amis WHERE user = {:u}').bind({ u: uid }).execute();

    for (const r of d.rounds) {
      if (!ids[r.user_id]) continue;
      const m = new Record(col('ricochet_manches'));
      m.load({ user: ids[r.user_id], quand: iso(r.created_at), day: r.day, mode: r.mode, start_title: r.start_title,
        target_title: r.target_title, path: r.path, clicks: r.clicks, elapsed_ms: r.elapsed_ms, cheats: r.cheats,
        won: r.won, rank: r.rank || 0, players: r.players || 0, score: r.score });
      tx.save(m); bilan.manches++;
    }
    for (const o of d.owned_items) {
      if (!ids[o.user_id]) continue;
      const m = new Record(col('ricochet_objets'));
      m.load({ user: ids[o.user_id], item: o.item_id, quand: iso(o.bought_at) });
      tx.save(m); bilan.objets++;
    }
    for (const q of d.quest_claims) {
      if (!ids[q.user_id]) continue;
      const m = new Record(col('ricochet_defis_valides'));
      m.load({ user: ids[q.user_id], quest_key: q.quest_key, period_start: q.period_start, quand: iso(q.claimed_at) });
      tx.save(m); bilan.defis++;
    }
    for (const f of d.friends) {
      if (!ids[f.user_id] || !ids[f.friend_id]) continue;
      const m = new Record(col('amis'));
      m.load({ user: ids[f.user_id], ami: ids[f.friend_id] });
      tx.save(m); bilan.amis++;
    }
  });
  console.log(`Reprise terminée (export du ${d.exporte_le}) : ${bilan.comptes} comptes dont ${bilan.nouveaux} nouveaux, `
    + `${bilan.manches} manches, ${bilan.objets} objets, ${bilan.defis} défis validés, ${bilan.amis} amis.`);
}

module.exports = { reprendre };
