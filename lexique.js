// Lexique : termes, sigles et sources du moniteur. Une seule drawing (lx-list) ; le champ de recherche ne fait que relancer le dessin.
// « interne: true » : terme lié à des données sous licence, masqué dans la variante publique du site.
(() => {
  const G = [
    ['vehicules', 'Véhicules et acteurs'],
    ['mesures', 'Mesures et indicateurs'],
    ['sources', 'Sources et déclarations'],
    ['methode', 'Méthode du moniteur'],
  ];
  const L = [
    // ------------------------------------------------------------ véhicules
    { g: 'vehicules', t: 'BDC (Business Development Company)', a: 'BDC',
      d: "Société américaine qui prête surtout à des entreprises moyennes non cotées, régie par l'Investment Company Act de 1940. Elle doit distribuer l'essentiel de son revenu et respecter une couverture d'actifs minimale. C'est le principal véhicule du crédit privé accessible aux particuliers aux États-Unis.",
      ici: "Le moniteur suit les BDC cotées (signal de marché quotidien) et les BDC non cotées (pression de rachat)." },
    { g: 'vehicules', t: 'BDC cotée / non cotée', a: 'non traded BDC',
      d: "Une BDC cotée s'échange en bourse : son cours peut s'écarter de sa NAV. Une BDC non cotée (non-traded) n'a pas de marché : on en sort par des offres de rachat périodiques, en général limitées à environ 5 % des parts par trimestre." },
    { g: 'vehicules', t: 'Fonds evergreen', a: 'semi-liquide',
      d: "Fonds ouvert sans date de fin, qui collecte en continu et offre une liquidité périodique et plafonnée (mensuelle ou trimestrielle). Terme générique qui recouvre ici les BDC non cotées, les fonds d'intervalle, les fonds à offres de rachat et les REIT non cotés." },
    { g: 'vehicules', t: "Fonds d'intervalle", a: 'interval fund 23c-3',
      d: "Fonds américain enregistré qui s'engage, par la règle 23c-3, à racheter à intervalles fixes une part de ses actions comprise entre 5 et 25 %. Si les demandes dépassent l'offre, elles sont servies au prorata." },
    { g: 'vehicules', t: 'Fonds à offres de rachat', a: 'tender offer fund',
      d: "Fonds qui décide à chaque période s'il propose de racheter des parts et combien (souvent 5 % par trimestre). Chaque offre est déclarée à la SEC sur un formulaire SC TO-I." },
    { g: 'vehicules', t: 'REIT non coté', a: 'non-traded REIT NAV REIT',
      d: "Société immobilière américaine qui calcule une NAV mensuelle au lieu d'être cotée. Les programmes de rachat sont plafonnés (typiquement 2 % de la NAV par mois et 5 % par trimestre) et peuvent être limités ou suspendus par le conseil." },
    { g: 'vehicules', t: 'REIT coté', a: 'listed REIT VNQ',
      d: "Société immobilière cotée. Son cours réagit tout de suite aux taux et aux valeurs immobilières ; il sert de référence pour anticiper les NAV des REIT non cotés, qui s'ajustent plus lentement.", interne: true },
    { g: 'vehicules', t: 'Trust de private equity coté', a: 'listed private equity investment trust LPE',
      d: "Société d'investissement cotée (souvent à Londres) qui détient des fonds ou des participations de private equity et publie une NAV. Sa décote sur NAV mesure la confiance du marché dans les valorisations du non coté.", interne: true },
    { g: 'vehicules', t: 'Véhicule de continuation', a: 'continuation vehicle GP-led secondary',
      d: "Fonds créé par un gérant de private equity pour racheter à l'un de ses anciens fonds une ou plusieurs participations, afin de les garder plus longtemps. Les investisseurs de l'ancien fonds choisissent entre vendre ou rester." },
    { g: 'vehicules', t: 'Hedge fund', a: 'fonds alternatif',
      d: "Fonds privé à stratégie libre (actions long/short, macro, crédit, valeur relative, futures…) qui peut emprunter, vendre à découvert et utiliser des dérivés. Réservé aux investisseurs qualifiés." },
    { g: 'vehicules', t: 'CTA', a: 'commodity trading advisor managed futures',
      d: "Gérant qui investit surtout sur des contrats à terme, souvent selon des règles de tendance." },
    { g: 'vehicules', t: 'Leveraged funds (CFTC)', a: 'fonds à effet de levier',
      d: "Catégorie de la CFTC qui regroupe les hedge funds et CTA dans le rapport Traders in Financial Futures. Le moniteur en suit la position nette sur les Treasuries, le VIX, le S&P 500 et le yen." },
    { g: 'vehicules', t: 'Gérant (GP) et investisseur (LP)', a: 'general partner limited partner',
      d: "Le GP gère le fonds et prend les décisions ; les LP apportent le capital. Dans le private equity, le GP appelle le capital promis au fil des investissements et le rend à la vente des participations." },

    // ------------------------------------------------------------ mesures
    { g: 'mesures', t: 'NAV (valeur liquidative)', a: "actif net valeur nette d'inventaire net asset value",
      d: "Valeur des actifs moins les dettes, rapportée à une part. Pour les fonds non cotés, elle repose largement sur des modèles d'évaluation et n'est publiée qu'au mois ou au trimestre." },
    { g: 'mesures', t: 'Décote / prime sur NAV', a: 'discount premium',
      d: "Écart entre le cours d'un véhicule coté et sa dernière NAV publiée : cours / NAV − 1. Une décote de −20 % signifie que le marché paie 80 pour 100 d'actifs déclarés.", interne: true },
    { g: 'mesures', t: 'Décote implicite des rachats', a: 'buyback discount rachat d actions émission prime proxy',
      d: "Prix moyen auquel une BDC cotée a racheté ses propres actions dans le trimestre, rapporté à sa NAV de fin de trimestre : montant racheté ÷ nombre d'actions ÷ NAV − 1. Symétriquement, une émission d'actions révèle une prime. Les deux chiffres sont déclarés à la SEC dans les 10-Q et 10-K.",
      ici: "Proxy public de la décote de marché, trimestriel et publié avec 40 à 60 jours de retard. Il ne couvre que les BDC qui rachètent ou émettent, et elles rachètent surtout quand la décote est forte." },
    { g: 'mesures', t: 'Spread GZ et excess bond premium', a: 'Gilchrist Zakrajsek EBP credit spread',
      d: "Spread moyen des obligations d'entreprises américaines au-dessus des Treasuries, calculé par la Réserve fédérale (méthode Gilchrist et Zakrajšek). L'excess bond premium en est la part non expliquée par le risque de défaut attendu : elle mesure l'appétit pour le risque des prêteurs.",
      ici: "Proxy public mensuel des spreads de crédit dans la version publique du site." },
    { g: 'mesures', t: "Perte d'actifs implicite", a: 'perte implicite',
      d: "Baisse de la valeur des actifs qui expliquerait la décote d'une BDC compte tenu de son levier : la décote est ramenée de la NAV à l'actif total. Une décote de −30 % sur une BDC endettée à une fois ses fonds propres correspond à environ −15 % sur les actifs.", interne: true },
    { g: 'mesures', t: 'PIK (paiement en nature)', a: 'payment in kind',
      d: "Intérêt payé non en espèces mais en dette supplémentaire. Une part de PIK élevée dans les revenus d'une BDC peut signaler des emprunteurs qui n'arrivent plus à payer en cash.",
      ici: "Signal du score crédit à partir de 15 % des revenus d'investissement du trimestre." },
    { g: 'mesures', t: "Couverture d'actifs (150 %)", a: 'asset coverage ratio',
      d: "Actif rapporté à la dette, imposé aux BDC par la loi américaine : au moins 150 % depuis 2018 (dette au plus égale à deux fois les fonds propres). Une BDC proche du plancher doit cesser d'emprunter, voire vendre des actifs." },
    { g: 'mesures', t: 'Dette / fonds propres', a: 'debt to equity levier',
      d: "Levier comptable d'une BDC ou d'un REIT. Le moniteur signale une BDC à partir de 1,30." },
    { g: 'mesures', t: 'Valeur / coût', a: 'fair value to cost',
      d: "Juste valeur du portefeuille rapportée à son coût d'acquisition. Sous 97 %, le portefeuille porte des pertes latentes notables." },
    { g: 'mesures', t: 'Niveau 3', a: 'level 3 juste valeur',
      d: "Actifs évalués à partir d'hypothèses internes faute de prix ou de données observables (norme ASC 820). C'est l'essentiel des portefeuilles de crédit privé et de private equity." },
    { g: 'mesures', t: 'Demande de rachat', a: 'redemption request tender',
      d: "Part des actions que les investisseurs ont présentée au rachat lors d'une offre, en % des parts en circulation. Au-delà du plafond, les demandes sont servies au prorata." },
    { g: 'mesures', t: 'Prorata / non servi', a: 'proration rationnement',
      d: "Quand les demandes dépassent le plafond, chaque investisseur n'est servi qu'en partie. Le « non servi » est le montant présenté mais pas racheté ; il est souvent représenté au trimestre suivant." },
    { g: 'mesures', t: 'Gate', a: 'porte de sortie',
      d: "Clause qui permet à un fonds de limiter ou de suspendre les sorties. Form PF publie la part des hedge funds qui en appliquent." },
    { g: 'mesures', t: 'Souscriptions nettes', a: 'flux net net flows',
      d: "Souscriptions moins rachats sur la période. Négatives, elles obligent le fonds à vendre des actifs, à emprunter ou à puiser dans ses liquidités pour payer les sorties." },
    { g: 'mesures', t: 'GAV / levier brut', a: 'gross asset value levier',
      d: "La GAV (valeur brute des actifs) inclut ce qui est financé par emprunt. Le levier GAV / NAV mesure combien d'actifs un hedge fund porte par euro de capital." },
    { g: 'mesures', t: 'Basis trade', a: 'Treasuries repo futures',
      d: "Achat d'obligations du Trésor américain financé en repo, couvert par la vente des contrats à terme correspondants. Le gain vient d'un petit écart de prix, amplifié par un levier très élevé ; un débouclage forcé peut déstabiliser le marché des Treasuries." },
    { g: 'mesures', t: 'Repo / prime broker', a: 'pension livrée',
      d: "Les deux grandes sources de financement des hedge funds : le repo (prêt contre titres, souvent au jour le jour) et les prime brokers (banques qui prêtent, conservent et prêtent des titres à vendre à découvert)." },
    { g: 'mesures', t: 'Position courte nette', a: 'short vente à découvert',
      d: "Pari à la baisse sur une action. En Europe, toute position courte nette d'au moins 0,5 % du capital est publiée nominativement par le régulateur (AMF en France, FCA au Royaume-Uni)." },
    { g: 'mesures', t: 'Short interest', a: 'FINRA',
      d: "Nombre total d'actions vendues à découvert sur une valeur américaine, publié deux fois par mois par FINRA ; rapporté au flottant ou au volume quotidien.", interne: true },
    { g: 'mesures', t: 'Positions encombrées', a: 'crowded longs shorts paniers',
      d: "Actions détenues par un grand nombre de hedge funds (longs, d'après les 13F) ou les plus vendues à découvert (shorts). Quand elles se retournent ensemble, les gérants subissent des pertes simultanées et réduisent leur levier.", interne: true },
    { g: 'mesures', t: 'Spread de crédit HY / CCC', a: 'high yield ICE BofA OAS',
      d: "Écart de rendement entre les obligations d'entreprises à haut rendement (ou notées CCC et moins) et les emprunts d'État, mesuré par les indices ICE BofA. Il monte quand le marché craint les défauts.", interne: true },
    { g: 'mesures', t: 'Sensibilité (bêta)', a: 'beta',
      d: "Variation moyenne d'une mesure quand une autre bouge d'une unité, estimée sur l'historique. Exemple : points de décote des BDC par +100 pb de spread HY.", interne: true },
    { g: 'mesures', t: 'R²', a: 'coefficient de détermination',
      d: "Part des variations expliquée par la relation estimée, entre 0 et 1. Un R² de 0,28 veut dire que l'essentiel des mouvements vient d'autre chose.", interne: true },
    { g: 'mesures', t: 'Point de base (pb)', a: 'bp bps',
      d: 'Un centième de point de pourcentage : +100 pb = +1 point.' },
    { g: 'mesures', t: 'Md$', a: 'milliard',
      d: 'Milliards de dollars américains.' },
    { g: 'mesures', t: 'T3 26', a: 'trimestre',
      d: "Troisième trimestre 2026 (juillet à septembre). Les données trimestrielles sont datées de la fin de la période qu'elles couvrent, pas de leur date de publication." },

    // ------------------------------------------------------------ sources
    { g: 'sources', t: 'SEC EDGAR', a: 'SEC',
      d: "Base publique des déclarations déposées auprès de la Securities and Exchange Commission américaine. Source de la plupart des données sur les véhicules non cotés." },
    { g: 'sources', t: '10-Q / 10-K et XBRL', a: 'rapport trimestriel annuel',
      d: "Rapports trimestriel et annuel des sociétés américaines, dont les BDC. Leurs chiffres sont balisés en XBRL, ce qui permet de lire NAV, dette, PIK et inventaire ligne à ligne sans ressaisie." },
    { g: 'sources', t: 'SC TO-I (et SC TO-I/A)', a: 'tender offer statement',
      d: "Déclaration d'une offre de rachat par l'émetteur. L'avenant final (/A) donne les parts présentées et rachetées : c'est la source des demandes de rachat et du prorata." },
    { g: 'sources', t: 'N-PORT', a: 'NPORT',
      d: "Déclaration mensuelle du portefeuille et des flux des fonds enregistrés américains, rendue publique avec un décalage d'environ 60 jours. Source des souscriptions, rachats et emprunts des fonds evergreen." },
    { g: 'sources', t: 'Indice de stress financier de l\'OFR', a: 'OFR FSI financial stress index crédit',
      d: "Indice quotidien publié par l'Office of Financial Research (Trésor américain), construit à partir de 33 variables de marché. Zéro correspond au niveau moyen ; au-dessus, le stress est supérieur à la normale. Il se décompose en cinq catégories, dont le crédit.",
      ici: "La composante crédit sert de proxy public hebdomadaire des spreads de crédit." },
    { g: 'sources', t: 'Form PF', a: 'OFR Private Fund',
      d: "Déclaration confidentielle des gérants de fonds privés à la SEC. L'Office of Financial Research (OFR) et la SEC en publient des agrégats trimestriels : taille, levier, liquidité, financement, stress tests des hedge funds." },
    { g: 'sources', t: 'Form D', a: 'Regulation D levée',
      d: "Avis déposé dans les 15 jours après la première vente d'une offre privée exemptée. Le moniteur y compte les nouveaux fonds de private equity et de venture et le montant levé à la première clôture." },
    { g: 'sources', t: '13F', a: '13-F',
      d: "Déclaration trimestrielle, sous 45 jours, des positions longues en actions américaines des gérants institutionnels de plus de 100 M$. Elle ne montre ni les shorts ni les dérivés hors options cotées." },
    { g: 'sources', t: '424B3 / 8-K', a: 'prospectus supplément',
      d: "Suppléments de prospectus et rapports d'événements. Les REIT non cotés y publient leur NAV mensuelle et les changements de leur programme de rachat." },
    { g: 'sources', t: 'CFTC (Traders in Financial Futures)', a: 'TFF COT',
      d: "Rapport hebdomadaire de la Commodity Futures Trading Commission qui ventile les positions sur les contrats à terme financiers par type d'intervenant." },
    { g: 'sources', t: 'AMF', a: 'positions courtes France data.gouv',
      d: "Autorité des marchés financiers. Elle publie les positions courtes nettes d'au moins 0,5 % du capital sur les sociétés françaises, réutilisables sous Licence Ouverte." },
    { g: 'sources', t: 'FCA', a: 'Financial Conduct Authority Royaume-Uni',
      d: 'Régulateur britannique, qui publie les positions courtes nettes sur les sociétés britanniques.', interne: true },
    { g: 'sources', t: 'FINRA', a: 'short interest',
      d: "Autorité d'autorégulation des courtiers américains, qui publie le short interest des actions américaines.", interne: true },
    { g: 'sources', t: 'FRED (ICE BofA)', a: 'Federal Reserve St. Louis',
      d: "Base de données de la Réserve fédérale de Saint-Louis, qui diffuse les indices de spread de crédit ICE BofA (propriété d'ICE Data Indices).", interne: true },
    { g: 'sources', t: 'Yahoo Finance', a: 'cours',
      d: 'Source des cours quotidiens des véhicules cotés et des indices de marché (ACWI, BKLN, VNQ, URTH). Réservée à la version interne.', interne: true },
    { g: 'sources', t: 'ACWI, BKLN, VNQ, URTH', a: 'ETF indice',
      d: 'Fonds indiciels cotés servant de références de marché : actions mondiales (ACWI, URTH), prêts à effet de levier (BKLN), REIT cotés américains (VNQ).', interne: true },

    // ------------------------------------------------------------ méthode
    { g: 'methode', t: 'Signal', a: 'règle',
      d: "Règle fixe appliquée automatiquement aux dernières données (par exemple : décote ≤ −15 %). Un signal allumé est un constat à vérifier, pas une prévision ni une recommandation." },
    { g: 'methode', t: 'Risque', a: 'sévérité niveau',
      d: "Signal classé par sévérité (élevé, modéré…) selon des seuils fixés à l'avance. Les seuils ne changent pas d'eux-mêmes : les modifier est une décision humaine." },
    { g: 'methode', t: 'Opportunité / piste', a: 'filtre',
      d: "Filtre sur données publiques qui fait ressortir une situation à examiner (par exemple une forte décote sans autre signal de dégradation). Ce n'est jamais une recommandation d'achat ou de vente." },
    { g: 'methode', t: 'Calibré / repère', a: 'calibration',
      d: "Un seuil calibré a été testé sur l'historique (2021-2025 pour le crédit) avec une fréquence de réalisation mesurée. Un repère n'a qu'un épisode ou une règle contractuelle derrière lui : il situe, il ne mesure pas." },
    { g: 'methode', t: 'Fréquence historique', a: 'probabilité',
      d: "Part des cas passés comparables où l'événement s'est produit (par exemple une baisse de NAV ≥ 5 % en 12 mois). Ce n'est pas une probabilité pour l'avenir." },
    { g: 'methode', t: 'IC 90 %', a: 'intervalle de confiance',
      d: "Fourchette qui tient compte du petit nombre de cas observés : avec peu d'épisodes, la fréquence réelle peut être loin de la fréquence mesurée." },
    { g: 'methode', t: 'Proxy public', a: 'proxy substitut',
      d: "Mesure tirée de documents publics qui remplace, sur la version publique du site, une donnée de marché sous licence : décote implicite des rachats à la place de la décote cotée, stress de crédit de l'OFR et de la Fed à la place des spreads high yield, prix déclarés dans les 13F à la place des cours.",
      ici: "Chaque proxy est comparé en interne à la donnée qu'il remplace ; un écart trop grand est signalé par les contrôles du passage quotidien." },
    { g: 'methode', t: 'Hors échantillon', a: 'out of sample backtest',
      d: "Test d'un modèle sur des périodes qu'il n'a pas servi à estimer. C'est la seule mesure honnête de sa précision.", interne: true },
    { g: 'methode', t: 'Scénario', a: 'stress test choc',
      d: "Calcul de l'effet d'un choc de marché ou d'une vague de rachats sur les véhicules suivis, avec les sensibilités estimées. Un ordre de grandeur, pas une prévision.", interne: true },
    { g: 'methode', t: 'Épisode rejoué', a: 'Covid 2020 2008 GFC',
      d: "Scénario qui reprend les variations de marché mesurées entre le sommet et le creux d'une crise passée (2008, 2011, 2015, 2018, 2020, 2022).", interne: true },
    { g: 'methode', t: 'Journal des signaux', a: 'registre prévision',
      d: "Registre en ajout seul de chaque signal émis et de ce qu'il annonçait, pour vérifier à échéance s'il avait raison. Il faut environ 20 issues par règle avant de la juger.", interne: true },
    { g: 'methode', t: "Chaîne d'empreintes", a: 'SHA-256 hash',
      d: "Chaque ligne du journal contient l'empreinte de la précédente : une modification après coup se voit immédiatement.", interne: true },
    { g: 'methode', t: 'Passage', a: 'mise à jour run',
      d: "Exécution quotidienne automatique : collecte, calculs, contrôles. Si un contrôle bloquant échoue, rien n'est publié et les données de la veille restent en place." },
  ];

  const pub = window.__SITE && window.__SITE.variant === 'public';
  const terms = L.filter((x) => !(pub && x.interne));
  const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const slug = (s) => norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  terms.forEach((x) => { x.k = norm(`${x.t} ${x.a || ''} ${x.d} ${x.ici || ''}`); x.id = `lx-${slug(x.t)}`; });
  const q = () => { const i = document.getElementById('lx-q'); return i ? norm(i.value.trim()) : ''; };

  dash.draw('lx-n', (el) => { el.textContent = String(terms.length); });
  dash.draw('lx-list', (el) => {
    const words = q().split(/\s+/).filter(Boolean);
    const hit = terms.filter((x) => words.every((w) => x.k.includes(w)));
    el.replaceChildren();
    if (!hit.length) {
      const p = document.createElement('p'); p.className = 'pcm-note'; p.textContent = 'Aucun terme ne correspond.'; el.append(p); return;
    }
    G.forEach(([g, label]) => {
      const rows = hit.filter((x) => x.g === g).sort((a, b) => a.t.localeCompare(b.t, 'fr'));
      if (!rows.length) return;
      const h = document.createElement('h3'); h.className = 'lx-group'; h.textContent = `${label} (${rows.length})`;
      const dl = document.createElement('dl'); dl.className = 'lx-dl';
      rows.forEach((x) => {
        const dt = document.createElement('dt'); dt.id = x.id; dt.textContent = x.t;
        const dd = document.createElement('dd'); dd.textContent = x.d;
        if (x.ici) { const s = document.createElement('span'); s.className = 'lx-ici'; s.textContent = ` ${x.ici}`; dd.append(s); }
        dl.append(dt, dd);
      });
      el.append(h, dl);
    });
  });
  const i = document.getElementById('lx-q');
  if (i) i.addEventListener('input', () => dash.draw('lx-list'));
})();
