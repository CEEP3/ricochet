/// <reference path="../pb_data/types.d.ts" />
// Boutique : trois nouveaux effets de victoire (Bulles, Feux d'artifice, Pluie de liens).
const NOUVEAUX = [
  { cle: "effect-bulles", kind: "effect", name: "Bulles", price: 300, min_level: 2, sort: 4 },
  { cle: "effect-feux", kind: "effect", name: "Feux d'artifice", price: 800, min_level: 8, sort: 5 },
  { cle: "effect-liens", kind: "effect", name: "Pluie de liens", price: 1000, min_level: 10, sort: 6 },
];
migrate((app) => {
  const boutique = app.findCollectionByNameOrId("ricochet_boutique");
  for (const it of NOUVEAUX) {
    try { app.findFirstRecordByData("ricochet_boutique", "cle", it.cle); continue; } catch (_) { /* absent : on l'ajoute */ }
    const r = new Record(boutique);
    r.load(Object.assign({ badge: "" }, it));
    app.save(r);
  }
}, (app) => {
  for (const it of NOUVEAUX) {
    try { app.delete(app.findFirstRecordByData("ricochet_boutique", "cle", it.cle)); } catch (_) { /* déjà absent */ }
  }
});
