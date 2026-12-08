/// <reference path="../pb_data/types.d.ts" />
// Ricochet : ses collections dans PocketBase. Toutes sont fermées (règles nulles) : le jeu passe par les routes
// /api/ricochet/… de ricochet.pb.js, qui font les calculs côté serveur. Seul le multijoueur (ricochet_salons)
// est ouvert, et seulement salon par salon.
// Contenu repris de Supabase : boutique (shop_items) et défis (quest_defs).
const BOUTIQUE = [
  {
    "id": "title-explorateur",
    "kind": "title",
    "name": "Explorateur",
    "price": 0,
    "min_level": 1,
    "badge": null,
    "sort": 0
  },
  {
    "id": "trail-classique",
    "kind": "trail",
    "name": "Ligne classique",
    "price": 0,
    "min_level": 1,
    "badge": null,
    "sort": 0
  },
  {
    "id": "theme-clair",
    "kind": "theme",
    "name": "Papier blanc",
    "price": 0,
    "min_level": 1,
    "badge": null,
    "sort": 0
  },
  {
    "id": "effect-confettis",
    "kind": "effect",
    "name": "Confettis",
    "price": 250,
    "min_level": 1,
    "badge": null,
    "sort": 1
  },
  {
    "id": "theme-sepia",
    "kind": "theme",
    "name": "Sépia",
    "price": 200,
    "min_level": 1,
    "badge": null,
    "sort": 1
  },
  {
    "id": "title-bibliothecaire",
    "kind": "title",
    "name": "Bibliothécaire",
    "price": 200,
    "min_level": 1,
    "badge": null,
    "sort": 1
  },
  {
    "id": "trail-pointilles",
    "kind": "trail",
    "name": "Pointillés",
    "price": 150,
    "min_level": 1,
    "badge": null,
    "sort": 1
  },
  {
    "id": "frame-argent",
    "kind": "frame",
    "name": "Cadre argent",
    "price": 150,
    "min_level": 1,
    "badge": null,
    "sort": 1
  },
  {
    "id": "frame-or",
    "kind": "frame",
    "name": "Cadre or",
    "price": 400,
    "min_level": 4,
    "badge": null,
    "sort": 2
  },
  {
    "id": "trail-metro",
    "kind": "trail",
    "name": "Ligne de métro",
    "price": 300,
    "min_level": 3,
    "badge": null,
    "sort": 2
  },
  {
    "id": "theme-nuit",
    "kind": "theme",
    "name": "Lecture de nuit",
    "price": 300,
    "min_level": 2,
    "badge": null,
    "sort": 2
  },
  {
    "id": "title-speleologue",
    "kind": "title",
    "name": "Spéléologue des liens",
    "price": 350,
    "min_level": 3,
    "badge": null,
    "sort": 2
  },
  {
    "id": "effect-etoiles",
    "kind": "effect",
    "name": "Pluie d'étoiles",
    "price": 400,
    "min_level": 3,
    "badge": null,
    "sort": 2
  },
  {
    "id": "theme-parchemin",
    "kind": "theme",
    "name": "Parchemin",
    "price": 500,
    "min_level": 4,
    "badge": null,
    "sort": 3
  },
  {
    "id": "frame-neon",
    "kind": "frame",
    "name": "Cadre néon",
    "price": 600,
    "min_level": 6,
    "badge": null,
    "sort": 3
  },
  {
    "id": "effect-ricochet",
    "kind": "effect",
    "name": "Ricochet",
    "price": 600,
    "min_level": 6,
    "badge": null,
    "sort": 3
  },
  {
    "id": "title-homonymies",
    "kind": "title",
    "name": "Roi des homonymies",
    "price": 500,
    "min_level": 5,
    "badge": null,
    "sort": 3
  },
  {
    "id": "trail-neon",
    "kind": "trail",
    "name": "Néon",
    "price": 450,
    "min_level": 5,
    "badge": null,
    "sort": 3
  },
  {
    "id": "trail-or",
    "kind": "trail",
    "name": "Fil d'or",
    "price": 800,
    "min_level": 10,
    "badge": null,
    "sort": 4
  },
  {
    "id": "frame-flamme",
    "kind": "frame",
    "name": "Cadre flamme",
    "price": 0,
    "min_level": 1,
    "badge": "serie7",
    "sort": 4
  },
  {
    "id": "theme-terminal",
    "kind": "theme",
    "name": "Terminal rétro",
    "price": 700,
    "min_level": 8,
    "badge": null,
    "sort": 4
  },
  {
    "id": "title-meteore",
    "kind": "title",
    "name": "Météore",
    "price": 0,
    "min_level": 1,
    "badge": "eclair",
    "sort": 4
  },
  {
    "id": "trail-arc",
    "kind": "trail",
    "name": "Arc-en-ciel",
    "price": 1200,
    "min_level": 15,
    "badge": null,
    "sort": 5
  },
  {
    "id": "title-champion",
    "kind": "title",
    "name": "Champion de salon",
    "price": 0,
    "min_level": 1,
    "badge": "podium",
    "sort": 5
  },
  {
    "id": "frame-centurion",
    "kind": "frame",
    "name": "Cadre centurion",
    "price": 0,
    "min_level": 1,
    "badge": "centurion",
    "sort": 5
  },
  {
    "id": "trail-eclair",
    "kind": "trail",
    "name": "Éclair",
    "price": 0,
    "min_level": 1,
    "badge": "cinq-mille",
    "sort": 6
  },
  {
    "id": "title-encyclopediste",
    "kind": "title",
    "name": "Encyclopédiste",
    "price": 0,
    "min_level": 20,
    "badge": null,
    "sort": 6
  }
];
const DEFIS = [
  {
    "key": "d-wins3",
    "period": "day",
    "label": "Gagne 3 manches",
    "kind": "wins",
    "goal": 3,
    "param": null,
    "reward_coins": 40,
    "reward_xp": 150
  },
  {
    "key": "d-fast5",
    "period": "day",
    "label": "Atteins une cible en 5 clics ou moins",
    "kind": "fast",
    "goal": 1,
    "param": "5",
    "reward_coins": 40,
    "reward_xp": 150
  },
  {
    "key": "d-quick90",
    "period": "day",
    "label": "Trouve une cible en moins de 90 secondes",
    "kind": "quick",
    "goal": 1,
    "param": "90",
    "reward_coins": 40,
    "reward_xp": 150
  },
  {
    "key": "d-daily",
    "period": "day",
    "label": "Termine le défi du jour",
    "kind": "daily",
    "goal": 1,
    "param": null,
    "reward_coins": 50,
    "reward_xp": 200
  },
  {
    "key": "d-points",
    "period": "day",
    "label": "Marque 10 000 points",
    "kind": "points",
    "goal": 10000,
    "param": null,
    "reward_coins": 40,
    "reward_xp": 150
  },
  {
    "key": "d-noback",
    "period": "day",
    "label": "Gagne une manche sans utiliser Retour",
    "kind": "noback",
    "goal": 1,
    "param": null,
    "reward_coins": 30,
    "reward_xp": 100
  },
  {
    "key": "d-hard",
    "period": "day",
    "label": "Gagne une manche en Normal ou Expert",
    "kind": "hard",
    "goal": 1,
    "param": null,
    "reward_coins": 50,
    "reward_xp": 200
  },
  {
    "key": "d-multi",
    "period": "day",
    "label": "Joue une manche en multijoueur",
    "kind": "multi",
    "goal": 1,
    "param": null,
    "reward_coins": 30,
    "reward_xp": 100
  },
  {
    "key": "w-wins20",
    "period": "week",
    "label": "Gagne 20 manches",
    "kind": "wins",
    "goal": 20,
    "param": null,
    "reward_coins": 200,
    "reward_xp": 800
  },
  {
    "key": "w-fast4",
    "period": "week",
    "label": "Atteins 5 cibles en 4 clics ou moins",
    "kind": "fast",
    "goal": 5,
    "param": "4",
    "reward_coins": 200,
    "reward_xp": 800
  },
  {
    "key": "w-points",
    "period": "week",
    "label": "Marque 75 000 points",
    "kind": "points",
    "goal": 75000,
    "param": null,
    "reward_coins": 200,
    "reward_xp": 800
  },
  {
    "key": "w-multi1",
    "period": "week",
    "label": "Arrive premier 3 fois en multijoueur",
    "kind": "multi_first",
    "goal": 3,
    "param": null,
    "reward_coins": 250,
    "reward_xp": 900
  },
  {
    "key": "w-daily5",
    "period": "week",
    "label": "Termine 5 défis du jour",
    "kind": "daily",
    "goal": 5,
    "param": null,
    "reward_coins": 250,
    "reward_xp": 900
  },
  {
    "key": "w-noback10",
    "period": "week",
    "label": "Gagne 10 manches sans utiliser Retour",
    "kind": "noback",
    "goal": 10,
    "param": null,
    "reward_coins": 200,
    "reward_xp": 800
  },
  {
    "key": "w-chat",
    "period": "week",
    "label": "Passe par la page « Chat » pendant une partie",
    "kind": "visit",
    "goal": 1,
    "param": "Chat",
    "reward_coins": 150,
    "reward_xp": 500
  },
  {
    "key": "w-lune",
    "period": "week",
    "label": "Passe par la page « Lune » pendant une partie",
    "kind": "visit",
    "goal": 1,
    "param": "Lune",
    "reward_coins": 150,
    "reward_xp": 500
  }
];

migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  const ferme = { listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null };
  const lien = { name: "user", type: "relation", required: true, collectionId: users.id, cascadeDelete: true, maxSelect: 1 };
  const nombre = (name) => ({ name, type: "number", onlyInt: true });
  const texte = (name, max, required) => ({ name, type: "text", max: max || 0, required: !!required });

  app.save(new Collection(Object.assign({ type: "base", name: "ricochet_profils" }, ferme, {
    fields: [lien, nombre("xp"), nombre("coins"), nombre("rating"), nombre("peak"), nombre("rounds"), nombre("wins"),
      nombre("total_score"), nombre("best"), nombre("streak"), nombre("best_streak"), texte("last_win_day", 10),
      { name: "badges", type: "json", maxSize: 4000 }, { name: "equipped", type: "json", maxSize: 2000 },
      texte("supabase_id", 40),
      { name: "created", type: "autodate", onCreate: true, onUpdate: false }],
    indexes: ["CREATE UNIQUE INDEX idx_ricochet_profils_user ON ricochet_profils (user)",
      "CREATE INDEX idx_ricochet_profils_rating ON ricochet_profils (rating DESC, xp DESC)"],
  })));

  app.save(new Collection(Object.assign({ type: "base", name: "ricochet_manches" }, ferme, {
    fields: [lien, texte("quand", 30, true), texte("day", 10, true), texte("mode", 20, true), texte("start_title", 200),
      texte("target_title", 200), { name: "path", type: "json", maxSize: 80000 }, nombre("clicks"), nombre("elapsed_ms"),
      nombre("cheats"), { name: "won", type: "bool" }, nombre("rank"), nombre("players"), nombre("score")],
    indexes: ["CREATE INDEX idx_ricochet_manches_user ON ricochet_manches (user, quand)",
      "CREATE INDEX idx_ricochet_manches_day ON ricochet_manches (day, mode)"],
  })));

  app.save(new Collection(Object.assign({ type: "base", name: "ricochet_objets" }, ferme, {
    fields: [lien, texte("item", 60, true), texte("quand", 30)],
    indexes: ["CREATE UNIQUE INDEX idx_ricochet_objets ON ricochet_objets (user, item)"],
  })));

  app.save(new Collection(Object.assign({ type: "base", name: "ricochet_defis_valides" }, ferme, {
    fields: [lien, texte("quest_key", 60, true), texte("period_start", 10, true), texte("quand", 30)],
    indexes: ["CREATE UNIQUE INDEX idx_ricochet_defis_valides ON ricochet_defis_valides (user, quest_key, period_start)"],
  })));

  const boutique = new Collection(Object.assign({ type: "base", name: "ricochet_boutique" }, ferme, {
    fields: [texte("cle", 60, true), texte("kind", 10, true), texte("name", 100, true), nombre("price"), nombre("min_level"),
      texte("badge", 30), nombre("sort")],
    indexes: ["CREATE UNIQUE INDEX idx_ricochet_boutique ON ricochet_boutique (cle)"],
  }));
  app.save(boutique);
  for (const it of BOUTIQUE) {
    const r = new Record(boutique);
    r.load({ cle: it.id, kind: it.kind, name: it.name, price: it.price, min_level: it.min_level, badge: it.badge || "", sort: it.sort });
    app.save(r);
  }

  const defis = new Collection(Object.assign({ type: "base", name: "ricochet_defis" }, ferme, {
    fields: [texte("cle", 60, true), texte("period", 10, true), texte("label", 200, true), texte("kind", 20, true),
      nombre("goal"), texte("param", 200), nombre("reward_coins"), nombre("reward_xp")],
    indexes: ["CREATE UNIQUE INDEX idx_ricochet_defis ON ricochet_defis (cle)"],
  }));
  app.save(defis);
  for (const q of DEFIS) {
    const r = new Record(defis);
    r.load({ cle: q.key, period: q.period, label: q.label, kind: q.kind, goal: q.goal, param: q.param || "",
      reward_coins: q.reward_coins, reward_xp: q.reward_xp });
    app.save(r);
  }

  // Multijoueur : messages d'un salon (code de 4 caractères). On ne lit que les messages de son salon
  // (?code=XXXX, aussi pour le temps réel) ; personne ne modifie ni n'efface. Ménage après 6 h (ricochet.pb.js).
  app.save(new Collection({
    type: "base", name: "ricochet_salons",
    listRule: "code = @request.query.code", viewRule: null,
    createRule: "", updateRule: null, deleteRule: null,
    fields: [{ name: "code", type: "text", required: true, min: 4, max: 4, pattern: "^[A-Z0-9]{4}$" },
      texte("sender", 40, true), { name: "payload", type: "json", required: true, maxSize: 8000 },
      { name: "created", type: "autodate", onCreate: true, onUpdate: false }],
    indexes: ["CREATE INDEX idx_ricochet_salons_code ON ricochet_salons (code, created)",
      "CREATE INDEX idx_ricochet_salons_created ON ricochet_salons (created)"],
  }));
}, (app) => {
  for (const n of ["ricochet_salons", "ricochet_defis", "ricochet_boutique", "ricochet_defis_valides", "ricochet_objets",
    "ricochet_manches", "ricochet_profils"]) {
    try { app.delete(app.findCollectionByNameOrId(n)); } catch (_) { /* déjà absente */ }
  }
});
