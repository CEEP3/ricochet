// Essai complet des routes de Ricochet sur un PocketBase d'essai (jamais celui des joueurs).
// Usage : node serveur/outils/essai-api.mjs http://127.0.0.1:18090
const BASE = (process.argv[2] || 'http://127.0.0.1:18090').replace(/\/$/, '');
let echecs = 0;
const ok = (cond, msg) => { console.log((cond ? '  ok   ' : '  ÉCHEC ') + msg); if (!cond) echecs++; };

async function req(path, { method = 'POST', body, token } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = token;
  const r = await fetch(BASE + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const txt = await r.text();
  let j = null; try { j = txt ? JSON.parse(txt) : null; } catch { j = txt; }
  return { status: r.status, j };
}
const rpc = (fn, body, token) => req('/api/ricochet/' + fn, { body: body || {}, token });

const suffixe = Math.random().toString(36).slice(2, 7);
const A = 'essaiA_' + suffixe; const B = 'essaiB_' + suffixe;

async function inscrire(pseudo) {
  const r = await req('/api/collections/users/records', { body: { pseudo, password: 'motdepasse1', passwordConfirm: 'motdepasse1' } });
  ok(r.status === 200, `inscription de ${pseudo} (${r.status})`);
  const c = await req('/api/collections/users/auth-with-password', { body: { identity: pseudo.toUpperCase(), password: 'motdepasse1' } });
  ok(c.status === 200 && c.j.token, `connexion de ${pseudo} en majuscules`);
  return c.j.token;
}

console.log('Comptes');
ok((await rpc('pseudo_available', { p: A })).j === true, 'pseudo libre');
const ta = await inscrire(A);
const tb = await inscrire(B);
ok((await rpc('pseudo_available', { p: A.toLowerCase() })).j === false, 'pseudo pris (sans tenir compte des majuscules)');
ok((await req('/api/collections/users/records', { body: { pseudo: A.toLowerCase(), password: 'motdepasse1', passwordConfirm: 'motdepasse1' } })).status === 400, 'doublon de pseudo refusé');
ok((await req('/api/collections/users/records', { body: { pseudo: 'x', password: 'motdepasse1', passwordConfirm: 'motdepasse1' } })).status === 400, 'pseudo trop court refusé');
ok((await req('/api/collections/users/records', { body: { pseudo: 'court_' + suffixe, password: '12345', passwordConfirm: '12345' } })).status === 400, 'mot de passe de 5 caractères refusé');
ok((await req('/api/collections/users/records', { method: 'GET' })).j.items.length === 0, 'la liste des comptes est fermée aux visiteurs');
ok((await req('/api/collections/ricochet_profils/records', { method: 'GET', token: ta })).status === 403
  || (await req('/api/collections/ricochet_profils/records', { method: 'GET', token: ta })).j.items?.length === 0, 'les profils ne se lisent pas directement');
const moi = await rpc('moi', {}, ta);
ok(moi.status === 200 && moi.j.profile.pseudo === A && moi.j.profile.rating === 1000 && moi.j.owned.length === 0, 'profil neuf créé à la première visite');
ok((await rpc('moi')).status === 401, 'profil sans connexion : refusé');

console.log('Manches');
const manche = { mode: 'facile', start: 'Paris', target: 'Lune', path: ['Paris', 'France', 'Lune'], clicks: 2, elapsed: 25000, cheats: 0, won: true };
const g = await rpc('submit_round', { p: manche }, ta);
ok(g.status === 200 && g.j.score === 4958 && g.j.rating_delta === 24, `manche gagnée : score ${g.j && g.j.score}, cote ${g.j && g.j.rating_delta}`);
ok(g.j.badges.includes('premiere') && g.j.badges.includes('eclair') && g.j.badges.includes('trois-clics'), 'badges de première victoire');
ok(g.j.streak_bonus === 5, 'bonus de série du premier jour');
const triche = await rpc('submit_round', { p: Object.assign({}, manche, { elapsed: 100 }) }, ta);
ok(triche.status === 400 && /trop rapide/.test(triche.j.message), 'partie trop rapide refusée : ' + (triche.j && triche.j.message));
ok((await rpc('submit_round', { p: Object.assign({}, manche, { path: ['Rome', 'Lune'] }) }, ta)).status === 400, 'chemin incohérent refusé');
ok((await rpc('submit_round', { p: Object.assign({}, manche, { mode: 'turbo' }) }, ta)).j.message === 'Mode inconnu.', 'mode inconnu refusé');
ok((await rpc('submit_round', { p: manche })).status === 401, 'manche sans connexion refusée');
const perdu = await rpc('submit_round', { p: { mode: 'normal', start: 'Paris', target: 'Lune', path: ['Paris'], clicks: 0, elapsed: 5000, won: false } }, ta);
ok(perdu.status === 200 && perdu.j.rating_delta === -20 && perdu.j.xp === 10, 'manche perdue : -20 de cote, 10 XP');
// Barème validé le 8/12/2026 : victoire ≥ +2, abandon réduit par l'effort (1 clic par 10 s, jusqu'à −10)
const coteDe = async (p) => (await rpc('submit_round', { p }, ta)).j.rating_delta;
const longue = ['Paris', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'Lune'];
ok(await coteDe({ mode: 'normal', start: 'Paris', target: 'Lune', path: longue, clicks: 11, elapsed: 437000, won: true }) === 2,
  'victoire laborieuse (1 600 points) : +2 au lieu de −32');
ok(await coteDe({ mode: 'normal', start: 'Paris', target: 'Lune', path: ['Paris'], clicks: 4, elapsed: 180000, won: false }) === -16,
  'abandon après 4 clics et 3 min : −16');
ok(await coteDe({ mode: 'normal', start: 'Paris', target: 'Lune', path: ['Paris'], clicks: 12, elapsed: 423000, won: false }) === -10,
  'abandon après 12 clics et 7 min : −10 (réduction plafonnée)');
ok(await coteDe({ mode: 'normal', start: 'Paris', target: 'Lune', path: ['Paris'], clicks: 10, elapsed: 20000, won: false }) === -18,
  'abandon après 10 clics en 20 s : −18 (cliquer vite ne compte pas)');
ok(await coteDe({ mode: 'normal', start: 'Paris', target: 'Lune', path: ['Paris'], clicks: 0, elapsed: 900000, won: false }) === -20,
  'abandon sans clic après 15 min : −20 (attendre ne compte pas)');
const apres = (await rpc('moi', {}, ta)).j.profile;
ok(apres.rounds === 7 && apres.wins === 2 && apres.rating === 942 && apres.streak === 1, `profil mis à jour (cote ${apres.rating})`);
const q = await rpc('my_quests', {}, ta);
ok(q.status === 200 && q.j.length === 6, '6 défis en cours');

console.log('Boutique');
const shop = (await rpc('boutique')).j;
ok(shop.length === 27, '27 objets dans la boutique');
const cher = shop.find((x) => x.price > apres.coins && x.min_level <= 1 && !x.badge);
if (cher) ok((await rpc('buy_item', { item: cher.id }, ta)).j.message === 'Pas assez de Liens.', 'achat trop cher refusé');
const gratuit = shop.find((x) => x.price === 0 && x.kind === 'trail');
const eq = await rpc('equip_item', { k: 'trail', item: gratuit.id }, ta);
ok(eq.status === 200 && eq.j.trail === gratuit.id, 'objet gratuit équipé');
ok((await rpc('equip_item', { k: 'trail', item: '' }, ta)).j.trail === undefined, 'objet retiré');
ok((await rpc('equip_item', { k: 'chapeau', item: gratuit.id }, ta)).j.message === 'Emplacement inconnu.', 'emplacement inconnu refusé');
ok((await rpc('buy_item', { item: 'nexiste-pas' }, ta)).j.message === 'Objet inconnu.', 'objet inconnu refusé');

console.log('Amis');
ok((await rpc('add_friend', { p: B.toLowerCase() }, ta)).j === B, 'ami ajouté par son pseudo');
ok((await rpc('add_friend', { p: A }, ta)).j.message === "C'est toi !", "s'ajouter soi-même refusé");
ok(/Aucun joueur/.test((await rpc('add_friend', { p: 'personne_' + suffixe }, ta)).j.message), 'pseudo inconnu refusé');
await rpc('add_friend', { p: A }, tb);
const amis = (await rpc('my_friends', {}, ta)).j;
ok(amis.length === 1 && amis[0].pseudo === B && amis[0].follows_me === true && amis[0].rating === 1000, 'liste d\'amis (et réciprocité)');
await rpc('remove_friend', { p: B }, ta);
ok((await rpc('my_friends', {}, ta)).j.length === 0, 'ami retiré');

console.log('Classements');
const cl = (await rpc('classement')).j;
ok(cl.some((x) => x.pseudo === A && x.rating === 942) && !cl.some((x) => x.pseudo === B), 'classement général (seulement ceux qui ont joué)');
ok(Array.isArray((await rpc('weekly_board')).j) && Array.isArray((await rpc('daily_board')).j), 'classements de la semaine et du jour');
const daily = { mode: 'daily', start: 'Paris', target: 'Lune', path: ['Paris', 'Lune'], clicks: 1, elapsed: 40000, won: true };
const d1 = (await rpc('submit_round', { p: daily }, ta)).j; const d2 = (await rpc('submit_round', { p: daily }, ta)).j;
ok(d1.rating_delta !== 0 && d2.rating_delta === 0 && d2.xp === Math.trunc(Math.trunc(d2.score / 10) / 5) + d2.quests.reduce((s, x) => s + x.xp, 0),
  'défi du jour : seule la première tentative compte');
ok((await rpc('daily_board')).j.filter((x) => x.pseudo === A).length === 1, 'défi du jour : une seule ligne par joueur');
const ligneA = (l) => l.find((x) => x.pseudo === A);
const vuParA = (await rpc('daily_board', {}, ta)).j; const vuParB = (await rpc('daily_board', {}, tb)).j; const vuAnonyme = (await rpc('daily_board')).j;
ok(ligneA(vuParA).path.length === 2 && ligneA(vuParA).path_hidden === false, 'défi du jour : trajets visibles pour qui l\'a joué');
ok(ligneA(vuParB).path.length === 0 && ligneA(vuParB).path_hidden === true && ligneA(vuParB).score === d1.score,
  'défi du jour : trajets cachés (mais score visible) pour qui ne l\'a pas joué');
ok(ligneA(vuAnonyme).path.length === 0 && ligneA(vuAnonyme).path_hidden === true, 'défi du jour : trajets cachés sans compte');
await rpc('submit_round', { p: { mode: 'daily', start: 'Paris', target: 'Lune', path: ['Paris', 'Rome'], clicks: 1, elapsed: 30000, won: false } }, tb);
ok(ligneA((await rpc('daily_board', {}, tb)).j).path.length === 2, 'défi du jour : trajets visibles après un abandon');

console.log('Salons multijoueur');
const code = 'T' + suffixe.slice(0, 3).toUpperCase().replace(/[^A-Z0-9]/g, 'Z');
// Temps réel : abonnement aux messages du salon
const es = await fetch(BASE + '/api/realtime');
const lecteur = es.body.getReader(); const dec = new TextDecoder(); let tampon = '';
const evenements = [];
let clientId = null;
const lire = (async () => {
  for (;;) {
    const { value, done } = await lecteur.read(); if (done) break;
    tampon += dec.decode(value, { stream: true });
    let i; while ((i = tampon.indexOf('\n\n')) >= 0) {
      const bloc = tampon.slice(0, i); tampon = tampon.slice(i + 2);
      const ev = /event:(.*)/.exec(bloc); const data = /data:(.*)/.exec(bloc);
      if (!ev || !data) continue;
      const j = JSON.parse(data[1]);
      if (ev[1].trim() === 'PB_CONNECT') clientId = j.clientId; else evenements.push(j);
    }
  }
})().catch(() => {});
for (let i = 0; i < 50 && !clientId; i++) await new Promise((r) => setTimeout(r, 50));
const sub = await req('/api/realtime', { body: { clientId, subscriptions: ['ricochet_salons?options=' + encodeURIComponent(JSON.stringify({ query: { code } }))] } });
ok(sub.status === 204, 'abonnement en direct au salon ' + code);
const m1 = await req('/api/collections/ricochet_salons/records', { body: { code, sender: 'hote', payload: { t: 'hello' } } });
await req('/api/collections/ricochet_salons/records', { body: { code: 'ZZZZ', sender: 'autre', payload: { t: 'ailleurs' } } });
ok(m1.status === 200, 'message envoyé');
await new Promise((r) => setTimeout(r, 600));
ok(evenements.length === 1 && evenements[0].record.payload.t === 'hello', `message reçu en direct, et seulement celui du salon (${evenements.length})`);
es.body.cancel().catch(() => {}); void lire;
const liste = await req(`/api/collections/ricochet_salons/records?code=${code}&sort=created`, { method: 'GET' });
ok(liste.j.items.length === 1 && liste.j.items[0].sender === 'hote', 'lecture des messages du salon');
ok((await req('/api/collections/ricochet_salons/records', { method: 'GET' })).j.items.length === 0, 'sans code : aucun message visible');
ok((await req('/api/collections/ricochet_salons/records', { body: { code: 'abc', sender: 'x', payload: {} } })).status === 400, 'code de salon invalide refusé');
ok((await req('/api/collections/ricochet_salons/records', { body: { code, sender: 'x', payload: { t: 'x'.repeat(9000) } } })).status === 400, 'message trop gros refusé');
ok((await req(`/api/collections/ricochet_salons/records/${m1.j.id}`, { method: 'DELETE' })).status === 404
  || (await req(`/api/collections/ricochet_salons/records/${m1.j.id}`, { method: 'DELETE' })).status === 403, 'effacer un message refusé');

console.log('Suppression de compte');
ok((await rpc('delete_my_account', {}, tb)).status === 200, 'compte B supprimé');
ok((await req('/api/collections/users/auth-with-password', { body: { identity: B, password: 'motdepasse1' } })).status === 400, 'B ne peut plus se connecter');
await rpc('delete_my_account', {}, ta);
ok(!(await rpc('classement')).j.some((x) => x.pseudo === A), 'A supprimé : disparu du classement');

console.log(echecs ? `\nÉCHEC : ${echecs} test(s).` : '\nOK : tous les tests passent.');
process.exit(echecs ? 1 : 0);
