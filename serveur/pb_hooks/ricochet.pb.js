/// <reference path="../pb_data/types.d.ts" />
// Ricochet dans PocketBase : routes du jeu, ménage du multijoueur et commande de reprise des données de Supabase.
// Chaque fonction d'une route s'exécute à part : elle recharge donc ses modules avec require().

// POST /api/ricochet/<fonction> : submit_round, buy_item, equip_item, my_quests, my_friends, add_friend,
// remove_friend, pseudo_available, weekly_board, daily_board, classement, boutique, moi, delete_my_account
routerAdd("POST", "/api/ricochet/{fn}", (e) => require(`${__hooks}/ricochet_serveur.js`).appel(e));

// Ménage des salons multijoueur, toutes les 30 minutes
cronAdd("ricochet_menage_salons", "*/30 * * * *", () => {
  require(`${__hooks}/ricochet_serveur.js`).menageSalons($app);
});

// Reprise des données exportées de Supabase (voir serveur/README.md) :
//   pocketbase ricochet-reprise /chemin/donnees.json
$app.rootCmd.addCommand(new Command({
  use: "ricochet-reprise",
  short: "Reprend les comptes et la progression de Ricochet exportés de Supabase",
  run: (cmd, args) => {
    require(`${__hooks}/ricochet_reprise.js`).reprendre($app, args[0]);
  },
}));
