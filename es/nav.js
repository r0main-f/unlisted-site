// Navigation à deux niveaux, par usage : quatre rubriques (Markets, Funds, Client portfolio, Method) au-dessus des onglets.
// Les onglets restent ceux de la page, avec leurs id et leurs liens (#pf, #ca…) : seule la rubrique active montre les siens,
// et un onglet choisi (clic, flèches, lien) ouvre sa rubrique. Accueil : trois cartes qui orientent vers les trois usages.
// Chargé en dernier : les onglets ajoutés par portefeuille.js et calendrier.js existent déjà ; ceux que la variante
// publique retire (Scenarios, Signal tracking) sont simplement absents. Les deux variantes.
(() => {
  const bar = document.querySelector('.pcm-tabs');
  if (!bar) return;
  const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const GROUPES = [
    ['mk', 'Markets', ['ov', 'credit', 'hf', 'pe', 're', 'wc', 'sc']],
    ['fd', 'Funds', ['fi', 'ca']],
    ['cl', 'Client portfolio', ['pf']],
    ['me', 'Method', ['jr', 'lx']],
  ];
  const tab = (k) => document.getElementById(`tab-${k}`);
  // ordre des onglets : celui des rubriques ; un onglet sans rubrique reste à la fin des marchés
  GROUPES.forEach(([, , L]) => L.forEach((k) => { if (tab(k)) bar.append(tab(k)); }));
  const tabs = () => [...bar.querySelectorAll('[role="tab"]')];
  const de = (k) => (GROUPES.find(([, , L]) => L.includes(k)) || GROUPES[0])[0];
  tabs().forEach((t) => { t.dataset.groupe = de(t.dataset.tab); });

  const style = mk('style');
  style.textContent = `.pcm-groups { display: flex; flex-wrap: wrap; gap: var(--cds-gap-sm); margin-top: var(--cds-gap-md); }
.pcm-groups button { font: inherit; font-size: var(--cds-font-size-body); background: none; border: 1px solid var(--color-border-line); border-radius: 999px; padding: 6px 14px; color: var(--color-fg-muted); cursor: pointer; }
.pcm-groups button[aria-current="true"] { background: var(--color-fg); border-color: var(--color-fg); color: var(--color-bg); font-weight: var(--cds-font-weight-medium); }
.pcm-groups button:focus-visible { outline: 2px solid var(--color-fg); outline-offset: 2px; }
.pcm-groups + .pcm-tabs { margin-top: var(--cds-gap-sm); }
.pcm-accueil { margin-bottom: var(--cds-gap-md); }
.pcm-accueil .pcm-card { display: flex; flex-direction: column; gap: var(--cds-gap-sm); }
.pcm-accueil h3 { margin: 0; }
.pcm-accueil p { margin: 0; flex: 1; }
.pcm-accueil .pcm-row { margin: 0; display: flex; flex-wrap: wrap; gap: var(--cds-gap-sm); }
.pcm-accueil .pcm-row button { font: inherit; font-size: var(--cds-font-size-body); background: var(--color-bg); border: 1px solid var(--color-border-line); border-radius: 6px; padding: 4px 12px; color: var(--color-fg); cursor: pointer; }
.pcm-accueil .pcm-row button:hover { border-color: var(--color-fg); }
.pcm-accueil .pcm-row button:focus-visible { outline: 2px solid var(--color-fg); outline-offset: 2px; }`;
  document.head.append(style);

  const nav = mk('nav', 'pcm-groups');
  nav.setAttribute('aria-label', 'Sections');
  const btns = GROUPES.filter(([, , L]) => L.some(tab)).map(([g, nom]) => {
    const b = mk('button', null, nom); b.type = 'button'; b.dataset.groupe = g; nav.append(b); return b;
  });
  bar.before(nav);

  const dernier = {};
  const montre = (g) => {
    btns.forEach((b) => b.setAttribute('aria-current', b.dataset.groupe === g ? 'true' : 'false'));
    tabs().forEach((t) => { t.hidden = t.dataset.groupe !== g; });
  };
  const suit = () => {
    const t = tabs().find((x) => x.getAttribute('aria-selected') === 'true');
    const g = t ? t.dataset.groupe : 'mk';
    if (t) dernier[g] = t.dataset.tab;
    montre(g);
  };
  const ouvre = (k) => { const t = tab(k); if (t) { t.click(); t.focus({ preventScroll: true }); } };
  btns.forEach((b) => b.addEventListener('click', () => {
    const g = b.dataset.groupe, L = tabs().filter((t) => t.dataset.groupe === g);
    const t = L.find((x) => x.dataset.tab === dernier[g]) || L[0];
    if (t) t.click();
  }));
  new MutationObserver(suit).observe(bar, { subtree: true, attributes: true, attributeFilter: ['aria-selected'] });
  suit();

  // accueil : trois usages, en tête de la vue d'ensemble
  const ov = document.getElementById('panel-ov');
  if (ov) {
    const cartes = [
      ['What is moving in the markets', 'Risk signals by theme and asset class, then one page per asset class with its trends and sensitivities.', [['See the risk map', () => { const s = document.getElementById('ov-carte-s'); if (s) s.scrollIntoView({ behavior: 'smooth', block: 'start' }); }]]],
      ['Examine a fund', 'One sheet per evergreen vehicle: redemptions, flows, liquidity, leverage and valuation, each figure with its SEC filing; and the calendar of what each fund has announced.', [['Fund sheets', () => ouvre('fi')], ['Calendar', () => ouvre('ca')]]],
      ['Follow a client portfolio', 'Enter positions to read liquidity, risk, policy limits and the events coming up for each holding. Positions stay in your browser.', [['Portfolio', () => ouvre('pf')]]],
    ].filter(([, , A]) => A.some(([n]) => n === 'See the risk map' || tab({ 'Fund sheets': 'fi', Calendar: 'ca', Portfolio: 'pf' }[n])));
    const wrap = mk('div', 'pcm-tiles pcm-accueil');
    cartes.forEach(([h, p, A]) => {
      const c = mk('div', 'pcm-card');
      const row = mk('div', 'pcm-row');
      A.forEach(([n, f]) => { const b = mk('button', null, n); b.type = 'button'; b.addEventListener('click', f); row.append(b); });
      c.append(mk('h3', null, h), mk('p', 'pcm-sub', p), row);
      wrap.append(c);
    });
    ov.prepend(wrap);
  }
})();
