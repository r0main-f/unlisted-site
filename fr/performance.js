// Track-record, contributions et levier (jeux wc_perf et wc_rendements, calculés par wc_perf.py ; données SEC seulement).
// Expose window.pcmPerf : carte des fiches (fiches.js) et sections de l'onglet Portfolio (portefeuille.js).
// La lecture « perte en scénario » n'existe que si les jeux sc_* sont présents (version interne) : mêmes formules que scenarios.js.
(() => {
  const P = window.pcm;
  const C = dash.colors;
  const num = (v) => P.isNum(v);
  const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const card = (title, sub) => { const c = mk('div', 'pcm-card'); c.style.marginTop = 'var(--cds-gap-md)'; c.append(mk('h3', '', title)); if (sub) c.append(mk('p', 'pcm-sub', sub)); return c; };
  const qEnd = (k) => new Date(Date.UTC(+k.slice(0, 4), +k.slice(6) * 3, 0));
  const qAdd = (k, n) => { const i = +k.slice(0, 4) * 4 + (+k.slice(6)) - 1 + n; return `${Math.floor(i / 4)}-T${(i % 4) + 1}`; };
  const median = (xs) => { const v = xs.filter(num).map(Number).sort((a, b) => a - b); if (!v.length) return null; const m = Math.floor(v.length / 2); return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2; };
  const mean = (v) => v.reduce((a, b) => a + b, 0) / v.length;
  const cov = (a, b) => { const ma = mean(a), mb = mean(b); return a.reduce((s, x, i) => s + (x - ma) * (b[i] - mb), 0) / (a.length - 1); };
  const pct = (v, nd = 1) => (num(v) ? `${(nd ? P.f1 : P.f0)(v)}%` : '—');
  const spc = (v) => (num(v) ? `${P.s1(v)}%` : '—');
  const table = (heads) => {
    const wrap = mk('div', 'pcm-tablewrap'), t = mk('table', 'pcm-table'), hr = t.createTHead().insertRow();
    heads.forEach(([x, l, tip]) => { const th = mk('th', l ? 'pcm-l' : '', x); if (tip) th.title = tip; hr.append(th); });
    const tb = t.createTBody(); wrap.append(t);
    const row = (cells, where) => {
      const tr = (where || tb).insertRow();
      cells.forEach((v, i) => { const td = tr.insertCell(); if (heads[i][1]) td.className = 'pcm-l'; const [x, flag] = Array.isArray(v) ? v : [v]; if (x instanceof Node) td.append(x); else td.textContent = x ?? ''; if (flag) td.classList.add(flag); });
      return tr;
    };
    return { wrap, row, foot: (cells) => row(cells, t.tFoot || t.createTFoot()) };
  };

  // véhicules suivis, plus les fonds importés par l'utilisateur (importes.js)
  const perf = () => new Map([...(P.rows('wc_perf') || []).map((p) => [String(p.cik), p]), ...(window.pcmOwn ? window.pcmOwn.perf() : [])]);
  let memo = null;
  const series = () => {   // cik -> Map(trimestre -> { r, d })
    const L = P.rows('wc_rendements'); if (!L) return new Map();
    const v = window.pcmOwn ? window.pcmOwn.version() : 0;
    if (!memo || memo.L !== L || memo.v !== v) { const m = new Map(); L.forEach((x) => { const k = String(x.cik); if (!m.has(k)) m.set(k, new Map()); m.get(k).set(x.trimestre, { r: num(x.rendement) ? +x.rendement : null, d: num(x.delisse) ? +x.delisse : null }); }); if (window.pcmOwn) window.pcmOwn.series().forEach(([k, x]) => m.set(k, x)); memo = { L, m, v }; }
    return memo.m;
  };

  // ------------------------------------------------------------------ fiche : « Track record » et « Leverage »
  const fiche = (f, F) => {
    const box = mk('div', ''), M = perf(), p = M.get(String(f.cik));
    if (!p) return box;
    const peers = F.filter((x) => x.classe === f.classe).map((x) => M.get(String(x.cik))).filter(Boolean);
    const med = (k) => median(peers.filter((x) => x.trimestres).map((x) => x[k]));
    const c = card('Track record');
    if (!p.trimestres) c.append(mk('p', 'pcm-note', 'No return series: too recent, or the filings do not give both the NAV per share and the distributions.'));
    else {
      c.append(mk('p', 'pcm-sub', `Net total return by quarter, ${P.date(p.debut)} to ${P.date(p.fin)} (${p.trimestres} quarters).`), mk('p', 'pcm-sub', `Source: ${p.source_rendement}.`));
      const t = table([['Measure', 1], ['Fund'], ['Class median']]);
      [['Return, last year', 'r_1a', spc], ['Return a year, 3 years', 'r_3a', spc], ['Return a year, 5 years', 'r_5a', spc],
        ['Volatility, as published', 'vol', pct], ['Volatility, smoothing removed', 'vol_delissee', pct],
        ['Largest fall, quarterly', 'perte_max', spc], ['Worst quarter', 'pire_trim', spc], ['Quarters below zero', 'part_neg', (v) => pct(v, 0)],
        ['Link between one quarter and the next', 'lissage', P.f2]]
        .forEach(([l, k, fm]) => t.row([l, num(p[k]) ? fm(p[k]) : '—', num(med(k)) ? fm(med(k)) : '—']));
      c.append(t.wrap);
      if (num(p.vol) && num(p.vol_delissee)) c.append(mk('p', 'pcm-note', 'Published NAVs move slowly because assets are appraised: the volatility with smoothing removed is the one to compare with listed assets. It is an estimate.'));
      // croissance de 100 : fonds et médiane de la classe, même départ
      const S = series(), s = S.get(String(f.cik));
      if (s && s.size >= 4) {
        const ks = [...s.keys()].sort(), ps = F.filter((x) => x.classe === f.classe).map((x) => S.get(String(x.cik))).filter(Boolean);
        let a = 100, b = 100; const A = [[qEnd(qAdd(ks[0], -1)), 100]], B = [[qEnd(qAdd(ks[0], -1)), 100]];
        ks.forEach((k) => { a *= 1 + s.get(k).r / 100; A.push([qEnd(k), a]); const m = median(ps.map((x) => x.get(k)?.r)); b *= 1 + (m || 0) / 100; B.push([qEnd(k), b]); });
        c.append(mk('p', 'pcm-sub', 'Growth of 100, distributions reinvested. Class line: median quarterly return of the vehicles covered.'));
        const lg = mk('div', 'pcm-legend');
        [['Fund', C[0]], ['Class median', C[1]]].forEach(([n, col]) => { const sp = mk('span'), i = mk('i', 'pcm-line'); i.style.background = col; sp.append(i, n); lg.append(sp); });
        const g = mk('div', 'pcm-chart'); g.setAttribute('role', 'img'); g.setAttribute('aria-label', 'Growth of 100'); c.append(lg, g);
        const labs = [qAdd(ks[0], -1), ...ks];
        requestAnimationFrame(() => window.pcmLines(g, [{ name: 'Fund', color: C[0], points: A }, { name: 'Class median', color: C[1], points: B }], { fmt: P.f0, fmtTip: P.f1, unit: '', h: 200, dateLabel: (i) => P.date(labs[i]) }));
      }
    }
    box.append(c);

    const lc = card('Leverage', 'Same definition for every structure: debt as a share of net assets.');
    if (!num(p.dette_nav)) lc.append(mk('p', 'pcm-note', 'Debt or net assets not available in the filings.'));
    else {
      const t = table([['Measure', 1], ['Fund'], ['Class median']]);
      t.row([`Debt, % of ${p.dette_base}`, pct(p.dette_nav, 0), pct(median(peers.map((x) => x.dette_nav)), 0)]);
      t.row(['Loss on net assets if assets fall by 10%', spc(-10 * (1 + p.dette_nav / 100)), spc(-10 * (1 + (median(peers.map((x) => x.dette_nav)) || 0) / 100))]);
      t.row(['Legal limit, % of net assets', num(p.limite_dette_nav) ? pct(p.limite_dette_nav, 0) : 'none', '']);
      if (num(p.marge_actifs)) t.row(['Fall in assets that reaches the limit', pct(p.marge_actifs, 0), pct(median(peers.map((x) => x.marge_actifs)), 0)]);
      lc.append(t.wrap);
      if (num(p.limite_dette_nav) && p.dette_nav >= p.limite_dette_nav) lc.append(mk('p', 'pcm-note', 'Borrowings above the limit usually mean that part of them, such as repurchase agreements, falls outside the legal ratio. Check the asset coverage in the annual report.'));
      else if (num(p.limite_dette_nav)) lc.append(mk('p', 'pcm-note', 'At the limit, a fund can no longer borrow or pay distributions freely; it is not forced to sell at once. Lenders often set tighter limits.'));
    }
    box.append(lc);
    return box;
  };

  // ------------------------------------------------------------------ portefeuille
  // perte de NAV d'un véhicule dans un épisode passé : mêmes formules que scenarios.js (sensibilités par classe, levier du fonds pour le crédit)
  const scenarios = () => { const k = (P.rows('sc_coefs') || [])[0], s = (P.rows('sc_scenarios') || []).filter((x) => x.debut); return k && s.length ? { k, s } : null; };
  const perte = (f, p, k, s) => {
    if (!['Private credit', 'Private equity', 'Real estate'].includes(f.classe)) return null;   // pas de sensibilité estimée pour les autres classes
    if (f.classe === 'Private equity') return k.pe_total * s.actions / 100;
    if (f.classe === 'Real estate') return k.re_total * s.reit / 100;
    const de = p && num(p.dette_nav) ? p.dette_nav / 100 : +k.credit_de_median;
    return k.credit_nav_k * s.prets / 100 * (1 + de) / (1 + +k.credit_de_median);
  };
  const MINQ = 8, FEN = 20;
  let memoC = null;
  const classes = () => {   // médiane de chaque classe par trimestre : comble les trimestres d'avant le lancement d'un fonds
    const S = series();
    if (memoC && memoC.S === S) return memoC.m;
    const g = {}; (P.rows('wc_perf') || []).forEach((p) => { const s = S.get(String(p.cik)); if (s) s.forEach((x, k) => { const c = ((g[p.classe] ??= {})[k] ??= { r: [], d: [] }); c.r.push(x.r); c.d.push(x.d); }); });
    const m = {}; Object.entries(g).forEach(([c, q]) => { m[c] = {}; Object.entries(q).forEach(([k, x]) => { m[c][k] = { r: median(x.r), d: median(x.d) }; }); });
    memoC = { S, m }; return m;
  };
  // Contributions sur cinq ans, poids actuels constants. Fenêtre fixe : sans elle, un seul fonds récent effacerait le choc de 2022.
  const risque = (rows) => {
    const S = series(), M = classes(), own = (r) => S.get(String(r.f.cik)) || new Map();
    let ok = rows.filter((r) => [...own(r).values()].filter((x) => x.d !== null).length >= MINQ);
    if (!ok.length) return null;
    let tot = ok.reduce((a, r) => a + r.montant, 0), comble = 0;
    // dernier trimestre publié par au moins les trois quarts du portefeuille mesuré
    const last = [...new Set(ok.flatMap((r) => [...own(r).keys()]))].sort().reverse().find((k) => ok.filter((r) => own(r).has(k)).reduce((a, r) => a + r.montant, 0) >= 0.75 * tot);
    if (!last) return null;
    const ks = Array.from({ length: FEN }, (_, i) => qAdd(last, i - FEN + 1));
    const val = (r, k) => { const x = own(r).get(k); return x && x.d !== null ? x : null; };
    // sans médiane de classe pour combler (hedge funds), un fonds doit couvrir toute la fenêtre
    ok = ok.filter((r) => ks.every((k) => val(r, k) || num(M[r.f.classe]?.[k]?.d)));
    if (!ok.length) return null;
    tot = ok.reduce((a, r) => a + r.montant, 0);
    ok.forEach((r) => ks.forEach((k) => { if (!val(r, k)) comble += r.montant / tot / FEN; }));
    const calc = (key) => {
      const X = ok.map((r) => ks.map((k) => (val(r, k) || M[r.f.classe][k])[key])), w = ok.map((r) => r.montant / tot);
      const pf = ks.map((_, t) => X.reduce((a, x, i) => a + w[i] * x[t], 0)), v = cov(pf, pf);
      return { vol: 2 * Math.sqrt(v), part: new Map(ok.map((r, i) => [r.cik, v > 0 ? 100 * w[i] * cov(X[i], pf) / v : null])), somme: ok.reduce((a, r, i) => a + w[i] * 2 * Math.sqrt(cov(X[i], X[i])), 0), pf };
    };
    return { ks, d: calc('d'), r: calc('r'), mesure: tot, comble: 100 * comble };
  };
  const performance = (rows, n) => {
    const S = series();
    const fin = [...new Set(rows.flatMap((r) => [...(S.get(String(r.f.cik)) || new Map()).keys()]))].sort().pop(); if (!fin) return null;
    // dernier trimestre publié par la plupart des positions : certains fonds publient un trimestre plus tard
    const part = (k) => rows.filter((r) => S.get(String(r.f.cik))?.has(k)).reduce((a, r) => a + r.montant, 0);
    let last = fin; if (part(qAdd(fin, -1)) > part(fin) * 1.25) last = qAdd(fin, -1);
    const ks = Array.from({ length: n }, (_, i) => qAdd(last, i - n + 1));
    const ok = rows.filter((r) => ks.every((k) => S.get(String(r.f.cik))?.has(k)));
    if (!ok.length) return { ks, ok };
    const tot = ok.reduce((a, r) => a + r.montant, 0);
    const pf = ks.map((k) => ok.reduce((a, r) => a + r.montant / tot * S.get(String(r.f.cik)).get(k).r, 0));
    const cum = 100 * (pf.reduce((a, x) => a * (1 + x / 100), 1) - 1), som = pf.reduce((a, b) => a + b, 0), ech = som ? cum / som : 1;
    const contrib = new Map(ok.map((r) => { const xs = ks.map((k) => S.get(String(r.f.cik)).get(k).r); return [r.cik, { c: r.montant / tot * xs.reduce((a, b) => a + b, 0) * ech, r: 100 * (xs.reduce((a, x) => a * (1 + x / 100), 1) - 1) }]; }));
    return { ks, ok, tot, cum, contrib };
  };
  const bar = (v, max, flag) => {   // valeur et barre fine, pour comparer les colonnes d'un coup d'œil
    if (!num(v)) return mk('span', 'pcm-sub', 'not measured');
    const b = mk('span'); b.style.cssText = 'display:inline-flex;align-items:center;gap:6px;justify-content:flex-end';
    const i = mk('i'); i.style.cssText = `display:inline-block;height:6px;border-radius:2px;width:${Math.max(1, 46 * Math.max(0, v) / (max || 1))}px;background:${flag ? 'var(--color-warn)' : 'var(--color-fg-muted)'};opacity:${flag ? 1 : 0.45}`;
    b.append(i, mk('span', '', `${P.f0(v)}%`)); return b;
  };

  let periode = 4, scen = null;
  const KL = 'pcm-portfolio-loan';
  let pret = (() => { try { return JSON.parse(localStorage.getItem(KL) || 'null') || { m: 0, ltv: 60 }; } catch (e) { return { m: 0, ltv: 60 }; } })();

  // ctx : { share(f), cur (échelle au rythme actuel), str (en stress), D, render }
  const portefeuille = (rows, tot, ctx) => {
    const out = mk('div', ''), M = perf();
    if (!M.size) return out;
    const lbl = (t, ctl) => { const l = mk('label', 'pcm-sub'); l.style.cssText = 'display:flex;flex-direction:column;gap:4px'; l.append(t, ctl); return l; };
    const barre = (...xs) => { const b = mk('div'); b.style.cssText = 'display:flex;flex-wrap:wrap;gap:var(--cds-gap-sm);align-items:end;margin:var(--cds-gap-sm) 0'; b.append(...xs); return b; };
    const choix = (opts, v, fn) => { const s = mk('select', 'dash-select'); opts.forEach(([k, t]) => { const o = mk('option', '', t); o.value = k; s.append(o); }); s.value = v; s.addEventListener('change', () => fn(s.value)); return s; };

    // 1. contribution à la performance
    const pc = card('Contribution to return', 'What each holding would have added if today’s weights had been held throughout the period. Net returns published by the funds, before entry fees and private-bank fees.');
    pc.append(barre(lbl('Period', choix([[4, 'Last 4 quarters'], [12, 'Last 12 quarters'], [20, 'Last 20 quarters']], periode, (v) => { periode = +v; ctx.render(); }))));
    const pf = performance(rows, periode);
    if (!pf || !pf.ok.length) pc.append(mk('p', 'pcm-note', 'No holding has a return series over this period.'));
    else {
      const t = table([['Fund', 1], ['Asset class', 1], ['Weight, %'], ['Return, %'], ['Contribution, points']]);
      [...rows].sort((a, b) => (pf.contrib.get(b.cik)?.c ?? -1e9) - (pf.contrib.get(a.cik)?.c ?? -1e9)).forEach((r) => {
        const x = pf.contrib.get(r.cik);
        t.row([r.f.vehicule, r.f.classe, P.f1(100 * r.montant / tot), x ? P.s1(x.r) : mk('span', 'pcm-sub', 'not measured'), x ? [P.s1(x.c), x.c < 0 ? 'pcm-bad' : null] : '—']);
      });
      t.foot(['Measured part of the portfolio', '', P.f1(100 * pf.tot / tot), P.s1(pf.cum), P.s1(pf.cum)]);
      pc.append(t.wrap);
      const g = {}; pf.ok.forEach((r) => { g[r.f.classe] = (g[r.f.classe] || 0) + pf.contrib.get(r.cik).c; });
      const pp = mk('p', 'pcm-sub'); pp.append(mk('span', '', 'By asset class, points:')); Object.entries(g).sort((a, b) => b[1] - a[1]).forEach(([k, v], i) => { pp.append(i ? ' · ' : ' ', mk('span', '', k), ` ${P.s1(v)}`); });
      pc.append(pp, mk('p', 'pcm-note', `Period: ${P.date(pf.ks[0])} to ${P.date(pf.ks[pf.ks.length - 1])}. Contributions are scaled so that they add up to the portfolio’s return over the period.`));
      if (pf.tot < tot * 0.995) pc.append(mk('p', 'pcm-note', `${P.f0(100 - 100 * pf.tot / tot)}% of the portfolio has no return series over the whole period: left out, the other weights are scaled up to 100%.`));
    }
    out.append(pc);

    // 2. contribution au risque : trois lectures
    const sc = scenarios(), rk = risque(rows);
    if (sc && !sc.s.some((x) => x.id === scen)) scen = sc.s.some((x) => x.id === 'e2020') ? 'e2020' : sc.s[0].id;
    const rc = card('Contribution to risk', sc ? 'Three readings side by side, because each one misses something. Volatility ignores that money can be locked in; the scenario uses one sensitivity per asset class; blocked money says nothing about losses.'
      : 'Two readings side by side, because each one misses something. Volatility ignores that money can be locked in; blocked money says nothing about losses.');
    const ep = sc && sc.s.find((x) => x.id === scen);
    if (sc) rc.append(barre(lbl('Episode replayed', choix(sc.s.map((x) => [x.id, x.nom]), scen, (v) => { scen = v; ctx.render(); }))));
    const L = new Map(), B = new Map(); let pl = 0, pm = 0, bl = 0;
    rows.forEach((r) => {
      if (ep) { const x = perte(r.f, M.get(String(r.f.cik)), sc.k, ep); if (x !== null) { L.set(r.cik, -x * r.montant); pl -= x * r.montant; pm += r.montant; } }
      const s = ctx.share(r), b = r.montant * (1 - (s == null ? 0 : s)); B.set(r.cik, b); bl += b;
    });
    const val = new Map(rows.map((r) => [r.cik, { w: 100 * r.montant / tot, v: rk ? rk.d.part.get(r.cik) ?? null : null, l: ep && pl > 0 && L.has(r.cik) ? 100 * L.get(r.cik) / pl : null, b: bl > 0 ? 100 * B.get(r.cik) / bl : null }]));
    const max = Math.max(...[...val.values()].flatMap((x) => [x.w, x.v, x.l, x.b]).filter(num));
    const t = table([['Fund', 1], ['Weight'], ['Share of volatility', 0, 'Smoothing removed, last 20 quarters'], ...(ep ? [['Share of scenario loss', 0, 'Loss on NAV in the episode replayed']] : []), ['Share of blocked money', 0, 'Requests left unpaid next quarter if every position is tendered in full']]);
    const cell = (v, w) => bar(v, max, num(v) && v > 1.5 * w && v > 5);
    [...rows].sort((a, b) => b.montant - a.montant).forEach((r) => { const x = val.get(r.cik); t.row([r.f.vehicule, bar(x.w, max), cell(x.v, x.w), ...(ep ? [cell(x.l, x.w)] : []), cell(x.b, x.w)]); });
    const vol = rk ? `${P.f1(rk.d.vol)}% a year` : '—';
    t.foot(['Portfolio', `$${P.f1(tot)}m`, vol, ...(ep ? [pm ? `−${P.f1(100 * pl / pm)}%` : '—'] : []), `${P.f0(100 * bl / tot)}%`]);
    rc.append(t.wrap, mk('p', 'pcm-note', 'Highlighted bar: the share of risk exceeds the weight by more than half. Last row: portfolio volatility, loss and blocked share.'));
    if (ep && pm < tot * 0.995) rc.append(mk('p', 'pcm-note', `${P.f0(100 - 100 * pm / tot)}% of the portfolio has no estimated sensitivity to market shocks: left out of the scenario loss.`));
    if (rk) {
      rc.append(mk('p', 'pcm-sub', `Volatility as published ${P.f1(rk.r.vol)}% a year, smoothing removed ${P.f1(rk.d.vol)}%. Without diversification it would be ${P.f1(rk.d.somme)}%. Worst quarter of the period: ${P.s1(Math.min(...rk.r.pf))}%, smoothing removed ${P.s1(Math.min(...rk.d.pf))}%.`));
      rc.append(mk('p', 'pcm-note', `Based on ${FEN} quarters, ${P.date(rk.ks[0])} to ${P.date(rk.ks[rk.ks.length - 1])}: few observations, read the ranking rather than the decimals.`));
      if (rk.comble > 0.5) rc.append(mk('p', 'pcm-note', `Quarters that a fund has not reported are filled in with the median of their asset class: ${P.f0(rk.comble)}% of the observations, by weight. This understates their own risk.`));
      if (rk.mesure < tot * 0.995) rc.append(mk('p', 'pcm-note', `${P.f0(100 - 100 * rk.mesure / tot)}% of the portfolio is in vehicles with too few quarters of returns: no volatility measured, the shares cover the rest.`));
    } else rc.append(mk('p', 'pcm-note', 'Too few quarters of returns to measure volatility contributions.'));
    out.append(rc);

    // 3. levier des fonds et crédit du porteur
    const lc = card('Leverage', 'Debt inside the funds, and the effect of a loan taken by the investor against the portfolio.');
    const K = rows.filter((r) => num(M.get(String(r.f.cik))?.dette_nav)), kt = K.reduce((a, r) => a + r.montant, 0);
    const dn = kt ? K.reduce((a, r) => a + r.montant * M.get(String(r.f.cik)).dette_nav / 100, 0) / kt : null;
    const lt = table([['Fund', 1], ['Weight, %'], ['Debt, % of net assets'], ['Share of the portfolio’s debt'], ['Legal limit, %'], ['Fall in assets that reaches it']]);
    [...rows].sort((a, b) => (M.get(String(b.f.cik))?.dette_nav || 0) * b.montant - (M.get(String(a.f.cik))?.dette_nav || 0) * a.montant).forEach((r) => {
      const p = M.get(String(r.f.cik)) || {};
      lt.row([r.f.vehicule, P.f1(100 * r.montant / tot), pct(p.dette_nav, 0), num(p.dette_nav) && dn ? pct(100 * r.montant * p.dette_nav / 100 / (dn * kt), 0) : '—',
        num(p.limite_dette_nav) ? P.f0(p.limite_dette_nav) : p.importe ? '—' : 'none', num(p.marge_actifs) ? [pct(p.marge_actifs, 0), p.marge_actifs < 15 ? 'pcm-warn' : null] : '—']);
    });
    lc.append(lt.wrap);
    if (num(dn)) lc.append(mk('p', 'pcm-sub', `For each $1 invested, the funds hold $${P.f2(1 + dn)} of assets. A 10% fall in those assets takes ${P.f1(10 * (1 + dn))}% off the portfolio.`));
    if (kt < tot * 0.995) lc.append(mk('p', 'pcm-note', `Debt unknown for ${P.f0(100 - 100 * kt / tot)}% of the portfolio: left out.`));

    lc.append(mk('h4', '', 'Loan against the portfolio'));
    const im = mk('input', 'dash-select'), il = mk('input', 'dash-select');
    [[im, pret.m], [il, pret.ltv]].forEach(([i, v]) => { i.type = 'number'; i.min = '0'; i.step = 'any'; i.value = v || ''; i.style.cssText = 'width:130px;background-image:none'; });
    im.placeholder = '$m'; il.placeholder = '%'; il.max = '100';
    const maj = () => { pret = { m: Math.max(0, +im.value || 0), ltv: Math.min(100, Math.max(1, +il.value || 60)) }; try { localStorage.setItem(KL, JSON.stringify(pret)); } catch (e) { /* stockage indisponible */ } ctx.render(); };
    im.addEventListener('change', maj); il.addEventListener('change', maj);
    lc.append(barre(lbl('Loan, $m', im), lbl('Maximum loan-to-value, %', il)));
    if (!(pret.m > 0)) lc.append(mk('p', 'pcm-note', 'Enter a loan to see the total leverage, the fall that triggers a margin call and whether redemptions could cover it. The maximum loan-to-value is in your credit agreement.'));
    else if (pret.m >= tot) lc.append(mk('p', 'pcm-note', 'The loan must be smaller than the portfolio.'));
    else {
      const ltv = 100 * pret.m / tot, seuil = 100 * (1 - pret.m / (tot * pret.ltv / 100));
      lc.append(mk('p', 'pcm-sub', `Loan-to-value ${P.f0(ltv)}%. Investor’s own money: $${P.f1(tot - pret.m)}m, so each $1 of it carries $${P.f2(tot / (tot - pret.m) * (1 + (dn || 0)))} of assets once the funds’ debt is counted.`));
      lc.append(seuil > 0 ? mk('p', 'pcm-sub', `A fall of ${P.f1(seuil)}% in the value of the portfolio triggers a margin call.`) : mk('p', 'pcm-bad', 'The loan already exceeds the maximum loan-to-value.'));
      const mt = table([['Fall in the portfolio', 1], ['Loan-to-value after, %'], ['Cash to bring, $m'], ['Back next quarter, current pace, $m'], ['Back next quarter, stress, $m'], ['Amount covered by redemptions', 1]]);
      const chutes = [[5, '5%'], [10, '10%'], [20, '20%'], ...(ep && pl > 0 && pm > tot * 0.995 ? [[100 * pl / tot, ep.nom]] : [])];
      chutes.forEach(([x, lab]) => {
        const v = tot * (1 - x / 100), appel = Math.max(0, pret.m - v * pret.ltv / 100), a = v * ctx.cur.pts[0] / 100, s = v * ctx.str.pts[0] / 100;
        // les rachats réduisent aussi la garantie : le remboursement r doit vérifier (prêt − r) ≤ LTV × (V − r)
        const besoin = appel > 0 && pret.ltv < 100 ? appel / (1 - pret.ltv / 100) : appel;
        const ok = appel <= 0 ? 'no call' : s >= besoin ? 'yes' : a >= besoin ? 'only at the current pace' : 'no';
        mt.row([lab, [P.f0(100 * pret.m / v), appel > 0 ? 'pcm-warn' : null], appel > 0 ? P.f1(appel) : '—', P.f1(a), P.f1(s), [ok, ok === 'no' ? 'pcm-bad' : ok === 'only at the current pace' ? 'pcm-warn' : null]]);
      });
      lc.append(mt.wrap, mk('p', 'pcm-note', `Stress: requests at ${ctx.D}% of shares in every vehicle. Cash to bring: fresh money that restores the maximum loan-to-value. Repaying from redemptions takes more, because the collateral shrinks as well. A margin call is usually due within days and redemptions are paid once a quarter: covered means the amount is enough, not that it arrives in time.`));
    }
    out.append(lc);
    return out;
  };

  const methode = (p) => {
    p('Returns: net, by calendar quarter. Registered funds: monthly returns in N-PORT, median of the share classes, leaving out classes that report after the sales charge. Non-traded BDCs: net result of the quarter over average net assets. Non-traded REITs: change in NAV per share (class I) plus distributions declared. The first quarter of each fund is left out, and a fund that lists on an exchange stops there, because it then reports a market return.');
    p('Smoothing removed (Geltner): r*(t) = (r(t) − ρ r(t−1)) / (1 − ρ), where ρ is the average of the fund’s own link between quarters and the median of its class, between 0 and 0.7. Contribution to volatility: covariance of the weighted holding with the portfolio, over its variance; the shares add up to 100%.');
    p('Legal limits in the United States: debt up to 200% of net assets for BDCs that adopted the 150% asset coverage, 50% for registered funds (300% coverage). Non-traded REITs have no legal limit. Debt of REITs is compared with their net asset value.');
  };
  window.pcmPerf = { fiche, portefeuille, methode };
})();
