// Page d'accueil (Overview) : vue transverse des risques, toutes classes d'actifs.
// 1. Carte des risques : thème de risque × classe d'actifs, au niveau des signaux déjà émis (high / medium). Aucun nouveau seuil.
// 2. Thermomètres : rang de la valeur du jour dans l'historique de chaque indicateur (0 = le plus calme, 100 = le plus tendu),
//    et celui d'il y a un an. Les zones teintées (quart et décile les plus tendus) sont un repère de lecture, pas un signal.
// Chaque élément n'apparaît que si sa donnée existe : la variante publique, qui reçoit moins de jeux, en montre moins.
(() => {
  const P = window.pcm;
  const num = (v) => P.isNum(v);
  const CLASSES = [
    ['credit', 'Private credit', 'signaux'],
    ['hf', 'Hedge funds', 'hf_signaux'],
    ['pe', 'Private equity', 'pe_signaux'],
    ['re', 'Real estate', 're_signaux'],
  ];
  // familles transverses ; le thème de chaque signal y est rattaché, un thème inconnu va dans « Other »
  const FAM = ['Investor liquidity', 'Fund flows', 'Valuations', 'Credit and refinancing', 'Leverage', 'Positioning', 'Other'];
  const famOf = (s) => {
    const t = s.theme || '', x = s.titre || '';
    if (/liquidity/i.test(t)) return 'Investor liquidity';
    if (/flows/i.test(t)) return 'Fund flows';
    if (/valuation|discount|listed managers/i.test(t)) return 'Valuations';
    if (t === 'Market') return /spread/i.test(x) ? 'Credit and refinancing' : 'Valuations';
    if (t === 'Debt') return /refinanc/i.test(x) ? 'Credit and refinancing' : 'Leverage';
    if (/credit/i.test(t)) return 'Credit and refinancing';
    if (/leverage/i.test(t)) return 'Leverage';
    if (/deleveraging|short|crowd/i.test(t)) return 'Positioning';
    return 'Other';
  };
  const goto = (key) => { const t = document.getElementById(`tab-${key}`); if (t) { t.click(); document.getElementById('entete').scrollIntoView(); } };
  const el = (tag, css, text) => { const e = document.createElement(tag); if (css) e.style.cssText = css; if (text !== undefined) e.textContent = text; return e; };
  const link = (e, key) => {
    e.style.cursor = 'pointer'; e.tabIndex = 0; e.setAttribute('role', 'link');
    e.addEventListener('click', () => goto(key));
    e.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') goto(key); });
  };
  const tint = (c, pct) => `color-mix(in srgb, var(${c}) ${pct}%, var(--color-panel))`;

  // ---------------------------------------------------------------- signaux
  const cells = () => {
    const m = {};
    let any = false;
    CLASSES.forEach(([key, , id]) => {
      const r = P.rows(id); if (!r) return; any = true;
      r.filter((s) => s.type === 'Risk').forEach((s) => {
        const f = famOf(s);
        m[f] = m[f] || {};
        const c = (m[f][key] = m[f][key] || { hi: [], mid: [] });
        (s.niveau === 'high' ? c.hi : c.mid).push(s.titre);
      });
    });
    return any ? m : null;
  };

  // ---------------------------------------------------------------- thermomètres
  const key = (r) => r.date || r.mois || r.trimestre;
  // date affichée : trimestre « Q3 2026 », mois « Nov 2026 », sinon le jour
  const when = (s) => (/^\d{4}-T[1-4]$/.test(s) ? P.date(s) : s.length === 7 ? P.month(s) : P.date(s.slice(0, 10)));
  const day = (r) => {
    const s = key(r); if (!s) return null;
    const q = /^(\d{4})-T([1-4])$/.exec(s); if (q) return new Date(Date.UTC(+q[1], 3 * +q[2], 0));
    return new Date((s.length === 7 ? s + '-01' : s.slice(0, 10)) + 'T00:00:00Z');
  };
  // écart REITs cotés / VL non cotées, base fin 2021 (comme l'onglet Real estate)
  const rebase = (rows, mois) => { const b = rows.find((r) => r.mois === mois); return b ? (r) => ((r.cote / b.cote) / (r.non_cote / b.non_cote) - 1) * 100 : () => null; };
  // [libellé, jeu, valeur, sens (+1 : plus haut = plus tendu), format, onglet, explication, à sauter si]
  const IND = [
    ['BDC prices versus their NAV', 'decote', (r) => r.decote_mediane, -1, (v) => `${P.s1(v)}%`, 'credit', 'Median listed BDC, price against reported NAV.'],
    ['CCC credit spread', 'spreads', (r) => r.ccc, 1, (v) => `${P.f2(v)}%`, 'credit', 'Extra yield asked from the weakest high-yield borrowers.'],
    ['Credit stress (OFR)', 'px_stress', (r) => r.credit, 1, P.s2, 'credit', 'Credit component of the OFR Financial Stress Index.', () => P.rows('spreads')],
    ['Excess bond premium', 'px_gz', (r) => r.ebp, 1, P.s2, 'credit', 'Corporate bond spread not explained by default risk: a measure of lenders’ appetite.'],
    ['Listed private equity versus NAV', 'pe_decote', (r) => r.mediane, -1, (v) => `${P.s1(v)}%`, 'pe', 'Median London-listed private equity trust, price against NAV.'],
    ['Listed REITs versus non-traded NAVs', 're_indice', null, -1, (v) => `${P.s1(v)}%`, 're', 'Gap since end-2021 between listed REITs and non-traded REIT NAVs.'],
    ['Redemption requests left unmet', 'wc_trimestres', (r) => (r.complet ? r.total_non_servi : null), 1, (v) => P.bn(v), 'wc', 'Evergreen funds tracked, per quarter.'],
    ['Redemptions paid versus new money', 'wc_trimestres', (r) => (r.complet && r.total_sousc > 0 ? (100 * r.total_rachats) / r.total_sousc : null), 1, (v) => `${P.f0(v)}%`, 'wc', 'Above 100%: more money leaves the evergreen funds than comes in.'],
    ['Leverage of the 10 largest hedge funds', 'hf_levier', (r) => r.top10, 1, (v) => `${P.f1(v)}x`, 'hf', 'Gross assets over net assets (Form PF).'],
    ['Hedge fund financing callable within 7 days', 'hf_liquidite', (r) => r.financement_7j, 1, (v) => `${P.f1(v)}%`, 'hf', 'Share of borrowing that lenders can pull within a week (Form PF).'],
    ['Crowded hedge fund trades, 5 sessions', 'hf_desendettement', (r) => r.z5, -1, (v) => `${P.s1(v)} sd`, 'hf', 'Crowded longs minus crowded shorts, in standard deviations: a fall means forced selling.'],
  ];
  // rang centile orienté : part de l'historique plus calme que la valeur (ex aequo comptés pour moitié)
  const rank = (vals, v, dir) => {
    let below = 0, eq = 0;
    vals.forEach((x) => { if (x === v) eq += 1; else if (dir > 0 ? x < v : x > v) below += 1; });
    return (100 * (below + eq / 2)) / vals.length;
  };
  const gauges = () => IND.map(([label, id, get, dir, fmt, tab, plain, skip]) => {
    const rows = P.rows(id); if (!rows || (skip && skip())) return null;
    const f = get || rebase(rows, '2021-12');
    const pts = rows.map((r) => [day(r), f(r), key(r)]).filter(([d, v]) => d && num(v)).map(([d, v, k]) => [d, +v, k]).sort((a, b) => a[0] - b[0]);
    if (pts.length < 8) return null;   // historique trop court pour situer la valeur
    const vals = pts.map(([, v]) => v);
    const [d1, v1, k1] = pts[pts.length - 1];
    const ago = pts.filter(([d]) => d <= new Date(d1.getTime() - 365 * 864e5)).pop();
    return { label, key: tab, plain, fmt, v: v1, d: k1, since: pts[0][0], p: rank(vals, v1, dir), p1: ago ? rank(vals, ago[1], dir) : null };
  }).filter(Boolean);
  const ym = (d) => d.toISOString().slice(0, 7);

  // ---------------------------------------------------------------- dessins
  // phrase en morceaux (libellés dans leurs propres éléments) : chaque nœud texte se traduit seul sur le site public
  dash.draw('ov-lede', (e) => {
    e.replaceChildren();
    const m = cells(); if (!m) { e.textContent = '—'; return; }
    const all = Object.values(m).flatMap((r) => Object.values(r));
    const hi = all.reduce((a, c) => a + c.hi.length, 0), mid = all.reduce((a, c) => a + c.mid.length, 0);
    const wide = FAM.filter((f) => m[f] && f !== 'Other').map((f) => [f, Object.keys(m[f]).length, Object.values(m[f]).filter((c) => c.hi.length).length])
      .sort((a, b) => b[1] - a[1] || b[2] - a[2])[0];
    e.append(`${hi} high and ${mid} moderate risk signals across the tracked markets. `);
    if (wide && wide[1] > 1) {
      e.append(el('b', '', wide[0]), ` is the most widespread risk: flagged in ${wide[1]} of ${CLASSES.length} asset classes, at a high level in ${wide[2]}. `);
    }
    const g = gauges().sort((a, b) => b.p - a.p)[0];
    if (g && g.p >= 75) {
      e.append('Most stretched against its own history: ', el('b', '', g.label), ', ', el('span', '', g.fmt(g.v)), `, percentile rank ${Math.round(g.p)} since ${P.month(ym(g.since))}.`);
    }
  });

  dash.draw('ov-carte', (e) => {
    e.replaceChildren();
    const m = cells(); if (!m) { e.textContent = '—'; return; }
    const cls = CLASSES.filter(([, , id]) => P.rows(id));
    const grid = el('div', `display:grid;grid-template-columns:minmax(9em,1.3fr) repeat(${cls.length},minmax(5.5em,1fr));gap:3px;min-width:${190 + cls.length * 95}px`);
    grid.append(el('div', ''));
    cls.forEach(([key, name]) => { const h = el('div', 'font-size:var(--cds-font-size-caption);color:var(--color-fg-muted);padding:0 4px 6px;align-self:end', name); link(h, key); grid.append(h); });
    FAM.filter((f) => m[f] || f !== 'Other').forEach((f) => {
      grid.append(el('div', 'padding:10px 8px 10px 0;align-self:center;font-weight:var(--cds-font-weight-medium)', f));
      cls.forEach(([key]) => {
        const c = (m[f] || {})[key];
        const lvl = !c ? 0 : c.hi.length ? 2 : 1;
        const n = c ? c.hi.length + c.mid.length : 0;
        const box = el('div', 'min-height:54px;padding:8px 10px;display:flex;flex-direction:column;justify-content:center;border-radius:var(--cds-radius);'
          + (lvl === 2 ? `background:${tint('--color-bad', 88)};color:var(--color-panel)` : lvl === 1 ? `background:${tint('--color-warn', 30)}` : `background:${tint('--color-fg', 4)};color:var(--color-fg-muted)`));
        box.append(el('span', 'font-family:var(--font-anthropic-serif);font-size:20px;line-height:1.1', lvl ? String(n) : '·'));
        box.append(el('span', 'font-size:var(--cds-font-size-caption)', lvl === 2 ? 'High' : lvl === 1 ? 'Moderate' : 'None'));
        if (c) link(box, key);
        grid.append(box);
      });
    });
    const wrap = el('div', 'overflow-x:auto'); wrap.append(grid); e.append(wrap);
  });

  dash.draw('ov-thermo', (e) => {
    e.replaceChildren();
    const list = gauges().sort((a, b) => b.p - a.p);
    if (!list.length) { e.textContent = '—'; return; }
    list.forEach((g) => {
      const row = el('div', 'display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:6px 24px;align-items:center;padding:12px 0;border-bottom:1px solid var(--color-border-line)');
      link(row, g.key);
      const name = el('div', '');
      name.append(el('div', 'font-weight:var(--cds-font-weight-medium)', g.label), el('div', 'font-size:var(--cds-font-size-caption);color:var(--color-fg-muted)', g.plain));
      const hot = g.p >= 90 ? '--color-bad' : g.p >= 75 ? '--color-warn' : '--color-fg';
      const track = el('div', `position:relative;height:12px;margin:0 9px;border-radius:6px;background:linear-gradient(90deg, ${tint('--color-fg', 8)} 0 75%, ${tint('--color-warn', 32)} 75% 90%, ${tint('--color-bad', 40)} 90% 100%)`);
      track.setAttribute('aria-hidden', 'true');
      if (num(g.p1)) track.append(el('div', `position:absolute;top:50%;left:${g.p1}%;width:10px;height:10px;transform:translate(-50%,-50%);border-radius:50%;border:2px solid var(--color-fg-muted);background:var(--color-panel)`));
      track.append(el('div', `position:absolute;top:50%;left:${g.p}%;width:18px;height:18px;transform:translate(-50%,-50%);border-radius:50%;background:var(${hot});border:3px solid var(--color-panel);box-shadow:0 0 0 1px var(${hot})`));
      const val = el('div', 'font-variant-numeric:tabular-nums');
      val.append(el('div', `font-family:var(--font-anthropic-serif);font-size:22px;line-height:1.1;color:${g.p >= 75 ? `var(${hot})` : 'inherit'}`, g.fmt(g.v)));
      val.append(el('div', 'font-size:var(--cds-font-size-caption);color:var(--color-fg-muted)',
        `Percentile rank ${Math.round(g.p)} since ${P.month(ym(g.since))}${num(g.p1) ? ` · ${Math.round(g.p1)} a year earlier` : ''} · as of ${when(g.d)}`));
      row.append(name, track, val);
      e.append(row);
    });
  });
})();
