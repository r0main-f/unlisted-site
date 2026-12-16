// Synthèse : premier onglet, quelques indicateurs simples sur les marchés et les risques, avant le détail des onglets.
// Aucun nouveau seuil : le niveau de risque reprend les signaux déjà émis (high / medium) ; les couleurs, les seuils calibrés existants (P.T, z ≤ −2) ou des faits (plus de sorties que d'entrées).
// Chaque tuile n'apparaît que si sa donnée existe : la variante publique, qui reçoit moins de jeux, en montre moins.
(() => {
  const P = window.pcm;
  const num = (v) => P.isNum(v);
  const first = (id) => { const r = P.rows(id); return r && r.length ? r[0] : null; };
  const CLASSES = [
    ['credit', 'Private credit', 'signaux'],
    ['hf', 'Hedge funds', 'hf_signaux'],
    ['pe', 'Private equity', 'pe_signaux'],
    ['re', 'Real estate', 're_signaux'],
  ];
  const risks = (id) => (P.rows(id) || []).filter((s) => s.type === 'Risk');
  const goto = (key) => { const t = document.getElementById(`tab-${key}`); if (t) { t.click(); document.getElementById('entete').scrollIntoView(); } };

  // tuile : [libellé, valeur, classe de la valeur, ligne de détail, explication, onglet]
  const tiles = (el, list) => {
    el.replaceChildren();
    list.filter(Boolean).forEach(([label, value, cls, delta, plain, key]) => {
      const c = document.createElement('div'); c.className = 'pcm-card';
      const l = document.createElement('div'); l.className = 'pcm-tile-label'; l.textContent = label;
      const v = document.createElement('div'); v.className = 'pcm-tile-value';
      const s = document.createElement('span'); s.textContent = value; if (cls) s.className = cls; v.append(s);
      c.append(l, v);
      if (delta) { const d = document.createElement('div'); d.className = 'pcm-tile-delta'; d.textContent = delta; c.append(d); }
      if (plain) { const p = document.createElement('div'); p.className = 'pcm-tile-delta'; p.style.color = 'var(--cds-text-secondary)'; p.textContent = plain; c.append(p); }
      if (key) {
        c.style.cursor = 'pointer'; c.tabIndex = 0; c.setAttribute('role', 'link');
        c.addEventListener('click', () => goto(key));
        c.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') goto(key); });
      }
      el.append(c);
    });
  };
  // couleur selon le signe du chiffre affiché (arrondi à 0,1) : « −0.0 » reste neutre
  const worse = (v, badIfNeg = true) => { const r = num(v) ? Math.round(+v * 10) : 0; return r ? ((r < 0) === badIfNeg ? 'pcm-bad' : 'pcm-good') : ''; };

  dash.draw('ov-lede', (el) => {
    const parts = CLASSES.map(([, name, id]) => [name, risks(id).filter((s) => s.niveau === 'high').length]);
    const total = parts.reduce((a, [, n]) => a + n, 0);
    if (!CLASSES.some(([, , id]) => P.rows(id))) { el.textContent = '—'; return; }
    el.textContent = `${total} high risk${total === 1 ? '' : 's'} across the tracked markets today: `
      + `${parts.map(([n, c]) => `${n.toLowerCase()} ${c}`).join(', ')}. `
      + 'Each card opens the tab with the details by strategy and vehicle. Signals are observations to check, not forecasts or recommendations.';
  });

  dash.draw('ov-risques', (el) => {
    tiles(el, CLASSES.map(([key, name, id]) => {
      const r = risks(id); if (!P.rows(id)) return null;
      const hi = r.filter((s) => s.niveau === 'high'), mid = r.filter((s) => s.niveau === 'medium');
      const [word, cls] = hi.length ? ['High risk', 'pcm-bad'] : (mid.length ? ['Moderate risk', 'pcm-warn'] : ['No risk signal', 'pcm-good']);
      const top = (hi[0] || mid[0] || {}).titre;
      return [name, `${word} · ${hi.length + mid.length}`, cls, `${hi.length} high, ${mid.length} moderate`, top || 'No rule triggered.', key];
    }));
  });

  dash.draw('ov-marches', (el) => {
    const k = first('kpi'), px = first('px_chiffres'), pe = first('pe_chiffres'), re = first('re_chiffres'), hf = first('hf_chiffres');
    const med = (xs) => { const v = xs.filter(num).map(Number).sort((a, b) => a - b); return v.length ? (v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2) : null; };
    const list = [];
    if (k && num(k.decote_mediane)) {
      list.push(['Listed BDCs versus their NAV', `${P.f0(k.decote_mediane)}%`, k.decote_mediane <= P.T.decote ? 'pcm-bad' : '',
        num(k.decote_3m) ? `${P.s1(k.decote_3m)} pts over 3 months` : '', 'Below 0: the market pays less than the loans are reported at.', 'credit']);
    } else if (px && num(px.dec_rachat_med)) {
      list.push(['Listed BDC buybacks versus NAV (public proxy)', `${P.f0(px.dec_rachat_med)}%`, '', `quarter to ${P.date(px.dec_trimestre)}, ${px.dec_n_rachat} BDCs`,
        'Price at which BDCs bought back their own shares: below 0 means below the reported value.', 'credit']);
    }
    if (k && num(k.ccc)) {
      list.push(['Credit spreads, CCC and below', `${P.f1(k.ccc)}%`, worse(k.ccc_3m, false),
        num(k.ccc_3m) ? `${P.s1(k.ccc_3m)} pts over 3 months` : '', 'Extra yield asked from the weakest borrowers: a rise means lenders are more worried.', 'credit']);
    } else if (px && num(px.fsi_credit)) {
      list.push(['Credit stress (OFR)', P.f2(px.fsi_credit), px.fsi_credit > 0 ? 'pcm-warn' : '',
        num(px.fsi_credit_3m) ? `${P.s2(px.fsi_credit_3m)} over 3 months` : '', 'Above 0: more credit stress than on average since 2000.', 'credit']);
    }
    if (pe && num(pe.decote_med)) {
      list.push(['Listed private equity versus its NAV', `${P.f0(pe.decote_med)}%`, '',
        num(pe.decote_3m) ? `${P.s1(pe.decote_3m)} pts over 3 months` : '', 'Below 0: the market values the holdings below the managers’ marks.', 'pe']);
    }
    if (re && num(re.ecart)) {
      list.push(['Listed REITs versus non-traded NAVs', `${P.s0(re.ecart)}%`, '',
        `since end-2021, as of ${P.month(re.ecart_mois)}`, 'Below 0: listed property is priced below what the non-traded funds report.', 're']);
    }
    tiles(el, list);
  });

  dash.draw('ov-liquidite', (el) => {
    const w = first('wc_chiffres'), hf = first('hf_chiffres');
    const list = [];
    if (w && num(w.total_non_servi)) {
      list.push(['Redemption requests left unmet', P.bn(w.total_non_servi), w.total_non_servi > 0 ? 'pcm-warn' : '', `${P.date(w.trimestre)}, evergreen funds`,
        'Money investors asked back and did not get this quarter.', 'wc']);
    }
    if (w && num(w.rationnes)) {
      list.push(['Funds rationing exits', P.f0(w.rationnes), w.rationnes > 0 ? 'pcm-warn' : '',
        [num(w.credit_rationnes) && `credit ${w.credit_rationnes}`, num(w.pe_rationnes) && `PE ${w.pe_rationnes}`, num(w.re_rationnes) && `real estate ${w.re_rationnes}`].filter(Boolean).join(', '),
        'Funds paying only part of the redemptions requested.', 'wc']);
    }
    if (w && num(w.couverture)) {
      list.push(['Redemptions paid, as a share of new money', `${P.f0(w.couverture)}%`, w.couverture > 100 ? 'pcm-warn' : '',
        num(w.couverture_1a) ? `${P.f0(w.couverture_1a)}% a year earlier` : '', 'Above 100%: more money leaves than comes in.', 'wc']);
    }
    if (hf && num(hf.ls_r5)) {
      list.push(['Crowded hedge fund trades, 5 sessions', `${P.s1(hf.ls_r5)}%`, num(hf.ls_z5) && hf.ls_z5 <= -2 ? 'pcm-bad' : '',
        num(hf.ls_z5) ? `${P.s1(hf.ls_z5)} standard deviations` : '', 'A sharp fall signals hedge funds cutting positions together.', 'hf']);
    }
    if (hf && num(hf.gates)) {
      list.push(['Hedge funds applying a gate', `${P.f1(hf.gates)}%`, '', hf.formpf_date ? `Form PF, as of ${P.date(hf.formpf_date)}` : 'Form PF',
        'Share of funds limiting withdrawals.', 'hf']);
    }
    tiles(el, list);
  });
})();
