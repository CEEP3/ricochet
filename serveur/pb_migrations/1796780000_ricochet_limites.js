/// <reference path="../pb_data/types.d.ts" />
// Multijoueur : un salon de 8 joueurs derrière la même box (même adresse) envoie plus de messages que la limite
// générale de 30 créations par 10 secondes. Limite propre aux messages de salon de Ricochet.
migrate((app) => {
  const s = app.settings();
  const rules = s.rateLimits.rules.filter((r) => r.label !== "ricochet_salons:create");
  rules.push({ label: "ricochet_salons:create", maxRequests: 150, duration: 10 });
  s.rateLimits.rules = rules;
  app.save(s);
}, (app) => {
  const s = app.settings();
  s.rateLimits.rules = s.rateLimits.rules.filter((r) => r.label !== "ricochet_salons:create");
  app.save(s);
});
