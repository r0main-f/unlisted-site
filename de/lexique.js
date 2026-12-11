// Lexique : termes, sigles et sources du moniteur. Une seule drawing (lx-list) ; le champ de recherche ne fait que relancer le dessin.
// « interne: true » : terme lié à des données sous licence, masqué dans la variante publique du site.
(() => {
  const G = [
    ['vehicules', 'Vehicles and participants'],
    ['mesures', 'Measures and indicators'],
    ['sources', 'Sources and filings'],
    ['methode', 'Monitor methodology'],
  ];
  const L = [
    // ------------------------------------------------------------ véhicules
    { g: 'vehicules', t: 'BDC (Business Development Company)', a: 'BDC',
      d: "US company that lends mainly to unlisted mid-sized businesses, governed by the Investment Company Act of 1940. It must distribute most of its income and maintain a minimum asset coverage. It is the main private credit vehicle available to individual investors in the United States.",
      ici: "The monitor tracks listed BDCs (daily market signal) and non-traded BDCs (redemption pressure)." },
    { g: 'vehicules', t: 'Listed / non-traded BDC', a: 'non traded BDC non-traded BDC cotée non cotée',
      d: "A listed BDC trades on an exchange: its share price can deviate from its NAV. A non-traded BDC has no market: investors exit through periodic tender offers, generally limited to about 5% of shares per quarter." },
    { g: 'vehicules', t: 'Evergreen funds', a: 'semi-liquid semi-liquide fonds evergreen',
      d: "Open-ended fund with no end date that raises capital continuously and offers periodic, capped liquidity (monthly or quarterly). Generic term covering here non-traded BDCs, interval funds, tender offer funds and non-traded REITs." },
    { g: 'vehicules', t: 'Interval fund', a: "interval fund 23c-3 fonds d'intervalle",
      d: "US registered fund that commits, under Rule 23c-3, to repurchase at fixed intervals between 5 and 25% of its shares. If requests exceed the offer, they are settled pro rata." },
    { g: 'vehicules', t: 'Tender offer fund', a: 'tender offer fund fonds à offres de rachat',
      d: "Fund that decides each period whether to offer to repurchase shares and how many (often 5% per quarter). Each tender offer is filed with the SEC on a Schedule TO-I." },
    { g: 'vehicules', t: 'Non-traded REIT', a: 'non-traded REIT NAV REIT REIT non coté',
      d: "US real estate company that calculates a monthly NAV instead of being listed. Redemption programmes are capped (typically 2% of NAV per month and 5% per quarter) and can be limited or suspended by the board." },
    { g: 'vehicules', t: 'Listed REIT', a: 'listed REIT VNQ REIT coté',
      d: "Exchange-listed real estate company. Its share price reacts immediately to interest rates and property values; it serves as a benchmark for anticipating the NAVs of non-traded REITs, which adjust more slowly.", interne: true },
    { g: 'vehicules', t: 'Listed private equity trust', a: 'listed private equity investment trust LPE trust de private equity coté',
      d: "Listed investment company (often in London) that holds private equity funds or holdings and publishes a NAV. Its discount to NAV measures the market's confidence in private-market valuations.", interne: true },
    { g: 'vehicules', t: 'Continuation vehicle', a: 'continuation vehicle GP-led secondary véhicule de continuation',
      d: "Fund set up by a private equity manager to buy one or more holdings from one of its older funds, in order to hold them for longer. Investors in the older fund choose between selling and rolling over." },
    { g: 'vehicules', t: 'Hedge fund', a: 'alternative fund fonds alternatif',
      d: "Private fund with an unconstrained strategy (equity long/short, macro, credit, relative value, futures…) that can borrow, sell short and use derivatives. Restricted to qualified investors." },
    { g: 'vehicules', t: 'CTA', a: 'commodity trading advisor managed futures',
      d: "Manager investing mainly in futures contracts, often following trend rules." },
    { g: 'vehicules', t: 'Leveraged funds (CFTC)', a: 'leveraged funds fonds à effet de levier',
      d: "CFTC category grouping hedge funds and CTAs in the Traders in Financial Futures report. The monitor tracks their net position in Treasuries, the VIX, the S&P 500 and the yen." },
    { g: 'vehicules', t: 'Manager (GP) and investor (LP)', a: 'general partner limited partner gérant investisseur',
      d: "The GP manages the fund and makes the decisions; the LPs provide the capital. In private equity, the GP calls committed capital as investments are made and returns it when holdings are sold." },

    // ------------------------------------------------------------ mesures
    { g: 'mesures', t: 'NAV (net asset value)', a: "net asset value actif net valeur nette d'inventaire valeur liquidative",
      d: "Value of assets minus liabilities, per share. For non-traded funds, it relies largely on valuation models and is published only monthly or quarterly." },
    { g: 'mesures', t: 'Discount / premium to NAV', a: 'discount premium décote prime sur NAV',
      d: "Gap between a listed vehicle's share price and its latest published NAV: share price / NAV − 1. A discount of −20% means the market pays 80 for 100 of reported assets.", interne: true },
    { g: 'mesures', t: 'Implied buyback discount', a: "buyback discount share repurchase issuance premium proxy décote implicite des rachats rachat d'actions émission prime",
      d: "Average price at which a listed BDC bought back its own shares during the quarter, relative to its quarter-end NAV: amount repurchased ÷ number of shares ÷ NAV − 1. Conversely, a share issuance reveals a premium. Both figures are reported to the SEC in 10-Q and 10-K filings.",
      ici: "Public proxy for the market discount, quarterly and published with a lag of 40 to 60 days. It covers only BDCs that buy back or issue shares, and they buy back mostly when the discount is wide." },
    { g: 'mesures', t: 'GZ spread and excess bond premium', a: 'Gilchrist Zakrajsek EBP credit spread',
      d: "Average spread of US corporate bonds over Treasuries, calculated by the Federal Reserve (Gilchrist and Zakrajšek method). The excess bond premium is the part not explained by expected default risk: it measures lenders' risk appetite.",
      ici: "Monthly public proxy for credit spreads in the public version of the site." },
    { g: 'mesures', t: 'Implied asset loss', a: "implied loss perte d'actifs implicite perte implicite",
      d: "Decline in asset value that would explain a BDC's discount given its leverage: the discount is translated from NAV to total assets. A discount of −30% on a BDC with debt equal to its equity corresponds to about −15% on assets.", interne: true },
    { g: 'mesures', t: 'PIK (payment in kind)', a: 'payment in kind paiement en nature',
      d: "Interest paid not in cash but in additional debt. A high PIK share in a BDC's income may signal borrowers who can no longer pay in cash.",
      ici: "Credit score signal from 15% of the quarter's investment income." },
    { g: 'mesures', t: 'Asset coverage (150%)', a: "asset coverage ratio couverture d'actifs",
      d: "Assets relative to debt, imposed on BDCs by US law: at least 150% since 2018 (debt at most twice equity). A BDC close to the floor must stop borrowing, or even sell assets." },
    { g: 'mesures', t: 'Debt / equity', a: 'debt to equity leverage levier dette fonds propres',
      d: "Accounting leverage of a BDC or a REIT. The monitor flags a BDC from 1.30x." },
    { g: 'mesures', t: 'Value / cost', a: 'fair value to cost valeur coût',
      d: "Fair value of the portfolio relative to its acquisition cost. Below 97%, the portfolio carries significant unrealised losses." },
    { g: 'mesures', t: 'Level 3', a: 'level 3 fair value niveau 3 juste valeur',
      d: "Assets valued using internal assumptions for lack of observable prices or data (ASC 820 standard). This is the bulk of private credit and private equity portfolios." },
    { g: 'mesures', t: 'Redemption request', a: 'redemption request tender demande de rachat',
      d: "Share of shares that investors tendered for redemption in a tender offer, as a % of shares outstanding. Above the cap, requests are settled pro rata." },
    { g: 'mesures', t: 'Proration / unmet', a: 'proration unmet rationnement prorata non servi',
      d: "When requests exceed the cap, each investor is only partly served. The “unmet” amount is the amount tendered but not repurchased; it is often tendered again the following quarter." },
    { g: 'mesures', t: 'Gate', a: 'gate porte de sortie',
      d: "Clause allowing a fund to limit or suspend redemptions. Form PF publishes the share of hedge funds applying one." },
    { g: 'mesures', t: 'Net subscriptions', a: 'net flows flux net souscriptions nettes',
      d: "Subscriptions minus redemptions over the period. When negative, they force the fund to sell assets, borrow or draw on its cash to pay out redemptions." },
    { g: 'mesures', t: 'GAV / gross leverage', a: 'gross asset value leverage levier brut',
      d: "GAV (gross asset value) includes what is financed by borrowing. GAV / NAV leverage measures how many assets a hedge fund carries per dollar of capital." },
    { g: 'mesures', t: 'Basis trade', a: 'Treasuries repo futures',
      d: "Purchase of US Treasury bonds financed via repo, hedged by selling the corresponding futures contracts. The gain comes from a small price gap, amplified by very high leverage; a forced unwind can destabilise the Treasury market." },
    { g: 'mesures', t: 'Repo / prime broker', a: 'repurchase agreement pension livrée',
      d: "The two main sources of hedge fund financing: repo (lending against securities, often overnight) and prime brokers (banks that lend, hold custody and lend securities for short selling)." },
    { g: 'mesures', t: 'Net short position', a: 'short selling vente à découvert position courte nette',
      d: "Bet on a share price decline. In Europe, any net short position of at least 0.5% of share capital is published by name by the regulator (AMF in France, FCA in the United Kingdom)." },
    { g: 'mesures', t: 'Short interest', a: 'FINRA',
      d: "Total number of shares sold short in a US stock, published twice a month by FINRA; expressed relative to free float or daily volume.", interne: true },
    { g: 'mesures', t: 'Crowded positions', a: 'crowded longs shorts baskets positions encombrées paniers',
      d: "Stocks held by a large number of hedge funds (longs, based on 13F filings) or the most heavily shorted (shorts). When they reverse together, managers suffer simultaneous losses and cut their leverage.", interne: true },
    { g: 'mesures', t: 'HY / CCC credit spread', a: 'high yield ICE BofA OAS spread de crédit',
      d: "Yield gap between high yield corporate bonds (or those rated CCC and below) and government bonds, measured by the ICE BofA indices. It widens when the market fears defaults.", interne: true },
    { g: 'mesures', t: 'Sensitivity (beta)', a: 'beta sensibilité bêta',
      d: "Average change in one measure when another moves by one unit, estimated on history. Example: points of BDC discount per +100 bp of HY spread.", interne: true },
    { g: 'mesures', t: 'R²', a: 'coefficient of determination coefficient de détermination',
      d: "Share of variation explained by the estimated relationship, between 0 and 1. An R² of 0.28 means that most of the moves come from something else.", interne: true },
    { g: 'mesures', t: 'Basis point (bp)', a: 'bp bps pb point de base',
      d: 'One hundredth of a percentage point: +100 bp = +1 percentage point.' },
    { g: 'mesures', t: '$bn', a: 'billion Md$ milliard',
      d: 'Billions of US dollars.' },
    { g: 'mesures', t: 'Q3 26', a: 'quarter trimestre T3',
      d: "Third quarter of 2026 (July to September). Quarterly data are dated at the end of the period they cover, not at their publication date." },

    // ------------------------------------------------------------ sources
    { g: 'sources', t: 'SEC EDGAR', a: 'SEC',
      d: "Public database of filings submitted to the US Securities and Exchange Commission. Source of most data on non-traded vehicles." },
    { g: 'sources', t: '10-Q / 10-K and XBRL', a: 'quarterly annual report rapport trimestriel annuel',
      d: "Quarterly and annual reports of US companies, including BDCs. Their figures are tagged in XBRL, which allows NAV, debt, PIK and the schedule of investments to be read line by line without manual re-entry." },
    { g: 'sources', t: 'SC TO-I (and SC TO-I/A)', a: 'tender offer statement',
      d: "Filing of an issuer tender offer. The final amendment (/A) gives the shares tendered and repurchased: it is the source for redemption requests and proration." },
    { g: 'sources', t: 'N-PORT', a: 'NPORT',
      d: "Monthly report of the portfolio and flows of US registered funds, made public with a lag of about 60 days. Source for subscriptions, redemptions and borrowings of evergreen funds." },
    { g: 'sources', t: 'OFR Financial Stress Index', a: 'OFR FSI financial stress index credit crédit indice de stress',
      d: "Daily index published by the Office of Financial Research (US Treasury), built from 33 market variables. Zero corresponds to the average level; above it, stress is higher than normal. It breaks down into five categories, including credit.",
      ici: "The credit component serves as a weekly public proxy for credit spreads." },
    { g: 'sources', t: 'Form PF', a: 'OFR Private Fund',
      d: "Confidential filing by private fund advisers with the SEC. The Office of Financial Research (OFR) and the SEC publish quarterly aggregates: size, leverage, liquidity, financing, hedge fund stress tests." },
    { g: 'sources', t: 'Form D', a: 'Regulation D fundraising levée',
      d: "Notice filed within 15 days of the first sale in an exempt private offering. The monitor uses it to count new private equity and venture funds and the amount raised at first close." },
    { g: 'sources', t: '13F', a: '13-F',
      d: "Quarterly filing, within 45 days, of long positions in US equities by institutional managers with over $100m. It shows neither shorts nor derivatives other than listed options." },
    { g: 'sources', t: '424B3 / 8-K', a: 'prospectus supplement supplément',
      d: "Prospectus supplements and current reports. Non-traded REITs publish their monthly NAV and changes to their redemption programme there." },
    { g: 'sources', t: 'CFTC (Traders in Financial Futures)', a: 'TFF COT',
      d: "Weekly report of the Commodity Futures Trading Commission breaking down positions in financial futures by type of trader." },
    { g: 'sources', t: 'AMF', a: 'short positions France data.gouv positions courtes',
      d: "Autorité des marchés financiers (French financial markets regulator). It publishes net short positions of at least 0.5% of share capital in French companies, reusable under the Licence Ouverte (open licence)." },
    { g: 'sources', t: 'FCA', a: 'Financial Conduct Authority United Kingdom Royaume-Uni',
      d: 'UK regulator, which publishes net short positions in UK companies.', interne: true },
    { g: 'sources', t: 'FINRA', a: 'short interest',
      d: "Self-regulatory organisation for US broker-dealers, which publishes short interest in US stocks.", interne: true },
    { g: 'sources', t: 'FRED (ICE BofA)', a: 'Federal Reserve St. Louis',
      d: "Database of the Federal Reserve Bank of St. Louis, which distributes the ICE BofA credit spread indices (owned by ICE Data Indices).", interne: true },
    { g: 'sources', t: 'Yahoo Finance', a: 'prices cours',
      d: 'Source of daily prices for listed vehicles and market indices (ACWI, BKLN, VNQ, URTH). Restricted to the internal version.', interne: true },
    { g: 'sources', t: 'ACWI, BKLN, VNQ, URTH', a: 'ETF index indice',
      d: 'Listed index funds used as market benchmarks: global equities (ACWI, URTH), leveraged loans (BKLN), US listed REITs (VNQ).', interne: true },

    // ------------------------------------------------------------ méthode
    { g: 'methode', t: 'Signal', a: 'rule règle',
      d: "Fixed rule applied automatically to the latest data (for example: discount ≤ −15%). A triggered signal is an observation to be checked, not a forecast or a recommendation." },
    { g: 'methode', t: 'Risk', a: 'severity level risque sévérité niveau',
      d: "Signal ranked by severity (high, moderate…) according to thresholds set in advance. Thresholds do not change by themselves: changing them is a human decision." },
    { g: 'methode', t: 'Opportunity / lead', a: 'filter opportunité piste filtre',
      d: "Filter on public data that highlights a situation worth examining (for example a wide discount with no other sign of deterioration). It is never a recommendation to buy or sell." },
    { g: 'methode', t: 'Calibrated / benchmark', a: 'calibration calibré repère',
      d: "A calibrated threshold has been tested on history (2021-2025 for credit) with a measured hit rate. A benchmark rests on only one episode or a contractual rule: it gives a reference point, it does not measure." },
    { g: 'methode', t: 'Historical frequency', a: 'probability probabilité fréquence historique',
      d: "Share of comparable past cases in which the event occurred (for example a NAV decline ≥ 5% within 12 months). It is not a probability for the future." },
    { g: 'methode', t: '90% CI', a: 'confidence interval intervalle de confiance IC',
      d: "Range that accounts for the small number of observed cases: with few episodes, the true frequency may be far from the measured frequency." },
    { g: 'methode', t: 'Public proxy', a: 'proxy substitute substitut proxy public',
      d: "Measure drawn from public documents that replaces, in the public version of the site, a licensed market data item: implied buyback discount instead of the market discount, OFR and Fed credit stress instead of high yield spreads, prices reported in 13F filings instead of market prices.",
      ici: "Each proxy is compared internally with the data item it replaces; a gap that is too large is flagged by the daily run checks." },
    { g: 'methode', t: 'Out of sample', a: 'out-of-sample backtest hors échantillon',
      d: "Test of a model on periods that were not used to estimate it. It is the only honest measure of its accuracy.", interne: true },
    { g: 'methode', t: 'Scenario', a: 'stress test shock scénario choc',
      d: "Calculation of the effect of a market shock or a wave of redemptions on the tracked vehicles, using the estimated sensitivities. An order of magnitude, not a forecast.", interne: true },
    { g: 'methode', t: 'Replayed episode', a: 'Covid 2020 2008 GFC épisode rejoué',
      d: "Scenario that replays the market moves measured between the peak and the trough of a past crisis (2008, 2011, 2015, 2018, 2020, 2022).", interne: true },
    { g: 'methode', t: 'Signal log', a: 'register forecast journal des signaux registre prévision',
      d: "Append-only register of each signal issued and what it predicted, to check at maturity whether it was right. About 20 outcomes per rule are needed before judging it.", interne: true },
    { g: 'methode', t: 'Hash chain', a: "SHA-256 hash chaîne d'empreintes",
      d: "Each line of the log contains the hash of the previous one: any later modification is immediately visible.", interne: true },
    { g: 'methode', t: 'Run', a: 'update run mise à jour passage',
      d: "Automatic daily execution: collection, calculations, checks. If a blocking check fails, nothing is published and the previous day's data remain in place." },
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
      const p = document.createElement('p'); p.className = 'pcm-note'; p.textContent = 'No matching term.'; el.append(p); return;
    }
    G.forEach(([g, label]) => {
      const rows = hit.filter((x) => x.g === g).sort((a, b) => a.t.localeCompare(b.t, 'en'));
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
