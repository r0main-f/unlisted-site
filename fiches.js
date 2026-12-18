// Onglet « Fund sheets » : une fiche par véhicule evergreen (jeux wc_fiches et wc_fiches_hist, données SEC seulement).
// Chargé par la version interne et par la variante publique (aucune donnée sous licence).
(() => {
  const P = window.pcm;
  const C = dash.colors;
  const num = (v) => P.isNum(v);
  const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const LIQ = { 'Pro rata': 'pcm-bad', Limited: 'pcm-bad', 'Paying in full': '', 'Interval fund': '', 'Tender fund': '', Listed: '' };
  // fonds d'intervalle : résultat lu dans les rapports semestriels, daté ; ou pourquoi il manque
  const INFO = { not_disclosed: 'results of repurchase offers not published by the fund', repurchased_only: 'the fund publishes shares bought back, not requests', prorated_unknown: 'requests exceeded the shares bought back; the share paid is not published' };
  const paid = (f) => !num(f.servi_pct) ? (INFO[f.rachat_info] || 'of shares')
    : f.rachat_date ? `of shares; ${P.f0(f.servi_pct)}% of requests paid, offer of ${P.date(f.rachat_date)}` : `of shares; ${P.f0(f.servi_pct)}% of requests paid`;
  const LEVEL = { high: ['High', 'pcm-bad'], moderate: ['Moderate', 'pcm-warn'] };
  let sel = null, q = '', cls = '';

  // trimestre 'YYYY-Tn' -> fin de trimestre
  const qEnd = (k) => new Date(Date.UTC(+k.slice(0, 4), +k.slice(6) * 3, 0));
  const tile = (label, value, delta, flag) => {
    const t = mk('div', 'pcm-card'); t.append(mk('div', 'pcm-tile-label', label));
    const v = mk('div', 'pcm-tile-value', value); if (flag) v.classList.add(flag); t.append(v);
    if (delta) t.append(mk('div', 'pcm-tile-delta', delta));
    return t;
  };
  const chart = (box, title, note, series, opts) => {
    const c = mk('div', 'pcm-card'); c.append(mk('h3', '', title)); if (note) c.append(mk('p', 'pcm-sub', note));
    if (series.length > 1) {
      const lg = mk('div', 'pcm-legend');
      series.forEach((s) => { const sp = mk('span'); const i = mk('i', 'pcm-line'); i.style.background = s.color; sp.append(i, s.name); lg.append(sp); });
      c.append(lg);
    }
    const g = mk('div', 'pcm-chart'); g.setAttribute('role', 'img'); g.setAttribute('aria-label', title); c.append(g); box.append(c);
    if (!series.some((s) => s.points.some((p) => p[1] !== null))) { g.textContent = 'No data in the filings.'; return; }
    requestAnimationFrame(() => window.pcmLines(g, series, { markers: true, h: 200, ...opts }));
  };

  const sheet = (f, hist, F) => {
    const box = mk('div', '');
    const head = mk('div', 'pcm-card');
    head.append(mk('h3', '', f.vehicule));
    head.append(mk('p', 'pcm-sub', `${f.gerant || '—'} · ${f.type} · ${f.classe} · net assets $${P.f1(f.taille_md)}bn · latest data ${P.date(f.date)}`));
    if (/^https:\/\//.test(f.depot || '')) {
      const a = mk('a', '', 'Latest SEC filing'); a.href = f.depot; a.target = '_blank'; a.rel = 'noopener noreferrer';
      const p = mk('p', 'pcm-note'); p.append(a); head.append(p);
    }
    box.append(head);

    const tiles = mk('div', 'pcm-tiles'); tiles.style.marginTop = 'var(--cds-gap-md)';
    tiles.append(tile('Redemptions', f.statut_liquidite, f.prorata_4t ? `paid pro rata in ${f.prorata_4t} of the last 4 rounds` : null, LIQ[f.statut_liquidite]));
    tiles.append(tile('Last redemption requests', num(f.demande_pct) ? `${P.f1(f.demande_pct)}%` : '—',
      paid(f), num(f.demande_pct) && f.demande_pct > 5 ? 'pcm-warn' : null));
    tiles.append(tile('Requests left unpaid', num(f.non_servi_md) ? `$${P.f2(f.non_servi_md)}bn` : '—',
      num(f.file_trimestres) ? `about ${P.f1(f.file_trimestres)} quarters to clear at the current pace` : null));
    tiles.append(tile('Net flows, last four quarters', num(f.net_4t_pct) ? `${P.s1(f.net_4t_pct)}%` : '—',
      num(f.sousc_4t_md) ? `of net assets; $${P.f2(f.sousc_4t_md)}bn in, $${P.f2(f.rachats_4t_md)}bn out` : 'of net assets', num(f.net_4t_pct) && f.net_4t_pct < 0 ? 'pcm-warn' : null));
    tiles.append(tile('Leverage', num(f.levier_pct) ? `${P.f0(f.levier_pct)}%` : '—', f.levier_def || null));
    if (num(f.liquide_pct)) tiles.append(tile('Cash and liquid assets', `${P.f1(f.liquide_pct)}%`, 'of net assets', f.liquide_pct < 5 ? 'pcm-warn' : null));
    else if (num(f.fv_cost)) tiles.append(tile('Portfolio fair value', `${P.f1(f.fv_cost)}%`, 'of cost', f.fv_cost <= 97 ? 'pcm-warn' : null));
    else if (num(f.nav_sommet)) tiles.append(tile('NAV per share', `${P.s1(f.nav_sommet)}%`, 'from its peak', f.nav_sommet <= -10 ? 'pcm-warn' : null));
    box.append(tiles);
    if (window.pcmCadre) box.append(window.pcmCadre(f, F));   // grille des six dimensions (portefeuille.js)
    if (window.pcmPerf) box.append(window.pcmPerf.fiche(f, F));      // track-record et levier (performance.js)

    const fc = mk('div', 'pcm-card'); fc.style.marginTop = 'var(--cds-gap-md)';
    fc.append(mk('h3', '', 'Findings'));
    fc.append(mk('p', 'pcm-sub', 'Facts read in the latest filings, not forecasts. High: redemptions rationed, requests far above the usual limit, or large outflows.'));
    const items = (f.constats || '').split(' | ').filter(Boolean);
    if (!items.length) fc.append(mk('p', 'pcm-note', 'Nothing to flag in the latest filings.'));
    else {
      const ul = mk('ul', ''); ul.style.cssText = 'list-style:none;padding-left:0';
      const lv = (f.constats_niveaux || '').split(' | ');
      items.forEach((t, i) => {
        const li = mk('li', ''); const [w, c] = LEVEL[lv[i]] || LEVEL.moderate;
        li.append(mk('span', `pcm-pill ${c}`, w), ' ', t); li.style.marginBottom = '6px'; ul.append(li);
      });
      fc.append(ul);
    }
    box.append(fc);

    // trois dernières années, même fenêtre pour les quatre graphiques
    const h = hist.filter((d) => d.cik === f.cik).sort((a, b) => a.trimestre.localeCompare(b.trimestre)).slice(-12);
    const grid = mk('div', 'pcm-grid2'); grid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:var(--cds-gap-md);margin-top:var(--cds-gap-md)';
    const pts = (k) => h.map((d) => [qEnd(d.trimestre), num(d[k]) ? +d[k] : null]);
    const lab = (i) => P.date(h[i].trimestre);
    chart(grid, 'Redemption requests', 'Shares tendered, % of shares outstanding, by quarter, last three years. Dashed line: the usual 5% quarterly limit.',
      [{ name: 'Requests', color: C[0], points: pts('demande_pct') }], { fmt: P.f0, unit: '%', ref: 5, refLabel: '5%', dateLabel: lab, zero: true });
    chart(grid, 'Share of requests paid', '% of the shares tendered that the fund bought back.',
      [{ name: 'Paid', color: C[1], points: pts('servi_pct') }], { fmt: P.f0, unit: '%', ref: 100, dateLabel: lab, zero: true });
    chart(grid, 'Money in and out', 'Subscriptions and redemptions paid, $bn per quarter.',
      [{ name: 'Subscriptions', color: C[0], points: pts('sousc_md') }, { name: 'Redemptions paid', color: C[2], points: pts('rachats_md') }],
      { fmt: P.f1, fmtTip: P.f2, unit: '$bn', dateLabel: lab, zero: true });
    if (h.some((d) => num(d.nav_action))) {
      chart(grid, 'NAV per share', 'As reported by the fund, end of quarter, $.', [{ name: 'NAV per share', color: C[3], points: pts('nav_action') }],
        { fmt: P.f2, unit: '$', dateLabel: lab });
    } else {
      chart(grid, 'Quarterly return', 'Net return reported in N-PORT, % per quarter.', [{ name: 'Return', color: C[3], points: pts('rendement_pct') }],
        { fmt: P.f1, unit: '%', dateLabel: lab, zero: true });
    }
    box.append(grid);
    return box;
  };

  const draw = (el) => {
    if (P.status('wc_fiches') === 'error') { el.textContent = 'Failed to load.'; return; }
    const F = P.rows('wc_fiches'), H = P.rows('wc_fiches_hist') || [];
    if (!F || !F.length) { el.textContent = '—'; return; }
    el.replaceChildren();
    if (!sel || !F.some((f) => f.cik === sel)) sel = F[0].cik;
    el.append(mk('p', 'pcm-lede', `${F.length} evergreen vehicles sold to private clients, from their SEC filings: redemption requests and how much was paid, money in and out, leverage and liquidity. `
      + `${F.filter((f) => f.constats_hauts).length} show at least one high finding.`));

    // choix du véhicule
    const bar = mk('div', ''); bar.style.cssText = 'display:flex;flex-wrap:wrap;gap:var(--cds-gap-sm);align-items:end;margin:var(--cds-gap-md) 0';
    const lbl = (t, ctl) => { const l = mk('label', 'pcm-sub'); l.style.cssText = 'display:flex;flex-direction:column;gap:4px'; l.append(t, ctl); return l; };
    const search = mk('input', 'dash-select'); search.type = 'search'; search.value = q; search.placeholder = 'Fund or manager'; search.style.backgroundImage = 'none';
    const cs = mk('select', 'dash-select'); [['', 'All asset classes'], ...[...new Set(F.map((f) => f.classe))].map((c) => [c, c])].forEach(([v, t]) => { const o = mk('option', '', t); o.value = v; cs.append(o); }); cs.value = cls;
    const fs = mk('select', 'dash-select'); fs.style.minWidth = '280px';
    bar.append(lbl('Search', search), lbl('Asset class', cs), lbl('Fund', fs));
    el.append(bar);
    const out = mk('div', ''); el.append(out);

    const tw = mk('div', 'pcm-card'); tw.style.marginTop = 'var(--cds-gap-lg)';
    tw.append(mk('h3', '', 'All vehicles'), mk('p', 'pcm-sub', 'Sorted by number of high findings, then size. Click a row to open its sheet.'));
    const wrap = mk('div', 'pcm-tablewrap'), t = mk('table', 'pcm-table'), hr = t.createTHead().insertRow();
    [['Fund', 1], ['Manager', 1], ['Asset class', 1], ['Net assets, $bn'], ['Redemptions', 1], ['Last requests, % of shares'], ['Paid, %'], ['Net flows, 4 quarters, %'], ['High findings']]
      .forEach(([x, l]) => hr.append(mk('th', l ? 'pcm-l' : '', x)));
    const tb = t.createTBody(); wrap.append(t); tw.append(wrap); el.append(tw);

    const match = (f) => (!cls || f.classe === cls) && (!q || `${f.vehicule} ${f.gerant || ''}`.toLowerCase().includes(q.toLowerCase()));
    const render = () => {
      const L = F.filter(match);
      fs.replaceChildren(); L.forEach((f) => { const o = mk('option', '', f.vehicule); o.value = f.cik; fs.append(o); });
      if (L.length && !L.some((f) => f.cik === sel)) sel = L[0].cik;
      fs.value = sel || '';
      out.replaceChildren();
      const f = F.find((x) => x.cik === sel);
      if (f && L.length) out.append(sheet(f, H, F)); else out.append(mk('p', 'pcm-note', 'No fund matches.'));
      tb.replaceChildren();
      L.forEach((d) => {
        const tr = tb.insertRow(); tr.tabIndex = 0; tr.style.cursor = 'pointer';
        if (d.cik === sel) tr.style.background = 'color-mix(in srgb, var(--color-fg) 6%, transparent)';
        const c = (v, left, flag) => { const td = tr.insertCell(); td.textContent = v; if (left) td.className = 'pcm-l'; if (flag) td.classList.add(flag); return td; };
        c(d.vehicule, true); c(d.gerant || '—', true); c(d.classe, true); c(num(d.taille_md) ? P.f1(d.taille_md) : '—');
        c(d.statut_liquidite, true, LIQ[d.statut_liquidite]); c(num(d.demande_pct) ? P.f1(d.demande_pct) : '—', false, num(d.demande_pct) && d.demande_pct > 5 ? 'pcm-warn' : null);
        c(num(d.servi_pct) ? P.f0(d.servi_pct) : '—'); c(num(d.net_4t_pct) ? P.s1(d.net_4t_pct) : '—'); c(d.constats_hauts ? String(d.constats_hauts) : '—', false, d.constats_hauts ? 'pcm-bad' : null);
        const go = () => { sel = d.cik; render(); out.scrollIntoView({ block: 'start' }); };
        tr.addEventListener('click', go); tr.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') go(); });
      });
    };
    search.addEventListener('input', () => { q = search.value; render(); });
    cs.addEventListener('change', () => { cls = cs.value; render(); });
    fs.addEventListener('change', () => { sel = fs.value; render(); });
    render();
  };
  dash.draw('fi-page', draw);
})();
