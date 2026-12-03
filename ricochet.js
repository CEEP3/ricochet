/* Ricochet : relier deux pages Wikipédia en un minimum de clics. */
(() => {
  'use strict';

  // ---------- Configuration ----------
  const WIKI = 'https://fr.wikipedia.org';
  const API = WIKI + '/w/api.php';
  const MAX_ROUND = 5000;

  // Articles connus servant aux tirages "faciles", aux cibles et au défi du jour.
  const POOL = [
    'France', 'Astéroïde', 'Paris', 'Tour Eiffel', 'Lune', 'Soleil', 'Mars (planète)', 'Jupiter (planète)',
    'Saturne (planète)', 'Trou noir', 'Big Bang', 'Voie lactée', 'Albert Einstein', 'Isaac Newton', 'Marie Curie',
    'Charles Darwin', 'Léonard de Vinci', 'La Joconde', 'Wolfgang Amadeus Mozart', 'Ludwig van Beethoven',
    'The Beatles', 'Michael Jackson', 'Napoléon Ier', 'Jules César', 'Cléopâtre VII', 'Louis XIV', "Jeanne d'Arc",
    'Charles de Gaulle', 'Révolution française', 'Seconde Guerre mondiale', 'Première Guerre mondiale',
    'Empire romain', 'Égypte antique', 'Grèce antique', 'Moyen Âge', 'Renaissance (période historique)', 'Vikings',
    'Samouraï', 'Pizza', 'Chocolat', 'Café', 'Fromage', 'Vin', 'Sushi', 'Tomate', 'Pomme de terre',
    'Football', 'Rugby à XV', 'Tennis', 'Tour de France', 'Jeux olympiques', 'Échecs', 'Basket-ball', 'Formule 1',
    'Chat', 'Chien', 'Lion', 'Éléphant', 'Abeille', 'Requin', 'Dinosaure', 'Tyrannosaurus', 'Manchot empereur',
    'Baleine', 'Ornithorynque', 'Panda géant', 'Océan Atlantique', 'Océan Pacifique', 'Amazone (fleuve)', 'Sahara',
    'Himalaya', 'Everest', 'Mont Blanc', 'Volcan', 'Séisme', 'Antarctique', 'Japon', 'Brésil', 'Australie',
    'Canada', 'Inde', 'Chine', 'Égypte', 'Islande', 'New York', 'Londres', 'Rome', 'Tokyo', 'Venise', 'Internet',
    'Ordinateur', 'Intelligence artificielle', 'Téléphone mobile', 'Électricité', 'Énergie nucléaire', 'Avion',
    'Automobile', 'Train à grande vitesse', 'Fusée', 'Station spatiale internationale', 'Apollo 11',
    'Photosynthèse', 'Acide désoxyribonucléique', 'Vaccin', 'Cerveau', 'Eau', 'Diamant', 'Pétrole',
    'Harry Potter', 'Le Seigneur des anneaux', 'Star Wars', 'Pokémon', 'Minecraft', 'Astérix', 'Tintin',
    'Victor Hugo', 'Molière', 'William Shakespeare', 'Les Misérables', 'Mythologie grecque', 'Zeus',
    'Pyramide de Khéops', 'Statue de la Liberté', 'Grande Muraille', 'Château de Versailles',
    'Cathédrale Notre-Dame de Paris', 'Titanic', 'Bitcoin', 'Jazz', 'Cinéma', 'Bande dessinée', 'Mathématiques',
    'Philosophie', 'Démocratie', 'Euro', 'Union européenne', 'Organisation des Nations unies', 'Arc-en-ciel',
    'Pirate', 'Château fort', 'Robot', 'Opéra', 'Violon', 'Piano',
  ];

  // Espaces de noms interdits (fichiers, catégories, aide, portails...) et liens interlangues.
  const BLOCKED_NS = new Set(['fichier', 'file', 'image', 'catégorie', 'category', 'aide', 'help', 'wikipédia', 'wikipedia',
    'portail', 'portal', 'modèle', 'template', 'spécial', 'special', 'projet', 'discussion', 'talk', 'utilisateur', 'user',
    'utilisatrice', 'référence', 'module', 'mediawiki', 'wp', 'wikt', 'wiktionnaire', 'commons', 'wikisource', 'wikiquote',
    'wikinews', 'wikivoyage', 'wikiversité', 'wikilivres', 'wikidata', 'd', 's', 'q', 'n', 'v', 'b', 'c', 'm', 'meta', 'mw', 'sujet', 'thème']);

  const TIERS = [
    { min: 0, name: 'Bronze', color: '#b4733d' },
    { min: 900, name: 'Argent', color: '#a8b0bd' },
    { min: 1100, name: 'Or', color: '#f5b700' },
    { min: 1300, name: 'Platine', color: '#38c3b5' },
    { min: 1500, name: 'Diamant', color: '#5a8cff' },
    { min: 1750, name: 'Maître', color: '#a54dff' },
    { min: 2000, name: 'Légende', color: '#ff5a3c' },
  ];

  const DIFF_HINT = {
    facile: 'Deux articles connus.',
    normal: 'Départ au hasard dans tout Wikipédia, cible connue.',
    expert: 'Départ et cible au hasard dans tout Wikipédia.',
  };
  const DIFF_LABEL = { facile: 'Facile', normal: 'Normal', expert: 'Expert', daily: 'Défi du jour', custom: 'Parcours perso', challenge: 'Défi', multi: 'Multijoueur' };

  // ---------- Utilitaires ----------
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = (t) => {
    const s = String(t || '').replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
    return s.charAt(0).toUpperCase() + s.slice(1);
  };
  const fmtTime = (ms) => {
    const s = Math.floor(ms / 1000);
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  };
  const fmtNum = (n) => Math.round(n).toLocaleString('fr-FR');
  const todayKey = () => {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  };
  const hashStr = (s) => { let h = 2166136261; for (const ch of s) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const rng = (seed) => () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const pick = (arr, r = Math.random) => arr[Math.floor(r() * arr.length)];

  const store = {
    get(k, d) { try { const v = localStorage.getItem('ricochet:' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem('ricochet:' + k, JSON.stringify(v)); } catch { /* stockage indisponible */ } },
  };

  const b64e = (obj) => btoa(unescape(encodeURIComponent(JSON.stringify(obj)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const b64d = (s) => JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/')))));

  let toastTimer = 0;
  function toast(msg, bad = false) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.toggle('bad', bad);
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
  }

  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch { /* on essaie autrement */ }
    try {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      const ok = document.execCommand('copy'); ta.remove(); return ok;
    } catch { return false; }
  }

  // ---------- API Wikipédia ----------
  async function api(params) {
    const u = new URL(API);
    Object.entries({ format: 'json', formatversion: '2', origin: '*', ...params }).forEach(([k, v]) => u.searchParams.set(k, v));
    const r = await fetch(u);
    if (!r.ok) throw new Error('Wikipédia ne répond pas (' + r.status + ')');
    const j = await r.json();
    if (j.error) throw new Error(j.error.info || j.error.code);
    return j;
  }

  const summaryCache = new Map();
  async function summary(title) {
    const key = norm(title);
    if (summaryCache.has(key)) return summaryCache.get(key);
    const j = await api({
      action: 'query', prop: 'extracts|pageimages|pageprops|info', titles: title, redirects: 1,
      exintro: 1, explaintext: 1, exsentences: 3, piprop: 'thumbnail', pithumbsize: 400, ppprop: 'disambiguation',
    });
    const p = j.query && j.query.pages && j.query.pages[0];
    if (!p || p.missing || p.invalid) throw new Error('Article introuvable : ' + title);
    if (p.ns !== 0) throw new Error('Ce n\'est pas un article : ' + title);
    const info = {
      title: p.title,
      extract: p.extract || '',
      thumb: (p.thumbnail && p.thumbnail.source) || '',
      length: p.length || 0,
      disambig: !!(p.pageprops && 'disambiguation' in p.pageprops),
    };
    summaryCache.set(key, info);
    summaryCache.set(norm(info.title), info);
    return info;
  }

  async function randomArticle() {
    const j = await api({ action: 'query', generator: 'random', grnnamespace: 0, grnlimit: 20, prop: 'info|pageprops', ppprop: 'disambiguation' });
    const pages = (j.query.pages || []).filter((p) => !(p.pageprops && 'disambiguation' in p.pageprops) && !/homonymie/i.test(p.title));
    pages.sort((a, b) => (b.length || 0) - (a.length || 0));
    if (!pages.length) throw new Error('Tirage impossible');
    return pages[0].title;
  }

  async function poolArticle(r = Math.random, avoid = []) {
    for (let i = 0; i < 6; i++) {
      const t = pick(POOL, r);
      if (avoid.some((a) => norm(a) === norm(t))) continue;
      try { const s = await summary(t); if (!s.disambig) return s.title; } catch { /* titre à remplacer, on retire */ }
    }
    return 'France';
  }

  async function featuredOfDay(r) {
    // "Page d'accueil du jour" : article mis en avant ou parmi les plus lus de la veille.
    const d = new Date();
    const path = d.getUTCFullYear() + '/' + String(d.getUTCMonth() + 1).padStart(2, '0') + '/' + String(d.getUTCDate()).padStart(2, '0');
    try {
      const res = await fetch(WIKI + '/api/rest_v1/feed/featured/' + path);
      if (!res.ok) throw new Error();
      const j = await res.json();
      if (j.tfa && j.tfa.title) return norm(j.tfa.title);
      const mr = ((j.mostread && j.mostread.articles) || [])
        .filter((a) => a.namespace ? a.namespace.id === 0 : !/:/.test(a.title))
        .filter((a) => !/accueil|homonymie/i.test(a.title)).slice(0, 10);
      if (mr.length) return norm(pick(mr, r).title);
    } catch { /* repli sur la liste */ }
    return null;
  }

  // ---------- Profil, cote et classements (local) ----------
  const tierOf = (rating) => TIERS.reduce((acc, t) => (rating >= t.min ? t : acc), TIERS[0]);

  function getName() { return store.get('name', '') || ''; }
  function profiles() { return store.get('profiles', {}); }
  function profile(name = getName()) {
    const all = profiles();
    return all[name] || { name, rating: 1000, games: 0, rounds: 0, wins: 0, best: 0, totalScore: 0, peak: 1000 };
  }
  function saveProfile(p) { const all = profiles(); all[p.name] = p; store.set('profiles', all); }

  function renderPlayerChip() {
    const name = getName() || 'Choisir un pseudo';
    const p = profile();
    const t = tierOf(p.rating);
    $('#player-name').textContent = name;
    $('#player-rating').textContent = getName() ? String(p.rating) : '–';
    $('#player-tier-dot').style.background = t.color;
    $('#player-chip').title = getName() ? `${t.name} · ${p.rating} points de cote · cliquer pour changer de pseudo` : 'Choisir un pseudo';
  }

  function askName(then) {
    openModal(`
      <h2>Ton pseudo</h2>
      <p class="sub">Il apparaît dans le classement et dans les défis que tu envoies.</p>
      <form id="name-form">
        <input class="name-input" id="name-input" maxlength="20" required value="${esc(getName())}" placeholder="Ex. ExploraWiki" autocomplete="nickname">
        <div class="modal-actions">
          <button class="btn btn-primary" type="submit">Valider</button>
          ${getName() ? '<button class="btn btn-light" type="button" id="name-cancel">Annuler</button>' : ''}
        </div>
      </form>`);
    const input = $('#name-input');
    setTimeout(() => input.focus(), 30);
    $('#name-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const v = input.value.trim().slice(0, 20);
      if (!v) return;
      store.set('name', v);
      renderPlayerChip();
      closeModal();
      if (then) then();
    });
    const c = $('#name-cancel');
    if (c) c.addEventListener('click', closeModal);
  }

  function requireName(fn) { if (getName()) fn(); else askName(fn); }

  // ---------- Partie ----------
  let G = null; // partie en cours
  let R = null; // manche en cours
  let tick = 0;

  // Barème : surtout le temps, avec une pénalité par tranche de 5 clics.
  // 100 % jusqu'à 20 s, puis baisse douce (−1 % toutes les 6 s), jamais sous 40 %.
  // Ex. : 1 min ≈ 4 670, 2 min ≈ 4 170, 3 min ≈ 3 670, 5 min ≈ 2 670, au-delà de 6 min 20 : 2 000.
  function timeFactor(ms) { return Math.min(1, Math.max(0.4, 1 - (ms / 1000 - 20) / 600)); }
  // Pénalité de clics : les 5 premiers sont gratuits, puis −10 % par tranche de 5 clics (au plus −50 %).
  // 1–5 clics : 0 % · 6–10 : −10 % · 11–15 : −20 % · 16–20 : −30 % · 21–25 : −40 % · 26 et plus : −50 %.
  function clickFactor(clicks) { return Math.max(0.5, 1 - 0.1 * Math.floor(Math.max(0, (clicks || 0) - 1) / 5)); }
  function roundScore(r) {
    if (!r.won) return 0;
    return Math.round(MAX_ROUND * timeFactor(r.elapsed) * clickFactor(r.clicks) * Math.pow(0.9, r.cheats || 0));
  }
  // En multijoueur, l'ordre d'arrivée compte : 3 000 points selon la place, 2 000 selon le temps.
  function multiScore(rank, nPlayers, ms, cheats, clicks) {
    const place = nPlayers > 1 ? 1 - (rank - 1) / nPlayers : 1;
    return Math.round((3000 * place + 2000 * timeFactor(ms)) * clickFactor(clicks) * Math.pow(0.9, cheats || 0));
  }
  // Variation de cote : une manche à ~3 500 points ne fait rien bouger.
  function ratingDelta(score, won) { return won ? Math.round((score - 3500) / 60) : -20; }
  function liveScore() {
    if (!R) return 0;
    return roundScore({ ...R, won: true, clicks: R.clicks + 1, elapsed: elapsed() });
  }

  function elapsed() { return R ? R.elapsed + (R.activeSince ? performance.now() - R.activeSince : 0) : 0; }
  function pauseClock() { if (R && R.activeSince) { R.elapsed += performance.now() - R.activeSince; R.activeSince = 0; } }
  function resumeClock() { if (R && !R.done && !R.activeSince) R.activeSince = performance.now(); }

  async function startGame(mode, pairsPromise, extra = {}) {
    showScreen('game');
    setLoading(true, 'Préparation de la partie…');
    $('#article').innerHTML = '';
    $('#target-card').innerHTML = '';
    $('#trail').innerHTML = '';
    let pairs;
    try {
      pairs = await pairsPromise;
      // Résolution des redirections pour les cibles et départs
      for (const p of pairs) {
        const [s, t] = await Promise.all([summary(p.start), summary(p.target)]);
        p.start = s.title; p.target = t.title;
        if (norm(p.start) === norm(p.target)) throw new Error('Le départ et la cible sont le même article.');
      }
    } catch (e) {
      setLoading(false);
      showScreen('home');
      toast(e.message || 'Impossible de préparer la partie.', true);
      return;
    }
    G = { mode, pairs, idx: 0, results: [], player: getName(), ...extra };
    startRound();
  }

  async function startRound() {
    const pair = G.pairs[G.idx];
    R = { start: pair.start, target: pair.target, current: null, stack: [], trail: [], clicks: 0, backs: 0, cheats: 0, elapsed: 0, activeSince: 0, done: false, won: false, visited: new Set() };
    $('#hud-round').textContent = G.multi ? 'Manche ' + (G.mround + 1) + '/' + G.mrounds : 'Manche ' + (G.idx + 1) + '/' + G.pairs.length;
    renderRace();
    $('#hud-start').textContent = R.start;
    $('#hud-target').textContent = R.target;
    renderTargetCard();
    updateHud();
    await navigate(R.start, { initial: true });
    clearInterval(tick);
    tick = setInterval(updateHud, 250);
  }

  async function renderTargetCard() {
    const box = $('#target-card');
    box.innerHTML = `<div class="tc-label">Cible</div><h3>${esc(R.target)}</h3><p>…</p>`;
    try {
      const s = await summary(R.target);
      if (!R || norm(R.target) !== norm(s.title)) return;
      box.innerHTML = `<div class="tc-label">Cible</div><h3>${esc(s.title)}</h3>${s.thumb && /^https:\/\//.test(s.thumb) ? `<img src="${esc(s.thumb)}" alt="">` : ''}<p>${esc(s.extract.slice(0, 420))}${s.extract.length > 420 ? '…' : ''}</p>`;
    } catch { box.querySelector('p').textContent = 'Résumé indisponible.'; }
  }

  function updateHud() {
    if (!R) return;
    $('#hud-clicks').textContent = R.clicks;
    $('#hud-time').textContent = fmtTime(elapsed());
    $('#hud-score').textContent = R.done ? roundScore(R) : liveScore();
    $('#btn-back').disabled = R.stack.length < 2 || R.done;
  }

  function renderTrail() {
    $('#trail').innerHTML = R.trail.map((s) => `<li class="${s.back ? 'back' : ''}${s.win ? ' win' : ''}">${esc(s.title)}</li>`).join('');
    const box = $('#trail').parentElement;
    box.scrollTop = box.scrollHeight;
  }

  function setLoading(on, label) {
    $('#loader').hidden = !on;
    if (label) $('#loader').lastChild.textContent = label;
    else $('#loader').lastChild.textContent = 'Chargement de l\'article…';
    $('#article').classList.toggle('is-loading', on);
  }

  let navToken = 0;
  async function navigate(title, { initial = false, back = false } = {}) {
    if (!R || R.done) return;
    const my = ++navToken;
    pauseClock();
    setLoading(true);
    let data;
    try {
      data = await api({ action: 'parse', page: title, prop: 'text|displaytitle', redirects: 1, disableeditsection: 1, disabletoc: 1, disablelimitreport: 1 });
    } catch (e) {
      if (my !== navToken) return;
      setLoading(false);
      resumeClock();
      toast(initial ? 'Impossible de charger le départ : ' + e.message : 'Page indisponible, essaie un autre lien.', true);
      if (initial) { endGame(true); }
      return;
    }
    if (my !== navToken || !R) return;
    const realTitle = data.parse.title;
    if (!initial) R.clicks++;
    if (back) {
      R.backs++;
      const left = R.stack.pop();
      R.trail.push({ title: '← ' + R.stack[R.stack.length - 1], back: true, from: left });
    } else {
      R.stack.push(realTitle);
      R.trail.push({ title: realTitle });
    }
    R.current = realTitle;
    R.visited.add(norm(realTitle));
    renderArticle(realTitle, data.parse.text);
    setLoading(false);
    window.scrollTo({ top: 0 });
    if (norm(realTitle) === norm(R.target)) {
      R.trail[R.trail.length - 1].win = true;
      renderTrail();
      winRound();
      return;
    }
    renderTrail();
    resumeClock();
    updateHud();
    mpProgress();
  }

  function sanitize(html) {
    const doc = new DOMParser().parseFromString('<div>' + html + '</div>', 'text/html');
    const root = doc.body.firstElementChild;
    root.querySelectorAll('script, iframe, object, embed, link, meta, noscript, form, input, button, textarea, .mw-editsection, .mw-empty-elt, .noprint.portail, #toc, .toc').forEach((n) => n.remove());
    root.querySelectorAll('*').forEach((el) => {
      for (const a of [...el.attributes]) {
        const n = a.name.toLowerCase();
        if (n.startsWith('on')) el.removeAttribute(a.name);
        if ((n === 'href' || n === 'src' || n === 'xlink:href') && /^\s*javascript:/i.test(a.value)) el.removeAttribute(a.name);
      }
    });
    root.querySelectorAll('img').forEach((img) => { img.loading = 'lazy'; img.decoding = 'async'; });
    root.querySelectorAll('a').forEach((a) => {
      const t = linkTitle(a);
      if (t === '#') return;
      if (!t) { a.classList.add('wc-off'); a.removeAttribute('title'); }
      else if (R && R.visited.has(norm(t))) a.classList.add('wc-visited');
    });
    root.querySelectorAll('.mw-parser-output > table.wikitable').forEach((tb) => {
      const w = doc.createElement('div'); w.className = 'wc-table-wrap'; tb.replaceWith(w); w.appendChild(tb);
    });
    return root.innerHTML;
  }

  // Titre de l'article visé par un lien, '#' pour une ancre interne, null si interdit.
  function linkTitle(a) {
    const href = a.getAttribute('href') || '';
    if (href.startsWith('#')) return '#';
    if (a.classList.contains('new') || a.classList.contains('external') || a.classList.contains('extiw') || a.classList.contains('mw-file-description')) return null;
    const m = href.match(/^(?:\.\/|\/wiki\/)([^?#]+)/);
    if (!m) return null;
    let t;
    try { t = decodeURIComponent(m[1]).replace(/_/g, ' '); } catch { return null; }
    const i = t.indexOf(':');
    if (i > 0) {
      const ns = t.slice(0, i).trim().toLowerCase();
      if (BLOCKED_NS.has(ns) || /^[a-z]{2,3}(-[a-z]+)?$/.test(t.slice(0, i))) return null;
    }
    return t;
  }

  function renderArticle(title, html) {
    $('#article').innerHTML = `<h1 class="art-title">${esc(title)}</h1>${sanitize(html)}`;
  }

  $('#article').addEventListener('click', (e) => {
    const a = e.target.closest('a');
    if (!a || !R || R.done) { if (a) e.preventDefault(); return; }
    e.preventDefault();
    const t = linkTitle(a);
    if (t === '#') {
      const id = decodeURIComponent((a.getAttribute('href') || '').slice(1));
      const el = id && $('#article').querySelector('[id="' + CSS.escape(id) + '"]');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (!t) { toast('Ce lien ne compte pas : seuls les liens vers des articles sont autorisés.'); return; }
    if (norm(t) === norm(R.current)) return;
    navigate(t);
  });

  // Ctrl+F, Cmd+F, F3, Ctrl+G : interdits pendant la partie.
  window.addEventListener('keydown', (e) => {
    if (!R || R.done || $('#game').hidden) return;
    const k = (e.key || '').toLowerCase();
    if (((e.ctrlKey || e.metaKey) && (k === 'f' || k === 'g')) || k === 'f3') {
      e.preventDefault();
      R.cheats++;
      toast(`Recherche interdite ! −10 % sur la manche (${R.cheats})`, true);
      updateHud();
    }
  }, true);

  $('#btn-back').addEventListener('click', () => {
    if (!R || R.stack.length < 2 || R.done) return;
    navigate(R.stack[R.stack.length - 2], { back: true });
  });
  $('#btn-quit').addEventListener('click', () => {
    if (!R || R.done) return;
    openModal(`
      <h2>Abandonner ?</h2>
      <p class="sub">${G.pairs.length > 1 ? 'La manche vaut 0 point. Tu pourras continuer les manches suivantes.' : 'La partie vaut 0 point et ta cote baisse un peu.'}</p>
      <div class="modal-actions">
        <button class="btn btn-accent" id="q-yes" type="button">Abandonner la manche</button>
        <button class="btn btn-light" id="q-no" type="button">Continuer à chercher</button>
      </div>`);
    $('#q-yes').addEventListener('click', () => { closeModal(); loseRound(); });
    $('#q-no').addEventListener('click', closeModal);
  });
  $('#hud-target').addEventListener('click', () => {
    if (window.matchMedia('(max-width: 1000px)').matches) $('#target-card').classList.toggle('open');
    else $('#target-card').scrollIntoView({ behavior: 'smooth' });
  });

  function finishRound(won) {
    pauseClock();
    R.done = true;
    R.won = won;
    clearInterval(tick);
    updateHud();
    const res = {
      start: R.start, target: R.target, won, clicks: R.clicks, backs: R.backs, cheats: R.cheats,
      elapsed: Math.round(R.elapsed), score: roundScore(R),
      path: R.stack.slice(),
    };
    G.results.push(res);
    mpProgress();
    return res;
  }

  function winRound() { showRoundResult(finishRound(true)); }
  function loseRound() { showRoundResult(finishRound(false)); }

  function routeHtml(path, won) {
    return `<div class="route-line">${path.map((t, i) => `${i ? '<span class="arrow">→</span>' : ''}<span class="stop${i === 0 ? ' first' : ''}${won && i === path.length - 1 ? ' last' : ''}">${esc(t)}</span>`).join('')}</div>`;
  }

  function showRoundResult(res) {
    if (G.multi) { if (!res.recorded) { res.recorded = true; recordMulti(res); sharePath(res); } showMultiRound(res); return; }
    const last = G.idx >= G.pairs.length - 1;
    const pct = (res.score / MAX_ROUND) * 100;
    openModal(`
      <h2>${res.won ? 'Cible atteinte !' : 'Manche abandonnée'}</h2>
      <p class="sub">${esc(res.start)} → ${esc(res.target)}${G.pairs.length > 1 ? ` · manche ${G.idx + 1}/${G.pairs.length}` : ''}</p>
      <div class="big-score">${fmtNum(res.score)} <small>/ ${fmtNum(MAX_ROUND)}</small></div>
      <div class="score-bar"><i style="width:0"></i></div>
      <div class="facts">
        <div class="fact"><b>${res.clicks}</b><span>clic${res.clicks > 1 ? 's' : ''}</span></div>
        <div class="fact"><b>${fmtTime(res.elapsed)}</b><span>temps</span></div>
        <div class="fact"><b>${res.backs}</b><span>retour${res.backs > 1 ? 's' : ''}</span></div>
        <div class="fact"><b>${res.cheats}</b><span>Ctrl+F</span></div>
      </div>
      ${routeHtml(res.path, res.won)}
      <div class="modal-actions">
        <button class="btn btn-primary" id="r-next" type="button">${last ? 'Voir le résultat' : 'Manche suivante'}</button>
        <button class="btn btn-light" id="r-view" type="button">Revoir la page</button>
      </div>`);
    requestAnimationFrame(() => requestAnimationFrame(() => { const bar = document.querySelector('.score-bar i'); if (bar) bar.style.width = pct + '%'; }));
    $('#r-next').addEventListener('click', () => {
      closeModal();
      if (last) endGame(); else { G.idx++; startRound(); }
    });
    $('#r-view').addEventListener('click', () => {
      closeModal();
      toast('La manche est terminée. Clique sur « Abandonner » pour continuer.');
      $('#btn-quit').textContent = 'Continuer';
      $('#btn-quit').onclick = () => { $('#btn-quit').textContent = 'Abandonner'; $('#btn-quit').onclick = null; showRoundResult(res); };
    });
  }

  function endGame(aborted = false) {
    clearInterval(tick);
    $('#btn-quit').textContent = 'Abandonner';
    $('#btn-quit').onclick = null;
    if (!G) { showScreen('home'); return; }
    if (aborted && !G.results.length) { G = null; R = null; showScreen('home'); return; }
    const total = G.results.reduce((a, r) => a + r.score, 0);
    const max = G.results.length * MAX_ROUND;
    const won = G.results.filter((r) => r.won).length;

    // Cote : chaque manche rapporte (score - 2500) / 100, une manche perdue coûte 15.
    const p = profile(G.player);
    const before = p.rating;
    let delta = 0;
    for (const r of G.results) delta += ratingDelta(r.score, r.won);
    const dailyAlready = G.mode === 'daily' && store.get('daily:' + todayKey(), null);
    if (dailyAlready) delta = 0; // seule la première tentative du jour compte
    p.rating = Math.max(0, before + delta);
    p.peak = Math.max(p.peak || 1000, p.rating);
    p.games++; p.rounds += G.results.length; p.wins += won; p.totalScore += total;
    p.best = Math.max(p.best || 0, ...G.results.map((r) => r.score));
    saveProfile(p);

    const entry = { name: G.player, mode: G.mode, date: Date.now(), day: todayKey(), total, max, rounds: G.results };
    const hist = store.get('history', []); hist.unshift(entry); store.set('history', hist.slice(0, 300));
    if (G.mode === 'daily' && !dailyAlready) {
      store.set('daily:' + todayKey(), { total, name: G.player });
      const dl = store.get('dailyBoard', {}); (dl[todayKey()] = dl[todayKey()] || []).push({ name: G.player, ...G.results[0] }); store.set('dailyBoard', dl);
    }
    renderPlayerChip();

    const tierB = tierOf(before), tierA = tierOf(p.rating);
    const vs = G.challenge ? (total > G.challenge.total
      ? `<div class="vs win">Défi gagné : ${fmtNum(total)} contre ${fmtNum(G.challenge.total)} pour ${esc(G.challenge.name)}.</div>`
      : total === G.challenge.total ? `<div class="vs lose">Égalité parfaite avec ${esc(G.challenge.name)} : ${fmtNum(total)} points.</div>`
        : `<div class="vs lose">Défi perdu : ${esc(G.challenge.name)} garde l'avantage avec ${fmtNum(G.challenge.total)} points.</div>`) : '';

    const rows = G.results.map((r, i) => `<tr><td>${i + 1}</td><td>${esc(r.start)} → ${esc(r.target)}</td><td class="num">${r.won ? r.clicks + ' clics' : 'abandon'}</td><td class="num">${fmtTime(r.elapsed)}</td><td class="num"><b>${fmtNum(r.score)}</b></td></tr>`).join('');

    openModal(`
      <h2>${G.results.length > 1 ? 'Partie terminée' : (G.results[0].won ? 'Bien joué' : 'Partie terminée')}</h2>
      <p class="sub">${esc(DIFF_LABEL[G.mode] || '')} · ${won}/${G.results.length} cible${G.results.length > 1 ? 's' : ''} atteinte${won > 1 ? 's' : ''}</p>
      <div class="big-score">${fmtNum(total)} <small>/ ${fmtNum(max)}</small></div>
      <div class="score-bar"><i style="width:0"></i></div>
      ${vs}
      <div class="rating-change ${delta >= 0 ? 'up' : 'down'}">
        <span class="tier-badge"><i style="background:${tierA.color}"></i>${tierA.name}</span>
        ${dailyAlready ? 'Défi du jour déjà joué : cote inchangée' : `${before} → ${p.rating} (${delta >= 0 ? '+' : ''}${delta})${tierA.name !== tierB.name ? (p.rating > before ? ' · promotion !' : ' · rétrogradation') : ''}`}
      </div>
      ${G.results.length > 1 ? `<div class="scroll"><table class="rounds-table"><tr><th>#</th><th>Parcours</th><th class="num">Clics</th><th class="num">Temps</th><th class="num">Points</th></tr>${rows}</table></div>` : routeHtml(G.results[0].path, G.results[0].won)}
      <div class="modal-actions">
        <button class="btn btn-accent" id="e-challenge" type="button">Défier un ami</button>
        <button class="btn btn-light" id="e-share" type="button">Copier le résultat</button>
        <button class="btn btn-primary" id="e-again" type="button">Rejouer</button>
      </div>`);
    requestAnimationFrame(() => requestAnimationFrame(() => { const bar = document.querySelector('.score-bar i'); if (bar) bar.style.width = (total / max) * 100 + '%'; }));

    const game = G;
    $('#e-share').addEventListener('click', async () => {
      const lines = game.results.map((r) => `${r.won ? '🟦' : '🟥'} ${r.start} → ${r.target} · ${r.won ? r.clicks + ' clics' : 'abandon'} · ${fmtTime(r.elapsed)} · ${fmtNum(r.score)} pts`);
      const txt = `Ricochet ${game.mode === 'daily' ? 'défi du ' + todayKey() : DIFF_LABEL[game.mode]} : ${fmtNum(total)}/${fmtNum(max)}\n${lines.join('\n')}\n${challengeUrl(game, total)}`;
      toast((await copyText(txt)) ? 'Résultat copié' : 'Copie impossible sur ce navigateur', false);
    });
    $('#e-challenge').addEventListener('click', async () => {
      const url = challengeUrl(game, total);
      const ok = await copyText(url);
      openModal(`
        <h2>Lien de défi</h2>
        <p class="sub">${ok ? 'Le lien est copié. ' : ''}Envoie-le : ton ami jouera le${game.pairs.length > 1 ? 's mêmes parcours' : ' même parcours'} et devra battre ${fmtNum(total)} points.</p>
        <input class="name-input" readonly value="${esc(url)}" id="ch-url">
        <div class="modal-actions"><button class="btn btn-primary" id="ch-ok" type="button">Fermer</button></div>`);
      $('#ch-url').addEventListener('focus', (e) => e.target.select());
      $('#ch-ok').addEventListener('click', () => { closeModal(); showScreen('home'); });
    });
    $('#e-again').addEventListener('click', () => {
      closeModal();
      if (game.mode === 'daily' || game.mode === 'custom' || game.mode === 'challenge') replaySame(game);
      else playQuick();
    });
    modalOnClose = () => showScreen('home');
    G = null; R = null;
  }

  function challengeUrl(game, total) {
    const data = { v: 1, n: game.player, t: total, p: game.pairs.map((p) => [p.start, p.target]), s: game.results.map((r) => r.score) };
    return location.href.split('#')[0] + '#defi=' + b64e(data);
  }

  function replaySame(game) {
    const pairs = game.pairs.map((p) => ({ start: p.start, target: p.target }));
    startGame(game.mode === 'daily' ? 'custom' : game.mode, Promise.resolve(pairs), game.challenge ? { challenge: game.challenge } : {});
  }

  // ---------- Lancement des modes ----------
  const settings = { diff: store.get('diff', 'facile'), rounds: store.get('rounds', 1) };

  async function makePair(diff, r = Math.random) {
    if (diff === 'expert') {
      const [a, b] = await Promise.all([randomArticle(), randomArticle()]);
      return { start: a, target: b };
    }
    if (diff === 'normal') {
      const [a, b] = await Promise.all([randomArticle(), poolArticle(r)]);
      return { start: a, target: b };
    }
    const a = await poolArticle(r);
    const b = await poolArticle(r, [a]);
    return { start: a, target: b };
  }

  function playQuick() {
    requireName(() => {
      const n = Number(settings.rounds) || 1;
      const pairs = (async () => { const out = []; for (let i = 0; i < n; i++) out.push(await makePair(settings.diff)); return out; })();
      startGame(settings.diff, pairs);
    });
  }

  let dailyCache = null;
  async function dailyPair() {
    const key = todayKey();
    if (dailyCache && dailyCache.key === key) return dailyCache.pair;
    const r = rng(hashStr('ricochet-' + key));
    const featured = await featuredOfDay(r);
    const start = featured || pick(POOL, r);
    let target = pick(POOL, r);
    if (norm(target) === norm(start)) target = pick(POOL, r);
    if (norm(target) === norm(start)) target = start === 'Astéroïde' ? 'France' : 'Astéroïde';
    dailyCache = { key, pair: { start, target } };
    return dailyCache.pair;
  }

  async function renderDaily() {
    const box = $('#daily-pair');
    try {
      const p = await dailyPair();
      box.innerHTML = `<span class="chip chip-start">${esc(p.start)}</span><span class="arrow">→</span><span class="chip chip-target">${esc(p.target)}</span>`;
    } catch { box.innerHTML = '<span class="hint">Défi indisponible hors ligne.</span>'; }
    const done = store.get('daily:' + todayKey(), null);
    $('#daily-status').textContent = done ? `Déjà joué aujourd'hui par ${done.name} : ${fmtNum(done.total)} points. Tu peux rejouer, sans effet sur la cote.` : 'Une seule tentative classée par jour.';
  }

  async function playCustom() {
    const s = $('#c-start').value.trim() || $('#c-start').placeholder;
    const t = $('#c-target').value.trim() || $('#c-target').placeholder;
    requireName(() => startGame('custom', Promise.resolve([{ start: s, target: t }])));
  }

  // ---------- Défi reçu par lien ----------
  let incoming = null;
  function readChallenge() {
    const m = location.hash.match(/defi=([A-Za-z0-9_-]+)/);
    if (!m) { incoming = null; $('#challenge-banner').hidden = true; return; }
    try {
      const d = b64d(m[1]);
      if (!d || !Array.isArray(d.p) || !d.p.length) throw new Error();
      incoming = {
        name: String(d.n || 'Un joueur').slice(0, 20),
        total: Number(d.t) || 0,
        pairs: d.p.slice(0, 5).map((x) => ({ start: String(x[0]).slice(0, 200), target: String(x[1]).slice(0, 200) })),
      };
      $('#cb-title').textContent = `${incoming.name} te défie`;
      $('#cb-desc').textContent = `${incoming.pairs.map((p) => p.start + ' → ' + p.target).join(' · ')} — score à battre : ${fmtNum(incoming.total)} points.`;
      $('#challenge-banner').hidden = false;
    } catch { incoming = null; $('#challenge-banner').hidden = true; toast('Lien de défi illisible.', true); }
  }
  $('#cb-play').addEventListener('click', () => {
    if (!incoming) return;
    const ch = incoming;
    requireName(() => startGame('challenge', Promise.resolve(ch.pairs.map((p) => ({ ...p }))), { challenge: { name: ch.name, total: ch.total } }));
  });

  // ---------- Classement ----------
  let boardTab = 'players';
  function renderBoard() {
    const me = getName();
    const p = profile();
    const t = tierOf(p.rating);
    const next = TIERS.find((x) => x.min > p.rating);
    $('#board-profile').innerHTML = me ? `
      <div class="fact"><b class="tier-badge"><i style="background:${t.color}"></i>${t.name}</b><span>${esc(me)}${next ? ` · ${next.min - p.rating} pts avant ${next.name}` : ' · rang maximal'}</span></div>
      <div class="fact"><b>${p.rating}</b><span>cote (record ${p.peak || p.rating})</span></div>
      <div class="fact"><b>${p.games}</b><span>parties · ${p.rounds} manches</span></div>
      <div class="fact"><b>${p.rounds ? fmtNum(p.totalScore / p.rounds) : '–'}</b><span>points par manche</span></div>
      <div class="fact"><b>${fmtNum(p.best || 0)}</b><span>meilleure manche</span></div>` : '';

    const table = $('#board-table');
    const empty = (cols, msg) => `<tr><td class="empty" colspan="${cols}">${msg}</td></tr>`;
    if (boardTab === 'players') {
      const list = Object.values(profiles()).sort((a, b) => b.rating - a.rating);
      table.innerHTML = `<tr><th>#</th><th>Joueur</th><th>Rang</th><th class="num">Cote</th><th class="num">Parties</th><th class="num">Moy./manche</th></tr>` +
        (list.length ? list.map((x, i) => { const tt = tierOf(x.rating); return `<tr class="${x.name === me ? 'me' : ''}"><td class="pos">${i + 1}</td><td>${esc(x.name)}</td><td><span class="tier-badge"><i style="background:${tt.color}"></i>${tt.name}</span></td><td class="num"><b>${x.rating}</b></td><td class="num">${x.games}</td><td class="num">${x.rounds ? fmtNum(x.totalScore / x.rounds) : '–'}</td></tr>`; }).join('') : empty(6, 'Aucun joueur pour l\'instant. Lance une partie !'));
    } else if (boardTab === 'daily') {
      const list = (store.get('dailyBoard', {})[todayKey()] || []).slice().sort((a, b) => b.score - a.score);
      table.innerHTML = `<tr><th>#</th><th>Joueur</th><th class="num">Clics</th><th class="num">Temps</th><th class="num">Points</th></tr>` +
        (list.length ? list.map((x, i) => `<tr class="${x.name === me ? 'me' : ''}"><td class="pos">${i + 1}</td><td>${esc(x.name)}<div class="route">${esc(x.path.join(' → '))}</div></td><td class="num">${x.won ? x.clicks : '–'}</td><td class="num">${fmtTime(x.elapsed)}</td><td class="num"><b>${fmtNum(x.score)}</b></td></tr>`).join('') : empty(5, 'Personne n\'a encore joué le défi du jour sur cet appareil.'));
    } else if (boardTab === 'best') {
      const list = [];
      for (const g of store.get('history', [])) for (const r of g.rounds) if (r.won) list.push({ name: g.name, mode: g.mode, ...r });
      list.sort((a, b) => b.score - a.score);
      table.innerHTML = `<tr><th>#</th><th>Joueur</th><th>Parcours</th><th class="num">Clics</th><th class="num">Temps</th><th class="num">Points</th></tr>` +
        (list.length ? list.slice(0, 50).map((x, i) => `<tr class="${x.name === me ? 'me' : ''}"><td class="pos">${i + 1}</td><td>${esc(x.name)}</td><td>${esc(x.start)} → ${esc(x.target)}<div class="route">${esc(DIFF_LABEL[x.mode] || '')}</div></td><td class="num">${x.clicks}</td><td class="num">${fmtTime(x.elapsed)}</td><td class="num"><b>${fmtNum(x.score)}</b></td></tr>`).join('') : empty(6, 'Aucune manche gagnée pour l\'instant.'));
    } else {
      const list = store.get('history', []).filter((g) => g.name === me);
      table.innerHTML = `<tr><th>Date</th><th>Mode</th><th>Parcours</th><th class="num">Points</th></tr>` +
        (list.length ? list.slice(0, 50).map((g) => `<tr><td>${new Date(g.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}</td><td>${esc(DIFF_LABEL[g.mode] || g.mode)}</td><td>${g.rounds.map((r) => `${esc(r.start)} → ${esc(r.target)}${r.won ? '' : ' (abandon)'}`).join('<br>')}</td><td class="num"><b>${fmtNum(g.total)}</b> / ${fmtNum(g.max)}</td></tr>`).join('') : empty(4, 'Tu n\'as pas encore joué.'));
    }
  }
  segment('#seg-board', (v) => { boardTab = v; renderBoard(); }, boardTab);

  // ---------- Écrans, modale, contrôles ----------
  function showScreen(id) {
    if (id !== 'game' && R && !R.done) { pauseClock(); }
    for (const s of document.querySelectorAll('.screen')) s.hidden = s.id !== id;
    document.querySelectorAll('[data-nav]').forEach((b) => b.setAttribute('aria-current', String(b.dataset.nav === id)));
    if (id === 'board') renderBoard();
    if (id === 'home') { renderDaily(); renderMultiCard(); }
    if (id === 'lobby') renderLobby();
    window.scrollTo({ top: 0 });
  }

  let modalOnClose = null;
  function openModal(html) {
    $('#modal-box').innerHTML = html;
    $('#modal').hidden = false;
  }
  function closeModal() {
    $('#modal').hidden = true;
    const f = modalOnClose; modalOnClose = null;
    if (f) f();
  }
  $('#modal').addEventListener('click', (e) => {
    if (e.target.id === 'modal' && !(R && R.done && G)) {
      // clic en dehors : on ferme sauf pendant le résultat d'une manche
      if (!document.querySelector('#r-next, #modal-box [data-keep]')) closeModal();
    }
  });
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#modal').hidden && !document.querySelector('#r-next, #modal-box [data-keep]')) closeModal(); });

  function segment(sel, onChange, initial) {
    const root = $(sel);
    const set = (v) => root.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === String(v))));
    set(initial);
    root.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; set(b.dataset.v); onChange(b.dataset.v); });
  }

  function leaveGameGuard(fn) {
    if (R && !R.done && !$('#game').hidden) {
      openModal(`<h2>Quitter la partie ?</h2><p class="sub">La manche en cours sera comptée comme abandonnée.</p>
        <div class="modal-actions"><button class="btn btn-accent" id="lg-yes" type="button">Quitter</button><button class="btn btn-light" id="lg-no" type="button">Rester</button></div>`);
      $('#lg-yes').addEventListener('click', () => {
        if (G.multi) { closeModal(); recordMulti(finishRound(false)); G = null; R = null; clearInterval(tick); fn(); return; }
        closeModal(); finishRound(false); G.idx = G.pairs.length; endGameSilently(); fn(); });
      $('#lg-no').addEventListener('click', closeModal);
    } else fn();
  }
  function endGameSilently() {
    // enregistre la partie interrompue sans afficher le bilan
    const keep = modalOnClose;
    endGame();
    $('#modal').hidden = true;
    modalOnClose = keep;
  }

  document.querySelectorAll('[data-nav]').forEach((b) => b.addEventListener('click', () => leaveGameGuard(() => showScreen(b.dataset.nav))));
  $('#go-home').addEventListener('click', () => leaveGameGuard(() => showScreen('home')));
  $('#player-chip').addEventListener('click', () => { if (R && !R.done) return toast('Termine la partie avant de changer de pseudo.'); askName(() => { if (!$('#board').hidden) renderBoard(); }); });

  segment('#seg-diff', (v) => { settings.diff = v; store.set('diff', v); $('#diff-hint').textContent = DIFF_HINT[v]; }, settings.diff);
  $('#diff-hint').textContent = DIFF_HINT[settings.diff] || DIFF_HINT.facile;
  segment('#seg-rounds', (v) => { settings.rounds = Number(v); store.set('rounds', Number(v)); }, settings.rounds);

  $('#play-quick').addEventListener('click', playQuick);
  $('#play-daily').addEventListener('click', () => requireName(() => startGame('daily', dailyPair().then((p) => [{ ...p }]))));
  $('#play-custom').addEventListener('click', playCustom);
  document.querySelectorAll('[data-rand]').forEach((b) => b.addEventListener('click', async () => {
    const input = document.getElementById(b.dataset.rand);
    b.disabled = true;
    try { input.value = Math.random() < 0.5 ? await poolArticle() : await randomArticle(); }
    catch { toast('Wikipédia ne répond pas.', true); }
    b.disabled = false;
  }));

  window.addEventListener('beforeunload', (e) => { if (R && !R.done) { e.preventDefault(); e.returnValue = ''; } });
  window.addEventListener('hashchange', () => { readChallenge(); readRoomHash(); });

  // ---------- Multijoueur : salons via la base Supabase ----------
  // Un canal par salon. L'hôte détient l'état et le diffuse ; chaque joueur envoie sa progression.
  // Chacun signale sa présence toutes les 5 s ; un joueur qui recharge la page retrouve sa place.
  const SUPABASE_URL = 'https://dyrmbcckbwqzycmqgwuf.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_MocVokSgC4FXklYDqzKXWA_1RdV79XT'; // clé publique, faite pour être dans le site
  const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const MAX_PLAYERS = 8;
  const OFFLINE_DROP_MS = 90000; // un joueur absent plus longtemps quitte le salon
  const HOST_GONE_MS = 25000; // sans hôte pendant ce délai, le salon est fermé
  const MP = { channel: null, role: null, code: '', myId: '', joined: false, players: [], settings: { diff: 'facile', rounds: 3 }, phase: 'lobby', round: 0, nRounds: 3, pair: null, state: null, lastRes: null, starting: false, timers: [], hostLastSeen: 0, lostToast: false };

  const newCode = () => Array.from({ length: 4 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');
  const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  const inRoom = () => !!(MP.channel && MP.joined);
  const sess = {
    get(k) { try { return JSON.parse(sessionStorage.getItem('ricochet:' + k) || 'null'); } catch { return null; } },
    set(k, v) { try { sessionStorage.setItem('ricochet:' + k, JSON.stringify(v)); } catch { /* indisponible */ } },
    del(k) { try { sessionStorage.removeItem('ricochet:' + k); } catch { /* indisponible */ } },
  };
  function mpStatus(msg) { const el = $('#mp-status'); if (el) el.textContent = msg; }
  function later(fn, ms) { const id = setTimeout(fn, ms); MP.timers.push(id); return id; }
  function every(fn, ms) { const id = setInterval(fn, ms); MP.timers.push(id); return id; }

  // Transport : une table de messages dans la base Supabase, lue toutes les secondes.
  // Uniquement des requêtes web classiques : ça passe partout (pas de WebSocket).
  const MSG_URL = SUPABASE_URL + '/rest/v1/ricochet_messages';
  const POLL_MS = 900;
  const PING_MS = 5000;
  const PRESENCE_MS = 16000;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  async function sbFetch(query, opts = {}) {
    const ctl = new AbortController();
    const to = setTimeout(() => ctl.abort(), 10000);
    try {
      const r = await fetch(MSG_URL + query, {
        ...opts, signal: ctl.signal,
        headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json', ...(opts.method === 'POST' ? { Prefer: 'return=minimal' } : {}) },
      });
      if (!r.ok) {
        const txt = await r.text().catch(() => '');
        const err = new Error('HTTP ' + r.status); err.status = r.status; err.body = txt; throw err;
      }
      return opts.method === 'POST' ? null : r.json();
    } finally { clearTimeout(to); }
  }

  function loadSupabase() { return Promise.resolve(); }

  function presenceList() {
    const ch = MP.channel; const out = [];
    if (!ch) return out;
    const now = Date.now();
    for (const [id, s] of ch.seen) if (id === MP.myId || now - s.at < PRESENCE_MS) out.push({ id, host: s.host });
    return out;
  }

  // Ouvre le "canal" du salon ; onReady est appelé une fois la lecture en place.
  async function openChannel(code, onReady) {
    const ch = { code, lastId: 0, seen: new Map(), alive: true, fails: 0, queue: Promise.resolve() };
    MP.channel = ch;
    ch.seen.set(MP.myId, { at: Date.now(), host: MP.role === 'host' });
    try {
      const since = new Date(Date.now() - PRESENCE_MS).toISOString();
      const [last, recent] = await Promise.all([
        sbFetch(`?code=eq.${code}&select=id&order=id.desc&limit=1`),
        sbFetch(`?code=eq.${code}&created_at=gt.${encodeURIComponent(since)}&select=sender,payload&order=id.desc&limit=100`),
      ]);
      if (MP.channel !== ch) return;
      ch.lastId = (last[0] && last[0].id) || 0;
      for (const r of recent) if (r.sender !== MP.myId && !ch.seen.has(r.sender)) ch.seen.set(r.sender, { at: Date.now(), host: !!(r.payload && r.payload.h) });
    } catch (e) {
      if (MP.channel !== ch) return;
      toast(e.status === 404 || /ricochet_messages/.test(e.body || '')
        ? 'Le multijoueur n\'est pas encore installé dans Supabase (table manquante).'
        : 'Le serveur multijoueur ne répond pas. Réessaie dans un instant.', true);
      leaveRoom(); showScreen('home');
      return;
    }
    poll(ch);
    every(() => { if (MP.channel === ch) broadcastMsg({ t: 'ping' }); }, PING_MS);
    broadcastMsg({ t: 'ping' });
    onReady();
  }

  async function poll(ch) {
    while (ch.alive && MP.channel === ch) {
      try {
        const rows = await sbFetch(`?code=eq.${ch.code}&id=gt.${ch.lastId}&select=id,sender,payload&order=id.asc&limit=200`);
        if (!ch.alive || MP.channel !== ch) return;
        if (ch.fails >= 3) toast('Reconnecté au salon.');
        ch.fails = 0;
        for (const r of rows) {
          ch.lastId = Math.max(ch.lastId, r.id);
          const d = r.payload || {};
          ch.seen.set(r.sender, { at: Date.now(), host: !!d.h });
          if (r.sender === MP.myId || d.t === 'ping') continue; // nos propres messages sont déjà traités
          route({ ...d, from: r.sender });
        }
        onPresence();
      } catch {
        ch.fails++;
        if (ch.fails === 3) toast('Connexion perdue, reconnexion…', true);
      }
      await sleep(ch.fails ? Math.min(5000, POLL_MS * (1 + ch.fails)) : POLL_MS);
    }
  }

  function broadcastMsg(msg) {
    const ch = MP.channel;
    if (!ch) return;
    const payload = { ...msg, h: MP.role === 'host' };
    // Traité tout de suite chez soi (comme un écho), puis envoyé aux autres dans l'ordre.
    if (msg.t !== 'ping') setTimeout(() => { if (MP.channel === ch) route({ ...payload, from: MP.myId }); }, 0);
    ch.queue = ch.queue.then(async () => {
      for (let i = 0; i < 3; i++) {
        try { await sbFetch('', { method: 'POST', body: JSON.stringify({ code: ch.code, sender: MP.myId, payload }) }); return; }
        catch { await sleep(600 * (i + 1)); }
      }
    });
    return ch.queue;
  }

  // Aiguillage des messages reçus
  function route(d) {
    if (!d || typeof d !== 'object') return;
    if (d.t === 'hello' || d.t === 'prog') { if (MP.role === 'host') hostHandle(String(d.from || ''), d); return; }
    if (d.to && d.to !== MP.myId) return;
    if (d.t === 'path') { onPath(d); return; }
    if (MP.role === 'host' && d.from !== MP.myId) {
      if (d.t === 'state') toast('Un autre hôte utilise ce code de salon.', true);
      return; // l'hôte ne suit que ses propres messages
    }
    onMsg(d);
  }

  function onPresence() {
    const list = presenceList();
    if (MP.role === 'host') {
      const online = new Set(list.map((p) => p.id));
      let changed = false;
      for (const p of MP.players) {
        if (p.id === MP.myId) continue;
        const off = !online.has(p.id);
        if (off && !p.offline) { p.offline = Date.now(); changed = true; }
        if (!off && p.offline) { p.offline = 0; changed = true; }
      }
      if (changed) { checkRoundEnd(); pushState(); }
    } else if (list.some((p) => p.host)) {
      MP.hostLastSeen = Date.now();
    }
  }

  async function createRoom() {
    try { await loadSupabase(); } catch (e) { toast(e.message, true); return; }
    leaveRoom();
    mpStatus('Création du salon…');
    const code = newCode();
    MP.role = 'host'; MP.code = code; MP.myId = newId();
    MP.phase = 'lobby'; MP.round = 0; MP.pair = null;
    MP.players = [{ id: MP.myId, name: getName(), host: true, total: 0, prog: null }];
    openChannel(code, () => {
      // Laisse la présence se synchroniser : si le code est déjà occupé, on en tire un autre.
      later(() => {
        if (MP.code !== code) return;
        if (presenceList().some((p) => p.id !== MP.myId)) { leaveRoom(); createRoom(); return; }
        startHosting();
      }, 900);
    });
  }

  function startHosting() {
    MP.joined = true;
    sess.set('mp:' + MP.code, { id: MP.myId, host: true });
    rememberRoomInUrl();
    every(() => { if (MP.role === 'host') { pushState(); purgeOffline(); } }, 8000);
    pushState();
    renderMultiCard();
    showScreen('lobby');
  }

  async function joinRoom(raw) {
    const code = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
    if (code.length !== 4) { toast('Le code du salon fait 4 caractères.', true); return; }
    try { await loadSupabase(); } catch (e) { toast(e.message, true); return; }
    const keptRecap = sess.get('mprecap:' + code);
    const keptId = sess.get('mp:' + code);
    const keptHost = sess.get('mphost:' + code);
    leaveRoom();
    if (keptId) sess.set('mp:' + code, keptId);
    if (keptHost) sess.set('mphost:' + code, keptHost);
    if (keptRecap) sess.set('mprecap:' + code, keptRecap);
    const saved = sess.get('mp:' + code);
    const savedHost = saved && saved.host && sess.get('mphost:' + code);
    MP.code = code;
    MP.myId = (saved && saved.id) || newId();
    MP.recap = sess.get('mprecap:' + code) || null;
    if (savedHost) {
      // L'hôte a rechargé sa page : il reprend son salon là où il en était.
      Object.assign(MP, { role: 'host', players: savedHost.players, settings: savedHost.settings, phase: savedHost.phase, round: savedHost.round, nRounds: savedHost.nRounds, pair: savedHost.pair });
      MP.players.forEach((p) => { if (p.id !== MP.myId) p.offline = p.offline || Date.now(); });
      mpStatus('Reprise du salon ' + code + '…');
      openChannel(code, () => startHosting());
      return;
    }
    MP.role = 'guest';
    mpStatus('Connexion au salon ' + code + '…');
    openChannel(code, () => {
      sendHello();
      const t0 = Date.now();
      const iv = every(() => {
        if (MP.joined || MP.code !== code) { clearInterval(iv); return; }
        if (Date.now() - t0 > 12000) {
          clearInterval(iv);
          toast(presenceList().some((p) => p.host) ? 'L\'hôte ne répond pas. Réessaie.' : 'Salon introuvable : vérifie le code.', true);
          leaveRoom(); mpStatus('Salon introuvable.');
          return;
        }
        sendHello();
      }, 2000);
    });
  }

  function sendHello() { broadcastMsg({ t: 'hello', name: getName() }); }

  function leaveRoom() {
    const ch = MP.channel; const code = MP.code; const wasHost = MP.role === 'host' && MP.joined;
    if (wasHost && ch) broadcastMsg({ t: 'closed' });
    MP.timers.forEach((id) => { clearTimeout(id); clearInterval(id); });
    Object.assign(MP, { channel: null, role: null, code: '', myId: '', joined: false, players: [], phase: 'lobby', state: null, recap: null, recapSent: false, timers: [], lastRes: null, starting: false, hostLastSeen: 0, lostToast: false });
    if (code) { sess.del('mp:' + code); sess.del('mphost:' + code); sess.del('mprecap:' + code); }
    if (/salon=/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search);
    if (ch) ch.alive = false;
    renderMultiCard();
  }

  function rememberRoomInUrl() {
    // Un rechargement de la page ramène dans le salon.
    history.replaceState(null, '', location.pathname + location.search + '#salon=' + MP.code);
  }

  // --- côté hôte ---
  function snapshot() {
    return {
      t: 'state', code: MP.code, phase: MP.phase, round: MP.round, nRounds: MP.nRounds, settings: { diff: MP.settings.diff, rounds: MP.settings.rounds, mode: MP.settings.mode || 'random' }, pair: MP.pair,
      players: MP.players.map(({ id, name, host, total, prog, offline }) => ({ id, name, host, total, prog, offline: !!offline })),
    };
  }
  function pushState() {
    if (MP.role !== 'host') return;
    const s = snapshot();
    sess.set('mphost:' + MP.code, { players: MP.players, settings: MP.settings, phase: MP.phase, round: MP.round, nRounds: MP.nRounds, pair: MP.pair });
    broadcastMsg(s);
  }
  function checkRoundEnd() {
    if (MP.phase === 'playing' && MP.players.every((p) => p.offline || (p.prog && p.prog.done))) MP.phase = 'roundEnd';
  }
  function purgeOffline() {
    const before = MP.players.length;
    MP.players = MP.players.filter((p) => p.id === MP.myId || !p.offline || Date.now() - p.offline < OFFLINE_DROP_MS);
    if (MP.players.length !== before) { checkRoundEnd(); pushState(); }
  }

  function hostHandle(id, d) {
    if (MP.role !== 'host' || !id) return;
    let p = MP.players.find((x) => x.id === id);
    if (d.t === 'hello') {
      if (p) { // retour d'un joueur (rechargement, coupure)
        p.offline = 0;
        broadcastMsg({ t: 'welcome', to: id }); pushState();
        return;
      }
      if (MP.players.length >= MAX_PLAYERS) { broadcastMsg({ t: 'full', to: id }); return; }
      const base = String(d.name || 'Joueur').trim().slice(0, 20) || 'Joueur';
      const taken = new Set(MP.players.map((x) => x.name));
      let name = base; let k = 2;
      while (taken.has(name)) name = base.slice(0, 17) + ' ' + k++;
      // Un joueur qui arrive en pleine manche attend la suivante.
      const late = MP.phase === 'playing' ? { done: true, won: false, score: 0, clicks: 0, elapsed: 0, late: true } : null;
      MP.players.push({ id, name, host: false, total: 0, prog: late, offline: 0 });
      broadcastMsg({ t: 'welcome', to: id });
      pushState();
      return;
    }
    if (!p) return;
    if (d.t === 'prog' && MP.phase === 'playing' && Number(d.round) === MP.round) {
      if (p.prog && p.prog.done) return; // manche déjà terminée pour lui
      const won = !!d.won && !!d.done;
      const elapsedMs = Math.max(0, Math.round(Number(d.elapsed) || 0));
      const rank = won ? MP.players.filter((x) => x.prog && x.prog.won).length + 1 : 0;
      const score = won ? multiScore(rank, MP.roundPlayers || MP.players.length, elapsedMs, Math.max(0, Number(d.cheats) || 0), Math.max(0, Number(d.clicks) || 0)) : 0;
      p.prog = { clicks: Math.max(0, Math.round(Number(d.clicks) || 0)), elapsed: elapsedMs, done: !!d.done, won, score, rank };
      if (p.prog.done) p.total += p.prog.score;
      checkRoundEnd();
      pushState();
    }
  }

  async function hostStart(next) {
    if (MP.role !== 'host' || MP.starting) return;
    MP.starting = true;
    renderLobby(); renderMultiRoundModal();
    const round = next ? MP.round + 1 : 0;
    const custom = MP.settings.mode === 'custom' && !next;
    let pair = null;
    if (custom) {
      const a = (MP.settings.start || '').trim(); const b = (MP.settings.target || '').trim();
      try {
        if (!a || !b) throw new Error('Choisis un article de départ et un article d\'arrivée.');
        const [s, t] = await Promise.all([summary(a), summary(b)]);
        if (norm(s.title) === norm(t.title)) throw new Error('Le départ et l\'arrivée sont le même article.');
        pair = { start: s.title, target: t.title };
      } catch (e) {
        MP.starting = false; toast(e.message || 'Article introuvable.', true); renderLobby(); return;
      }
    }
    for (let i = 0; i < 3 && !pair; i++) {
      try {
        const p = await makePair(MP.settings.diff);
        const [s, t] = await Promise.all([summary(p.start), summary(p.target)]);
        if (norm(s.title) !== norm(t.title)) pair = { start: s.title, target: t.title };
      } catch { /* nouvel essai */ }
    }
    MP.starting = false;
    if (!pair || MP.role !== 'host') { toast('Wikipédia ne répond pas, réessaie.', true); renderLobby(); renderMultiRoundModal(); return; }
    if (!next) { MP.nRounds = custom ? 1 : Number(MP.settings.rounds) || 3; MP.players.forEach((p) => { p.total = 0; }); }
    MP.roundPlayers = MP.players.length;
    MP.round = round; MP.pair = pair; MP.phase = 'playing';
    MP.players.forEach((p) => { p.prog = null; });
    broadcastMsg({ t: 'start', pair, round, nRounds: MP.nRounds });
    pushState();
  }

  function hostFinish() {
    if (MP.role !== 'host') return;
    MP.phase = 'final';
    pushState();
  }

  // --- côté joueur (l'hôte reçoit aussi ses propres messages) ---
  function onMsg(d) {
    if (!MP.channel) return;
    if (d.t === 'welcome') {
      if (MP.joined) return;
      MP.joined = true;
      sess.set('mp:' + MP.code, { id: MP.myId, host: false });
      rememberRoomInUrl();
      MP.hostLastSeen = Date.now();
      every(() => { // l'hôte a disparu ?
        if (MP.role !== 'guest' || !MP.joined) return;
        if (presenceList().some((p) => p.host)) MP.hostLastSeen = Date.now();
        else if (Date.now() - MP.hostLastSeen > HOST_GONE_MS) closedByHost('L\'hôte a quitté le salon.');
      }, 5000);
      renderMultiCard(); showScreen('lobby');
      return;
    }
    if (d.t === 'full') { toast('Ce salon est complet (8 joueurs).', true); leaveRoom(); return; }
    if (d.t === 'closed') { if (MP.role === 'guest') closedByHost('Le salon a été fermé par l\'hôte.'); return; }
    if (!MP.joined) return;
    if (d.t === 'state') {
      if (!Array.isArray(d.players)) return;
      MP.state = d;
      recapFromState(d);
      if (d.phase === 'final' && !MP.recapSent) { MP.recapSent = true; resendPaths(); }
      if (d.phase !== 'final') MP.recapSent = false;
      if (MP.role !== 'host') { MP.phase = d.phase; MP.round = d.round; MP.nRounds = d.nRounds; MP.settings = d.settings || MP.settings; }
      if (d.phase === 'final' && G && G.multi) {
        if (R && !R.done) recordMulti(finishRound(false));
        $('#modal').hidden = true; G = null; R = null; clearInterval(tick); showScreen('lobby');
      }
      // Rejoint pendant une manche (rechargement) : on reprend la manche en cours.
      if (d.phase === 'playing' && d.pair && !G && $('#modal').hidden) {
        const me = d.players.find((p) => p.id === MP.myId);
        if (me && !(me.prog && me.prog.done) && !$('#lobby').hidden) beginMultiRound({ pair: d.pair, round: d.round, nRounds: d.nRounds });
      }
      renderLobby(); renderRace(); renderMultiRoundModal(); renderMultiCard();
      return;
    }
    if (d.t === 'start' && d.pair) beginMultiRound(d);
  }

  function closedByHost(msg) {
    toast(msg, true);
    const inGame = G && G.multi;
    leaveRoom();
    if (!$('#lobby').hidden || inGame) { G = null; R = null; clearInterval(tick); $('#modal').hidden = true; showScreen('home'); }
  }

  function beginMultiRound(d) {
    const pair = { start: String(d.pair.start).slice(0, 200), target: String(d.pair.target).slice(0, 200) };
    if (!Number(d.round) || !MP.recap) recapReset();
    recapRound(Number(d.round) || 0, pair); saveRecap();
    // Manche précédente pas finie : comptée comme abandonnée.
    if (G && G.multi && R && !R.done) recordMulti(finishRound(false));
    G = null; R = null; clearInterval(tick);
    modalOnClose = null;
    const round = Number(d.round) || 0; const nRounds = Number(d.nRounds) || 1;
    openModal(`<div class="countdown" data-keep>
      <p class="sub">Manche ${round + 1}/${nRounds} · tout le monde part en même temps</p>
      <div class="cd-num" id="cd-num">3</div>
      <div class="route-line"><span class="stop first">${esc(pair.start)}</span><span class="arrow">→</span><span class="stop last">${esc(pair.target)}</span></div>
    </div>`);
    showScreen('game');
    $('#article').innerHTML = '';
    let k = 3;
    const iv = setInterval(() => {
      k--;
      const el = $('#cd-num');
      if (k > 0 && el) { el.textContent = k; return; }
      clearInterval(iv);
      $('#modal').hidden = true;
      if (!inRoom()) return;
      startGame('multi', Promise.resolve([pair]), { multi: true, mround: round, mrounds: nRounds });
    }, 1000);
  }

  function mpProgress() {
    if (!G || !G.multi || !R || !inRoom()) return;
    const msg = { t: 'prog', round: G.mround, clicks: R.clicks, elapsed: Math.round(elapsed()), done: R.done, won: R.won, cheats: R.cheats };
    if (MP.role === 'host') hostHandle(MP.myId, msg);
    else broadcastMsg(msg);
  }

  function recordMulti(res) {
    if (!res) return;
    const p = profile(G ? G.player : getName());
    const delta = ratingDelta(res.score, res.won);
    p.rating = Math.max(0, p.rating + delta);
    p.peak = Math.max(p.peak || 1000, p.rating);
    p.games++; p.rounds++; p.wins += res.won ? 1 : 0; p.totalScore += res.score;
    p.best = Math.max(p.best || 0, res.score);
    saveProfile(p);
    const hist = store.get('history', []);
    hist.unshift({ name: p.name, mode: 'multi', date: Date.now(), day: todayKey(), total: res.score, max: MAX_ROUND, rounds: [res] });
    store.set('history', hist.slice(0, 300));
    renderPlayerChip();
  }

  // --- affichage ---
  function sortedPlayers(st) {
    return st.players.slice().sort((a, b) => b.total - a.total);
  }
  function statusOf(p) {
    if (p.offline && !(p.prog && p.prog.done)) return { cls: 'lost', txt: 'déconnecté' };
    if (!p.prog) return { cls: '', txt: 'en course' };
    if (p.prog.late) return { cls: 'lost', txt: 'arrivé en cours' };
    if (!p.prog.done) return { cls: '', txt: p.prog.clicks + ' clic' + (p.prog.clicks > 1 ? 's' : '') };
    if (!p.prog.won) return { cls: 'lost', txt: 'abandon' };
    return { cls: 'won', txt: (p.prog.rank ? (p.prog.rank === 1 ? '1er' : p.prog.rank + 'e') + ' · ' : '') + fmtNum(p.prog.score) + ' pts' };
  }

  // --- récap des chemins ---
  // Chaque joueur envoie son chemin à la fin de chaque manche, puis les renvoie tous à la fin de la partie
  // (au cas où un message se serait perdu). Le récap est gardé dans l'onglet, même après un rechargement.
  const ordinal = (n) => (n === 1 ? '1er' : n + 'e');
  function recapReset() { MP.recap = { rounds: {}, names: {}, totals: {} }; MP.recapSent = false; saveRecap(); }
  function recapRound(r, pair) {
    if (!MP.recap) recapReset();
    const k = String(r);
    if (!MP.recap.rounds[k]) MP.recap.rounds[k] = { start: '', target: '', byId: {}, res: {} };
    const x = MP.recap.rounds[k];
    if (pair && pair.start) { x.start = String(pair.start).slice(0, 200); x.target = String(pair.target).slice(0, 200); }
    return x;
  }
  function saveRecap() { if (MP.code && MP.recap) sess.set('mprecap:' + MP.code, MP.recap); }
  const cleanPath = (arr) => arr.slice(0, 40).map((x) => String(x).slice(0, 80));
  function sharePath(res) {
    if (!inRoom()) return;
    broadcastMsg({ t: 'path', round: G.mround, start: res.start, target: res.target, path: cleanPath(res.path), won: res.won, clicks: res.clicks, elapsed: res.elapsed });
  }
  function resendPaths() {
    if (!MP.recap) return;
    for (const k of Object.keys(MP.recap.rounds)) {
      const x = MP.recap.rounds[k]; const info = x.byId[MP.myId];
      if (info) broadcastMsg({ t: 'path', round: Number(k), start: x.start, target: x.target, ...info });
    }
  }
  function onPath(d) {
    if (!Array.isArray(d.path) || !d.from || !Number.isFinite(Number(d.round))) return;
    const x = recapRound(Number(d.round), d.start ? { start: d.start, target: d.target } : null);
    x.byId[String(d.from)] = { path: cleanPath(d.path), won: !!d.won, clicks: Math.max(0, Number(d.clicks) || 0), elapsed: Math.max(0, Number(d.elapsed) || 0) };
    saveRecap();
    renderMultiRoundModal();
    renderLobby();
  }
  function recapFromState(d) {
    if (!MP.recap) recapReset();
    for (const p of d.players) { MP.recap.names[p.id] = String(p.name).slice(0, 20); MP.recap.totals[p.id] = Number(p.total) || 0; }
    if ((d.phase === 'playing' || d.phase === 'roundEnd') && d.pair) {
      const x = recapRound(d.round, d.pair);
      for (const p of d.players) if (p.prog && p.prog.done && !p.prog.late) x.res[p.id] = { rank: p.prog.rank || 0, score: p.prog.score || 0, won: !!p.prog.won };
    }
    saveRecap();
  }
  function pathItem(name, info, res, isMe) {
    const who = `<b>${esc(name)}</b>${isMe ? ' (toi)' : ''}`;
    const metaParts = [];
    if (res) metaParts.push(res.won ? `${res.rank ? ordinal(res.rank) + ' · ' : ''}${fmtNum(res.score)} pts` : 'abandon');
    if (info && info.won) metaParts.push(`${info.clicks} clic${info.clicks > 1 ? 's' : ''} · ${fmtTime(info.elapsed)}`);
    if (info && !info.won && !res) metaParts.push('abandon');
    const meta = metaParts.length ? ` · <span class="muted">${esc(metaParts.join(' · '))}</span>` : '';
    return `<div class="path-item"><div class="path-who">${who}${meta}</div>${info ? routeHtml(info.path, info.won) : '<p class="hint" style="margin:0">Chemin pas encore reçu.</p>'}</div>`;
  }
  // Chemins de la manche en cours (tableau de fin de manche)
  function pathsHtml(st) {
    if (!st || !MP.recap) return '';
    const x = MP.recap.rounds[String(st.round)];
    if (!x) return '';
    const order = st.players.slice().sort((a, b) => ((a.prog && a.prog.rank) || 99) - ((b.prog && b.prog.rank) || 99));
    const items = order.map((p) => {
      const info = x.byId[p.id];
      if (!info && !(p.prog && p.prog.done)) return `<div class="path-item"><div class="path-who"><b>${esc(p.name)}</b> · <span class="muted">en course…</span></div></div>`;
      return pathItem(p.name, info, x.res[p.id], p.id === MP.myId);
    }).join('');
    return items ? `<div class="paths"><h3>Les chemins</h3>${items}</div>` : '';
  }
  // Récap complet d'un joueur, manche par manche
  function showRecap(pid) {
    if (!MP.recap) return;
    const ids = Object.keys(MP.recap.names);
    const name = MP.recap.names[pid] || 'Joueur';
    const rounds = Object.keys(MP.recap.rounds).map(Number).sort((a, b) => a - b);
    const tabs = ids.map((id) => `<button type="button" class="chip-btn" data-recap="${esc(id)}" aria-pressed="${id === pid}">${esc(MP.recap.names[id])}</button>`).join('');
    const body = rounds.map((r) => {
      const x = MP.recap.rounds[String(r)];
      return `<div class="recap-round"><h3>Manche ${r + 1}${x.start ? ` · ${esc(x.start)} → ${esc(x.target)}` : ''}</h3>${pathItem(name, x.byId[pid], x.res[pid], pid === MP.myId)}</div>`;
    }).join('') || '<p class="hint">Aucune manche jouée.</p>';
    openModal(`<h2>Récap de ${esc(name)}</h2>
      <p class="sub">${fmtNum(MP.recap.totals[pid] || 0)} points · ${rounds.length} manche${rounds.length > 1 ? 's' : ''}</p>
      ${ids.length > 1 ? `<div class="recap-tabs">${tabs}</div>` : ''}
      ${body}
      <div class="modal-actions"><button class="btn btn-primary" id="recap-close" type="button">Fermer</button></div>`);
    $('#modal-box').querySelectorAll('[data-recap]').forEach((b) => b.addEventListener('click', () => showRecap(b.dataset.recap)));
    $('#recap-close').addEventListener('click', closeModal);
  }
  $('#lb-players').addEventListener('click', (e) => { const b = e.target.closest('[data-recap]'); if (b) showRecap(b.dataset.recap); });
  $('#lb-paths').addEventListener('click', (e) => { const b = e.target.closest('[data-recap]'); if (b) showRecap(b.dataset.recap); });

  function renderRace() {
    const box = $('#race');
    const st = MP.state;
    if (!box) return;
    if (!G || !G.multi || !st || st.phase === 'lobby' || st.phase === 'final') { box.hidden = true; return; }
    box.hidden = false;
    box.innerHTML = st.players.map((p) => {
      const s = statusOf(p);
      const running = !p.offline && (!p.prog || !p.prog.done);
      return `<span class="race-chip ${s.cls}${p.id === MP.myId ? ' me' : ''}">${running ? '<i class="pulse"></i>' : ''}${esc(p.name)} · ${esc(s.txt)}</span>`;
    }).join('');
  }

  function showMultiRound(res) {
    MP.lastRes = res;
    openModal('<div id="mp-round" data-keep></div>');
    renderMultiRoundModal();
  }

  function renderMultiRoundModal() {
    const box = $('#mp-round');
    const st = MP.state;
    if (!box || $('#modal').hidden || !st || !MP.lastRes) return;
    const res = MP.lastRes;
    const meP = st.players.find((p) => p.id === MP.myId);
    const myRound = meP && meP.prog;
    const roundPlayers = st.players.slice().sort((a, b) => {
      const sa = a.prog && a.prog.done ? a.prog.score : -1; const sb = b.prog && b.prog.done ? b.prog.score : -1;
      return sb - sa;
    });
    const waiting = st.players.filter((p) => !p.offline && (!p.prog || !p.prog.done)).length;
    const last = st.round >= st.nRounds - 1;
    const isHost = MP.role === 'host';
    const rows = roundPlayers.map((p, i) => {
      const s = statusOf(p);
      return `<tr class="${p.id === MP.myId ? 'me' : ''}"><td>${i + 1}</td><td>${esc(p.name)}</td><td class="num">${esc(s.txt)}</td><td class="num"><b>${fmtNum(p.total)}</b></td></tr>`;
    }).join('');
    let actions;
    if (isHost) {
      const label = MP.starting ? 'Tirage en cours…' : last ? 'Voir le classement final' : 'Manche suivante';
      actions = `<button class="btn btn-primary" id="mp-next" type="button" ${MP.starting ? 'disabled' : ''}>${label}${waiting && !MP.starting ? ` (${waiting} encore en course)` : ''}</button>`;
    } else {
      actions = `<p class="hint">${waiting ? `En attente de ${waiting} joueur${waiting > 1 ? 's' : ''}. ` : ''}L'hôte lance la suite.</p>`;
    }
    box.innerHTML = `
      <h2>${res.won ? 'Cible atteinte !' : 'Manche abandonnée'}</h2>
      <p class="sub">Manche ${st.round + 1}/${st.nRounds} · ${esc(res.start)} → ${esc(res.target)}</p>
      <div class="big-score">${myRound && myRound.done ? fmtNum(myRound.score) : '…'} <small>/ ${fmtNum(MAX_ROUND)}</small></div>
      ${myRound && myRound.won && myRound.rank ? `<p class="sub">${myRound.rank === 1 ? 'Premier arrivé !' : `Arrivé ${myRound.rank}e`} · ${fmtTime(myRound.elapsed)}</p>` : ''}
      ${routeHtml(res.path, res.won)}
      <h3 style="margin:4px 0 8px">Classement de la manche</h3>
      <div class="scroll"><table class="live-table"><tr><td></td><td><b>Joueur</b></td><td class="num"><b>Manche</b></td><td class="num"><b>Total</b></td></tr>${rows}</table></div>
      ${pathsHtml(st)}
      <div class="modal-actions">${actions}</div>`;
    const btn = $('#mp-next');
    if (btn) btn.addEventListener('click', () => { if (last) hostFinish(); else hostStart(true); });
  }

  function renderLobby() {
    const st = MP.state;
    $('#nav-lobby').hidden = !inRoom();
    if (!st || $('#lobby').hidden) return;
    const isHost = MP.role === 'host';
    $('#lb-code').textContent = st.code;
    const final = st.phase === 'final';
    const list = final || st.round > 0 || st.phase !== 'lobby' ? sortedPlayers(st) : st.players;
    const showPts = final || st.phase !== 'lobby';
    $('#lb-players-title').textContent = final ? 'Classement final' : `Joueurs (${st.players.length}/${MAX_PLAYERS})`;
    $('#lb-players').innerHTML = list.map((p, i) => `<li class="${p.id === MP.myId ? 'me' : ''}${final && i === 0 ? ' gold' : ''}">
        <span class="pos">${showPts ? i + 1 : ''}</span>
        ${final ? `<button type="button" class="nm nm-btn" data-recap="${esc(p.id)}" title="Voir ses chemins">${esc(p.name)}</button>` : `<span class="nm">${esc(p.name)}</span>`}
        ${p.host ? '<span class="tag">hôte</span>' : ''}${p.offline ? '<span class="tag">déconnecté</span>' : ''}${p.id === MP.myId ? '<span class="tag">toi</span>' : ''}
        ${showPts ? `<span class="pts">${fmtNum(p.total)}</span>` : ''}
      </li>`).join('');
    const diffTxt = DIFF_LABEL[st.settings.diff] || 'Facile';
    const playing = st.phase === 'playing' || st.phase === 'roundEnd';
    let html;
    if (isHost) {
      const custom = MP.settings.mode === 'custom';
      html = `<h2>${final ? 'Nouvelle partie' : 'Réglages'}</h2>
        <label class="field-label">Parcours</label>
        <div class="seg" id="mp-mode"><button type="button" data-v="random" aria-pressed="${!custom}">Tirage au sort</button><button type="button" data-v="custom" aria-pressed="${custom}">Choisir le parcours</button></div>
        ${custom ? `
        <p class="hint">Une manche. Les autres joueurs ne découvrent le parcours qu'au départ.</p>
        <label class="field-label" for="mp-in-start">Départ</label>
        <div class="input-row"><input id="mp-in-start" type="text" placeholder="France" autocomplete="off" value="${esc(MP.settings.start || '')}"><button class="btn-icon" type="button" data-mprand="start" title="Article au hasard">⟳</button></div>
        <label class="field-label" for="mp-in-target">Arrivée</label>
        <div class="input-row"><input id="mp-in-target" type="text" placeholder="Astéroïde" autocomplete="off" value="${esc(MP.settings.target || '')}"><button class="btn-icon" type="button" data-mprand="target" title="Article au hasard">⟳</button></div>` : `
        <label class="field-label">Difficulté</label>
        <div class="seg" id="mp-diff">${['facile', 'normal', 'expert'].map((v) => `<button type="button" data-v="${v}" aria-pressed="${st.settings.diff === v}">${DIFF_LABEL[v]}</button>`).join('')}</div>
        <p class="hint">${esc(DIFF_HINT[st.settings.diff] || '')}</p>
        <label class="field-label">Manches</label>
        <div class="seg" id="mp-rounds">${[1, 3, 5].map((v) => `<button type="button" data-v="${v}" aria-pressed="${Number(st.settings.rounds) === v}">${v} manche${v > 1 ? 's' : ''}</button>`).join('')}</div>`}
        ${playing ? '<p class="hint">Une partie est en cours.</p>' : ''}
        <button class="btn btn-primary" id="mp-start" type="button" ${MP.starting || playing ? 'disabled' : ''}>${MP.starting ? 'Tirage en cours…' : st.players.length < 2 ? 'Lancer (en attente d\'amis)' : 'Lancer la partie'}</button>`;
    } else {
      html = `<h2>${final ? 'Partie terminée' : 'En attente'}</h2>
        <p>${final ? 'L\'hôte peut relancer une partie.' : playing ? 'Une manche est en cours : tu rejoindras la suivante.' : 'L\'hôte va lancer la partie.'}</p>
        <p class="hint">${st.settings.mode === 'custom' ? 'Parcours choisi par l\'hôte · 1 manche' : `Tirage au sort · ${esc(diffTxt)} · ${Number(st.settings.rounds) || 3} manche${Number(st.settings.rounds) > 1 ? 's' : ''}`}</p>`;
    }
    // Le salon se redessine souvent : on garde le champ en cours de saisie et la position du curseur.
    const act = document.activeElement;
    const keep = act && act.id && $('#lb-settings').contains(act) ? { id: act.id, a: act.selectionStart, b: act.selectionEnd } : null;
    const lp = $('#lb-paths');
    lp.hidden = !final;
    lp.innerHTML = final ? `<h2>Récap de la partie</h2><p class="hint">Clique sur un joueur pour voir son chemin à chaque manche.</p>
      <div class="recap-tabs">${list.map((p) => `<button type="button" class="chip-btn" data-recap="${esc(p.id)}">${esc(p.name)}${p.id === MP.myId ? ' (toi)' : ''}</button>`).join('')}</div>` : '';
    $('#lb-settings').innerHTML = html;
    if (keep) { const el = document.getElementById(keep.id); if (el) { el.focus(); try { el.setSelectionRange(keep.a, keep.b); } catch { /* bouton */ } } }
    if (isHost) {
      const seg = (id, fn) => { const el = $(id); if (el) el.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) fn(b.dataset.v); }); };
      seg('#mp-mode', (v) => { MP.settings.mode = v; pushState(); renderLobby(); });
      seg('#mp-diff', (v) => { MP.settings.diff = v; pushState(); });
      seg('#mp-rounds', (v) => { MP.settings.rounds = Number(v); pushState(); });
      for (const k of ['start', 'target']) {
        const inp = $('#mp-in-' + k);
        if (inp) inp.addEventListener('input', () => { MP.settings[k] = inp.value; });
      }
      $('#lb-settings').querySelectorAll('[data-mprand]').forEach((b) => b.addEventListener('click', async () => {
        b.disabled = true;
        try { MP.settings[b.dataset.mprand] = Math.random() < 0.5 ? await poolArticle() : await randomArticle(); renderLobby(); }
        catch { toast('Wikipédia ne répond pas.', true); b.disabled = false; }
      }));
      $('#mp-start').addEventListener('click', () => hostStart(false));
    }
  }

  function renderMultiCard() {
    const btn = $('#mp-create');
    if (!btn) return;
    $('#nav-lobby').hidden = !inRoom();
    if (inRoom()) {
      btn.textContent = 'Retourner au salon ' + MP.code;
      mpStatus('Tu es dans le salon ' + MP.code + (MP.role === 'host' ? ' (hôte).' : '.'));
    } else {
      btn.textContent = 'Créer un salon';
      if (!MP.channel) mpStatus('Partie en direct jusqu\'à 8 joueurs, sans compte.');
    }
  }

  function roomLink() { return location.href.split('#')[0] + '#salon=' + MP.code; }

  function readRoomHash() {
    const m = location.hash.match(/salon=([A-Za-z0-9]{4})/);
    if (!m) return;
    const code = m[1].toUpperCase();
    if (inRoom() && MP.code === code) { showScreen('lobby'); return; }
    $('#mp-code').value = code;
    requireName(() => joinRoom(code));
  }

  $('#mp-create').addEventListener('click', () => { if (inRoom()) showScreen('lobby'); else requireName(createRoom); });
  $('#mp-join').addEventListener('click', () => requireName(() => joinRoom($('#mp-code').value)));
  $('#mp-code').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('#mp-join').click(); } });
  $('#lb-copy').addEventListener('click', async () => { toast((await copyText(roomLink())) ? 'Lien d\'invitation copié' : 'Code du salon : ' + MP.code); });
  $('#lb-leave').addEventListener('click', () => {
    openModal(`<h2>Quitter le salon ?</h2><p class="sub">${MP.role === 'host' ? 'Tu es l\'hôte : le salon sera fermé pour tout le monde.' : 'Tu pourras revenir avec le code.'}</p>
      <div class="modal-actions"><button class="btn btn-accent" id="lv-yes" type="button">Quitter</button><button class="btn btn-light" id="lv-no" type="button">Rester</button></div>`);
    $('#lv-yes').addEventListener('click', () => { closeModal(); leaveRoom(); showScreen('home'); });
    $('#lv-no').addEventListener('click', closeModal);
  });

  // ---------- Illustration : le trajet en ligne de métro ----------
  function drawHero() {
    const box = $('#hero-route');
    const W = box.clientWidth, H = box.clientHeight;
    if (!W || !H) return;
    const stops = ['France', 'Europe', 'Astronomie', 'Système solaire', 'Astéroïde'];
    const narrow = W < 520;
    const pad = narrow ? 40 : 56;
    const pts = stops.map((_, i) => {
      const x = pad + (i * (W - pad * 2)) / (stops.length - 1);
      const y = H * (i % 2 ? 0.34 : 0.66) + (i === 0 ? 10 : 0) - (i === stops.length - 1 ? 10 : 0);
      return [x, y];
    });
    let d = `M${pts[0][0]},${pts[0][1]}`;
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
      const mx = (x0 + x1) / 2;
      d += ` C${mx},${y0} ${mx},${y1} ${x1},${y1}`;
    }
    const labels = stops.map((s, i) => {
      const [x, y] = pts[i];
      const above = i % 2 === 1;
      const txt = narrow && i > 0 && i < stops.length - 1 ? '' : s;
      return txt ? `<text x="${x}" y="${above ? y - 24 : y + 36}" text-anchor="middle">${esc(txt)}</text>` : '';
    }).join('');
    const dots = pts.map(([x, y], i) => {
      const end = i === 0 || i === pts.length - 1;
      const col = i === pts.length - 1 ? 'var(--coral)' : 'var(--blue)';
      return end ? `<circle cx="${x}" cy="${y}" r="15" fill="${col}"/><circle cx="${x}" cy="${y}" r="6" fill="#fff"/>` : `<circle cx="${x}" cy="${y}" r="10" fill="var(--bg)" stroke="var(--blue)" stroke-width="5"/>`;
    }).join('');
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img">
      <path d="${d}" fill="none" stroke="var(--blue)" stroke-width="10" stroke-linecap="round" opacity=".18" transform="translate(0,8)"/>
      <path d="${d}" fill="none" stroke="var(--blue)" stroke-width="8" stroke-linecap="round" stroke-dasharray="1 0"/>
      ${dots}
      <g>
        <circle r="9" fill="var(--gold)" stroke="#fff" stroke-width="3" ${reduce ? `cx="${pts[2][0]}" cy="${pts[2][1]}"` : ''}>
          ${reduce ? '' : `<animateMotion dur="6s" repeatCount="indefinite" path="${d}" keyPoints="0;1;1" keyTimes="0;.8;1" calcMode="linear"/>`}
        </circle>
      </g>
      ${labels}
      <text x="${pts[0][0]}" y="${pts[0][1] - 26}" text-anchor="middle" style="font-size:12px;fill:var(--muted)">départ</text>
      <text x="${pts[pts.length - 1][0]}" y="${pts[pts.length - 1][1] + 56}" text-anchor="middle" style="font-size:12px;fill:var(--muted)">cible · 4 clics</text>
    </svg>`;
  }
  const heroObserver = new ResizeObserver(drawHero);
  heroObserver.observe($('#hero-route'));

  // ---------- Démarrage ----------
  renderPlayerChip();
  readChallenge();
  showScreen('home');
  readRoomHash();
})();
