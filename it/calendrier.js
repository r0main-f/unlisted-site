// Onglet « Calendar » : les corporate actions des véhicules suivis, lues dans leurs dépôts SEC (jeu wc_calendrier,
// calendrier.py) : offres de rachat et leurs échéances, résultats, distributions déclarées, assemblées, événements de
// structure. Une date à venir est une date annoncée par le fonds, jamais une prévision.
// Aussi : carte « Coming up for your holdings » dans l'onglet Portfolio (positions du navigateur, rien n'est envoyé) et
// bloc « Calendar » sur chaque fiche. Données SEC seulement : chargé par la version interne et par la variante publique.
// L'onglet est créé ici, sans toucher index.html (taille limitée) : bouton et panneau après ceux des fiches (rubrique Funds).
// Expose window.pcmCal : { portefeuille, fiche, lignes } ; lignes() sert aux tests (site/tests/affichage.js).
(() => {
  const P = window.pcm;
  const num = (v) => P.isNum(v);
  const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const KEY_PF = 'pcm-portfolio-v1';
  const iso = (d) => d.toISOString().slice(0, 10);
  const plus = (d, n) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return iso(x); };
  // montant par part : quatre décimales au plus, deux au moins ($0.18, $0.0557)
  const usd = (v) => `$${(+v).toFixed(4).replace(/(\.\d\d\d*?)0+$/, '$1')}`;
  const lien = (r, doc) => `https://www.sec.gov/Archives/edgar/data/${+r.cik}/${doc || r.doc}`;
  const QUOI = {
    offre: 'Tender offer closes', intervalle: 'Repurchase requests due', resultat: 'Repurchase result published',
    distribution: 'Distribution declared', paiement: 'Distribution payable', assemblee: 'Shareholder meeting',
  };
  const GENRES = [['', 'All events'], ['rachat', 'Repurchase offers and results'], ['distribution', 'Distributions'], ['assemblee', 'Shareholder meetings'], ['evenement', 'Structural events']];
  const FAMILLE = { offre: 'rachat', intervalle: 'rachat', resultat: 'rachat', distribution: 'distribution', paiement: 'distribution', assemblee: 'assemblee', evenement: 'evenement' };
  const SUJETS = { merger: 'merger', 'advisory agreement': 'advisory agreement', liquidation: 'liquidation', 'exchange listing': 'exchange listing',
    charter: 'charter amendment', directors: 'election of directors', auditor: 'choice of auditor' };
  // sujets d'une assemblée : texte « directors|auditor » (le moteur de l'artefact ne garde pas les tableaux) ; un tableau reste accepté
  const sujets = (v) => (Array.isArray(v) ? v : String(v || '').split('|')).filter(Boolean);
  // événements de structure signalés à part (faits, pas un jugement) : comptes retirés, faillite, dette exigible, dépréciation, retard
  const NOTABLE = /^(?:8-K (?:1\.03|2\.04|2\.06|4\.02)|NT )/;

  // détail d'une ligne : morceaux séparés par « ; », traduits un à un (i18n.js)
  const detail = (r, genre) => {
    const d = [];
    let cls = '';
    if (genre === 'offre') {
      d.push(num(r.offre_pct) ? `up to ${P.f1(r.offre_pct)}% of shares` : num(r.offre_actions) ? `up to ${P.f0(r.offre_actions)} shares` : num(r.offre_md) ? `up to $${P.f0(1000 * r.offre_md)}m` : 'size of the offer not read');
      if (r.valorisation) d.push(`priced at the NAV of ${P.date(r.valorisation)}`);
      if (r.prolongee) d.push(`extended on ${P.date(r.prolongee)}`);
    } else if (genre === 'intervalle') {
      d.push(num(r.offre_pct) ? `up to ${P.f1(r.offre_pct)}% of shares` : 'size of the offer not read');
      if (r.valorisation) d.push(`priced on ${P.date(r.valorisation)}`);
      if (r.paiement) d.push(`paid by ${P.date(r.paiement)}`);
    } else if (genre === 'resultat') {
      if (num(r.servi_pct)) { d.push(`${P.f0(r.servi_pct)}% of requests paid`); if (r.servi_pct < 99.5) cls = 'pcm-warn'; }
      if (num(r.demande_pct)) d.push(`requests of ${P.f1(r.demande_pct)}% of shares`);
      if (r.echeance) d.push(`offer of ${P.date(r.echeance)}`);
    } else if (genre === 'distribution' || genre === 'paiement') {
      d.push(num(r.montant) ? `${usd(r.montant)} per ${r.parts ? `Class ${r.parts} ` : ''}share` : 'amount not read');
      if (genre === 'distribution' && r.paiement) d.push(`payable ${P.date(r.paiement)}`);
      if (genre === 'paiement') d.push(`declared ${P.date(r.date)}`);
      if (r.paiements > 1) d.push(`${r.paiements} payment dates declared`);
      if (r.speciale) d.push('includes a special distribution');
      if (r.complement) d.push('plus a supplemental distribution');
      if (num(r.variation_pct) && Math.abs(r.variation_pct) >= 1) {
        d.push(r.variation_pct < 0 ? `${P.f1(-r.variation_pct)}% below the previous declaration` : `${P.f1(r.variation_pct)}% above the previous declaration`);
        if (r.variation_pct <= -5) cls = 'pcm-warn';
      }
    } else if (genre === 'assemblee') {
      d.push(r.nature === 'special' ? 'special meeting' : 'annual meeting');
      sujets(r.sujets).forEach((s) => d.push(`vote on the ${SUJETS[s] || s}`));
    } else if (genre === 'evenement') {
      d.push(`Form ${r.code}`);
      if (NOTABLE.test(r.code || '')) cls = 'pcm-warn';
    }
    return [d.join('; '), cls];
  };

  // lignes affichées : une distribution à payer apparaît deux fois (déclarée, puis à payer)
  const lignes = (R, de, a) => {
    const out = [];
    (R || []).forEach((r) => {
      const add = (date, genre, doc) => { if (date >= de && date <= a) { const [t, cls] = detail(r, genre); out.push({ date, genre, r, quoi: genre === 'evenement' ? r.libelle : QUOI[genre], texte: t, cls, doc }); } };
      add(r.date, r.genre);
      if (r.genre === 'distribution' && r.paiement && r.paiement > r.date) add(r.paiement, 'paiement');
    });
    return out;
  };

  const table = (L, avecFonds, vide) => {
    if (!L.length) return mk('p', 'pcm-note', vide);
    const wrap = mk('div', ''); wrap.style.overflowX = 'auto';
    const t = mk('table', 'pcm-table');
    const h = t.createTHead().insertRow();
    ['Date', 'Event', ...(avecFonds ? ['Vehicle'] : []), 'Detail', 'Filing'].forEach((x) => { const th = mk('th', 'pcm-l', x); h.append(th); });
    const b = t.createTBody();
    L.forEach((x) => {
      const tr = b.insertRow();
      const c = (v, cls) => { const td = tr.insertCell(); td.className = `pcm-l${cls ? ` ${cls}` : ''}`; if (v instanceof Node) td.append(v); else td.textContent = v; return td; };
      c(P.date(x.date));
      c(x.quoi);
      if (avecFonds) c(x.r.fonds);
      // événement : « Form » se traduit, le code du formulaire (8-K 5.02, PRE 14A…) jamais
      const fo = () => { const s = mk('span', ''); const k = mk('span', '', x.r.code || ''); k.setAttribute('translate', 'no'); s.append(mk('span', '', 'Form'), ' ', k); return s; };
      const d = c(x.genre === 'evenement' && x.r.code ? fo() : x.texte, x.cls); d.style.cssText = 'white-space:normal;min-width:220px;max-width:460px';
      const a = mk('a', '', `Filing of ${P.date(x.r.depot)}`); a.href = lien(x.r, x.doc); a.target = '_blank'; a.rel = 'noopener';
      c(a);
    });
    wrap.append(t);
    return wrap;
  };

  // intertitre suivant dans une carte
  const h3 = (t, suite) => { const h = mk('h3', '', t); if (suite) h.style.marginTop = 'var(--cds-gap-md)'; return h; };
  const tile = (label, value, delta, flag) => { const t = mk('div', 'pcm-card'); t.append(mk('div', 'pcm-tile-label', label)); const v = mk('div', 'pcm-tile-value', value); if (flag) v.classList.add(flag); t.append(v); if (delta) t.append(mk('div', 'pcm-tile-delta', delta)); return t; };
  const NOTE = 'Dates to come are those announced by the funds in their filings, not forecasts. Interval funds and private equity funds do not file current reports (8-K): their distributions are not shown. A fund can still extend, amend or withdraw an offer.';

  // ------------------------------------------------------------------ onglet
  const tablist = document.querySelector('.pcm-tabs');
  const after = document.getElementById('tab-fi');
  const pAfter = document.getElementById('panel-fi');
  if (tablist && after && pAfter) {
    const btn = mk('button', null, 'Calendar');
    Object.assign(btn, { type: 'button', id: 'tab-ca', tabIndex: -1 });
    btn.setAttribute('role', 'tab'); btn.dataset.tab = 'ca'; btn.setAttribute('aria-controls', 'panel-ca'); btn.setAttribute('aria-selected', 'false');
    after.after(btn);
    const panel = mk('div', 'pcm-panel');
    Object.assign(panel, { id: 'panel-ca' });
    panel.setAttribute('role', 'tabpanel'); panel.setAttribute('aria-labelledby', 'tab-ca'); panel.setAttribute('data-off', '');
    panel.append(mk('div', null)); panel.firstChild.dataset.draw = 'ca-page'; panel.firstChild.textContent = '—';
    pAfter.after(panel);
    // les autres boutons, relevés au moment du clic (l'onglet Portfolio est lui aussi ajouté par script)
    const setMine = (on) => { btn.setAttribute('aria-selected', on ? 'true' : 'false'); btn.tabIndex = on ? 0 : -1; panel.classList.toggle('pcm-on', on); panel.classList.toggle('pcm-off', !on); };
    [...tablist.querySelectorAll('[role="tab"]')].filter((t) => t !== btn).forEach((t) => t.addEventListener('click', () => setMine(false)));
    const open = (push) => {
      [...tablist.querySelectorAll('[role="tab"]')].filter((t) => t !== btn).forEach((t) => {
        t.setAttribute('aria-selected', 'false'); t.tabIndex = -1;
        const p = document.getElementById(`panel-${t.dataset.tab}`);
        if (p) { p.classList.remove('pcm-on'); p.classList.add('pcm-off'); }
      });
      setMine(true);
      if (push) history.replaceState(null, '', '#ca');
    };
    btn.addEventListener('click', () => open(true));
    if (location.hash === '#ca') open(false);
  }

  const positions = () => { try { return new Set(JSON.parse(localStorage.getItem(KEY_PF) || '[]').filter((p) => p && p.cik).map((p) => String(p.cik))); } catch (e) { return new Set(); } };

  const dessine = (el) => {
    if (P.status('wc_calendrier') === 'error') { el.textContent = 'Failed to load.'; return; }
    const R = P.rows('wc_calendrier');
    if (!R || !R.length) { el.textContent = '—'; return; }
    const auj = iso(new Date());
    el.replaceChildren();
    const nf = new Set(R.map((r) => r.cik)).size;
    el.append(mk('p', 'pcm-lede', `What the ${nf} vehicles with events have announced to their holders, and what is coming: repurchase offers and their deadlines, results, distributions, shareholder meetings and structural events, each with its SEC filing.`));

    const a30 = plus(auj, 30), m30 = plus(auj, -30), m90 = plus(auj, -90);
    const fen = lignes(R, m90, plus(auj, 120));
    const tiles = mk('div', 'pcm-tiles'); tiles.style.marginTop = 'var(--cds-gap-md)';
    const fermes = fen.filter((x) => ['offre', 'intervalle'].includes(x.genre) && x.date >= auj && x.date <= a30);
    const dist = fen.filter((x) => x.genre === 'distribution' && x.date >= m30 && x.date <= auj);
    const baisse = dist.filter((x) => num(x.r.variation_pct) && x.r.variation_pct <= -5);
    const ag = fen.filter((x) => x.genre === 'assemblee' && x.date >= auj);
    const ev = fen.filter((x) => x.genre === 'evenement' && x.date >= m90 && x.date <= auj);
    tiles.append(
      tile('Repurchase windows closing', String(new Set(fermes.map((x) => x.r.cik)).size), 'vehicles, next 30 days'),
      tile('Distributions declared', String(dist.length), `last 30 days; ${baisse.length} at least 5% below the previous one`, baisse.length ? 'pcm-warn' : null),
      tile('Shareholder meetings to come', String(ag.length), ag.filter((x) => x.r.nature === 'special').length ? `${ag.filter((x) => x.r.nature === 'special').length} special` : 'none special'),
      tile('Structural events', String(ev.length), 'last 90 days'));
    el.append(tiles);

    // filtres
    const card = mk('div', 'pcm-card'); card.style.marginTop = 'var(--cds-gap-md)';
    const lbl = (t, ctl) => { const l = mk('label', 'pcm-sub'); l.style.cssText = 'display:flex;flex-direction:column;gap:4px'; l.append(t, ctl); return l; };
    const choix = (opts, v) => { const s = mk('select', 'dash-select'); opts.forEach(([k, t]) => { const o = mk('option', '', t); o.value = k; s.append(o); }); s.value = v; return s; };
    const classes = [...new Set(R.map((r) => r.classe))].sort();
    const sCl = choix([['', 'All asset classes'], ...classes.map((c) => [c, c])], '');
    const sGe = choix(GENRES, '');
    const sPe = choix([['90', 'Next 90 days'], ['30', 'Next 30 days'], ['120', 'Next 120 days']], '90');
    const sRe = choix([['30', 'Last 30 days'], ['90', 'Last 90 days'], ['180', 'Last 180 days']], '30');
    const mes = positions();
    const cb = mk('input'); cb.type = 'checkbox'; cb.disabled = !mes.size;
    const lcb = mk('label', 'pcm-sub'); lcb.style.cssText = 'display:flex;gap:6px;align-items:center'; lcb.append(cb, mes.size ? `Only my holdings (${mes.size})` : 'Only my holdings (none entered in Portfolio)');
    const row = mk('div', ''); row.style.cssText = 'display:flex;flex-wrap:wrap;gap:var(--cds-gap-sm);align-items:end';
    row.append(lbl('Asset class', sCl), lbl('Events', sGe), lbl('Coming up', sPe), lbl('Recently', sRe), lcb);
    card.append(row);
    const res = mk('div', '');
    card.append(res);
    el.append(card);
    const maj = () => {
      const garde = (x) => (!sCl.value || x.r.classe === sCl.value) && (!sGe.value || FAMILLE[x.genre] === sGe.value) && (!cb.checked || mes.has(String(x.r.cik)));
      const av = lignes(R, auj, plus(auj, +sPe.value)).filter(garde).sort((a, b) => a.date.localeCompare(b.date) || a.r.fonds.localeCompare(b.r.fonds));
      const re = lignes(R, plus(auj, -sRe.value), plus(auj, -1)).filter((x) => x.genre !== 'paiement').filter(garde)
        .sort((a, b) => b.date.localeCompare(a.date) || a.r.fonds.localeCompare(b.r.fonds));
      res.replaceChildren(h3(`Coming up: ${av.length}`, true), table(av, true, 'Nothing announced for this selection.'),
        h3(`Recently: ${re.length}`, true), table(re, true, 'Nothing filed for this selection.'));
    };
    [sCl, sGe, sPe, sRe, cb].forEach((x) => x.addEventListener('change', maj));
    maj();
    el.append(mk('p', 'pcm-note', NOTE));
  };
  dash.draw('ca-page', (el) => { try { dessine(el); } catch (e) { el.textContent = 'Failed to draw the calendar.'; console.error('drawing ca-page', e); } });

  // ------------------------------------------------------------------ onglet Portfolio et fiches
  const portefeuille = (rows) => {
    const R = P.rows('wc_calendrier'); if (!R || !R.length || !rows.length) return null;
    const mes = new Set(rows.map((r) => String(r.f.cik)));
    const auj = iso(new Date());
    const L = R.filter((r) => mes.has(String(r.cik)));
    const av = lignes(L, auj, plus(auj, 90)).sort((a, b) => a.date.localeCompare(b.date));
    const re = lignes(L, plus(auj, -30), plus(auj, -1)).filter((x) => x.genre !== 'paiement').sort((a, b) => b.date.localeCompare(a.date));
    const c = mk('div', 'pcm-card'); c.style.marginTop = 'var(--cds-gap-md)';
    c.append(h3('Coming up for your holdings'),
      mk('p', 'pcm-sub', 'Repurchase deadlines, distributions, meetings and structural events announced by the funds you hold, next 90 days; then what they filed in the last 30 days.'),
      table(av, true, 'Nothing announced by your holdings for the next 90 days.'),
      h3('Filed in the last 30 days', true), table(re, true, 'Nothing filed by your holdings in the last 30 days.'),
      mk('p', 'pcm-note', NOTE));
    return c;
  };

  const fiche = (f) => {
    const R = P.rows('wc_calendrier'); if (!R) return null;
    const auj = iso(new Date());
    const L = R.filter((r) => String(r.cik) === String(f.cik));
    const av = lignes(L, auj, plus(auj, 180)).sort((a, b) => a.date.localeCompare(b.date));
    const re = lignes(L, plus(auj, -180), plus(auj, -1)).filter((x) => x.genre !== 'paiement').sort((a, b) => b.date.localeCompare(a.date)).slice(0, 12);
    const c = mk('div', 'pcm-card'); c.style.marginTop = 'var(--cds-gap-md)';
    c.append(h3('Calendar'), mk('p', 'pcm-sub', 'What the fund has announced to its holders, from its SEC filings: dates to come, then the last six months.'),
      table(av, false, 'Nothing announced for the months ahead.'), h3('Last six months', true), table(re, false, 'No event found in its filings over the last six months.'));
    if (!['Non-traded BDC', 'Non-traded REIT'].includes(f.type)) c.append(mk('p', 'pcm-note', 'This type of fund does not file current reports (8-K): its distributions are not shown.'));
    return c;
  };

  window.pcmCal = { portefeuille, fiche, lignes };
})();
