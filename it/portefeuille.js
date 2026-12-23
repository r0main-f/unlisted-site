// Onglet « Portfolio » : cadre d'analyse des véhicules (six dimensions, niveaux calculés par wc_fiches.py) et lecture
// d'un portefeuille de véhicules evergreen : expositions, échelle de liquidité, dimensions pondérées.
// Les positions restent dans le navigateur (localStorage) : rien n'est envoyé. Données SEC seulement (wc_fiches).
// L'onglet est créé ici, sans toucher index.html (taille limitée) : bouton après « Fund sheets », panneau après le sien.
(() => {
  const P = window.pcm;
  const C = dash.colors;
  const num = (v) => P.isNum(v);
  const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const KEY = 'pcm-portfolio-v1';
  const DIMS = [
    ['c_rachats', 'Redemptions', 'Requests above the usual 5% quarterly limit, rationing now or in the last four rounds.'],
    ['c_flux', 'Flows', 'Net flows over four quarters as a share of net assets; fall in subscriptions.'],
    ['c_liquidite', 'Liquidity buffer', 'Cash and liquid assets against the latest requests, then against one 5% offer.'],
    ['c_levier', 'Leverage', 'Borrowings against limits specific to each structure.'],
    ['c_valorisation', 'Valuation and income', 'NAV below its peak, portfolio below cost, payment-in-kind income, negative 12-month return.'],
    ['c_information', 'Disclosure', 'Redemption results not published, data older than 200 days, quarterly flows that do not reconcile.'],
  ];
  const LEVEL = { high: ['High', 'pcm-bad'], moderate: ['Moderate', 'pcm-warn'], low: ['Low', 'pcm-good'] };
  const pill = (n) => { if (!n) return mk('span', 'pcm-sub', '—'); const [w, c] = LEVEL[n]; return mk('span', `pcm-pill ${c}`, w); };

  // ------------------------------------------------------------------ onglet
  const tablist = document.querySelector('.pcm-tabs');
  const after = document.getElementById('tab-fi');
  const pAfter = document.getElementById('panel-fi');
  if (!tablist || !after || !pAfter) return;
  const btn = mk('button', null, 'Portfolio');
  Object.assign(btn, { type: 'button', id: 'tab-pf', tabIndex: -1 });
  btn.setAttribute('role', 'tab'); btn.dataset.tab = 'pf'; btn.setAttribute('aria-controls', 'panel-pf'); btn.setAttribute('aria-selected', 'false');
  after.after(btn);
  const panel = mk('div', 'pcm-panel');
  Object.assign(panel, { id: 'panel-pf' });
  panel.setAttribute('role', 'tabpanel'); panel.setAttribute('aria-labelledby', 'tab-pf'); panel.setAttribute('data-off', '');
  panel.append(mk('div', null)); panel.firstChild.dataset.draw = 'pf-page'; panel.firstChild.textContent = '—';
  pAfter.after(panel);
  // le script des onglets a déjà relevé les autres boutons : celui-ci se gère seul, et les autres le referment
  const others = [...tablist.querySelectorAll('[role="tab"]')].filter((t) => t !== btn);
  const setMine = (on) => { btn.setAttribute('aria-selected', on ? 'true' : 'false'); btn.tabIndex = on ? 0 : -1; panel.classList.toggle('pcm-on', on); panel.classList.toggle('pcm-off', !on); };
  others.forEach((t) => t.addEventListener('click', () => setMine(false)));
  const open = (push) => {
    others.forEach((t) => {
      t.setAttribute('aria-selected', 'false'); t.tabIndex = -1;
      const p = document.getElementById(`panel-${t.dataset.tab}`);
      if (p) { p.classList.remove('pcm-on'); p.classList.add('pcm-off'); }
    });
    setMine(true);
    if (push) history.replaceState(null, '', '#pf');
  };
  btn.addEventListener('click', () => open(true));
  if (location.hash === '#pf') open(false);

  // ------------------------------------------------------------------ positions (navigateur seulement)
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]').filter((p) => p && p.cik && num(p.montant)); } catch (e) { return []; } };
  const save = (L) => { try { localStorage.setItem(KEY, JSON.stringify(L)); } catch (e) { /* stockage indisponible : positions gardées pour la session */ } };
  let pos = load();

  // ------------------------------------------------------------------ modèle de liquidité (liquidation.js)
  // Part cumulée remboursée si le porteur demande tout ce qui lui reste : rythme actuel (dernière part servie publiée),
  // ou scénario où chaque véhicule plafonne à 5 % des parts par trimestre face à des demandes de D % (part servie 5 / D).
  // Part servie inconnue : comptée comme non remboursée dans les deux courbes, pour qu'elles restent comparables.
  const ladder = (rows, D, n) => {
    const tot = rows.reduce((a, r) => a + r.montant, 0);
    const X = rows.map((r) => [r.montant, window.pcmLiq.paye(r.f, D == null ? 'cur' : 'str', D, r.montant, n)]);
    return { pts: Array.from({ length: n }, (_, i) => (tot ? 100 * X.reduce((a, [m, p]) => a + (p ? m * p[i] : 0), 0) / tot : null)),
      inconnu: tot ? 100 * X.filter(([, p]) => !p).reduce((a, [m]) => a + m, 0) / tot : 0 };
  };
  const qEnd = (k) => new Date(Date.UTC(+k.slice(0, 4), +k.slice(6) * 3, 0));   // 'YYYY-Tn' -> fin de trimestre
  const quarters = (n) => window.pcmLiq.trimestres(n);

  // ------------------------------------------------------------------ fiche : carte « Analysis framework »
  // exposé pour fiches.js : la même grille sur chaque fiche, avec la médiane de la classe d'actifs
  const median = (xs) => { const v = xs.filter(num).map(Number).sort((a, b) => a - b); if (!v.length) return null; const m = Math.floor(v.length / 2); return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2; };
  const indicator = (f, k, F) => {
    const peers = F.filter((x) => x.classe === f.classe);
    const med = (fld, same) => median(peers.filter((x) => !same || x.levier_def === f.levier_def).map((x) => x[fld]));
    const parts = [];
    if (k === 'c_rachats') {
      if (num(f.demande_pct)) parts.push(f.type === 'Non-traded REIT' ? `requests ${P.f1(f.demande_pct)}% of NAV` : `requests ${P.f1(f.demande_pct)}% of shares`);
      if (num(f.servi_pct)) parts.push(`${P.f0(f.servi_pct)}% paid`);
      if (f.prorata_4t) parts.push(f.type === 'Non-traded REIT' ? `pro rata in ${f.prorata_4t} of the latest quarters with published results` : `pro rata in ${f.prorata_4t} of the last 4 rounds`);
      if (f.rachat_info === 'prorated_unknown') parts.push('requests above the shares bought back, share paid not published');
      const m = med('demande_pct'); return [parts.join('; ') || f.statut_liquidite || '—', num(m) ? `class median: requests ${P.f1(m)}%` : ''];
    }
    if (k === 'c_flux') {
      if (num(f.net_4t_pct)) parts.push(`net ${P.s1(f.net_4t_pct)}% of net assets`);
      if (num(f.sousc_var)) parts.push(`subscriptions ${P.s1(f.sousc_var)}% on the previous four quarters`);
      const m = med('net_4t_pct'); return [parts.join('; ') || '—', num(m) ? `class median: net ${P.s1(m)}%` : ''];
    }
    if (k === 'c_liquidite' && !num(f.liquide_pct) && num(f.cash_pct)) {      // BDC et REIT : trésorerie, et lignes de crédit à part
      parts.push(`cash ${P.f1(f.cash_pct)}% of net assets`);
      if (num(f.credit_pct)) parts.push(`undrawn credit lines ${P.f1(f.credit_pct)}%`);
      const m = median(peers.filter((x) => x.type === f.type).map((x) => x.cash_pct)); return [parts.join('; '), num(m) ? `median of the same type: cash ${P.f1(m)}%` : ''];
    }
    if (k === 'c_liquidite') {
      const m = med('liquide_pct'); return [num(f.liquide_pct) ? `${P.f1(f.liquide_pct)}% of net assets` : '—', num(m) ? `class median: ${P.f1(m)}%` : ''];
    }
    if (k === 'c_levier') {
      const m = med('levier_pct', true);
      return [num(f.levier_pct) ? `${P.f0(f.levier_pct)}%, ${f.levier_def}` : '—', num(m) ? `class median: ${P.f0(m)}%` : ''];
    }
    if (k === 'c_valorisation') {
      if (num(f.nav_sommet)) parts.push(`NAV ${P.s1(f.nav_sommet)}% from peak`);
      if (num(f.fv_cost)) parts.push(`portfolio at ${P.f1(f.fv_cost)}% of cost`);
      if (num(f.pik)) parts.push(`PIK ${P.f1(f.pik)}% of income`);
      if (num(f.nav_12m)) parts.push(`12-month return ${P.s1(f.nav_12m)}%`);
      return [parts.join('; ') || '—', ''];
    }
    const info = { not_disclosed: 'redemption results not published', repurchased_only: 'requests not published', prorated_unknown: 'pro rata, share paid not published', listed: 'listed on an exchange' };
    parts.push(`latest data ${P.date(f.date)}`);
    if (info[f.rachat_info]) parts.push(info[f.rachat_info]);
    if (f.flux_rejetes) parts.push(`${f.flux_rejetes} quarters of flows set aside`);
    return [parts.join('; '), ''];
  };
  window.pcmCadre = (f, F) => {
    const c = mk('div', 'pcm-card'); c.style.marginTop = 'var(--cds-gap-md)';
    c.append(mk('h3', '', 'Analysis framework'));
    c.append(mk('p', 'pcm-sub', 'Six dimensions, the same fixed rules for every vehicle (see Portfolio, Method). A reading grid, not a rating or a forecast.'));
    const wrap = mk('div', 'pcm-tablewrap'), t = mk('table', 'pcm-table'), hr = t.createTHead().insertRow();
    [['Dimension', 1], ['Level', 1], ['Indicator', 1], ['Peers', 1]].forEach(([x, l]) => hr.append(mk('th', l ? 'pcm-l' : '', x)));
    const tb = t.createTBody();
    DIMS.forEach(([k, lab, def]) => {
      const tr = tb.insertRow(); const [v, m] = indicator(f, k, F);
      const a = tr.insertCell(); a.className = 'pcm-l'; a.textContent = lab; a.title = def;
      const b = tr.insertCell(); b.className = 'pcm-l'; b.append(pill(f[k]));
      const d = tr.insertCell(); d.className = 'pcm-l'; d.textContent = v;
      const e = tr.insertCell(); e.className = 'pcm-l pcm-sub'; e.textContent = m || '—';
    });
    wrap.append(t); c.append(wrap);
    return c;
  };

  // ------------------------------------------------------------------ page
  dash.draw('pf-page', (el) => {
    if (P.status('wc_fiches') === 'error') { el.textContent = 'Failed to load.'; return; }
    const base = P.rows('wc_fiches');
    if (!base || !base.length) { el.textContent = '—'; return; }
    // véhicules suivis et fonds importés par l'utilisateur (importes.js)
    let F, byCik;
    const relit = () => { F = [...base, ...(window.pcmOwn ? window.pcmOwn.fiches() : [])]; byCik = new Map(F.map((f) => [String(f.cik), f])); };
    relit();
    el.replaceChildren();
    el.append(mk('p', 'pcm-lede', `Read a portfolio of the ${base.length} evergreen vehicles covered here: where the money is, how fast it can come back, `
      + 'what drives its return and its risk, how much debt it carries, how the holdings score on the analysis framework, and whether they are within your own policy limits. You can add your own funds. Positions stay in this browser; nothing is sent.'));

    // saisie
    const ed = mk('div', 'pcm-card');
    ed.append(mk('h3', '', 'Positions'));
    const bar = mk('div', ''); bar.style.cssText = 'display:flex;flex-wrap:wrap;gap:var(--cds-gap-sm);align-items:end;margin:var(--cds-gap-sm) 0';
    // montant proposé : la dernière NAV lue dans les flux d'un fonds fermé
    const propose = () => { const f = byCik.get(fs.value); if (f && f.importe && f.montant_lu && !amt.value) amt.value = Math.round(f.montant_lu * 100) / 100; };
    const lbl = (t, ctl) => { const l = mk('label', 'pcm-sub'); l.style.cssText = 'display:flex;flex-direction:column;gap:4px'; l.append(t, ctl); return l; };
    const fs = mk('select', 'dash-select'); fs.style.minWidth = '280px';
    const liste = () => {
      const v = fs.value; fs.replaceChildren();
      [...F].sort((a, b) => !!b.importe - !!a.importe || a.vehicule.localeCompare(b.vehicule)).forEach((f) => { const o = mk('option', '', f.vehicule); o.value = f.cik; if (f.importe) o.setAttribute('translate', 'no'); fs.append(o); });   // nom saisi par l'utilisateur : jamais traduit
      if (v && byCik.has(v)) fs.value = v;
    };
    liste();
    const amt = mk('input', 'dash-select'); amt.type = 'number'; amt.min = '0'; amt.step = 'any'; amt.placeholder = '$m'; amt.style.cssText = 'width:110px;background-image:none';
    fs.addEventListener('change', propose);
    const b = (t, fn) => { const x = mk('button', 'dash-select', t); x.type = 'button'; x.style.cssText = 'cursor:pointer;background-image:none'; x.addEventListener('click', fn); return x; };
    bar.append(lbl('Fund', fs), lbl('Amount, $m', amt),
      b('Add', () => { const v = +amt.value; if (!(v > 0)) return; const p = pos.find((x) => x.cik === fs.value); if (p) p.montant += v; else pos.push({ cik: fs.value, montant: v }); amt.value = ''; save(pos); render(); }),
      b('Load an example', () => { pos = exemple(base); save(pos); render(); }),
      b('Clear', () => { pos = []; save(pos); render(); }));
    ed.append(bar);
    const paste = mk('details', ''); paste.append(mk('summary', 'pcm-sub', 'Paste positions'));
    const ta = mk('textarea', 'dash-select'); ta.rows = 4; ta.style.cssText = 'width:100%;background-image:none;font-family:inherit';
    ta.placeholder = 'One line per position: fund name, SEC CIK, or the ISIN or ticker of an imported fund, then the amount in $m (for example: Blue Owl Credit Income, 2.5)';
    const msg = mk('p', 'pcm-note', '');
    paste.append(ta, b('Read the lines', () => {
      let ok = 0; const miss = [];
      ta.value.split('\n').map((l) => l.trim()).filter(Boolean).forEach((l) => {
        // dernier séparateur de la ligne : les noms de fonds peuvent contenir des virgules
        const m = l.match(/^(.*)[,;\t]\s*([\d.]+)\s*$/); if (!m) { miss.push(l); return; }
        const key = m[1].trim().toLowerCase(), code = key.toUpperCase().replace(/\s+/g, ' ');
        // identifiants saisis pour les fonds importés : ISIN exact, puis ticker exact ; jamais de rapprochement approché sur un code
        const f = F.find((x) => String(x.cik) === key.replace(/^0+/, '')) || F.find((x) => x.isin && x.isin === code.replace(/ /g, '')) || F.find((x) => x.ticker && x.ticker === code)
          || F.find((x) => x.vehicule.toLowerCase() === key)
          || F.find((x) => x.vehicule.toLowerCase().includes(key));
        if (!f || !(+m[2] > 0)) { miss.push(l); return; }
        const p = pos.find((x) => x.cik === String(f.cik)); if (p) p.montant += +m[2]; else pos.push({ cik: String(f.cik), montant: +m[2] }); ok += 1;
      });
      save(pos); render();
      msg.replaceChildren(mk('span', '', `${ok} lines read.`));
      if (miss.length) { const u = mk('span', '', ` ${miss.join(' | ')}`); u.setAttribute('translate', 'no'); msg.append(' ', mk('span', '', 'Not recognised:'), u); }
    }), msg);
    ed.append(paste);
    if (window.pcmOwn) ed.append(window.pcmOwn.ui((supprime) => { relit(); liste(); if (supprime) { pos = pos.filter((x) => x.cik !== supprime); save(pos); } render(); }));
    el.append(ed);
    const out = mk('div', ''); el.append(out);
    el.append(methode());

    let COM = false;    // dossier de comité affiché à la place des cartes (comite.js)
    const render = () => {
      out.replaceChildren();
      const rows = pos.map((p) => ({ ...p, f: byCik.get(String(p.cik)) })).filter((r) => r.f);
      if (!rows.length) { const n = mk('p', 'pcm-note', 'No positions yet: add a fund above, paste a list, or load the example.'); n.style.marginTop = 'var(--cds-gap-md)'; out.append(n); return; }
      const tot = rows.reduce((a, r) => a + r.montant, 0);
      const w = (pred) => 100 * rows.filter(pred).reduce((a, r) => a + r.montant, 0) / tot;
      const D = +sel.value;
      const cur = ladder(rows, null, 8), str = ladder(rows, D, 8);
      const mgr = {}; rows.forEach((r) => { const g = r.f.gerant || r.f.vehicule; mgr[g] = (mgr[g] || 0) + r.montant; });
      const top = Object.entries(mgr).sort((a, b) => b[1] - a[1])[0];
      if (COM && window.pcmCom) { out.append(window.pcmCom.dossier(rows, tot, { cur, str, D, render, fermer: () => { COM = false; render(); } })); return; }

      // tuiles
      const tiles = mk('div', 'pcm-tiles'); tiles.style.marginTop = 'var(--cds-gap-md)';
      const tile = (label, value, delta, flag) => {
        const t = mk('div', 'pcm-card'); t.append(mk('div', 'pcm-tile-label', label));
        const v = mk('div', 'pcm-tile-value', value); if (flag) v.classList.add(flag); t.append(v);
        if (delta) t.append(mk('div', 'pcm-tile-delta', delta)); return t;
      };
      const rat = w((r) => ['Pro rata', 'Limited', 'Suspended'].includes(r.f.statut_liquidite));
      const neg = w((r) => num(r.f.net_4t_pct) && r.f.net_4t_pct < 0);
      tiles.append(
        tile('Portfolio', `$${P.f1(tot)}m`, `${rows.length} vehicles`),
        tile('In vehicles rationing or suspending redemptions', `${P.f0(rat)}%`, 'of the portfolio', rat > 0 ? 'pcm-bad' : null),
        tile('In vehicles with net outflows', `${P.f0(neg)}%`, 'of the portfolio, last four quarters', neg > 25 ? 'pcm-warn' : null),
        tile('Back next quarter at the current pace', num(cur.pts[0]) ? `${P.f0(cur.pts[0])}%` : '—', 'of the portfolio, if every position is tendered in full'),
        tile('Largest manager', `${P.f0(100 * top[1] / tot)}%`, top[0]));
      out.append(tiles);
      if (window.pcmCom) out.append(window.pcmCom.carte(() => { COM = true; render(); window.scrollTo(0, out.getBoundingClientRect().top + window.scrollY - 16); }));

      // politique du client : limites saisies par la banque (politique.js)
      if (window.pcmPol) out.append(window.pcmPol.section(rows, tot, { str, D, render }));
      // revue des changements depuis la dernière revue enregistrée (revue.js)
      if (window.pcmRev) out.append(window.pcmRev.section(rows, tot, { str, D, render }));
      // calendrier des positions : échéances de rachat, distributions, assemblées (calendrier.js)
      if (window.pcmCal) { const cc = window.pcmCal.portefeuille(rows); if (cc) out.append(cc); }

      // échelle de liquidité
      const lc = mk('div', 'pcm-card'); lc.style.marginTop = 'var(--cds-gap-md)';
      lc.append(mk('h3', '', 'Liquidity ladder'));
      lc.append(mk('p', 'pcm-sub', `Share of the portfolio paid back by the end of each quarter if every position is tendered in full each quarter. Current pace: each vehicle pays the share of requests it paid at its latest round. Stress: every vehicle limits redemptions to 5% of shares a quarter while requests reach ${D}% of shares.`));
      const lg = mk('div', 'pcm-legend');
      [['Current pace', C[0]], ['Stress', C[2]]].forEach(([n, c]) => { const sp = mk('span'); const i = mk('i', 'pcm-line'); i.style.background = c; sp.append(i, n); lg.append(sp); });
      lc.append(lg);
      const g = mk('div', 'pcm-chart'); g.setAttribute('role', 'img'); g.setAttribute('aria-label', 'Liquidity ladder'); lc.append(g);
      const qs = quarters(8);
      if (cur.inconnu > 0.5) lc.append(mk('p', 'pcm-note', `${P.f0(cur.inconnu)}% of the portfolio is in vehicles whose share of requests paid is not published or not entered: counted as not paid back in both lines.`));
      out.append(lc);
      requestAnimationFrame(() => window.pcmLines(g, [
        { name: 'Current pace', color: C[0], points: qs.map((q, i) => [qEnd(q), cur.pts[i]]) },
        { name: 'Stress', color: C[2], points: qs.map((q, i) => [qEnd(q), str.pts[i]]) }],
        { fmt: P.f0, unit: '%', ref: 100, markers: true, zero: true, h: 220, dateLabel: (i) => P.date(qs[i]) }));

      // délais de sortie et besoins de cash (liquidation.js)
      out.append(window.pcmLiq.section(rows, tot, { D, render }));

      // contributions à la performance et au risque, levier (performance.js)
      if (window.pcmPerf) out.append(window.pcmPerf.portefeuille(rows, tot, { share: (r) => { const p = window.pcmLiq.paye(r.f, 'cur', null, r.montant, 1); return p && p[0]; }, cur, str, D, render }));

      // chevauchements par transparence : emprunteurs communs aux fonds de crédit (transparence.js)
      if (window.pcmTr) { const tc = window.pcmTr.section(rows, tot); if (tc) out.append(tc); }

      // grille des dimensions
      const gc = mk('div', 'pcm-card'); gc.style.marginTop = 'var(--cds-gap-md)';
      gc.append(mk('h3', '', 'Holdings on the analysis framework'), mk('p', 'pcm-sub', 'Level of each holding on each dimension. Last row: share of the portfolio rated High.'));
      const wrap = mk('div', 'pcm-tablewrap'), t = mk('table', 'pcm-table'), hr = t.createTHead().insertRow();
      [['Fund', 1], ['Asset class', 1], ['$m'], ['Weight, %'], ...DIMS.map(([, l]) => [l, 1]), ['']].forEach(([x, l]) => hr.append(mk('th', l ? 'pcm-l' : '', x)));
      const tb = t.createTBody();
      rows.sort((a, b2) => b2.montant - a.montant).forEach((r) => {
        const tr = tb.insertRow();
        const c = (v, l) => { const td = tr.insertCell(); if (l) td.className = 'pcm-l'; if (v instanceof Node) td.append(v); else td.textContent = v; return td; };
        c(r.f.vehicule, 1); c(r.f.classe, 1); c(P.f1(r.montant)); c(P.f1(100 * r.montant / tot));
        DIMS.forEach(([k]) => c(pill(r.f[k]), 1));
        c(b('Remove', () => { pos = pos.filter((x) => x.cik !== r.cik); save(pos); render(); }), 1);
      });
      const ft = t.createTFoot().insertRow();
      const fc = (v, l) => { const td = ft.insertCell(); if (l) td.className = 'pcm-l'; td.textContent = v; return td; };
      fc('Portfolio, % rated High', 1); fc('', 1); fc(P.f1(tot)); fc('100');
      DIMS.forEach(([k]) => { const v = w((r) => r.f[k] === 'high'); const td = fc(`${P.f0(v)}%`, 1); if (v > 0) td.classList.add('pcm-bad'); });
      fc('', 1);
      wrap.append(t); gc.append(wrap); out.append(gc);

      // expositions
      const ec = mk('div', 'pcm-card'); ec.style.marginTop = 'var(--cds-gap-md)';
      ec.append(mk('h3', '', 'Exposures'));
      const tw = mk('div', 'pcm-tablewrap'), et = mk('table', 'pcm-table'), eh = et.createTHead().insertRow();
      [['Group', 1], ['', 1], ['$m'], ['Weight, %']].forEach(([x, l]) => eh.append(mk('th', l ? 'pcm-l' : '', x)));
      const eb = et.createTBody();
      const grp = (title, key) => {
        const m = {}; rows.forEach((r) => { const k = key(r); m[k] = (m[k] || 0) + r.montant; });
        Object.entries(m).sort((a, b2) => b2[1] - a[1]).forEach(([k, v], i) => {
          const tr = eb.insertRow();
          [[i ? '' : title, 1], [k, 1], [P.f1(v)], [P.f1(100 * v / tot)]].forEach(([x, l]) => { const td = tr.insertCell(); if (l) td.className = 'pcm-l'; td.textContent = x; });
        });
      };
      grp('Asset class', (r) => r.f.classe); grp('Structure', (r) => r.f.type); grp('Manager', (r) => r.f.gerant || r.f.vehicule);
      grp('Redemptions', (r) => r.f.statut_liquidite);
      tw.append(et); ec.append(tw); out.append(ec);

      // constats élevés des positions
      const hc = mk('div', 'pcm-card'); hc.style.marginTop = 'var(--cds-gap-md)';
      hc.append(mk('h3', '', 'High findings in the holdings'));
      const ul = mk('ul', ''); ul.style.cssText = 'list-style:none;padding-left:0';
      rows.forEach((r) => {
        const it = (r.f.constats || '').split(' | '), lv = (r.f.constats_niveaux || '').split(' | ');
        it.forEach((x, i) => { if (x && lv[i] === 'high') { const li = mk('li', ''); li.style.marginBottom = '6px'; li.append(mk('b', '', r.f.vehicule), ': ', x); ul.append(li); } });
      });
      if (ul.children.length) hc.append(ul); else hc.append(mk('p', 'pcm-note', 'No high finding in the latest filings of these vehicles.'));
      out.append(hc);
    };

    // scénario de stress : niveau des demandes
    const sel = mk('select', 'dash-select');
    [10, 15, 20, 30].forEach((d) => { const o = mk('option', '', `Stress: requests at ${d}% of shares`); o.value = d; sel.append(o); });
    sel.value = '20'; sel.addEventListener('change', () => render());
    bar.append(lbl('Liquidity stress', sel));
    render();
  });

  // exemple : les plus gros véhicules de chaque classe, montants ronds ; affiché comme tel
  const exemple = (F) => {
    const pick = (cl, n) => F.filter((f) => f.classe === cl).sort((a, b) => (b.taille_md || 0) - (a.taille_md || 0)).slice(0, n);
    return [...pick('Private credit', 3), ...pick('Real estate', 2), ...pick('Private equity', 2)].map((f, i) => ({ cik: String(f.cik), montant: [5, 4, 3, 3, 2, 2, 1][i] }));
  };

  const methode = () => {
    const c = mk('div', 'pcm-card'); c.style.marginTop = 'var(--cds-gap-lg)';
    c.append(mk('h3', '', 'Method'));
    const p = (t) => c.append(mk('p', 'pcm-sub', t));
    p('Each vehicle is read on six dimensions, with the same rules for all. The thresholds are fixed reading marks, set once and not tuned to the data; they are not calibrated against later outcomes.');
    const ul = mk('ul', 'pcm-sub');
    [
      'Redemptions. High: the vehicle rations, limits or suspends redemptions now, or requests exceed 10% of shares. Moderate: requests above 5%, or rationing in one of the last four rounds.',
      'Flows. High: net outflows above 5% of net assets over four quarters. Moderate: net outflows, or subscriptions down 20% or more on the previous four quarters.',
      'Liquidity buffer. High: cash and liquid assets below the latest requests. Moderate: below 5% of net assets, less than one quarterly offer. Liquid assets include Level 2 holdings such as syndicated loans, which take days to settle.',
      'Liquidity buffer of non-traded BDCs and REITs, which publish cash but not liquid assets. High: cash and undrawn credit lines together below the redemptions paid at the last round. Moderate: cash alone below them, or below 5% of net assets when they are not known. Undrawn lines are future borrowing, not assets; BDCs may also need them for loans already promised.',
      'Leverage. Non-traded BDCs, debt to equity: Moderate from 100%, High from 125%. Registered funds, borrowings to net assets: Moderate from 20%, High from 33%. Non-traded REITs, debt to book assets: Moderate from 50%, High from 60%.',
      'Valuation and income. NAV 10% below its peak (High at 20%), portfolio at 97% of cost or less (High at 94%), payment-in-kind income at 15% of investment income or more (High at 25%), negative 12-month return.',
      'Disclosure. Moderate: redemption results not published, latest data older than 200 days or redemption result older than 300 days, quarterly flows that do not reconcile with the annual accounts.',
    ].forEach((t) => ul.append(mk('li', '', t)));
    c.append(ul);
    p('Liquidity ladder: each quarter the holder tenders everything that is left; a vehicle pays the share of requests it paid at its latest round, or all of it if it pays in full, or nothing if redemptions are suspended. When a fund does not say whether it paid all requests, the result is shown as unknown. Results of interval funds come from half-yearly reports and can be several months old.');
    if (window.pcmPol) window.pcmPol.methode(p);
    window.pcmLiq.methode(p);
    if (window.pcmTr) window.pcmTr.methode(p);
    if (window.pcmRev) window.pcmRev.methode(p);
    if (window.pcmPerf) window.pcmPerf.methode(p);
    p('Sources: SEC filings only (10-Q and 10-K XBRL, N-PORT, N-CSR, SC TO-I/A, 424B3). This page is a reading aid for professional investors, not investment advice.');
    return c;
  };
})();
