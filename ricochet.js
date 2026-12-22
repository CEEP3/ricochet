/* Ricochet : relier deux pages Wikipédia en un minimum de clics. */

// Déménagement depuis ceep3.github.io/ricochet/ vers le serveur CEEP3 (/ricochet/).
// La page de redirection de l'ancienne adresse apporte les données de Ricochet enregistrées dans le navigateur
// (historique, profils locaux, pseudo, réglages ; jamais la session) dans la fin de l'adresse
// (#ceep3-demenagement=j.… ou z.… compressé) : le navigateur ne l'envoie à aucun serveur.
// Rangées une seule fois par appareil, AVANT que le jeu ne les lise ; un lien de défi éventuel (o.suite) est rendu.
(() => {
  const h = location.hash;
  const m = /^#ceep3-demenagement=([jz])\.([A-Za-z0-9_-]+)$/.exec(h);
  if (!m) return;
  history.replaceState(null, '', location.pathname + location.search);
  const MARQUE = 'ceep3-demenagement:ricochet';
  const ranger = (o) => {
    if (!o || o.app !== 'ricochet' || !o.donnees || typeof o.donnees !== 'object') return;
    const dejaJoue = Object.keys(localStorage).some((k) => k === 'ricochet:history' || k === 'ricochet:profiles');
    if (!dejaJoue || confirm('Tes parties de l’ancienne adresse (ceep3.github.io) sont arrivées. Remplacer celles déjà commencées ici ?')) {
      for (const [k, v] of Object.entries(o.donnees)) {
        if (/^ricochet:/.test(k) && k !== 'ricochet:session' && typeof v === 'string') localStorage.setItem(k, v);
      }
    }
    localStorage.setItem(MARQUE, '1');
  };
  try {
    if (localStorage.getItem(MARQUE)) return;
    const b = atob(m[2].replace(/-/g, '+').replace(/_/g, '/'));
    const octets = Uint8Array.from(b, (c) => c.charCodeAt(0));
    if (m[1] === 'j') {
      const o = JSON.parse(new TextDecoder().decode(octets));
      ranger(o);
      if (o && typeof o.suite === 'string' && o.suite.startsWith('#')) history.replaceState(null, '', location.pathname + location.search + o.suite);
      return;
    }
    // Compressé : on décompresse, on range, puis on recharge la page pour que le jeu lise les données.
    window.__ricochetAttente = true;
    new Response(new Blob([octets]).stream().pipeThrough(new DecompressionStream('gzip'))).text()
      .then((t) => { const o = JSON.parse(t); ranger(o); const suite = o && typeof o.suite === 'string' && o.suite.startsWith('#') ? o.suite : ''; location.replace(location.pathname + location.search + suite); })
      .catch(() => { location.reload(); });
  } catch { /* colis abîmé ou stockage interdit : on garde ce qui est là */ }
})();

(() => {
  'use strict';
  if (window.__ricochetAttente) return; // données en cours de déménagement : la page va se recharger

  // ---------- Configuration ----------
  const WIKI = 'https://fr.wikipedia.org';
  const API = WIKI + '/w/api.php';
  const MAX_ROUND = 5000;
  // Comptes, progression et multijoueur : PocketBase, sur le serveur de la maison (voir serveur/README.md).
  // Chemin relatif : depuis /ricochet/ c'est /pb/api (le PocketBase des joueurs) ; une préversion privée
  // (/preview/ricochet/<n>/) utilise son propre PocketBase d'essai, à /preview/ricochet/pb/api.
  // Servi par Cloudflare (….workers.dev, ….pages.dev), le jeu est ailleurs que sur le serveur : il appelle alors
  // PocketBase à l'adresse complète du serveur (PocketBase accepte les appels d'autres sites).
  const SERVEUR = 'https://serveur.tail43c9a7.ts.net';
  const CHEZ_CLOUDFLARE = /\.(workers|pages)\.dev$/.test(location.hostname);
  const PB = CHEZ_CLOUDFLARE ? SERVEUR + '/pb/api' : new URL('../pb/api', location.href).pathname;
  // Le serveur des comptes s'éteint la nuit pour économiser l'électricité (réglage du panneau du serveur).
  const NUIT = 'de 3 h à 12 h 30';

  // Articles connus servant aux tirages "faciles", aux cibles et au défi du jour.
  // La première liste, telle quelle : le défi du jour s'en sert jusqu'au 23/12/2026 (voir dailyPool).
  const POOL_BASE = [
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

  // La grande liste, par thème : titres exacts de Wikipédia, séparés par « | », vérifiés le 22/12/2026 (l'article
  // existe, n'est pas une page d'homonymie, et au moins 100 pages y mènent : une cible doit pouvoir s'atteindre).
  const POOL_PLUS = [
    // Écrans
    `Le Roi lion|La Reine des neiges|Blanche-Neige et les Sept Nains|Aladdin (film, 1992)|Toy Story|Le Monde de Nemo|
    Ratatouille (film)|Shrek (film)|Moi, moche et méchant|Les Minions|L'Âge de glace|Kirikou et la Sorcière|
    Titanic (film, 1997)|Avatar (film, 2009)|Jurassic Park|Les Dents de la mer|E.T., l'extra-terrestre|
    Retour vers le futur|Indiana Jones|Matrix (film)|Inception|Interstellar|Gladiator (film, 2000)|Forrest Gump|
    Pulp Fiction|Le Parrain (film)|Fight Club (film)|Terminator|Alien (film)|Rocky (film)|Rambo (film, 1982)|
    James Bond|Mission impossible (film)|Fast and Furious|Pirates des Caraïbes|Batman|Superman|Spider-Man|
    Iron Man (comics)|Hulk|Thor (comics)|Captain America|Wonder Woman|Joker (personnage)|X-Men|Deadpool|
    Marvel Comics|Univers cinématographique Marvel|Anakin Skywalker|Luke Skywalker|Yoda|Les Visiteurs (film, 1993)|
    Intouchables (film)|Bienvenue chez les Ch'tis|Astérix et Obélix : Mission Cléopâtre|La Grande Vadrouille|
    Les Tontons flingueurs|Le père Noël est une ordure (film)|Les Bronzés|Taxi (film, 1998)|
    Le Fabuleux Destin d'Amélie Poulain|Les Choristes (film)|Le Grand Bleu|Le Cinquième Élément|Léon (film)|
    OSS 117 : Le Caire, nid d'espions|Kaamelott|Un gars, une fille (série télévisée française)|Plus belle la vie|
    H (série télévisée)|Lupin (série télévisée, 2021)|Le Bureau des légendes|Game of Thrones|Breaking Bad|Friends|
    Les Simpson|South Park|Stranger Things|La casa de papel|Squid Game|The Walking Dead (série télévisée)|
    Peaky Blinders (série télévisée)|Dr House|Sherlock (série télévisée)|Doctor Who|Columbo|Mr Bean|
    The Office (série télévisée, 2005)|How I Met Your Mother|The Big Bang Theory|Prison Break (série télévisée)|
    Lost : Les Disparus|Vikings (série télévisée)|The Crown (série télévisée)|Mercredi (série télévisée)|
    Barbie (film)|Dune (film, 2021)|Koh-Lanta|Star Academy (France)|The Voice : La Plus Belle Voix|
    Concours Eurovision de la chanson|Questions pour un champion|Fort Boyard (jeu télévisé)|Top Chef|
    L'amour est dans le pré|Netflix|Disney+|YouTube|Twitch|TikTok|Instagram|Facebook|Snapchat|WhatsApp|Discord|
    Google|Canal+|TF1|France 2|M6|Hollywood|Festival de Cannes|Oscars du cinéma|César du cinéma|Walt Disney|
    The Walt Disney Company|Pixar Animation Studios|Studio Ghibli|Hayao Miyazaki|Mon voisin Totoro|
    Le Voyage de Chihiro|Mickey Mouse|Donald Duck|Bob l'éponge|Scooby-Doo|Tom et Jerry|Bugs Bunny|Peppa Pig|
    Les Schtroumpfs|Miraculous : Les Aventures de Ladybug et Chat Noir|Dragon Ball|Dragon Ball Z|One Piece|Naruto|
    L'Attaque des Titans|Death Note|Demon Slayer|Saint Seiya|Olive et Tom|Totally Spies!|Titeuf|Lucky Luke|
    Gaston Lagaffe|Spirou|Largo Winch|Boule et Bill|Le Petit Spirou|Garfield (bande dessinée)|Snoopy|Obélix|Idéfix|
    Capitaine Haddock|Milou|Persepolis (bande dessinée)|Manga|Anime|Louis de Funès|Bourvil|Jean Dujardin|Omar Sy|
    Gad Elmaleh|Jamel Debbouze|Florence Foresti|Coluche|Pierre Desproges|Raymond Devos|Gérard Depardieu|Jean Reno|
    Jean-Paul Belmondo|Alain Delon|Brigitte Bardot|Catherine Deneuve|Marion Cotillard|Sophie Marceau|Vincent Cassel|
    Christian Clavier|Dany Boon|Romy Schneider|Lino Ventura|Jean Gabin|Fernandel|Alexandre Astier|Alain Chabat|
    Leonardo DiCaprio|Brad Pitt|Angelina Jolie|Johnny Depp|Tom Cruise|Tom Hanks|Will Smith|Keanu Reeves|
    Morgan Freeman|Scarlett Johansson|Emma Watson|Daniel Radcliffe|Natalie Portman|Julia Roberts|
    Arnold Schwarzenegger|Sylvester Stallone|Bruce Willis|Harrison Ford|Clint Eastwood|Robert De Niro|Al Pacino|
    Ryan Reynolds|Dwayne Johnson|Jackie Chan|Bruce Lee|Jim Carrey|Robin Williams|Marilyn Monroe|Audrey Hepburn|
    Charlie Chaplin|Steven Spielberg|George Lucas|James Cameron|Christopher Nolan|Quentin Tarantino|Stanley Kubrick|
    Alfred Hitchcock|Tim Burton|Martin Scorsese|Luc Besson|François Truffaut|Jean-Luc Godard|Agnès Varda|
    Auguste et Louis Lumière|Georges Méliès|Le Voyage dans la Lune|King Kong|Godzilla|Zorro|Tarzan|Dracula|
    Frankenstein ou le Prométhée moderne|Zombie|Vampire|Lycanthrope|Père Noël|Fantôme|Sorcellerie|Licorne|
    Dragon oriental|Sirène (mythologie grecque)|Yéti|Bigfoot|Monstre du loch Ness`,
    // Jeux
    `Super Mario|Mario (personnage)|Mario Kart|The Legend of Zelda|Pac-Man|Tetris|Sonic|Pikachu|Fortnite|
    Grand Theft Auto V|Grand Theft Auto|Call of Duty|League of Legends|World of Warcraft|Counter-Strike|
    Animal Crossing|Les Sims|Assassin's Creed|The Elder Scrolls V: Skyrim|Red Dead Redemption II|God of War|
    Resident Evil|Final Fantasy|Street Fighter (série de jeux vidéo)|Mortal Kombat|Super Smash Bros.|Lara Croft|
    Tomb Raider|Rayman (série de jeux vidéo)|Lapins crétins|Roblox|Rocket League|Overwatch|Pokémon Go|
    Donkey Kong (personnage)|Kirby (série de jeux vidéo)|Crash Bandicoot|Elden Ring|Portal (jeu vidéo)|Half-Life|
    Doom (jeu vidéo, 1993)|Space Invaders|Pong|Nintendo|Nintendo Switch|Wii|Game Boy|PlayStation|PlayStation 5|Sega|
    Ubisoft|Sony|Steam|Jeu vidéo|Esport|Shigeru Miyamoto|Monopoly|Scrabble|Cluedo|Uno|Donjons et Dragons|
    Magic : L'Assemblée|Yu-Gi-Oh!|Poker|Belote|Tarot français|Dames|Go (jeu)|Sudoku|Mots croisés|Puzzle|Rubik's Cube|
    Lego|Playmobil|Barbie (poupée)|Dominos (jeu)|Jeu de société|Pétanque|Billard|Fléchettes|Bowling|Flipper|
    Baby-foot|Loto|Casino (lieu)|Yo-yo|Cerf-volant|Fête foraine|Grande roue|Montagnes russes`,
    // Musique
    `Johnny Hallyday|Jean-Jacques Goldman|Céline Dion|Édith Piaf|Charles Aznavour|Jacques Brel|Georges Brassens|
    Serge Gainsbourg|Claude François|Dalida|Michel Sardou|Francis Cabrel|Renaud|Mylène Farmer|Daft Punk|David Guetta|
    Indochine (groupe)|Téléphone (groupe)|Noir Désir|Stromae|Angèle (chanteuse)|Aya Nakamura|Jul (rappeur)|Booba|
    PNL (groupe)|IAM|Suprême NTM|MC Solaar|Orelsan|Nekfeu|Soprano (rappeur)|Gims|Vianney|Zaz (chanteuse)|
    Patrick Bruel|Florent Pagny|Alain Souchon|Jacques Dutronc|Françoise Hardy|France Gall|Michel Berger|
    Véronique Sanson|Michel Polnareff|Joe Dassin|Gilbert Bécaud|Charles Trenet|Henri Salvador|Barbara|
    Gilles Vigneault|Eddy Mitchell|Les Enfoirés|Manu Chao|Christophe Maé|Clara Luciani|Elvis Presley|Bob Marley|
    Madonna|Rihanna|Beyoncé|Taylor Swift|Lady Gaga|Ed Sheeran|Adele|Billie Eilish|Eminem|Snoop Dogg|Drake (rappeur)|
    Kanye West|Jay-Z|Bruno Mars|Justin Bieber|Shakira|Britney Spears|Mariah Carey|Whitney Houston|Amy Winehouse|
    David Bowie|Freddie Mercury|Queen|The Rolling Stones|Led Zeppelin|Pink Floyd|AC/DC|Nirvana (groupe)|Metallica|U2|
    Coldplay|Red Hot Chili Peppers|Guns N' Roses|Iron Maiden|Deep Purple|The Doors|Jimi Hendrix|Bob Dylan|
    John Lennon|Paul McCartney|Mick Jagger|Elton John|Sting|Phil Collins|Stevie Wonder|Ray Charles|Louis Armstrong|
    Frank Sinatra|Prince (musicien)|ABBA|Bee Gees|BTS (groupe)|Gorillaz|Radiohead|Muse (groupe)|Linkin Park|
    Rammstein|Depeche Mode|The Police|Bohemian Rhapsody|Thriller (album)|La Marseillaise|Rap|Rock|Reggae|Techno|
    Musique électronique|Metal|Blues|Punk rock|Disco|Salsa|Tango (danse)|Valse|Hip-hop|Flamenco|Breakdance|Danse|
    Ballet|Guitare|Guitare électrique|Batterie (instrument)|Accordéon|Flûte à bec|Harmonica|Saxophone|Trompette|
    Ukulélé|Harpe|Cornemuse|Triangle (instrument)|Karaoké|Festival de Woodstock|Opéra Garnier|Philharmonie de Paris|
    Fête de la musique`,
    // Sport
    `Kylian Mbappé|Lionel Messi|Cristiano Ronaldo|Zinédine Zidane|Neymar|Antoine Griezmann|Thierry Henry|
    Michel Platini|Didier Deschamps|Diego Maradona|Pelé|Ronaldinho|David Beckham|Erling Haaland|Karim Benzema|
    N'Golo Kanté|Olivier Giroud|Paul Pogba|Éric Cantona|Fabien Barthez|Paris Saint-Germain Football Club|
    Olympique de Marseille|Olympique lyonnais|Association sportive de Saint-Étienne|Racing Club de Lens|
    Real Madrid Club de Fútbol|FC Barcelone (football)|Manchester United Football Club|Liverpool Football Club|
    Équipe de France de football|Coupe du monde de football|Coupe du monde de football 1998|
    Coupe du monde de football 2018|Ligue des champions de l'UEFA|Championnat d'Europe de football|Ballon d'or|
    Stade de France|Rafael Nadal|Roger Federer|Novak Djokovic|Serena Williams|Yannick Noah|
    Internationaux de France de tennis|Tournoi de Wimbledon|Antoine Dupont|Sébastien Chabal|Jonah Lomu|
    Stade toulousain|Tournoi des Six Nations|Coupe du monde de rugby à XV|Teddy Riner|Tony Parker|Michael Jordan|
    LeBron James|Kobe Bryant|Stephen Curry|National Basketball Association|Usain Bolt|Michael Phelps|Laure Manaudou|
    Mohamed Ali|Mike Tyson|Lewis Hamilton|Michael Schumacher|Ayrton Senna|Alain Prost|Max Verstappen|Sébastien Loeb|
    24 Heures du Mans|Rallye Dakar|Scuderia Ferrari|Bernard Hinault|Eddy Merckx|Lance Armstrong|Tadej Pogačar|
    Raymond Poulidor|Tony Hawk|Martin Fourcade|Renaud Lavillenie|Simone Biles|Jeux olympiques d'été de 2024|
    Jeux olympiques d'hiver|Jeux paralympiques|Handball|Volley-ball|Badminton|Tennis de table|Judo|Karaté|
    Boxe anglaise|Escrime|Natation|Plongée sous-marine|Surf|Skateboard|Snowboard|Ski alpin|Patinage artistique|
    Hockey sur glace|Curling|Golf|Équitation|Escalade|Gymnastique artistique|Athlétisme|Marathon (sport)|Triathlon|
    Cyclisme|Vélo tout-terrain|Football américain|Baseball|Cricket|Water-polo|Aviron (sport)|Nautisme (voile)|
    Vendée Globe|Parachutisme|Saut à l'élastique|Parkour|Sumo|Musculation|Yoga|Alpinisme|Randonnée pédestre|
    Tir à l'arc|Catch|Pentathlon moderne|Haka`,
    // Cuisine
    `Baguette (pain)|Pain|Crêpe|Galette de sarrasin|Raclette|Fondue savoyarde|Tartiflette|Bouillabaisse|Cassoulet|
    Choucroute|Ratatouille|Bœuf bourguignon|Pot-au-feu|Foie gras|Escargot|Huître|Frite|Hamburger|Kebab|Taco|Sandwich|
    Hot-dog|Couscous|Paella|Tajine|Lasagnes|Spaghetti|Pâtes alimentaires|Risotto|Gnocchi|Rāmen|Curry|Riz|Tiramisu|
    Crème brûlée|Macaron|Éclair (pâtisserie)|Galette des rois|Bûche de Noël|Gaufre|Beignet|Donut|Cookie (cuisine)|
    Brownie|Pain au chocolat|Kouign-amann|Cannelé|Crème glacée|Bonbon|Réglisse|Nougat|Caramel|Miel|Confiture|Nutella|
    Beurre|Lait|Yaourt|Œuf (aliment)|Camembert (fromage)|Roquefort (fromage)|Comté (fromage)|Emmental|Mozzarella|
    Parmigiano Reggiano|Reblochon|Saucisson|Jambon|Merguez|Poulet|Saumon|Thon|Crevette|Homard|Crabe|Caviar|
    Truffe (champignon)|Pomme|Banane|Orange (fruit)|Citron|Fraise|Framboise|Cerise|Pêche (fruit)|Abricot|Poire|
    Raisin|Pastèque|Melon (plante)|Ananas|Mangue|Kiwi|Avocat (fruit)|Noix de coco|Datte|Figue|Grenade (fruit)|
    Noisette|Amande|Cacahuète|Pistache|Châtaigne|Carotte|Oignon|Ail cultivé|Poireau|Chou commun|Brocoli|Chou-fleur|
    Épinard|Haricot vert|Petit pois|Lentille cultivée|Courgette|Aubergine|Poivron|Concombre|Radis|Betterave|Potiron|
    Citrouille|Asperge|Artichaut|Maïs|Blé|Sel alimentaire|Sucre|Poivre|Piment|Cannelle|Vanille|Basilic (plante)|
    Persil|Menthe|Safran (épice)|Moutarde (condiment)|Mayonnaise|Ketchup|Vinaigre|Huile d'olive|Bière|
    Champagne (AOC)|Cidre|Pastis|Whisky|Vodka|Rhum|Cognac (eau-de-vie)|Calvados (eau-de-vie)|Coca-Cola|Orangina|
    Limonade|Thé|McDonald's|Burger King|Kentucky Fried Chicken|Starbucks|Guide Michelin|Paul Bocuse|
    Philippe Etchebest|Cyril Lignac|Restaurant|Pique-nique|Barbecue|Végétarisme|Véganisme`,
    // France
    `Marseille|Lyon|Toulouse|Nice|Nantes|Montpellier|Strasbourg|Bordeaux|Lille|Rennes|Reims|Le Havre|Saint-Étienne|
    Toulon|Grenoble|Dijon|Angers|Nîmes|Brest|Le Mans|Clermont-Ferrand|Tours|Limoges|Amiens|Metz|Perpignan|Besançon|
    Orléans|Rouen|Mulhouse|Caen|Nancy|Avignon|Cannes|Saint-Tropez|Saint-Malo|La Rochelle|Biarritz|Carcassonne|
    Lourdes|Colmar|Annecy|Chamonix-Mont-Blanc|Versailles|Ajaccio|Bastia|Bretagne|Normandie|Alsace|Corse|Provence|
    Auvergne|Occitanie (région administrative)|Duché de Bourgogne|Savoie|Pays basque|Île-de-France|Guadeloupe|
    Martinique|La Réunion|Mayotte|Guyane|Nouvelle-Calédonie|Polynésie française|Tahiti|Bora-Bora|
    Saint-Pierre-et-Miquelon|Mont Saint-Michel|Arc de triomphe de l'Étoile|Avenue des Champs-Élysées|Musée du Louvre|
    Musée d'Orsay|Centre national d'art et de culture Georges-Pompidou|Basilique du Sacré-Cœur de Montmartre|
    Montmartre|Moulin-Rouge|Panthéon (Paris)|Hôtel des Invalides|Place de la Concorde|Jardin du Luxembourg|
    Catacombes de Paris|Métro de Paris|Cimetière du Père-Lachaise|Grand Paris|Seine|Loire|Rhône|Garonne|Alpes|
    Pyrénées|Massif central|Massif du Jura|Massif des Vosges|Côte d'Azur|Camargue|Dune du Pilat|Gorges du Verdon|
    Viaduc de Millau|Pont du Gard|Château de Chambord|Château de Chenonceau|Château de Fontainebleau|
    Cité de Carcassonne|Arènes de Nîmes|Futuroscope|Puy du Fou|Parc Astérix|Disneyland Paris|Puy de Dôme|
    Piton de la Fournaise|Grotte de Lascaux|Alignements de Carnac|Tour Montparnasse|La Défense|TGV|
    Société nationale des chemins de fer français|Airbus Commercial Aircraft|Renault Group|Peugeot|Citroën|
    Citroën 2 CV|Michelin|Carrefour (enseigne)|Décathlon|Ikea|La Poste (entreprise française)|Baccalauréat en France|
    Fête nationale française|Marianne|Coq gaulois|Drapeau de la France|Palais de l'Élysée|
    Assemblée nationale (France)|François Mitterrand|Jacques Chirac|Valéry Giscard d'Estaing|Georges Pompidou|
    Nicolas Sarkozy|François Hollande|Emmanuel Macron|Simone Veil|Jean Moulin|Abbé Pierre|Jules Ferry|Jean Jaurès|
    Vercingétorix|Clovis Ier|Charlemagne|François Ier (roi de France)|Henri IV (roi de France)|Louis XVI|
    Marie-Antoinette d'Autriche|Joséphine de Beauharnais|Maximilien de Robespierre|Prise de la Bastille|Guillotine|
    Mai 68|Appel du 18 Juin|Débarquement de Normandie|Commune de Paris|Affaire Dreyfus|Guerre de Cent Ans|
    Bataille de Waterloo|Siège d'Alésia|Bataille d'Austerlitz|Bataille de Verdun|Gaule|Gaulois (peuples)|
    Mousquetaire|Thomas Pesquet|Jacques-Yves Cousteau|Louis Pasteur|Gustave Eiffel|Louis Braille|Coco Chanel|
    Christian Dior|Louis Vuitton Malletier|Hermès International|L'Oréal`,
    // Livres
    `Jean de La Fontaine|Charles Perrault|Jules Verne|Alexandre Dumas|Émile Zola|Honoré de Balzac|Gustave Flaubert|
    Guy de Maupassant|Charles Baudelaire|Arthur Rimbaud|Paul Verlaine|Voltaire|Jean-Jacques Rousseau|Denis Diderot|
    Montesquieu|Jean Racine|Pierre Corneille|François Rabelais|Michel de Montaigne|Marcel Proust|Albert Camus|
    Jean-Paul Sartre|Simone de Beauvoir|Antoine de Saint-Exupéry|Le Petit Prince|Marcel Pagnol|Jacques Prévert|
    Boris Vian|Raymond Queneau|Colette|George Sand|Hergé|René Goscinny|Albert Uderzo|Le Comte de Monte-Cristo|
    Les Trois Mousquetaires|Vingt Mille Lieues sous les mers|Le Tour du monde en quatre-vingts jours|
    Notre-Dame de Paris (roman)|Germinal (roman)|Bel-Ami|Madame Bovary|L'Étranger|La Peste|Candide|
    Cyrano de Bergerac (Rostand)|L'Avare|Le Bourgeois gentilhomme|Le Malade imaginaire|Le Tartuffe ou l'Imposteur|
    Les Fleurs du mal|Le Petit Chaperon rouge|Le Maître chat ou le Chat botté|Cendrillon|La Belle au bois dormant|
    La Barbe bleue|Le Petit Poucet|Pinocchio|Peter Pan|Les Aventures d'Alice au pays des merveilles|Hansel et Gretel|
    La Petite Sirène|Le Vilain Petit Canard|Les Mille et Une Nuits|Robin des Bois|Roi Arthur|Merlin|Excalibur|
    Lancelot du Lac|Don Quichotte|Roméo et Juliette|Hamlet|Macbeth (Shakespeare)|Sherlock Holmes|Hercule Poirot|
    Agatha Christie|Arthur Conan Doyle|Arsène Lupin|Commissaire Maigret|Stephen King|Ça (roman)|J. R. R. Tolkien|
    Le Hobbit|Gandalf|Gollum|J. K. Rowling|Voldemort|Hermione Granger|Poudlard|Quidditch|Twilight|
    Hunger Games (film)|Le Monde de Narnia|1984 (roman)|George Orwell|La Ferme des animaux|Le Meilleur des mondes|
    Fahrenheit 451|Dune (roman)|Isaac Asimov|H. P. Lovecraft|Edgar Allan Poe|Mark Twain|Ernest Hemingway|
    Charles Dickens|Oscar Wilde|Jane Austen|Orgueil et Préjugés|Moby-Dick|L'Île au trésor|Robinson Crusoé|
    Le Livre de la jungle|Da Vinci Code|Roald Dahl|Charlie et la Chocolaterie|Franz Kafka|Fiodor Dostoïevski|
    Léon Tolstoï|Guerre et Paix|Homère|Iliade|Odyssée|Bible|Coran|Le Petit Nicolas|Le Journal d'Anne Frank|
    Anne Frank|Amélie Nothomb|Michel Houellebecq|Marc Levy|Fred Vargas|Bernard Werber|Prix Goncourt|Prix Nobel|
    Académie française|Dictionnaire|Wikipédia|Livre Guinness des records`,
    // Quotidien
    `Parapluie|Lunettes|Montre (horlogerie)|Horloge|Stylo à bille|Crayon|Papier|Marteau (outil)|Serrure|Savon|
    Shampooing|Parfum|Miroir|Chaise|Lit (mobilier)|Canapé|Réfrigérateur|Lave-linge|Four à micro-ondes|Aspirateur|
    Fourchette|Cuillère|Couteau suisse|Bouteille|Bougie|Allumette|Briquet|Lampe à incandescence|Télévision|
    Télécommande|Appareil photographique|Microphone|Casque audio|Smartphone|IPhone|Short Message Service|Émoji|
    Selfie|Clé USB|Souris (informatique)|Clavier d'ordinateur|Imprimante|Code-barres|Code QR|Carte de paiement|
    Pièce de monnaie|Billet de banque|Timbre postal|Carte postale|Pantalon en jeans|Tee-shirt|Cravate|Chapeau|
    Chaussette|Chaussure|Bikini (vêtement)|Kilt|Béret|Fermeture éclair|Bouton (couture)|Tatouage|Piercing|Barbe|
    Moustache|Perruque|Maquillage|Coiffure|Vélo|Trottinette|Moto|Voiture électrique|Tesla (automobile)|
    Ferrari (entreprise)|Porsche|Lamborghini|BMW|Mercedes-Benz|Volkswagen Coccinelle|Ford T|Autobus|Tramway|Métro|
    Taxi|Camion|Tracteur agricole|Ambulance|Pompier|Hélicoptère|Montgolfière|Ballon dirigeable|Planeur|
    Concorde (avion)|Sous-marin|Paquebot|Voilier|Radeau|Gondole|Téléphérique|Ascenseur|Escalier mécanique|Autoroute|
    Feu de circulation|Passage piéton|Pont|Tunnel|Tunnel sous la Manche|Phare|Moulin à vent|Barrage|Éolienne|Igloo|
    Tipi|Gratte-ciel|École|Université|Hôpital|Pharmacie|Prison|Bibliothèque|Musée|Parc zoologique|Cirque|Clown|
    Illusionnisme|Harry Houdini|Marionnette|Photographie|Noël|Pâques|Halloween|Carnaval|Saint-Valentin|
    Poisson d'avril|Jour de l'an|Nouvel An chinois|Anniversaire|Mariage|Feu d'artifice|Sapin de Noël|Poupée|
    Ours en peluche|Camping|Hôtel|Vacances|Plage|Sieste|Rêve|Cauchemar|Somnambulisme|Rire|Amour|Bâillement|Hoquet|
    Éternuement|Migraine|Rhume|Grippe|Allergie|Vertige|Bronzage|Superstition|Astrologie populaire|Vendredi treize|
    Fer à cheval`,
    // Nature
    `Tigre|Léopard|Jaguar|Guépard|Renard roux|Ours blanc|Ours brun|Girafe|Zèbre|Rhinocéros|Gorille|Chimpanzé|
    Orang-outan|Singe|Paresseux|Koala|Kangourou|Diable de Tasmanie|Wombat|Tatou|Fourmilier|Raton laveur|Marmotte|
    Écureuil|Hérisson|Taupe|Blaireau européen|Sanglier|Cerf élaphe|Chevreuil|Chamois|Lama (animal)|Alpaga|Dromadaire|
    Vache|Taureau|Cheval|Âne|Poney|Mouton|Chèvre|Porc|Lapin|Lièvre|Hamster|Souris|Rat|Baleine bleue|Orque|Dauphin|
    Morse (animal)|Lamantin|Grand requin blanc|Pieuvre|Calmar géant|Méduse (animal)|Étoile de mer|
    Hippocampe (poisson)|Poisson-clown|Piranha|Anguille|Corail|Crocodile|Alligator|Tortue|Dragon de Komodo|Cobra|
    Grenouille|Crapaud|Axolotl|Aigle|Aigle royal|Faucon pèlerin|Hibou|Chouette|Vautour|Corbeau|Pie bavarde|Perroquet|
    Toucan|Flamant rose|Cygne|Canard|Oie|Coq|Poule|Paon|Autruche|Moineau|Hirondelle|Mésange|Rouge-gorge familier|
    Colibri|Pélican|Mouette|Cigogne|Héron|Dodo (oiseau)|Fourmi|Guêpe|Moustique|Mouche|Mante religieuse|Limace|
    Mammouth|Mammouth laineux|Triceratops|Velociraptor|Diplodocus|Stegosaurus|Mégalodon|Fossile|Berger allemand|
    Labrador retriever|Caniche|Chihuahua (chien)|Bouledogue|Dalmatien|Husky de Sibérie|Golden retriever|
    Siamois (chat)|Maine coon|Sphynx|Rose (fleur)|Tulipe|Tournesol|Pissenlit|Coquelicot|Lavande|Muguet de mai|Bambou|
    Chêne|Sapin|Olivier|Platane|Baobab africain|Séquoia géant|Bonsaï|Plante carnivore|Ortie|Champignon|
    Amanite tue-mouches|Algue|Forêt|Désert|Jungle|Forêt amazonienne|Grande Barrière de corail|Grand Canyon|
    Chutes du Niagara|Kilimandjaro|Vésuve|Etna|Fosse des Mariannes|Aurore polaire|Foudre|Tonnerre|Tornade|
    Cyclone tropical|Neige|Grêle|Brouillard|Pluie|Nuage|Avalanche|Tsunami|Canicule|Marée|Banquise|Iceberg|Glacier|
    Oasis|Geyser|Grotte|Stalactite|Printemps|Été|Automne|Hiver`,
    // Monde
    `États-Unis|Royaume-Uni|Allemagne|Espagne|Italie|Belgique|Suisse|Luxembourg|Pays-Bas|Portugal|Irlande (pays)|
    Écosse|Norvège|Suède|Finlande|Danemark|Pologne|Russie|Ukraine|Grèce|Turquie|Croatie|Autriche|Hongrie|Tchéquie|
    Roumanie|Bulgarie|Monaco|Vatican|Andorre|Maroc|Algérie|Tunisie|Sénégal|Côte d'Ivoire|Cameroun|Mali|Madagascar|
    Afrique du Sud|Kenya|République démocratique du Congo|Nigeria|Éthiopie|Mexique|Argentine|Chili|Pérou|Colombie|
    Venezuela|Cuba|Haïti|Jamaïque|Québec|Corée du Nord|Corée du Sud|Vietnam|Thaïlande|Cambodge|Indonésie|Philippines|
    Mongolie|Népal|Afghanistan|Iran|Irak|Israël|Palestine (État)|Liban|Arabie saoudite|Émirats arabes unis|Qatar|
    Nouvelle-Zélande|Groenland|Tibet|Hawaï|Californie|Texas|Floride|Alaska|Los Angeles|Las Vegas|San Francisco|
    Chicago|Miami|Washington (district de Columbia)|Montréal|Québec (ville)|Rio de Janeiro|Mexico|Buenos Aires|
    Berlin|Munich|Madrid|Barcelone|Lisbonne|Bruxelles|Genève|Amsterdam|Vienne (Autriche)|Prague|Budapest|Moscou|
    Saint-Pétersbourg|Athènes|Istanbul|Jérusalem|Le Caire|Marrakech|Dakar|Dubaï (ville)|Bombay|Bangkok|Hong Kong|
    Pékin|Shanghai|Singapour|Séoul|Sydney|Naples|Milan|Florence|Pise|Pompéi|Colisée|Tour de Pise|Fontaine de Trevi|
    Chapelle Sixtine|Sagrada Família|Alhambra (Grenade)|Big Ben|Tower Bridge|Palais de Buckingham|Stonehenge|
    Acropole d'Athènes|Parthénon|Mur de Berlin|Porte de Brandebourg|Atomium|Manneken-Pis|Place Rouge|
    Kremlin de Moscou|Transsibérien|Taj Mahal|Angkor Vat|Pétra|Burj Khalifa|Machu Picchu|Île de Pâques|Moaï|
    Chichén Itzá|Statue du Christ Rédempteur|Empire State Building|World Trade Center|Pont du Golden Gate|
    Pont de Brooklyn|Times Square|Central Park|Mont Rushmore|Maison-Blanche|U.S. Route 66|Opéra de Sydney|Mont Fuji|
    Cité interdite|Armée de terre cuite|Sphinx de Gizeh|Sept Merveilles du monde|Canal de Panama|Canal de Suez|
    Triangle des Bermudes|Zone 51|Tchernobyl|Atlantide|Pôle Nord|Pôle Sud|Équateur terrestre|Mer Morte|
    Mer Méditerranée|Océan Indien|Océan Arctique|Océan Austral|Manche (mer)|Nil|Gange|Mississippi (fleuve)|Danube|
    Léman|Lac Baïkal|Loch Ness|Tour de Babel|Bhoutan|Maldives|Seychelles|Île Maurice|Bali`,
    // Savoir
    `Espace (cosmologie)|Univers|Galaxie|Terre|Vénus (planète)|Mercure (planète)|Uranus (planète)|Neptune (planète)|
    Pluton (planète naine)|Système solaire|Comète|Météorite|Étoile filante|Éclipse solaire|Télescope|
    Hubble (télescope spatial)|Satellite artificiel|Spoutnik 1|Neil Armstrong|Youri Gagarine|Laïka|
    National Aeronautics and Space Administration|SpaceX|Elon Musk|Ariane (fusée)|Navette spatiale|Galilée (savant)|
    Nicolas Copernic|Johannes Kepler|Stephen Hawking|Nikola Tesla|Thomas Edison|Alexander Graham Bell|
    Alexander Fleming|Archimède|Pythagore|Euclide|Blaise Pascal|René Descartes|Ada Lovelace|Alan Turing|Steve Jobs|
    Bill Gates|Mark Zuckerberg|Jeff Bezos|Sigmund Freud|Aristote|Platon|Socrate|Confucius|Friedrich Nietzsche|
    Karl Marx|Atome|Molécule|Électron|Lumière|Gravitation|Relativité restreinte|Magnétisme|Aimant|Arc électrique|
    Laser|Rayon X|Microscope|Radioactivité|Bombe A|Or|Argent|Fer|Cuivre|Plomb|Mercure (chimie)|Hydrogène|Oxygène|
    Carbone|Hélium|Tableau périodique des éléments|Matière plastique|Verre|Béton de ciment|Bois|Charbon|Gaz naturel|
    Énergie solaire|Changement climatique|Effet de serre|Recyclage|Pollution|Cœur|Poumon|Estomac|Foie|Rein|Sang|Peau|
    Œil|Oreille|Nez|Langue|Dent|Main|Os|Squelette|Muscle|Cheveu|Virus|Bactérie|Antibiotique|Acide acétylsalicylique|
    Clonage|Génétique|Évolution (biologie)|Homme de Néandertal|Lucy (australopithèque)|Homo sapiens|Zéro|Pi|
    Nombre d'or|Théorème de Pythagore|Triangle|Cercle|Cube|Fraction (mathématiques)|Addition|Multiplication|
    Nombre premier|Infini|Algorithme|Langage de programmation|Python (langage)|Linux|Microsoft Windows|Microsoft|
    Apple|Amazon|Android|Réalité virtuelle|Drone|Impression 3D|Global Positioning System|Wi-Fi|Bluetooth|
    Virus informatique|Machine à vapeur|Imprimerie|Johannes Gutenberg|Roue|Boussole|Calendrier|Alphabet|
    Écriture hiéroglyphique égyptienne|Pierre de Rosette|Code Morse international|Braille|Langue des signes|
    Espéranto|Latin|Français|Anglais|Couleur|Bleu|Rouge|Jaune|Vert|Noir|Blanc|Rose (couleur)|Violet`,
    // Histoire et arts
    `Préhistoire|Âge de la pierre|Feu|Toutânkhamon|Ramsès II|Néfertiti|Khéops|Momie|Pharaon|Alexandre le Grand|
    Hannibal Barca|Spartacus|Auguste|Néron|Caligula|Gladiateur|Légion romaine|Rome antique|Byzance|Attila|
    Gengis Khan|Marco Polo|Christophe Colomb|Fernand de Magellan|Vasco de Gama|James Cook|Civilisation inca|Aztèques|
    Mayas|Chevalerie|Croisade|Ordre du Temple|Peste noire|Inquisition|Guédelon|Henri VIII|
    Élisabeth Ire (reine d'Angleterre)|Élisabeth II|Diana Spencer|Charles III (roi du Royaume-Uni)|Victoria (reine)|
    Ivan le Terrible|Catherine II|Grigori Raspoutine|Nicolas II|George Washington|Abraham Lincoln|
    John Fitzgerald Kennedy|Barack Obama|Winston Churchill|Franklin Delano Roosevelt|Nelson Mandela|
    Martin Luther King|Rosa Parks|Mohandas Karamchand Gandhi|Mère Teresa|Che Guevara|Fidel Castro|Mikhaïl Gorbatchev|
    Dalaï-lama|Jean-Paul II|François (pape)|Jésus de Nazareth|Marie (mère de Jésus)|Moïse|Noé (patriarche)|
    Arche de Noé|Adam et Ève|Bouddha|Guerre froide|Guerre du Vietnam|Guerre de Sécession|Conquête de l'Ouest|Cow-boy|
    Ruée vers l'or|Billy the Kid|Al Capone|Bonnie et Clyde|Révolution industrielle|Krach de 1929|Ninja|Geisha|
    Barbe Noire|Héraclès|Achille|Ulysse|Poséidon|Hadès|Athéna|Aphrodite|Apollon|Arès|Méduse (mythologie)|Minotaure|
    Icare|Pégase|Cyclope|Cheval de Troie|Cerbère|Phénix|Centaure|Sisyphe|Œdipe|Narcisse (mythologie)|Pandore|Odin|
    Thor|Loki|Ragnarök|Valhalla|Anubis|Osiris|Isis|Rê|Michel-Ange|Raphaël (peintre)|Vincent van Gogh|
    La Nuit étoilée (1889)|Claude Monet|Pablo Picasso|Guernica (Picasso)|Salvador Dalí|Paul Cézanne|Paul Gauguin|
    Auguste Renoir|Edgar Degas|Henri de Toulouse-Lautrec|Auguste Rodin|Le Penseur|Camille Claudel|Gustav Klimt|
    Edvard Munch|Le Cri|Johannes Vermeer|La Jeune Fille à la perle|Rembrandt|Frida Kahlo|Andy Warhol|Banksy|
    René Magritte|Henri Matisse|Eugène Delacroix|La Liberté guidant le peuple|Le Radeau de la Méduse|Vénus de Milo|
    David (Michel-Ange)|La Cène (Léonard de Vinci)|Homme de Vitruve|La Naissance de Vénus (Botticelli)|
    Impressionnisme|Surréalisme|Graffiti|Origami|Peinture (art)|Sculpture|Architecture|Jean-Sébastien Bach|
    Frédéric Chopin|Antonio Vivaldi|Les Quatre Saisons|Claude Debussy|Maurice Ravel|Boléro (Ravel)|Georges Bizet|
    Carmen (opéra)|Piotr Ilitch Tchaïkovski|Le Lac des cygnes|Casse-Noisette|Richard Wagner|Giuseppe Verdi|
    Maria Callas|Luciano Pavarotti|La Flûte enchantée`,
  ].flatMap((theme) => theme.split('|').map((t) => t.trim()));
  const POOL = [...POOL_BASE.filter((t) => t !== 'Fusée'), ...POOL_PLUS]; // « Fusée » est devenu une page d'homonymie

  // Le défi du jour doit être le même pour tous, même chez ceux qui n'ont pas rechargé la page : toute modification
  // de la liste s'applique à partir d'une date.
  const dailyPool = (key) => (key < '2026-12-24' ? POOL_BASE : POOL);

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

  function getName() { return (ACC.me && ACC.me.pseudo) || store.get('name', '') || ''; }
  function profiles() { return store.get('profiles', {}); }
  function profile(name = getName()) {
    const all = profiles();
    return all[name] || { name, rating: 1000, games: 0, rounds: 0, wins: 0, best: 0, totalScore: 0, peak: 1000 };
  }
  function saveProfile(p) { const all = profiles(); all[p.name] = p; store.set('profiles', all); }

  function renderPlayerChip() {
    if (loggedIn()) {
      const m = ACC.me; const t = tierOf(m.rating);
      $('#player-name').innerHTML = nameHtml(m.pseudo, m.equipped, false);
      $('#player-rating').textContent = 'Niv. ' + levelOf(m.xp);
      $('#player-tier-dot').style.background = t.color;
      $('#player-chip').title = `${m.pseudo} · ${t.name} · cote ${m.rating} · ouvrir ton profil`;
      return;
    }
    const name = getName() || 'Se connecter';
    const p = profile();
    const t = tierOf(p.rating);
    $('#player-name').textContent = name;
    $('#player-rating').textContent = getName() ? String(p.rating) : '–';
    $('#player-tier-dot').style.background = t.color;
    $('#player-chip').title = getName() ? `${t.name} · ${p.rating} points de cote (sur cet appareil) · se connecter ou changer de pseudo` : 'Se connecter ou créer un compte';
  }

  function askName(then) {
    openModal(`
      <h2>Ton pseudo</h2>
      <p class="sub">Sans compte, ta progression reste sur cet appareil. <button type="button" class="linklike" id="name-acc">Créer un compte ou se connecter</button></p>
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
    $('#name-acc').addEventListener('click', () => accountModal('signup', then));
  }

  function requireName(fn) { if (loggedIn() || getName()) fn(); else accountModal('signup', fn); }

  // ---------- Comptes (pseudo + mot de passe) et progression ----------
  // Le compte est celui du studio (pseudo + mot de passe, sans e-mail), commun à tous ses jeux.
  // Tous les gains (XP, Liens, cote, défis, badges, achats) sont calculés par le serveur.
  const REFRESH_MS = 24 * 3600 * 1000; // le jeton (30 jours) est prolongé une fois par jour de jeu
  const PSEUDO_RE = /^[A-Za-z0-9_-]{3,20}$/;
  const ACC = { session: store.get('session', null), me: null, owned: new Set(), shop: null, quests: null, refreshing: null };
  // Ancienne session (Supabase, avant le déménagement) : il faut se reconnecter une fois.
  if (ACC.session && !ACC.session.token) {
    ACC.session = null; store.set('session', null);
    setTimeout(() => toast('Ricochet a déménagé : reconnecte-toi avec ton pseudo et ton mot de passe habituels.'), 800);
  }
  const loggedIn = () => !!(ACC.session && ACC.me);
  const levelOf = (xp) => Math.max(1, Math.floor((1 + Math.sqrt(1 + (Number(xp) || 0) / 62.5)) / 2));
  const xpFor = (l) => 250 * l * (l - 1);
  const KINDS = ['trail', 'theme', 'frame', 'title', 'effect'];
  const KIND_LABEL = { trail: 'Traces', theme: 'Lecture', frame: 'Cadres', title: 'Titres', effect: 'Victoire' };
  const KIND_HINT = {
    trail: 'Le style de ton chemin : à côté de l\'article, dans les bilans et dans les récaps des autres joueurs.',
    theme: 'L\'habillage des articles pendant que tu joues.',
    frame: 'Autour de ton pseudo, dans les classements et les salons.',
    title: 'Affiché à côté de ton pseudo.',
    effect: 'Joué à chaque cible atteinte.',
  };
  const DEFAULT_ITEM = { trail: 'trail-classique', theme: 'theme-clair', title: 'title-explorateur' };
  const TITLE_NAMES = {
    'title-explorateur': 'Explorateur', 'title-bibliothecaire': 'Bibliothécaire', 'title-speleologue': 'Spéléologue des liens',
    'title-homonymies': 'Roi des homonymies', 'title-meteore': 'Météore', 'title-champion': 'Champion de salon', 'title-encyclopediste': 'Encyclopédiste',
  };
  const BADGES = [
    ['premiere', 'Premier ricochet', 'Gagner une première manche'],
    ['eclair', 'Éclair', 'Atteindre une cible en moins de 30 secondes'],
    ['trois-clics', 'Trois clics', 'Atteindre une cible en 3 clics ou moins'],
    ['cinq-mille', 'Sans faute', 'Marquer 5 000 points sur une manche'],
    ['sans-retour', 'Sans retour', 'Gagner 10 manches sans utiliser Retour'],
    ['fidele', 'Fidèle', 'Gagner 7 défis du jour'],
    ['serie7', 'Série de 7', 'Gagner au moins une manche 7 jours de suite'],
    ['podium', 'Premier du salon', 'Arriver premier en multijoueur'],
    ['centurion', 'Centurion', 'Jouer 100 manches'],
    ['niveau10', 'Niveau 10', 'Atteindre le niveau 10'],
  ];
  const badgeName = (k) => (BADGES.find((b) => b[0] === k) || [k, k])[1];
  const ICON = {
    link: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>',
    flame: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c.6 3.6 5.5 6 5.5 11.2A5.5 5.5 0 0 1 6.5 13.5c0-2.6 1.4-4 2.3-5.6.9 1.3 1.4 2.6 1.4 4 1.6-1.6 2.3-5 1.8-9.9z" fill="currentColor"/></svg>',
    lock: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 11V8a5 5 0 0 1 10 0v3M5.5 11h13v10h-13z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/></svg>',
  };
  const coinsHtml = (n) => `<span class="coins">${ICON.link}${fmtNum(n)}</span>`;

  function serverMessage(j, status) {
    const m = String((j && j.message) || '');
    const data = (j && j.data) || {};
    const code = (f) => String((data[f] && data[f].code) || '');
    if (code('pseudo') === 'validation_not_unique') return 'Ce pseudo est déjà pris.';
    if (code('pseudo')) return 'Pseudo : 3 à 20 caractères, lettres sans accent, chiffres, - ou _.';
    if (code('password')) return 'Mot de passe trop court : 6 caractères minimum.';
    if (status === 429) return 'Trop de tentatives : réessaie dans quelques minutes.';
    if (/failed to authenticate/i.test(m)) return 'Pseudo ou mot de passe incorrect.';
    if (status === 401) return m && !/^[A-Za-z ,.']+$/.test(m) ? m : 'Ta session a expiré : reconnecte-toi.';
    if (status === 404 && /requested resource|not found/i.test(m)) return 'Les comptes ne sont pas encore installés sur le serveur.';
    if (status >= 500 || !m) return 'Erreur du serveur (' + status + ').';
    return m;
  }

  async function pbReq(path, { method = 'POST', body, token } = {}) {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = token;
    const ctl = new AbortController();
    const to = setTimeout(() => ctl.abort(), 12000);
    let r;
    try {
      r = await fetch(PB + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal: ctl.signal });
    } catch { throw new Error('Serveur des comptes injoignable : vérifie ta connexion. Il se repose aussi chaque nuit ' + NUIT + ' (heure de Paris).'); } finally { clearTimeout(to); }
    const txt = await r.text();
    let j = null;
    try { j = txt ? JSON.parse(txt) : null; } catch { /* réponse vide */ }
    if (!r.ok) { const e = new Error(serverMessage(j, r.status)); e.status = r.status; throw e; }
    return j;
  }

  function saveSession(j) {
    ACC.session = { token: j.token, uid: j.record && j.record.id, refreshAt: Date.now() + REFRESH_MS };
    store.set('session', ACC.session);
  }

  async function accessToken() {
    if (!ACC.session) return null;
    if (Date.now() < ACC.session.refreshAt) return ACC.session.token;
    // Un autre onglet a peut-être déjà prolongé la session.
    const fresh = store.get('session', null);
    if (fresh && fresh.uid === ACC.session.uid && Date.now() < fresh.refreshAt) { ACC.session = fresh; return fresh.token; }
    if (!ACC.refreshing) {
      ACC.refreshing = pbReq('/collections/users/auth-refresh', { token: ACC.session.token })
        .then((j) => { saveSession(j); return ACC.session.token; })
        .catch((e) => { if (e.status === 401 || e.status === 403 || e.status === 404) dropSession('Ta session a expiré : reconnecte-toi.'); throw e; })
        .finally(() => { ACC.refreshing = null; });
    }
    return ACC.refreshing;
  }

  // Les fonctions du jeu sur le serveur : POST /api/ricochet/<fonction> (mêmes noms qu'avant)
  async function rpc(fn, args = {}, auth = true) {
    const token = auth && ACC.session ? await accessToken() : null;
    try {
      return await pbReq('/ricochet/' + fn, { body: args, token });
    } catch (e) {
      if (e.status === 401 && token) dropSession('Ta session a expiré : reconnecte-toi.');
      throw e;
    }
  }

  async function signUp(pseudo, pass) {
    pseudo = pseudo.trim();
    if (!PSEUDO_RE.test(pseudo)) throw new Error('Pseudo : 3 à 20 caractères, lettres sans accent, chiffres, - ou _.');
    if (pass.length < 6) throw new Error('Mot de passe trop court : 6 caractères minimum.');
    const free = await rpc('pseudo_available', { p: pseudo }, false);
    if (!free) throw new Error('Ce pseudo est déjà pris.');
    await pbReq('/collections/users/records', { body: { pseudo, password: pass, passwordConfirm: pass } });
    await logIn(pseudo, pass);
  }

  async function logIn(pseudo, pass) {
    pseudo = pseudo.trim();
    if (!pseudo || !pass) throw new Error('Entre ton pseudo et ton mot de passe.');
    saveSession(await pbReq('/collections/users/auth-with-password', { body: { identity: pseudo, password: pass } }));
    await loadMe();
  }

  function logOut() { dropSession(); }

  function dropSession(msg) {
    const was = !!ACC.session;
    ACC.session = null; ACC.me = null; ACC.owned = new Set(); ACC.quests = null;
    store.set('session', null);
    applyCosmetics(); renderPlayerChip(); renderMeStrip();
    if (msg && was) toast(msg, true);
    if (!$('#profile').hidden) renderProfile();
  }

  async function loadMe() {
    if (!ACC.session) return null;
    let r;
    try { r = await rpc('moi'); } catch (e) { if (e.status === 401) return null; throw e; }
    if (!r || !r.profile) { dropSession('Compte introuvable.'); return null; }
    ACC.me = r.profile;
    ACC.owned = new Set(r.owned || []);
    applyCosmetics(); renderPlayerChip(); renderMeStrip();
    return ACC.me;
  }
  async function loadShop() {
    if (!ACC.shop) ACC.shop = await rpc('boutique', {}, false);
    return ACC.shop;
  }
  async function loadQuests() {
    if (!loggedIn()) return null;
    ACC.quests = await rpc('my_quests');
    return ACC.quests;
  }

  // ---------- Cosmétiques ----------
  const eqId = (k) => (ACC.me && ACC.me.equipped && ACC.me.equipped[k]) || '';
  const cosKey = (id) => (id ? String(id).replace(/^[a-z]+-/, '') : '');
  const myTrail = () => cosKey(eqId('trail'));
  function myCos() { return loggedIn() ? { trail: eqId('trail'), frame: eqId('frame'), title: eqId('title'), effect: eqId('effect') } : null; }
  function cleanCos(c) {
    if (!c || typeof c !== 'object') return null;
    const out = {};
    for (const k of ['trail', 'frame', 'title', 'effect']) if (typeof c[k] === 'string' && new RegExp('^' + k + '-[a-z0-9-]{1,24}$').test(c[k])) out[k] = c[k];
    return out;
  }
  function nameHtml(name, cos, withTitle = true) {
    const fr = cos && cosKey(cos.frame);
    const ti = withTitle && cos && TITLE_NAMES[cos.title];
    return `<span class="pz${fr ? ' fr-' + esc(fr) : ''}">${esc(name)}</span>${ti ? ` <span class="ptitle">${esc(ti)}</span>` : ''}`;
  }
  function applyCosmetics() {
    const th = cosKey(eqId('theme'));
    const art = $('#article');
    if (th && th !== 'clair') art.dataset.paper = th; else delete art.dataset.paper;
    const tr = myTrail();
    if (tr && tr !== 'classique') $('#trail').dataset.trail = tr; else delete $('#trail').dataset.trail;
  }

  // Effets de victoire
  const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function playEffect(id, behind = false) {
    const k = cosKey(id);
    if (!k || reduceMotion()) return;
    const layer = document.createElement('div');
    layer.className = behind ? 'fx fx-bg' : 'fx';
    layer.setAttribute('aria-hidden', 'true');
    const W = window.innerWidth, H = window.innerHeight;
    const rnd = (a, b) => a + Math.random() * (b - a);
    if (k === 'confettis' || k === 'etoiles') {
      const colors = k === 'etoiles' ? ['#f5b700', '#ffd84d', '#fff3b0', '#8ea2ff'] : ['#1d3fd8', '#ff5a3c', '#f5b700', '#14a06a', '#8ea2ff'];
      const n = k === 'etoiles' ? 36 : 90;
      for (let i = 0; i < n; i++) {
        const el = document.createElement('i');
        if (k === 'etoiles') { el.className = 'star'; el.textContent = '★'; el.style.setProperty('--s', rnd(14, 30) + 'px'); }
        el.style.setProperty('--x', rnd(0, 100) + 'vw');
        el.style.setProperty('--dx', rnd(-15, 15) + 'vw');
        el.style.setProperty('--r', rnd(-720, 720) + 'deg');
        el.style.setProperty('--d', rnd(1.6, 3) + 's');
        el.style.setProperty('--w', rnd(0, 0.6) + 's');
        el.style.setProperty('--c', colors[i % colors.length]);
        layer.appendChild(el);
      }
    } else if (k === 'ricochet') {
      const ball = document.createElement('b');
      ball.className = 'ball';
      layer.appendChild(ball);
      const ground = H * 0.62; const n = 5; const dur = 2200;
      const frames = [{ transform: `translate(${-40}px, ${ground - 140}px)`, easing: 'ease-in', offset: 0 }];
      for (let i = 0; i < n; i++) {
        const x = (W / (n - 0.5)) * (i + 0.5);
        const off = (i + 1) / (n + 0.5);
        frames.push({ transform: `translate(${x}px, ${ground}px)`, easing: 'ease-out', offset: off });
        const top = ground - (150 - i * 22);
        frames.push({ transform: `translate(${x + W / (n - 0.5) / 2}px, ${top}px)`, easing: 'ease-in', offset: Math.min(0.99, off + 0.5 / (n + 0.5)) });
        const ring = document.createElement('span');
        ring.className = 'ring';
        ring.style.left = x + 11 + 'px'; ring.style.top = ground + 11 + 'px';
        ring.style.setProperty('--w', (off * dur) / 1000 + 's');
        layer.appendChild(ring);
      }
      frames.push({ transform: `translate(${W + 40}px, ${ground - 40}px)`, offset: 1 });
      try { ball.animate(frames, { duration: dur, fill: 'forwards' }); } catch { /* animation indisponible */ }
    } else if (k === 'bulles') {
      for (let i = 0; i < 40; i++) {
        const el = document.createElement('i');
        el.className = 'bubble';
        el.style.setProperty('--x', rnd(0, 100) + 'vw');
        el.style.setProperty('--s', rnd(14, 46) + 'px');
        el.style.setProperty('--dx', rnd(-8, 8) + 'vw');
        el.style.setProperty('--d', rnd(2, 3.2) + 's');
        el.style.setProperty('--w', rnd(0, 0.8) + 's');
        layer.appendChild(el);
      }
    } else if (k === 'feux') {
      const colors = ['#ff5a3c', '#f5b700', '#14a06a', '#8ea2ff', '#ff7ac8'];
      for (let b = 0; b < 5; b++) {
        const cx = rnd(15, 85), cy = rnd(15, 55), w = b * 0.45, c = colors[b % colors.length];
        for (let i = 0; i < 26; i++) {
          const el = document.createElement('i');
          el.className = 'spark';
          const a = (i / 26) * Math.PI * 2, r = rnd(90, 170);
          el.style.left = cx + 'vw'; el.style.top = cy + 'vh';
          el.style.setProperty('--tx', Math.cos(a) * r + 'px');
          el.style.setProperty('--ty', Math.sin(a) * r + 'px');
          el.style.setProperty('--w', w + 's');
          el.style.setProperty('--c', c);
          layer.appendChild(el);
        }
      }
    } else if (k === 'liens') {
      const words = ['Lune', 'Jazz', 'Chat', 'Paris', 'Volcan', 'Napoléon', 'Astéroïde', 'Baleine', 'Pizza', 'Égypte', 'Football', 'Mozart', 'Soleil', 'Dinosaure'];
      for (let i = 0; i < 34; i++) {
        const el = document.createElement('i');
        el.className = 'word';
        el.textContent = words[i % words.length];
        el.style.setProperty('--x', rnd(0, 92) + 'vw');
        el.style.setProperty('--dx', rnd(-4, 4) + 'vw');
        el.style.setProperty('--r', rnd(-40, 40) + 'deg');
        el.style.setProperty('--s', rnd(14, 24) + 'px');
        el.style.setProperty('--d', rnd(1.8, 3) + 's');
        el.style.setProperty('--w', rnd(0, 0.7) + 's');
        layer.appendChild(el);
      }
    } else return;
    document.body.appendChild(layer);
    setTimeout(() => layer.remove(), 3800);
  }
  // Fin de partie multijoueur : l'effet de victoire du gagnant joue en fond, trois fois.
  let finalFxTimer = 0;
  function playWinnerEffect(st) {
    clearInterval(finalFxTimer);
    const best = sortedPlayers(st)[0];
    const fx = best && best.total > 0 && cleanCos(best.cos);
    if (!fx || !fx.effect) return;
    let n = 0;
    playEffect(fx.effect, true);
    finalFxTimer = setInterval(() => { if (++n >= 3 || !MP.state || MP.state.phase !== 'final') { clearInterval(finalFxTimer); return; } playEffect(fx.effect, true); }, 3600);
  }

  // ---------- Enregistrement des manches et gains ----------
  function submitRound(res, mode, extra = {}) {
    if (!loggedIn()) return null;
    const path = (res.path || []).slice(0, 300).map((t) => String(t).slice(0, 200));
    if (!path.length) path.push(res.start);
    path[0] = res.start;
    if (res.won) { if (path.length < 2) path.push(res.target); path[path.length - 1] = res.target; }
    const body = {
      mode, start: res.start, target: res.target, path,
      clicks: Math.max(res.clicks || 0, path.length - 1), elapsed: Math.round(res.elapsed || 0),
      cheats: res.cheats || 0, won: !!res.won, ...extra,
    };
    const before = { rating: ACC.me.rating, xp: ACC.me.xp, coins: ACC.me.coins };
    return rpc('submit_round', { p: body })
      .then(async (g) => {
        g.before = before;
        try { await loadMe(); } catch { /* on garde l'ancien profil */ }
        if (!$('#profile').hidden) renderProfile();
        celebrate(g);
        return g;
      })
      .catch((e) => { toast('Manche non enregistrée : ' + e.message, true); return null; });
  }

  function levelBar(xp) {
    const l = levelOf(xp); const a = xpFor(l); const b = xpFor(l + 1);
    const pct = Math.max(0, Math.min(100, ((xp - a) / (b - a)) * 100));
    return `<div class="lvl"><b>Niv. ${l}</b><div class="xpbar"><i style="width:${pct.toFixed(1)}%"></i></div><small>${fmtNum(xp - a)} / ${fmtNum(b - a)} XP</small></div>`;
  }

  function gainsHtml(g) {
    if (!g) return '<span class="muted">Manche non enregistrée.</span>';
    const parts = [`<span class="gain xp">+${fmtNum(g.xp)} XP</span>`];
    if (g.coins) parts.push(`<span class="gain coins">+${coinsHtml(g.coins)} Liens</span>`);
    if (g.custom) parts.push('<span class="gain">Parcours choisi : ni Liens ni cote</span>');
    else if (g.rating_delta) parts.push(`<span class="gain ${g.rating_delta > 0 ? 'up' : 'down'}">Cote ${fmtNum(g.rating)} (${g.rating_delta > 0 ? '+' : ''}${g.rating_delta})</span>`);
    if (g.streak_bonus) parts.push(`<span class="gain streak">${ICON.flame}série : +${g.streak_bonus} Liens</span>`);
    return parts.join('') + (ACC.me ? levelBar(ACC.me.xp) : '');
  }

  // Résumé de plusieurs manches (fin de partie)
  function totalGainsHtml(list) {
    const ok = list.filter(Boolean);
    if (!ok.length) return '<span class="muted">Partie non enregistrée.</span>';
    const sum = (k) => ok.reduce((a, g) => a + (Number(g[k]) || 0), 0);
    const delta = sum('rating_delta'); const last = ok[ok.length - 1];
    const parts = [`<span class="gain xp">+${fmtNum(sum('xp'))} XP</span>`];
    if (sum('coins')) parts.push(`<span class="gain coins">+${coinsHtml(sum('coins'))} Liens</span>`);
    if (!last.custom) parts.push(`<span class="gain ${delta >= 0 ? 'up' : 'down'}">Cote ${fmtNum(ok[0].before.rating)} → ${fmtNum(last.rating)} (${delta >= 0 ? '+' : ''}${delta})</span>`);
    return parts.join('') + (ACC.me ? levelBar(ACC.me.xp) : '');
  }

  function fillGains(sel, promise) {
    if (!promise) return;
    promise.then((g) => { const el = document.querySelector(sel); if (el) el.innerHTML = gainsHtml(g); });
  }

  // Cartes de récompense (montée de niveau, défis terminés, badges)
  function rewardCard(title, text, gold) {
    const box = $('#rewards');
    const el = document.createElement('div');
    el.className = 'reward' + (gold ? ' gold' : '');
    el.innerHTML = `<b>${esc(title)}</b><span>${esc(text)}</span>`;
    box.appendChild(el);
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 400); }, 5200);
  }
  function celebrate(g) {
    if (!g) return;
    if (g.level_up) rewardCard(`Niveau ${g.level} !`, 'Nouveaux objets à débloquer dans la boutique.', true);
    for (const q of g.quests || []) rewardCard('Défi réussi', `${q.label} · +${q.coins} Liens, +${q.xp} XP`);
    for (const b of g.badges || []) rewardCard('Nouveau badge', badgeName(b), true);
  }

  // ---------- Fenêtre de connexion ----------
  function accountModal(tab = 'signup', then = null) {
    const last = store.get('lastPseudo', '');
    const signup = tab === 'signup';
    openModal(`
      <h2>Ton compte</h2>
      <p class="sub">Un pseudo et un mot de passe, sans e-mail. Ta progression, tes Liens et tes cosmétiques te suivent sur ordinateur, téléphone et tablette.</p>
      <div class="seg acc-tabs" id="acc-tabs">
        <button type="button" data-v="signup" aria-pressed="${signup}">Créer un compte</button>
        <button type="button" data-v="login" aria-pressed="${!signup}">Se connecter</button>
      </div>
      <form id="acc-form" novalidate>
        <label class="field-label" for="acc-pseudo">Pseudo</label>
        <input class="name-input" id="acc-pseudo" maxlength="20" autocomplete="username" autocapitalize="off" spellcheck="false" value="${esc(signup ? (getName() && PSEUDO_RE.test(getName()) ? getName() : '') : last)}" placeholder="Ex. ExploraWiki">
        ${signup ? '<p class="hint acc-hint">3 à 20 caractères : lettres sans accent, chiffres, - et _.</p>' : ''}
        <label class="field-label" for="acc-pass">Mot de passe</label>
        <div class="pass-row"><input class="name-input" id="acc-pass" type="password" minlength="6" autocomplete="${signup ? 'new-password' : 'current-password'}"><button type="button" class="pass-eye" data-eye aria-pressed="false">Afficher</button></div>
        ${signup ? `<label class="field-label" for="acc-pass2">Confirme le mot de passe</label>
        <div class="pass-row"><input class="name-input" id="acc-pass2" type="password" minlength="6" autocomplete="new-password"><button type="button" class="pass-eye" data-eye aria-pressed="false">Afficher</button></div>
        <p class="hint acc-warn">Pas d'e-mail, donc pas de récupération possible : garde bien ton mot de passe.</p>` : ''}
        <p class="form-error" id="acc-err" role="alert"></p>
        <div class="modal-actions"><button class="btn btn-primary" id="acc-go" type="submit">${signup ? 'Créer mon compte' : 'Se connecter'}</button></div>
      </form>
      <p class="hint acc-guest">Ou <button type="button" class="linklike" id="acc-guest">jouer sans compte</button> : ta progression reste alors sur cet appareil.</p>`);
    $('#acc-tabs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && b.dataset.v !== tab) accountModal(b.dataset.v, then); });
    const first = $('#acc-pseudo').value ? $('#acc-pass') : $('#acc-pseudo');
    setTimeout(() => first.focus(), 30);
    $('#acc-guest').addEventListener('click', () => askName(then));
    // Afficher / masquer le mot de passe (les deux champs à la fois)
    $('#acc-form').querySelectorAll('[data-eye]').forEach((b) => b.addEventListener('click', () => {
      const show = b.getAttribute('aria-pressed') !== 'true';
      $('#acc-form').querySelectorAll('.pass-row input').forEach((i) => { i.type = show ? 'text' : 'password'; });
      $('#acc-form').querySelectorAll('[data-eye]').forEach((x) => { x.setAttribute('aria-pressed', String(show)); x.textContent = show ? 'Masquer' : 'Afficher'; });
    }));
    $('#acc-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const err = $('#acc-err'); const go = $('#acc-go');
      const pseudo = $('#acc-pseudo').value; const pass = $('#acc-pass').value;
      err.textContent = '';
      if (signup && pass !== $('#acc-pass2').value) { err.textContent = 'Les deux mots de passe ne sont pas identiques.'; return; }
      go.disabled = true; go.textContent = signup ? 'Création…' : 'Connexion…';
      try {
        if (signup) await signUp(pseudo, pass); else await logIn(pseudo, pass);
        store.set('lastPseudo', ACC.me.pseudo);
        closeModal();
        toast(signup ? `Bienvenue ${ACC.me.pseudo} !` : `Content de te revoir, ${ACC.me.pseudo}.`);
        afterLogin();
        if (then) then();
      } catch (ex) {
        err.textContent = ex.message || 'Erreur inconnue.';
        go.disabled = false; go.textContent = signup ? 'Créer mon compte' : 'Se connecter';
      }
    });
  }

  function afterLogin() {
    loadQuests().then(renderMeStrip).catch(() => {});
    if (MP.channel && MP.joined) sendHello(); // mettre à jour pseudo et cosmétiques dans le salon
    if (!$('#board').hidden) renderBoard();
    if (!$('#profile').hidden) renderProfile();
  }

  // ---------- Bandeau de progression (accueil) ----------
  function renderMeStrip() {
    const box = $('#me-strip');
    if (!box) return;
    if (!loggedIn()) {
      box.className = 'me-strip guest';
      box.innerHTML = `<div class="ms-text"><b>Gagne des choses en jouant.</b> Avec un compte (pseudo + mot de passe, sans e-mail) : XP et niveaux, Liens à dépenser en cosmétiques, défis du jour et de la semaine, badges, classement mondial. Et ta progression te suit sur tous tes appareils.</div>
        <div class="ms-actions"><button class="btn btn-primary" type="button" data-acc="signup">Créer un compte</button><button class="btn btn-light" type="button" data-acc="login">Se connecter</button></div>`;
      return;
    }
    const m = ACC.me;
    const daily = (ACC.quests || []).filter((q) => q.period === 'day');
    const done = daily.filter((q) => q.claimed).length;
    box.className = 'me-strip';
    box.innerHTML = `<div class="ms-who">${nameHtml(m.pseudo, m.equipped)}</div>
      ${levelBar(m.xp)}
      <span class="pill">${coinsHtml(m.coins)} Liens</span>
      <span class="pill${m.streak ? ' hot' : ''}" title="Jours d'affilée avec au moins une manche gagnée">${ICON.flame}${m.streak} j</span>
      ${daily.length ? `<span class="pill">Défis du jour ${done}/${daily.length}</span>` : ''}
      <button class="btn btn-light" type="button" data-goto="profile">Profil et boutique</button>`;
  }
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-acc]');
    if (a) { accountModal(a.dataset.acc); return; }
    const g = e.target.closest('[data-goto]');
    if (g) leaveGameGuard(() => showScreen(g.dataset.goto));
  });

  // ---------- Écran Profil : défis, badges, boutique ----------
  let shopTab = 'trail';
  function itemState(it) {
    const m = ACC.me;
    const lvl = levelOf(m.xp);
    const unlocked = lvl >= it.min_level && (!it.badge || (m.badges || []).includes(it.badge));
    const owned = it.price > 0 ? ACC.owned.has(it.id) : unlocked;
    const equipped = eqId(it.kind) ? eqId(it.kind) === it.id : DEFAULT_ITEM[it.kind] === it.id;
    return { unlocked, owned, equipped };
  }
  function itemPreview(it) {
    const k = cosKey(it.id);
    if (it.kind === 'trail') return `<div class="route-line mini" data-trail="${esc(k)}"><span class="stop first">Chat</span><span class="arrow">→</span><span class="stop">Lune</span><span class="arrow">→</span><span class="stop last">Jazz</span></div>`;
    if (it.kind === 'theme') return `<div class="paper mini"${k !== 'clair' ? ` data-paper="${esc(k)}"` : ''}><b>Astéroïde</b><span>Un <a>astéroïde</a> est une <a>planète mineure</a> du <a>Système solaire</a>…</span></div>`;
    if (it.kind === 'frame') return `<div class="prev-name">${nameHtml(ACC.me.pseudo, { frame: it.id }, false)}</div>`;
    if (it.kind === 'title') return `<div class="prev-name">${nameHtml(ACC.me.pseudo, { title: it.id })}</div>`;
    return `<button type="button" class="chip-btn" data-fx="${esc(it.id)}">Voir l'effet</button>`;
  }
  function itemCard(it) {
    const s = itemState(it);
    let action;
    if (s.equipped) action = (it.kind === 'frame' || it.kind === 'title' || it.kind === 'effect') && eqId(it.kind) ? `<button class="btn btn-light" type="button" data-unequip="${esc(it.kind)}">Retirer</button>` : '<span class="owned-tag">Équipé</span>';
    else if (s.owned) action = `<button class="btn btn-primary" type="button" data-equip="${esc(it.id)}" data-kind="${esc(it.kind)}">Équiper</button>`;
    else if (!s.unlocked) action = `<span class="lock">${ICON.lock}${it.badge ? `Badge « ${esc(badgeName(it.badge))} »` : `Niveau ${it.min_level}`}</span>`;
    else action = `<button class="btn btn-accent" type="button" data-buy="${esc(it.id)}" ${ACC.me.coins < it.price ? 'disabled' : ''}>${coinsHtml(it.price)}</button>`;
    const meta = it.price > 0 ? (s.owned ? 'Acheté' : `${fmtNum(it.price)} Liens${it.min_level > 1 ? ` · dès le niveau ${it.min_level}` : ''}`) : it.badge ? `Offert avec le badge « ${badgeName(it.badge)} »` : it.min_level > 1 ? `Offert au niveau ${it.min_level}` : 'Gratuit';
    return `<div class="item${s.equipped ? ' equipped' : ''}${!s.unlocked && !s.owned ? ' locked' : ''}">
      <div class="item-prev">${itemPreview(it)}</div>
      <div class="item-name"><b>${esc(it.name)}</b><small>${esc(meta)}</small></div>
      <div class="item-act">${action}</div>
    </div>`;
  }
  function questHtml(q) {
    const pct = Math.round((Math.min(q.progress, q.goal) / q.goal) * 100);
    const prog = q.goal >= 1000 ? `${fmtNum(q.progress)} / ${fmtNum(q.goal)}` : `${q.progress}/${q.goal}`;
    return `<li class="quest${q.claimed ? ' done' : ''}">
      <div class="q-top"><span>${esc(q.label)}</span><small>${q.claimed ? 'Réussi' : `+${q.reward_coins} Liens · +${q.reward_xp} XP`}</small></div>
      <div class="xpbar"><i style="width:${q.claimed ? 100 : pct}%"></i></div><small class="muted">${q.claimed ? '' : prog}</small>
    </li>`;
  }

  let profileToken = 0;
  async function renderProfile() {
    const box = $('#pf');
    if (!loggedIn()) {
      box.innerHTML = `<div class="pf-guest">
        <h1>Ton profil</h1>
        <p>Crée un compte pour gagner de l'XP et des Liens à chaque partie, relever des défis chaque jour et chaque semaine, collectionner des badges et débloquer des cosmétiques : traces de chemin, habillages des articles, cadres de pseudo, titres et effets de victoire.</p>
        <p class="hint">Juste un pseudo et un mot de passe, sans e-mail. Ta progression te suit sur tous tes appareils.</p>
        <div class="modal-actions"><button class="btn btn-primary" type="button" data-acc="signup">Créer un compte</button><button class="btn btn-light" type="button" data-acc="login">Se connecter</button></div>
      </div>`;
      return;
    }
    const my = ++profileToken;
    const m = ACC.me;
    const t = tierOf(m.rating);
    box.innerHTML = `
      <div class="pf-head">
        <div class="pf-id">
          <h1>${nameHtml(m.pseudo, m.equipped)}</h1>
          <p class="muted"><span class="tier-badge"><i style="background:${t.color}"></i>${t.name}</span> · cote ${fmtNum(m.rating)} (record ${fmtNum(m.peak)}) · membre depuis le ${new Date(m.created_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
          ${levelBar(m.xp)}
        </div>
        <div class="pf-stats">
          <div class="fact"><b>${coinsHtml(m.coins)}</b><span>Liens</span></div>
          <div class="fact"><b>${ICON.flame}${m.streak} j</b><span>série (record ${m.best_streak})</span></div>
          <div class="fact"><b>${fmtNum(m.wins)}</b><span>cibles sur ${fmtNum(m.rounds)} manches</span></div>
          <div class="fact"><b>${fmtNum(m.best)}</b><span>meilleure manche</span></div>
        </div>
      </div>
      <div class="pf-grid">
        <div class="lobby-panel"><h2>Défis</h2><div id="pf-quests"><p class="hint">Chargement…</p></div></div>
        <div class="lobby-panel"><h2>Badges <small class="muted">${(m.badges || []).length}/${BADGES.length}</small></h2>
          <ul class="badges">${BADGES.map(([k, n, d]) => `<li class="${(m.badges || []).includes(k) ? 'got' : ''}" title="${esc(d)}"><i class="bd bd-${k}"></i><b>${esc(n)}</b><small>${esc(d)}</small></li>`).join('')}</ul>
        </div>
      </div>
      <div class="lobby-panel friends-panel">
        <h2>Amis</h2>
        <form class="input-row" id="fr-form">
          <input id="fr-input" type="text" maxlength="20" placeholder="Pseudo d'un ami" autocomplete="off" autocapitalize="off" spellcheck="false">
          <button class="btn btn-primary" type="submit">Ajouter</button>
        </form>
        <p class="form-error" id="fr-err" role="alert"></p>
        <ul class="friends" id="pf-friends"><li class="hint">Chargement…</li></ul>
        <p class="hint">Tes amis apparaissent aussi dans l'onglet « Amis » du classement. Pas besoin qu'ils acceptent : c'est comme suivre un joueur.</p>
      </div>
      <div class="lobby-panel shop-panel">
        <div class="shop-head"><h2>Boutique</h2><span class="pill">${coinsHtml(m.coins)} Liens</span></div>
        <div class="seg" id="seg-shop">${KINDS.map((k) => `<button type="button" data-v="${k}" aria-pressed="${k === shopTab}">${KIND_LABEL[k]}</button>`).join('')}</div>
        <p class="hint">${esc(KIND_HINT[shopTab])} Les Liens se gagnent en jouant : manches gagnées, défis, séries de jours et montées de niveau.</p>
        <div class="shop" id="pf-shop"><p class="hint">Chargement…</p></div>
      </div>
      <div class="pf-account">
        <button class="btn btn-light" type="button" id="pf-logout">Se déconnecter</button>
        <button class="btn btn-ghost danger" type="button" id="pf-delete">Supprimer mon compte</button>
      </div>`;
    $('#seg-shop').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { shopTab = b.dataset.v; renderProfile(); } });
    $('#pf-logout').addEventListener('click', () => { logOut(); toast('Déconnecté.'); renderProfile(); });
    $('#pf-delete').addEventListener('click', confirmDelete);
    $('#fr-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const inp = $('#fr-input'); const v = inp.value.trim();
      if (!v) return;
      $('#fr-err').textContent = '';
      try { const name = await rpc('add_friend', { p: v }); inp.value = ''; toast(`${name} ajouté à tes amis.`); renderFriends(); }
      catch (ex) { $('#fr-err').textContent = ex.message; }
    });
    $('#pf-friends').addEventListener('click', async (e) => {
      const b = e.target.closest('[data-unfriend]');
      if (!b) return;
      b.disabled = true;
      try { await rpc('remove_friend', { p: b.dataset.unfriend }); renderFriends(); } catch (ex) { toast(ex.message, true); b.disabled = false; }
    });
    renderFriends();

    loadQuests().then((qs) => {
      if (my !== profileToken || !$('#pf-quests')) return;
      const day = qs.filter((q) => q.period === 'day'); const week = qs.filter((q) => q.period === 'week');
      $('#pf-quests').innerHTML = `<h3>Aujourd'hui <small class="muted">nouveaux défis à minuit</small></h3><ul class="quests">${day.map(questHtml).join('')}</ul>
        <h3>Cette semaine <small class="muted">nouveaux défis lundi</small></h3><ul class="quests">${week.map(questHtml).join('')}</ul>
        <p class="hint">Les défis se valident tout seuls à la fin d'une manche. Les parcours choisis à la main ne comptent pas.</p>`;
      renderMeStrip();
    }).catch((e) => { if ($('#pf-quests')) $('#pf-quests').innerHTML = `<p class="hint">${esc(e.message)}</p>`; });

    loadShop().then((items) => {
      if (my !== profileToken || !$('#pf-shop')) return;
      $('#pf-shop').innerHTML = items.filter((it) => it.kind === shopTab).map(itemCard).join('') || '<p class="hint">Rien ici pour l\'instant.</p>';
    }).catch((e) => { if ($('#pf-shop')) $('#pf-shop').innerHTML = `<p class="hint">${esc(e.message)}</p>`; });
  }

  const ago = (ts) => {
    if (!ts) return 'pas encore joué';
    const m = Math.max(0, (Date.now() - new Date(ts).getTime()) / 60000);
    if (m < 2) return 'joue en ce moment';
    if (m < 60) return `a joué il y a ${Math.round(m)} min`;
    if (m < 1440) return `a joué il y a ${Math.round(m / 60)} h`;
    const d = Math.round(m / 1440);
    return `a joué il y a ${d} jour${d > 1 ? 's' : ''}`;
  };
  async function renderFriends() {
    const box = $('#pf-friends');
    if (!box) return;
    try {
      const list = await rpc('my_friends');
      if (!$('#pf-friends')) return;
      box.innerHTML = list.length ? list.map((f) => `<li>
          <div class="fr-who"><div>${nameHtml(f.pseudo, f.equipped)}${f.follows_me ? ' <span class="tag">t\'a ajouté</span>' : ''}</div>
            <small class="muted">Niv. ${levelOf(f.xp)} · cote ${fmtNum(f.rating)} · ${fmtNum(f.week_points)} pts cette semaine${f.streak ? ` · série ${f.streak} j` : ''} · ${ago(f.last_played)}</small></div>
          <button class="btn-mini" type="button" data-unfriend="${esc(f.pseudo)}" title="Retirer de tes amis">Retirer</button>
        </li>`).join('') : '<li class="hint">Aucun ami pour l\'instant : ajoute-les avec leur pseudo.</li>';
    } catch (e) { box.innerHTML = `<li class="hint">${esc(e.message)}</li>`; }
  }

  $('#pf').addEventListener('click', async (e) => {
    const fx = e.target.closest('[data-fx]');
    if (fx) { playEffect(fx.dataset.fx); return; }
    const buy = e.target.closest('[data-buy]');
    const equip = e.target.closest('[data-equip]');
    const un = e.target.closest('[data-unequip]');
    if (!buy && !equip && !un) return;
    const btn = buy || equip || un;
    btn.disabled = true;
    try {
      if (buy) {
        const it = (ACC.shop || []).find((x) => x.id === buy.dataset.buy);
        await rpc('buy_item', { item: buy.dataset.buy });
        ACC.owned.add(buy.dataset.buy);
        ACC.me.equipped = await rpc('equip_item', { k: it.kind, item: it.id });
        toast(`${it.name} : acheté et équipé !`);
        if (it.kind === 'effect') playEffect(it.id);
      } else if (equip) {
        ACC.me.equipped = await rpc('equip_item', { k: equip.dataset.kind, item: equip.dataset.equip });
      } else {
        ACC.me.equipped = await rpc('equip_item', { k: un.dataset.unequip, item: '' });
      }
      await loadMe();
      if (MP.channel && MP.joined) sendHello();
    } catch (ex) { toast(ex.message, true); }
    renderProfile();
  });

  function confirmDelete() {
    const pseudo = ACC.me.pseudo;
    openModal(`<h2>Supprimer ton compte ?</h2>
      <p class="sub">Ta progression, tes Liens, tes objets et tes parties enregistrées seront effacés définitivement. Pour confirmer, écris ton pseudo : <b>${esc(pseudo)}</b></p>
      <input class="name-input" id="del-input" autocomplete="off" autocapitalize="off" spellcheck="false">
      <div class="modal-actions"><button class="btn btn-accent" id="del-yes" type="button" disabled>Supprimer définitivement</button><button class="btn btn-light" id="del-no" type="button">Annuler</button></div>`);
    const inp = $('#del-input');
    inp.addEventListener('input', () => { $('#del-yes').disabled = inp.value.trim().toLowerCase() !== pseudo.toLowerCase(); });
    $('#del-no').addEventListener('click', closeModal);
    $('#del-yes').addEventListener('click', async () => {
      $('#del-yes').disabled = true;
      try {
        await rpc('delete_my_account');
        dropSession();
        store.set('lastPseudo', '');
        closeModal();
        toast('Compte supprimé.');
        showScreen('home');
      } catch (ex) { toast(ex.message, true); $('#del-yes').disabled = false; }
    });
  }

  // ---------- Partie ----------
  let G = null; // partie en cours
  let R = null; // manche en cours
  let tick = 0;

  // Barème : surtout le temps, avec une pénalité pour chaque clic.
  // 100 % jusqu'à 20 s, puis baisse douce (−1 % toutes les 6 s), jamais sous 40 %.
  // Ex. : 1 min ≈ 4 670, 2 min ≈ 4 170, 3 min ≈ 3 670, 5 min ≈ 2 670, au-delà de 6 min 20 : 2 000.
  function timeFactor(ms) { return Math.min(1, Math.max(0.4, 1 - (ms / 1000 - 20) / 600)); }
  // Pénalité de clics : les 3 premiers sont gratuits, puis −1 % par clic (au plus −50 %).
  // 3 clics : 0 % · 5 : −2 % · 7 : −4 % · 10 : −7 % · 20 : −17 % · 53 et plus : −50 %.
  function clickFactor(clicks) { return Math.max(0.5, 1 - 0.01 * Math.max(0, (clicks || 0) - 3)); }
  function roundScore(r) {
    if (!r.won) return 0;
    return Math.round(MAX_ROUND * timeFactor(r.elapsed) * clickFactor(r.clicks) * Math.pow(0.9, r.cheats || 0));
  }
  // En multijoueur, l'arrivée compte : 3 000 points selon la place, 2 000 selon le temps.
  // La place se perd peu à peu selon le retard sur le premier (en entier à 1 min de retard) :
  // arriver 1 s après lui ne coûte que 1/60 de l'écart de place.
  const GAP_FULL_MS = 60000;
  function multiScore(rank, nPlayers, ms, cheats, clicks, gapMs) {
    const steps = nPlayers > 1 ? (rank - 1) / nPlayers : 0;
    const lag = gapMs == null ? 1 : Math.min(1, Math.max(0, gapMs) / GAP_FULL_MS);
    const place = 1 - steps * lag;
    return Math.round((3000 * place + 2000 * timeFactor(ms)) * clickFactor(clicks) * Math.pow(0.9, cheats || 0));
  }
  // Variation de cote : une manche à ~3 500 points ne fait rien bouger.
  // Partie classée (compte pour la cote) ou amicale : défis, parcours choisis à la main, défi du jour déjà joué.
  const MODES_AMICAUX = ['custom', 'challenge', 'multi-custom'];
  function modeReel(g) { return g && g.multi ? (MP.settings && MP.settings.mode === 'custom' ? 'multi-custom' : 'multi') : g && g.mode; }
  function partieClassee(mode) {
    if (MODES_AMICAUX.includes(mode)) return false;
    if (mode === 'daily' && store.get('daily:' + todayKey(), null)) return false;
    return true;
  }
  function typePartieHtml(classee) {
    return classee ? '<span class="partie-type" title="Le résultat compte pour ta cote">Partie classée</span>'
      : '<span class="partie-type amicale" title="Le résultat ne change pas ta cote">Partie amicale : ne compte pas pour la cote</span>';
  }
  // Même barème que le serveur (coteManche dans serveur/pb_hooks/ricochet_logique.js) :
  // victoire ≥ +2 ; abandon −20, réduit de 1 par clic (au plus un toutes les 10 s), jusqu'à −10.
  function ratingDelta(score, won, clicks = 0, elapsed = 0) {
    if (won) return Math.max(2, Math.sign(score - 3500) * Math.round(Math.abs(score - 3500) / 60));
    return -20 + Math.min(10, Math.min(clicks, Math.floor(elapsed / 10000)));
  }
  function liveScore() {
    if (!R) return 0;
    return roundScore({ ...R, won: true, clicks: R.clicks + 1, elapsed: elapsed() });
  }

  function elapsed() { return R ? R.elapsed + (R.activeSince ? performance.now() - R.activeSince : 0) : 0; }
  function pauseClock() { if (R && R.activeSince) { R.elapsed += performance.now() - R.activeSince; R.activeSince = 0; } }
  function resumeClock() { if (R && !R.done && !R.activeSince) R.activeSince = performance.now(); }

  async function startGame(mode, pairsPromise, extra = {}) {
    showScreen('game');
    $('#hud-type').hidden = true;
    setLoading(true, 'Préparation de la partie…');
    clearArticle();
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
    if (G.classee === undefined) G.classee = partieClassee(modeReel(G));
    const ht = $('#hud-type');
    ht.hidden = false; ht.className = 'hud-type' + (G.classee ? '' : ' amicale');
    ht.textContent = G.classee ? 'Classée' : 'Amicale';
    ht.title = G.classee ? 'Le résultat compte pour ta cote' : 'Partie amicale : le résultat ne change pas ta cote';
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
    // Licence CC BY-SA 4.0 de Wikipédia : source, auteurs (historique) et licence sous chaque article affiché.
    const t = encodeURIComponent(String(title).replace(/ /g, '_'));
    const src = $('#art-source');
    src.innerHTML = `Article « <a href="${WIKI}/wiki/${t}" target="_blank" rel="noopener">${esc(title)}</a> » de Wikipédia en français, écrit par <a href="${WIKI}/w/index.php?title=${t}&amp;action=history" target="_blank" rel="noopener">ses contributeurs</a>, sous licence <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.fr" target="_blank" rel="noopener">CC BY-SA 4.0</a>. Ricochet n'est pas affilié à la Wikimedia Foundation.`;
    src.hidden = false;
  }
  function clearArticle() { $('#article').innerHTML = ''; $('#art-source').hidden = true; }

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
      <p class="sub">${G.pairs.length > 1 ? 'La manche vaut 0 point. Tu pourras continuer les manches suivantes.' : (G.classee === false ? 'La partie vaut 0 point. Partie amicale : ta cote ne change pas.' : `La partie vaut 0 point et ta cote baisse de ${-ratingDelta(0, false, R.clicks, elapsed())} (moins si tu as beaucoup cherché).`)}</p>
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
    if (won && loggedIn()) playEffect(eqId('effect'));
    if (!G.multi) res.submit = submitRound(res, G.mode);
    return res;
  }

  function winRound() { showRoundResult(finishRound(true)); }
  function loseRound() { showRoundResult(finishRound(false)); }

  function routeHtml(path, won, trail) {
    const tr = cosKey(trail === undefined ? eqId('trail') : trail);
    return `<div class="route-line"${tr && tr !== 'classique' ? ` data-trail="${esc(tr)}"` : ''}>${path.map((t, i) => `${i ? '<span class="arrow">→</span>' : ''}<span class="stop${i === 0 ? ' first' : ''}${won && i === path.length - 1 ? ' last' : ''}">${esc(t)}</span>`).join('')}</div>`;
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
      ${res.submit ? '<div class="gains" id="gains"><span class="muted">Enregistrement…</span></div>' : ''}
      ${routeHtml(res.path, res.won)}
      <div class="modal-actions">
        <button class="btn btn-primary" id="r-next" type="button">${last ? 'Voir le résultat' : 'Manche suivante'}</button>
        <button class="btn btn-light" id="r-view" type="button">Revoir la page</button>
        ${last ? '<button class="btn btn-light" id="r-menu" type="button">Menu principal</button><button class="btn btn-accent" id="r-again" type="button">Rejouer</button>' : ''}
      </div>`);
    requestAnimationFrame(() => requestAnimationFrame(() => { const bar = document.querySelector('.score-bar i'); if (bar) bar.style.width = pct + '%'; }));
    fillGains('#gains', res.submit);
    $('#r-next').addEventListener('click', () => {
      closeModal();
      if (last) endGame(); else { G.idx++; startRound(); }
    });
    if (last) $('#r-menu').addEventListener('click', () => { closeModal(); endGame(); closeModal(); showScreen('home'); });
    // Rejouer tout de suite (la partie est enregistrée comme avec « Voir le résultat »)
    if (last) $('#r-again').addEventListener('click', () => { closeModal(); endGame(); $('#e-again')?.click(); });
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

    // Cote : voir ratingDelta (même barème que le serveur).
    const p = profile(G.player);
    const before = p.rating;
    let delta = 0;
    for (const r of G.results) delta += ratingDelta(r.score, r.won, r.clicks, r.elapsed);
    const dailyAlready = G.mode === 'daily' && store.get('daily:' + todayKey(), null);
    if (dailyAlready) delta = 0; // seule la première tentative du jour compte
    const amicale = G.classee === false || MODES_AMICAUX.includes(G.mode);
    if (amicale) delta = 0; // défis et parcours choisis à la main : partie amicale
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
      ${typePartieHtml(!amicale)}
      <div class="big-score">${fmtNum(total)} <small>/ ${fmtNum(max)}</small></div>
      <div class="score-bar"><i style="width:0"></i></div>
      ${vs}
      ${loggedIn() ? '<div class="gains" id="gains-total"><span class="muted">Enregistrement…</span></div>' : `<div class="rating-change ${delta >= 0 ? 'up' : 'down'}">
        <span class="tier-badge"><i style="background:${tierA.color}"></i>${tierA.name}</span>
        ${dailyAlready ? 'Défi du jour déjà joué : cote inchangée' : amicale ? 'Partie amicale : cote inchangée' : `${before} → ${p.rating} (${delta >= 0 ? '+' : ''}${delta})${tierA.name !== tierB.name ? (p.rating > before ? ' · promotion !' : ' · rétrogradation') : ''}`}
      </div>`}
      ${G.mode === 'daily' ? '<div class="daily-mini" id="daily-mini"><h3>Classement du défi du jour</h3><p class="muted">Chargement…</p></div>' : ''}
      ${G.results.length > 1 ? `<div class="scroll"><table class="rounds-table"><tr><th>#</th><th>Parcours</th><th class="num">Clics</th><th class="num">Temps</th><th class="num">Points</th></tr>${rows}</table></div>` : routeHtml(G.results[0].path, G.results[0].won)}
      <div class="modal-actions">
        <button class="btn btn-accent" id="e-challenge" type="button">Défier un ami</button>
        <button class="btn btn-light" id="e-share" type="button">Copier le résultat</button>
        <button class="btn btn-light" id="e-menu" type="button">Menu principal</button>
        <button class="btn btn-primary" id="e-again" type="button">Rejouer</button>
      </div>`);
    requestAnimationFrame(() => requestAnimationFrame(() => { const bar = document.querySelector('.score-bar i'); if (bar) bar.style.width = (total / max) * 100 + '%'; }));
    if (loggedIn()) {
      Promise.all(G.results.map((r) => r.submit || null)).then((list) => {
        const el = $('#gains-total');
        if (el) el.innerHTML = totalGainsHtml(list);
      });
    }

    const game = G;
    if (game.mode === 'daily') dailyMini(Promise.all(game.results.map((r) => r.submit || null)));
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
    $('#e-menu').addEventListener('click', () => { closeModal(); showScreen('home'); });
    $('#e-again').addEventListener('click', () => {
      closeModal();
      if (game.mode === 'daily' || game.mode === 'custom' || game.mode === 'challenge') replaySame(game);
      else playQuick();
    });
    modalOnClose = () => showScreen('home');
    G = null; R = null;
  }

  // Fin du défi du jour : ma place et les meilleurs du jour, sans quitter la fenêtre de résultat.
  function dailyMini(enregistre) {
    const box = () => $('#daily-mini');
    enregistre.catch(() => null).then(() => rpc('daily_board', {})).then((l) => {
      const el = box();
      if (!el) return;
      const list = (l || []).sort((a, b) => b.score - a.score || a.elapsed_ms - b.elapsed_ms);
      const myPseudo = loggedIn() ? ACC.me.pseudo.toLowerCase() : '';
      const k = list.findIndex((x) => myPseudo && String(x.pseudo).toLowerCase() === myPseudo);
      const montres = list.map((x, i) => [x, i]).filter(([, i]) => i < 5 || i === k);
      const ligne = ([x, i]) => `<tr class="${i === k ? 'me' : ''}"><td class="pos">${i + 1}</td><td>${nameHtml(x.pseudo, x.equipped)}</td><td class="num">${x.score ? x.clicks + ' clics' : 'abandon'}</td><td class="num">${fmtTime(x.elapsed_ms)}</td><td class="num"><b>${fmtNum(x.score)}</b></td></tr>`;
      const place = k >= 0 ? `<p class="daily-place">Tu es <b>${k + 1}${k ? 'e' : 'er'}</b> sur ${list.length} joueur${list.length > 1 ? 's' : ''} aujourd'hui${k === 0 ? ' 🏆' : ''}</p>`
        : `<p class="muted">${list.length} joueur${list.length > 1 ? 's' : ''} avec un compte aujourd'hui.${loggedIn() ? '' : ' Crée un compte pour apparaître dans ce classement.'}</p>`;
      el.innerHTML = `<h3>Classement du défi du jour</h3>${place}${list.length ? `<table class="rounds-table">${montres.map(ligne).join('')}</table>` : ''}
        <button class="btn btn-light btn-sm" id="daily-all" type="button">Tout le classement et les trajets</button>`;
      $('#daily-all').addEventListener('click', () => {
        closeModal();
        $('#seg-board button[data-v="daily"]')?.click();
        showScreen('board');
      });
    }).catch(() => { const el = box(); if (el) el.innerHTML = '<h3>Classement du défi du jour</h3><p class="muted">Classement indisponible pour le moment.</p>'; });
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
    const pool = dailyPool(key);
    const start = featured || pick(pool, r);
    let target = pick(pool, r);
    if (norm(target) === norm(start)) target = pick(pool, r);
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
  let boardTab = 'world';
  let boardToken = 0;
  const BOARD_HINT = {
    world: 'Tous les joueurs avec un compte, classés par cote.',
    week: 'Points marqués depuis lundi (parcours choisis à la main exclus).',
    friends: 'Toi et tes amis. Ajoute des amis depuis ton profil.',
    daily: 'Première tentative de chacun sur le défi du jour.',
    local: 'Les pseudos joués sans compte sur cet appareil.',
    history: 'Tes parties sur cet appareil.',
  };
  function renderBoard() {
    const my = ++boardToken;
    const me = getName();
    $('#board-hint').textContent = BOARD_HINT[boardTab] || '';
    const prof = $('#board-profile');
    if (loggedIn()) {
      const m = ACC.me; const t = tierOf(m.rating); const next = TIERS.find((x) => x.min > m.rating);
      prof.innerHTML = `
        <div class="fact"><b class="tier-badge"><i style="background:${t.color}"></i>${t.name}</b><span>${esc(m.pseudo)}${next ? ` · ${next.min - m.rating} pts avant ${next.name}` : ' · rang maximal'}</span></div>
        <div class="fact"><b>${m.rating}</b><span>cote (record ${m.peak})</span></div>
        <div class="fact"><b>Niv. ${levelOf(m.xp)}</b><span>${fmtNum(m.xp)} XP</span></div>
        <div class="fact"><b>${fmtNum(m.rounds)}</b><span>manches · ${fmtNum(m.wins)} cibles</span></div>
        <div class="fact"><b>${m.rounds ? fmtNum(m.total_score / m.rounds) : '–'}</b><span>points par manche</span></div>`;
    } else {
      const p = profile(); const t = tierOf(p.rating);
      prof.innerHTML = (me ? `
        <div class="fact"><b class="tier-badge"><i style="background:${t.color}"></i>${t.name}</b><span>${esc(me)} · sur cet appareil</span></div>
        <div class="fact"><b>${p.rating}</b><span>cote locale (record ${p.peak || p.rating})</span></div>
        <div class="fact"><b>${p.rounds}</b><span>manches jouées</span></div>` : '') +
        '<div class="fact board-cta"><span>Pour apparaître dans le classement mondial, crée un compte.</span><button class="btn btn-primary" type="button" data-acc="signup">Créer un compte</button></div>';
    }

    const table = $('#board-table');
    const empty = (cols, msg) => `<tr><td class="empty" colspan="${cols}">${msg}</td></tr>`;
    const myPseudo = loggedIn() ? ACC.me.pseudo.toLowerCase() : '';
    const isMe = (x) => myPseudo && String(x.pseudo).toLowerCase() === myPseudo;
    const online = (cols, head, load, row, none) => {
      table.innerHTML = head + empty(cols, 'Chargement…');
      load().then((list) => {
        if (my !== boardToken) return;
        table.innerHTML = head + (list && list.length ? list.map(row).join('') : empty(cols, none));
      }).catch((e) => { if (my === boardToken) table.innerHTML = head + empty(cols, esc(e.message)); });
    };
    if (boardTab === 'world') {
      online(6, '<tr><th>#</th><th>Joueur</th><th>Rang</th><th class="num">Niveau</th><th class="num">Cote</th><th class="num">Moy./manche</th></tr>',
        () => rpc('classement', {}, false),
        (x, i) => { const tt = tierOf(x.rating); return `<tr class="${isMe(x) ? 'me' : ''}"><td class="pos">${i + 1}</td><td>${nameHtml(x.pseudo, x.equipped)}</td><td><span class="tier-badge"><i style="background:${tt.color}"></i>${tt.name}</span></td><td class="num">${levelOf(x.xp)}</td><td class="num"><b>${x.rating}</b></td><td class="num">${x.rounds ? fmtNum(x.total_score / x.rounds) : '–'}</td></tr>`; },
        'Personne n\'est encore classé. Crée un compte et joue une manche !');
    } else if (boardTab === 'friends') {
      if (!loggedIn()) { table.innerHTML = empty(1, 'Connecte-toi pour retrouver tes amis ici.'); return; }
      online(5, '<tr><th>#</th><th>Joueur</th><th class="num">Niveau</th><th class="num">Cote</th><th class="num">Semaine</th></tr>',
        () => rpc('my_friends').then((l) => {
          const m = ACC.me;
          return [...l, { pseudo: m.pseudo, equipped: m.equipped, xp: m.xp, rating: m.rating, week_points: null }].sort((a, b) => b.rating - a.rating);
        }),
        (x, i) => `<tr class="${isMe(x) ? 'me' : ''}"><td class="pos">${i + 1}</td><td>${nameHtml(x.pseudo, x.equipped)}</td><td class="num">${levelOf(x.xp)}</td><td class="num"><b>${x.rating}</b></td><td class="num">${x.week_points == null ? '–' : fmtNum(x.week_points)}</td></tr>`,
        '');
    } else if (boardTab === 'week') {
      online(4, '<tr><th>#</th><th>Joueur</th><th class="num">Manches</th><th class="num">Points</th></tr>',
        () => rpc('weekly_board', {}, false),
        (x, i) => `<tr class="${isMe(x) ? 'me' : ''}"><td class="pos">${i + 1}</td><td>${nameHtml(x.pseudo, x.equipped)}</td><td class="num">${fmtNum(x.rounds)}</td><td class="num"><b>${fmtNum(x.points)}</b></td></tr>`,
        'Aucune manche cette semaine pour l\'instant.');
    } else if (boardTab === 'daily') {
      online(5, '<tr><th>#</th><th>Joueur</th><th class="num">Clics</th><th class="num">Temps</th><th class="num">Points</th></tr>',
        () => rpc('daily_board', {}).then((l) => (l || []).sort((a, b) => b.score - a.score || a.elapsed_ms - b.elapsed_ms)),
        (x, i) => `<tr class="${isMe(x) ? 'me' : ''}"><td class="pos">${i + 1}</td><td>${nameHtml(x.pseudo, x.equipped)}${x.path_hidden ? '<div class="route cachee">🔒 Termine le défi du jour pour voir les trajets</div>' : `<div class="route">${esc((x.path || []).join(' → '))}</div>`}</td><td class="num">${x.score ? x.clicks : '–'}</td><td class="num">${fmtTime(x.elapsed_ms)}</td><td class="num"><b>${fmtNum(x.score)}</b></td></tr>`,
        'Personne n\'a encore joué le défi du jour avec un compte.');
    } else if (boardTab === 'local') {
      const list = Object.values(profiles()).sort((a, b) => b.rating - a.rating);
      table.innerHTML = `<tr><th>#</th><th>Joueur</th><th>Rang</th><th class="num">Cote</th><th class="num">Parties</th><th class="num">Moy./manche</th></tr>` +
        (list.length ? list.map((x, i) => { const tt = tierOf(x.rating); return `<tr class="${x.name === me ? 'me' : ''}"><td class="pos">${i + 1}</td><td>${esc(x.name)}</td><td><span class="tier-badge"><i style="background:${tt.color}"></i>${tt.name}</span></td><td class="num"><b>${x.rating}</b></td><td class="num">${x.games}</td><td class="num">${x.rounds ? fmtNum(x.totalScore / x.rounds) : '–'}</td></tr>`; }).join('') : empty(6, 'Aucun joueur sur cet appareil.'));
    } else {
      const list = store.get('history', []).filter((g) => g.name === me);
      table.innerHTML = `<tr><th>Date</th><th>Mode</th><th>Parcours</th><th class="num">Points</th></tr>` +
        (list.length ? list.slice(0, 50).map((g) => `<tr><td>${new Date(g.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}</td><td>${esc(DIFF_LABEL[g.mode] || g.mode)}</td><td>${g.rounds.map((r) => `${esc(r.start)} → ${esc(r.target)}${r.won ? '' : ' (abandon)'}`).join('<br>')}</td><td class="num"><b>${fmtNum(g.total)}</b> / ${fmtNum(g.max)}</td></tr>`).join('') : empty(4, 'Tu n\'as pas encore joué sur cet appareil.'));
    }
  }
  segment('#seg-board', (v) => { boardTab = v; renderBoard(); }, boardTab);

  // ---------- Écrans, modale, contrôles ----------
  function showScreen(id) {
    if (id !== 'game' && R && !R.done) { pauseClock(); }
    for (const s of document.querySelectorAll('.screen')) s.hidden = s.id !== id;
    document.querySelectorAll('[data-nav]').forEach((b) => b.setAttribute('aria-current', String(b.dataset.nav === id)));
    if (id === 'board') renderBoard();
    if (id === 'home') { renderDaily(); renderMultiCard(); renderMeStrip(); if (loggedIn()) loadQuests().then(renderMeStrip).catch(() => {}); }
    if (id === 'profile') {
      renderProfile();
      if (loggedIn()) loadMe().then(() => { if (!$('#profile').hidden) renderProfile(); }).catch(() => {});
    }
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
  $('#player-chip').addEventListener('click', () => {
    if (loggedIn()) { leaveGameGuard(() => showScreen('profile')); return; }
    if (R && !R.done) return toast('Termine la partie avant de changer de pseudo.');
    accountModal(getName() ? 'login' : 'signup', () => { if (!$('#board').hidden) renderBoard(); });
  });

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

  // ---------- Multijoueur : salons via le serveur de la maison (PocketBase) ----------
  // Un canal par salon. L'hôte détient l'état et le diffuse ; chaque joueur envoie sa progression.
  // Chacun signale sa présence toutes les 5 s ; un joueur qui recharge la page retrouve sa place.
  const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const MAX_PLAYERS = 8;
  const OFFLINE_DROP_MS = 180000; // un joueur absent plus longtemps quitte le salon
  const HOST_AWAY_MS = 25000; // sans hôte pendant ce délai, on prévient les joueurs (téléphone en veille, autre appli)
  const HOST_GONE_MS = 180000; // sans hôte pendant ce délai, le salon est fermé
  const MP = { channel: null, role: null, code: '', myId: '', joined: false, players: [], settings: { diff: 'facile', rounds: 3, tStart: 1, tDur: 60 }, deadline: null, timerBy: '', timerRank: 0, tEff: null, localDeadline: null, timerShownFor: null, phase: 'lobby', round: 0, nRounds: 3, pair: null, state: null, lastRes: null, starting: false, timers: [], hostLastSeen: 0, lostToast: false };

  const newCode = () => Array.from({ length: 4 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');
  const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  const inRoom = () => !!(MP.channel && MP.joined);

  // Dans un salon, l'écran du téléphone ne se met pas en veille (sinon l'hôte ou le joueur « disparaît »).
  let wakeLock = null; let wakeAsked = false;
  async function keepAwake() {
    const want = inRoom() && document.visibilityState === 'visible';
    if (want && !wakeLock && !wakeAsked && navigator.wakeLock) {
      wakeAsked = true;
      try {
        const w = await navigator.wakeLock.request('screen');
        wakeLock = w;
        w.addEventListener('release', () => { if (wakeLock === w) wakeLock = null; });
      } catch { /* refusé (batterie faible) : tant pis */ }
      wakeAsked = false;
    } else if (!want && wakeLock) { const w = wakeLock; wakeLock = null; w.release().catch(() => {}); }
  }
  setInterval(keepAwake, 3000);
  document.addEventListener('visibilitychange', keepAwake);
  const sess = {
    get(k) { try { return JSON.parse(sessionStorage.getItem('ricochet:' + k) || 'null'); } catch { return null; } },
    set(k, v) { try { sessionStorage.setItem('ricochet:' + k, JSON.stringify(v)); } catch { /* indisponible */ } },
    del(k) { try { sessionStorage.removeItem('ricochet:' + k); } catch { /* indisponible */ } },
  };
  function mpStatus(msg) { const el = $('#mp-status'); if (el) el.textContent = msg; }
  function later(fn, ms) { const id = setTimeout(fn, ms); MP.timers.push(id); return id; }
  function every(fn, ms) { const id = setInterval(fn, ms); MP.timers.push(id); return id; }

  // Transport : la collection ricochet_salons de PocketBase, sur le serveur de la maison. Les messages arrivent
  // en direct (temps réel de PocketBase) ; une lecture régulière reste en secours si le direct est coupé.
  const MSG_URL = PB + '/collections/ricochet_salons/records';
  const POLL_MS = 900;        // sans le direct
  const POLL_LIVE_MS = 4000;  // avec le direct : simple filet de sécurité
  const PING_MS = 5000;
  const PRESENCE_MS = 16000;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const pbDate = (ms) => new Date(ms).toISOString().replace('T', ' ');

  async function pbList(code, filter, sort, perPage) {
    const q = new URLSearchParams({ code, sort, perPage: String(perPage), skipTotal: '1' });
    if (filter) q.set('filter', filter);
    const ctl = new AbortController();
    const to = setTimeout(() => ctl.abort(), 10000);
    try {
      const r = await fetch(MSG_URL + '?' + q, { signal: ctl.signal });
      if (!r.ok) { const err = new Error('HTTP ' + r.status); err.status = r.status; err.body = await r.text().catch(() => ''); throw err; }
      return (await r.json()).items || [];
    } finally { clearTimeout(to); }
  }
  async function pbSend(body) {
    const r = await fetch(MSG_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!r.ok) { const err = new Error('HTTP ' + r.status); err.status = r.status; throw err; }
  }

  function presenceList() {
    const ch = MP.channel; const out = [];
    if (!ch) return out;
    const now = Date.now();
    for (const [id, s] of ch.seen) if (id === MP.myId || now - s.at < PRESENCE_MS) out.push({ id, host: s.host });
    return out;
  }

  // Un message reçu (par le direct ou par la lecture régulière), traité une seule fois
  function receive(ch, r) {
    if (!ch.alive || MP.channel !== ch || ch.got.has(r.id)) return;
    ch.got.set(r.id, r.created);
    if (r.created > ch.since) ch.since = r.created;
    if (ch.got.size > 3000) for (const [id, c] of ch.got) if (c < ch.since && ch.got.size > 1500) ch.got.delete(id);
    const d = r.payload || {};
    ch.seen.set(r.sender, { at: Date.now(), host: !!d.h });
    if (r.sender === MP.myId || d.t === 'ping') return; // nos propres messages sont déjà traités
    route({ ...d, from: r.sender });
  }

  // Temps réel : flux d'événements de PocketBase, abonné aux seuls messages du salon
  function connectLive(ch) {
    if (typeof EventSource === 'undefined') return;
    const es = new EventSource(PB + '/realtime');
    ch.es = es;
    // PocketBase nomme les événements d'après l'abonnement complet (options comprises)
    const topic = 'ricochet_salons?options=' + encodeURIComponent(JSON.stringify({ query: { code: ch.code } }));
    es.addEventListener('PB_CONNECT', (ev) => {
      const clientId = JSON.parse(ev.data).clientId;
      fetch(PB + '/realtime', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ clientId, subscriptions: [topic] }) })
        .then((r) => { ch.live = r.ok; if (r.ok) catchUp(ch); }).catch(() => { ch.live = false; });
    });
    es.addEventListener(topic, (ev) => {
      const d = JSON.parse(ev.data);
      if (d.action === 'create' && d.record) { receive(ch, d.record); onPresence(); }
    });
    es.onerror = () => { ch.live = false; }; // le navigateur se reconnecte tout seul ; la lecture régulière prend le relais
  }

  // Ouvre le "canal" du salon ; onReady est appelé une fois la lecture en place.
  async function openChannel(code, onReady) {
    const ch = { code, since: '', got: new Map(), seen: new Map(), alive: true, live: false, es: null, fails: 0, queue: Promise.resolve() };
    MP.channel = ch;
    ch.seen.set(MP.myId, { at: Date.now(), host: MP.role === 'host' });
    try {
      const recent = await pbList(code, `created>='${pbDate(Date.now() - PRESENCE_MS)}'`, '-created', 100);
      let last = recent.some((r) => r.payload && r.payload.h) ? recent : await pbList(code, `created>='${pbDate(Date.now() - HOST_GONE_MS)}'`, '-created', 400);
      if (MP.channel !== ch) return;
      // L'hôte était là il y a peu (et n'a pas fermé) : son téléphone est sans doute en veille.
      const hostRow = last.find((r) => r.payload && r.payload.h);
      ch.hostRecent = !!hostRow && hostRow.payload.t !== 'closed';
      if (!last.length) last = await pbList(code, '', '-created', 1); // ancien salon du même code : on repart après lui
      if (MP.channel !== ch) return;
      // Les messages déjà présents ne sont pas rejoués : ils servent seulement à savoir qui est là.
      for (const r of last) { ch.got.set(r.id, r.created); if (r.created > ch.since) ch.since = r.created; }
      for (const r of recent) if (r.sender !== MP.myId && !ch.seen.has(r.sender)) ch.seen.set(r.sender, { at: Date.now(), host: !!(r.payload && r.payload.h) });
    } catch (e) {
      if (MP.channel !== ch) return;
      toast(e.status === 404
        ? 'Le multijoueur n\'est pas encore installé sur le serveur.'
        : 'Le serveur multijoueur ne répond pas. Réessaie dans un instant.', true);
      leaveRoom(); showScreen('home');
      return;
    }
    connectLive(ch);
    poll(ch);
    every(() => { if (MP.channel === ch) broadcastMsg({ t: 'ping' }); }, PING_MS);
    broadcastMsg({ t: 'ping' });
    onReady();
  }

  // Lecture des messages arrivés depuis le dernier reçu (au branchement du direct, rien ne doit se perdre)
  async function catchUp(ch) {
    try {
      const rows = await pbList(ch.code, ch.since ? `created>='${ch.since}'` : '', 'created', 200);
      for (const r of rows) receive(ch, r);
      onPresence();
    } catch { /* la lecture régulière rattrapera */ }
  }

  async function poll(ch) {
    while (ch.alive && MP.channel === ch) {
      try {
        const rows = await pbList(ch.code, ch.since ? `created>='${ch.since}'` : '', 'created', 200);
        if (!ch.alive || MP.channel !== ch) return;
        if (ch.fails >= 3) toast('Reconnecté au salon.');
        ch.fails = 0;
        for (const r of rows) receive(ch, r);
        onPresence();
      } catch {
        ch.fails++;
        if (ch.fails === 3) toast('Connexion perdue, reconnexion…', true);
      }
      await sleep(ch.fails ? Math.min(5000, POLL_MS * (1 + ch.fails)) : ch.live ? POLL_LIVE_MS : POLL_MS);
    }
    if (ch.es) ch.es.close();
  }

  function broadcastMsg(msg) {
    const ch = MP.channel;
    if (!ch) return;
    const payload = { ...msg, h: MP.role === 'host' };
    // Traité tout de suite chez soi (comme un écho), puis envoyé aux autres dans l'ordre.
    if (msg.t !== 'ping') setTimeout(() => { if (MP.channel === ch) route({ ...payload, from: MP.myId }); }, 0);
    ch.queue = ch.queue.then(async () => {
      for (let i = 0; i < 3; i++) {
        try { await pbSend({ code: ch.code, sender: MP.myId, payload }); return; }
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
    every(hostCheckTimer, 500);
    pushState();
    renderMultiCard();
    showScreen('lobby');
  }

  async function joinRoom(raw) {
    const code = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
    if (code.length !== 4) { toast('Le code du salon fait 4 caractères.', true); return; }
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
      Object.assign(MP, { role: 'host', players: savedHost.players, settings: savedHost.settings, phase: savedHost.phase, round: savedHost.round, nRounds: savedHost.nRounds, pair: savedHost.pair, deadline: savedHost.deadline || null, timerBy: savedHost.timerBy || '', timerRank: savedHost.timerRank || 0, tEff: savedHost.tEff ?? null, roundPlayers: savedHost.roundPlayers });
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
        const hostHere = presenceList().some((p) => p.host);
        const wait = MP.channel && MP.channel.hostRecent ? HOST_GONE_MS : 12000;
        if (wait > 12000 && Date.now() - t0 > 4000) mpStatus('L\'hôte s\'est absenté un instant : tu entreras dès son retour…');
        if (Date.now() - t0 > wait) {
          clearInterval(iv);
          toast(hostHere ? 'L\'hôte ne répond pas. Réessaie.' : 'Salon introuvable : vérifie le code.', true);
          leaveRoom(); mpStatus('Salon introuvable.');
          return;
        }
        sendHello();
      }, 2000);
    });
  }

  function sendHello() { broadcastMsg({ t: 'hello', name: getName(), cos: myCos() }); }

  function leaveRoom() {
    const ch = MP.channel; const code = MP.code; const wasHost = MP.role === 'host' && MP.joined;
    if (wasHost && ch) broadcastMsg({ t: 'closed' });
    MP.timers.forEach((id) => { clearTimeout(id); clearInterval(id); });
    Object.assign(MP, { channel: null, role: null, code: '', myId: '', joined: false, players: [], phase: 'lobby', state: null, recap: null, recapSent: false, timers: [], lastRes: null, starting: false, hostLastSeen: 0, lostToast: false, deadline: null, timerBy: '', timerRank: 0, tEff: null, localDeadline: null, timerShownFor: null });
    if (code) { sess.del('mp:' + code); sess.del('mphost:' + code); sess.del('mprecap:' + code); }
    if (/salon=/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search);
    if (ch) { ch.alive = false; if (ch.es) ch.es.close(); }
    renderMultiCard();
  }

  function rememberRoomInUrl() {
    // Un rechargement de la page ramène dans le salon.
    history.replaceState(null, '', location.pathname + location.search + '#salon=' + MP.code);
  }

  // --- temps limite par manche ---
  // L'hôte règle la durée et quand le chrono démarre (dès le départ, ou quand 1, 2 ou 3 joueurs ont trouvé).
  // L'hôte est l'arbitre : il garde l'heure de fin et classe « hors temps » ceux qui ne sont pas arrivés.
  const T_STARTS = [0, 1, 2, 3];
  const T_DURS = [0, 30, 60, 120, 180, 300, 600];
  const tDurOf = (st) => { const v = Number(st && st.tDur); return T_DURS.includes(v) ? v : 60; };
  const tStartOf = (st) => { const v = Number(st && st.tStart); return T_STARTS.includes(v) ? v : 1; };
  const fmtDur = (sec) => (sec < 60 ? sec + ' s' : sec % 60 ? Math.floor(sec / 60) + ' min ' + (sec % 60) + ' s' : sec / 60 + ' min');
  const fmtClock = (ms) => { const t = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
  // Seuil réel du chrono pour n joueurs : il doit rester au moins un joueur à minuter (null = pas de chrono).
  function timerThreshold(st, n) {
    if (!tDurOf(st)) return null;
    const s = tStartOf(st);
    if (s === 0) return 0;
    return n >= 2 ? Math.min(s, n - 1) : null;
  }
  const startLabel = (k) => (k === 0 ? 'dès le départ' : k === 1 ? 'quand le 1er a trouvé' : `quand ${k} joueurs ont trouvé`);
  function timerSummary(st, n) {
    if (!tDurOf(st)) return 'sans limite de temps';
    const k = timerThreshold(st, n);
    return k === null ? `${fmtDur(tDurOf(st))} ${startLabel(tStartOf(st))} (il faut au moins 2 joueurs)` : `${fmtDur(tDurOf(st))} ${startLabel(k)}`;
  }
  function hostCheckTimer() {
    if (MP.role !== 'host' || MP.phase !== 'playing' || !MP.deadline || Date.now() < MP.deadline) return;
    for (const p of MP.players) {
      if (p.prog && p.prog.done) continue;
      p.prog = { clicks: (p.prog && p.prog.clicks) || 0, elapsed: (p.prog && p.prog.elapsed) || 0, done: true, won: false, score: 0, rank: 0, timeout: true };
    }
    MP.deadline = null;
    checkRoundEnd();
    pushState();
  }
  // Chez chaque joueur : heure de fin locale (recalée sur le temps restant envoyé par l'hôte), bandeau et fin de manche.
  function timerFromState(d) {
    const t = d.phase === 'playing' && d.timer;
    if (!t) { MP.localDeadline = null; return; }
    const dl = Date.now() + Math.max(0, Number(t.left) || 0);
    if (!MP.localDeadline || Math.abs(MP.localDeadline - dl) > 1500) MP.localDeadline = dl;
    const key = d.round + ':' + (t.by || '') + ':' + (t.rank || 0);
    if (MP.timerShownFor === key) return;
    MP.timerShownFor = key;
    const running = G && G.multi && R && !R.done;
    if (running && t.by) toast(`${t.rank > 1 ? `${t.rank} joueurs ont trouvé` : `${String(t.by).slice(0, 20)} a trouvé`} ! Il vous reste ${fmtDur(Math.round(Math.max(0, Number(t.left) || 0) / 1000))}.`, true);
  }
  function timeoutFromState(d) {
    if (!(d.phase === 'playing' || d.phase === 'roundEnd') || !G || !G.multi || !R || R.done || G.mround !== d.round) return;
    const me = d.players.find((p) => p.id === MP.myId);
    if (!(me && me.prog && me.prog.timeout)) return;
    closeModal();
    const res = finishRound(false);
    res.timeout = true;
    showRoundResult(res);
  }
  function renderTimer() {
    const el = document.getElementById('race-timer');
    const st = MP.state;
    const wait = document.getElementById('mp-wait-timer');
    const left = MP.localDeadline ? MP.localDeadline - Date.now() : null;
    if (wait) wait.textContent = left !== null ? ` Fin de la manche dans ${fmtClock(left)}.` : '';
    if (!el) return;
    if (left !== null) {
      el.hidden = false;
      el.textContent = '⏱ ' + fmtClock(left);
      el.classList.toggle('warn', left <= 30000 && left > 10000);
      el.classList.toggle('crit', left <= 10000);
      el.classList.remove('idle');
    } else if (st && st.phase === 'playing' && st.tEff > 0 && tDurOf(st.settings)) {
      el.hidden = false;
      el.textContent = `⏱ ${fmtDur(tDurOf(st.settings))} ${startLabel(st.tEff)}`;
      el.classList.remove('warn', 'crit');
      el.classList.add('idle');
    } else el.hidden = true;
  }
  setInterval(renderTimer, 250);

  // --- côté hôte ---
  function snapshot() {
    return {
      t: 'state', code: MP.code, phase: MP.phase, round: MP.round, nRounds: MP.nRounds, settings: { diff: MP.settings.diff, rounds: MP.settings.rounds, mode: MP.settings.mode || 'random', tStart: tStartOf(MP.settings), tDur: tDurOf(MP.settings) }, pair: MP.pair,
      tEff: MP.tEff, timer: MP.deadline ? { left: Math.max(0, MP.deadline - Date.now()), by: MP.timerBy, rank: MP.timerRank } : null,
      players: MP.players.map(({ id, name, host, total, prog, offline, cos }) => ({ id, name, host, total, prog, offline: !!offline, cos: cos || null })),
    };
  }
  function pushState() {
    if (MP.role !== 'host') return;
    const s = snapshot();
    sess.set('mphost:' + MP.code, { players: MP.players, settings: MP.settings, phase: MP.phase, round: MP.round, nRounds: MP.nRounds, pair: MP.pair, deadline: MP.deadline, timerBy: MP.timerBy, timerRank: MP.timerRank, tEff: MP.tEff, roundPlayers: MP.roundPlayers });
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
      if (p) { // retour d'un joueur (rechargement, coupure, connexion à son compte)
        p.offline = 0;
        p.cos = cleanCos(d.cos);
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
      MP.players.push({ id, name, host: false, total: 0, prog: late, offline: 0, cos: cleanCos(d.cos) });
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
      const first = MP.players.find((x) => x.prog && x.prog.won && x.prog.rank === 1);
      const gap = won ? (first ? Math.max(0, elapsedMs - first.prog.elapsed) : 0) : 0;
      // C'est une course : on ne dépasse jamais le score du joueur arrivé juste avant (au plus 1 point de moins).
      const ahead = rank > 1 ? MP.players.find((x) => x.prog && x.prog.won && x.prog.rank === rank - 1) : null;
      const cap = ahead ? Math.max(0, ahead.prog.score - 1) : null;
      let score = won ? multiScore(rank, MP.roundPlayers || MP.players.length, elapsedMs, Math.max(0, Number(d.cheats) || 0), Math.max(0, Number(d.clicks) || 0), gap) : 0;
      if (cap !== null) score = Math.min(score, cap);
      p.prog = { clicks: Math.max(0, Math.round(Number(d.clicks) || 0)), elapsed: elapsedMs, done: !!d.done, won, score, rank, gap, cap };
      if (won && !MP.deadline && MP.tEff > 0 && rank >= MP.tEff) {
        MP.deadline = Date.now() + tDurOf(MP.settings) * 1000; MP.timerBy = p.name; MP.timerRank = rank;
      }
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
    MP.tEff = timerThreshold(MP.settings, MP.roundPlayers);
    MP.timerBy = ''; MP.timerRank = 0;
    MP.deadline = MP.tEff === 0 ? Date.now() + 3000 + tDurOf(MP.settings) * 1000 : null; // 3 s de compte à rebours avant le départ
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
      let lastTick = Date.now();
      every(() => { // l'hôte a disparu ?
        if (MP.role !== 'guest' || !MP.joined) return;
        const now = Date.now();
        // Notre propre téléphone sort de veille : on laisse le temps de relire les messages.
        if (now - lastTick > 12000) MP.hostLastSeen = now;
        lastTick = now;
        if (presenceList().some((p) => p.host)) {
          MP.hostLastSeen = now;
          if (MP.lostToast) { MP.lostToast = false; toast('L\'hôte est de retour.'); }
        } else if (now - MP.hostLastSeen > HOST_AWAY_MS && !MP.lostToast) {
          MP.lostToast = true; toast('L\'hôte s\'est absenté (téléphone en veille ou autre appli) : on l\'attend…', true);
        }
        if (now - MP.hostLastSeen > HOST_GONE_MS) closedByHost('L\'hôte a quitté le salon.');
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
      // Absent trop longtemps, l'hôte nous a retirés : on se représente.
      if (MP.role === 'guest' && !d.players.some((p) => p.id === MP.myId)) sendHello();
      timerFromState(d);
      recapFromState(d);
      trySubmitMulti();
      if (d.phase === 'final' && !MP.recapSent) { MP.recapSent = true; resendPaths(); }
      if (d.phase !== 'final') MP.recapSent = false;
      if (d.phase === 'final' && !MP.finalFx) { MP.finalFx = true; playWinnerEffect(d); }
      if (d.phase !== 'final') MP.finalFx = false;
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
      timeoutFromState(d);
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
    clearArticle();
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
    if (loggedIn()) {
      const st = MP.state;
      MP.toSubmit = { res, round: G ? G.mround : MP.round, mode: st && st.settings && st.settings.mode === 'custom' ? 'multi-custom' : 'multi' };
      trySubmitMulti();
    }
    const p = profile(G ? G.player : getName());
    const delta = modeReel({ multi: true }) === 'multi-custom' ? 0 : ratingDelta(res.score, res.won, res.clicks, res.elapsed); // parcours choisi : amicale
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

  // Enregistrement sur le compte, une fois que l'hôte a donné la place d'arrivée.
  function trySubmitMulti() {
    const t = MP.toSubmit; const st = MP.state;
    if (!t || !st || !loggedIn()) return;
    const me = st.players.find((p) => p.id === MP.myId);
    const sameRound = st.round === t.round && (st.phase === 'playing' || st.phase === 'roundEnd');
    if (sameRound && !(me && me.prog && me.prog.done)) return; // on attend la réponse de l'hôte
    MP.toSubmit = null;
    const extra = {};
    if (sameRound && me.prog.won && me.prog.rank) {
      extra.rank = me.prog.rank;
      if (typeof me.prog.gap === 'number') extra.gap = Math.round(me.prog.gap);
      if (typeof me.prog.cap === 'number') extra.cap = Math.round(me.prog.cap);
      extra.players = Math.max(me.prog.rank, st.players.filter((p) => !(p.prog && p.prog.late)).length);
    }
    t.res.submit = submitRound(t.res, t.mode, extra);
    if (t.res.submit) t.res.submit.then((g) => { t.res.gains = g || false; renderMultiRoundModal(); });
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
    if (p.prog.timeout) return { cls: 'lost', txt: 'hors temps' };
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
    if (!MP.recap.cos) MP.recap.cos = {};
    for (const p of d.players) { MP.recap.names[p.id] = String(p.name).slice(0, 20); MP.recap.totals[p.id] = Number(p.total) || 0; MP.recap.cos[p.id] = cleanCos(p.cos); }
    if ((d.phase === 'playing' || d.phase === 'roundEnd') && d.pair) {
      const x = recapRound(d.round, d.pair);
      for (const p of d.players) if (p.prog && p.prog.done && !p.prog.late) x.res[p.id] = { rank: p.prog.rank || 0, score: p.prog.score || 0, won: !!p.prog.won, timeout: !!p.prog.timeout };
    }
    saveRecap();
  }
  function pathItem(name, info, res, isMe, cos) {
    const who = `<b>${nameHtml(name, cos, false)}</b>${isMe ? ' (toi)' : ''}`;
    const metaParts = [];
    if (res) metaParts.push(res.won ? `${res.rank ? ordinal(res.rank) + ' · ' : ''}${fmtNum(res.score)} pts` : res.timeout ? 'hors temps' : 'abandon');
    if (info && info.won) metaParts.push(`${info.clicks} clic${info.clicks > 1 ? 's' : ''} · ${fmtTime(info.elapsed)}`);
    if (info && !info.won && !res) metaParts.push('abandon');
    const meta = metaParts.length ? ` · <span class="muted">${esc(metaParts.join(' · '))}</span>` : '';
    return `<div class="path-item"><div class="path-who">${who}${meta}</div>${info ? routeHtml(info.path, info.won, isMe ? undefined : (cos && cos.trail) || '') : '<p class="hint" style="margin:0">Chemin pas encore reçu.</p>'}</div>`;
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
      return pathItem(p.name, info, x.res[p.id], p.id === MP.myId, cleanCos(p.cos));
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
      return `<div class="recap-round"><h3>Manche ${r + 1}${x.start ? ` · ${esc(x.start)} → ${esc(x.target)}` : ''}</h3>${pathItem(name, x.byId[pid], x.res[pid], pid === MP.myId, MP.recap.cos && MP.recap.cos[pid])}</div>`;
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
    box.innerHTML = '<span class="race-chip race-timer" id="race-timer" hidden></span>' + st.players.map((p) => {
      const s = statusOf(p);
      const running = !p.offline && (!p.prog || !p.prog.done);
      return `<span class="race-chip ${s.cls}${p.id === MP.myId ? ' me' : ''}">${running ? '<i class="pulse"></i>' : ''}${nameHtml(p.name, cleanCos(p.cos), false)} · ${esc(s.txt)}</span>`;
    }).join('');
    renderTimer();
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
      return `<tr class="${p.id === MP.myId ? 'me' : ''}"><td>${i + 1}</td><td>${nameHtml(p.name, cleanCos(p.cos), false)}</td><td class="num">${esc(s.txt)}</td><td class="num"><b>${fmtNum(p.total)}</b></td></tr>`;
    }).join('');
    let actions;
    if (isHost) {
      const label = MP.starting ? 'Tirage en cours…' : last ? 'Voir le classement final' : 'Manche suivante';
      actions = `<button class="btn btn-primary" id="mp-next" type="button" ${MP.starting ? 'disabled' : ''}>${label}${waiting && !MP.starting ? ` (${waiting} encore en course)` : ''}</button>${waiting ? '<p class="hint"><span id="mp-wait-timer"></span></p>' : ''}`;
    } else {
      actions = `<p class="hint">${waiting ? `En attente de ${waiting} joueur${waiting > 1 ? 's' : ''}.<span id="mp-wait-timer"></span> ` : ''}L'hôte lance la suite.</p>`;
    }
    box.innerHTML = `
      <h2>${res.won ? 'Cible atteinte !' : res.timeout ? 'Temps écoulé' : 'Manche abandonnée'}</h2>
      <p class="sub">Manche ${st.round + 1}/${st.nRounds} · ${esc(res.start)} → ${esc(res.target)}</p>
      <div class="big-score">${myRound && myRound.done ? fmtNum(myRound.score) : '…'} <small>/ ${fmtNum(MAX_ROUND)}</small></div>
      ${myRound && myRound.won && myRound.rank ? `<p class="sub">${myRound.rank === 1 ? 'Premier arrivé !' : `Arrivé ${myRound.rank}e`} · ${fmtTime(myRound.elapsed)}</p>` : ''}
      ${res.submit ? `<div class="gains">${res.gains === undefined ? '<span class="muted">Enregistrement…</span>' : gainsHtml(res.gains)}</div>` : ''}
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
        ${final ? `<button type="button" class="nm nm-btn" data-recap="${esc(p.id)}" title="Voir ses chemins">${nameHtml(p.name, cleanCos(p.cos))}</button>` : `<span class="nm">${nameHtml(p.name, cleanCos(p.cos))}</span>`}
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
        <label class="field-label">Temps limite par manche</label>
        <div class="seg" id="mp-tdur">${T_DURS.map((v) => `<button type="button" data-v="${v}" aria-pressed="${tDurOf(MP.settings) === v}">${v ? fmtDur(v) : 'Aucun'}</button>`).join('')}</div>
        ${tDurOf(MP.settings) ? `<label class="field-label">Le chrono démarre</label>
        <div class="seg" id="mp-tstart">${T_STARTS.map((v) => `<button type="button" data-v="${v}" aria-pressed="${tStartOf(MP.settings) === v}">${v === 0 ? 'Dès le départ' : v === 1 ? '1er arrivé' : v + ' arrivés'}</button>`).join('')}</div>
        <p class="hint">${(() => { const n = st.players.length; const s = tStartOf(MP.settings); const k = timerThreshold(MP.settings, n);
          if (k === null) return 'Il faut au moins 2 joueurs pour ce chrono.';
          return (k !== s ? `Avec ${n} joueurs, le chrono démarrera ${startLabel(k)}. ` : '') + 'Ceux qui ne sont pas arrivés à la fin du temps marquent 0 point pour la manche.'; })()}</p>` : ''}
        ${playing ? '<p class="hint">Une partie est en cours.</p>' : ''}
        <button class="btn btn-primary" id="mp-start" type="button" ${MP.starting || playing ? 'disabled' : ''}>${MP.starting ? 'Tirage en cours…' : st.players.length < 2 ? 'Lancer (en attente d\'amis)' : 'Lancer la partie'}</button>`;
    } else {
      html = `<h2>${final ? 'Partie terminée' : 'En attente'}</h2>
        <p>${final ? 'L\'hôte peut relancer une partie.' : playing ? 'Une manche est en cours : tu rejoindras la suivante.' : 'L\'hôte va lancer la partie.'}</p>
        <p class="hint">${st.settings.mode === 'custom' ? 'Parcours choisi par l\'hôte · 1 manche' : `Tirage au sort · ${esc(diffTxt)} · ${Number(st.settings.rounds) || 3} manche${Number(st.settings.rounds) > 1 ? 's' : ''}`}</p>
        <p class="hint">Temps limite : ${esc(timerSummary(st.settings, st.players.length))}.</p>`;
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
      seg('#mp-tdur', (v) => { MP.settings.tDur = Number(v); pushState(); renderLobby(); });
      seg('#mp-tstart', (v) => { MP.settings.tStart = Number(v); pushState(); renderLobby(); });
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
      if (!MP.channel) mpStatus('Partie en direct jusqu\'à 8 joueurs.');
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

  // ---------- Serveur des comptes endormi ----------
  (async () => {
    const ctl = new AbortController();
    const to = setTimeout(() => ctl.abort(), 8000);
    let ok = false;
    try { ok = (await fetch(PB + '/health', { signal: ctl.signal })).ok; } catch { /* injoignable */ } finally { clearTimeout(to); }
    if (!ok) {
      $('#server-note').textContent = 'Le serveur des comptes se repose (il dort chaque nuit ' + NUIT + ', heure de Paris). Tu peux jouer sans compte en attendant : les comptes, le classement et le multijoueur reviennent ensuite.';
      $('#server-note').hidden = false;
    }
  })();

  // ---------- Démarrage ----------
  renderPlayerChip();
  if (ACC.session) {
    loadMe().then((m) => { if (m) afterLogin(); }).catch(() => { /* hors ligne : on réessaiera */ });
  }
  readChallenge();
  showScreen('home');
  readRoomHash();
})();
