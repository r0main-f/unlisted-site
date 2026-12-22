// Politique d'investissement du client (onglet Portfolio) : les limites que la banque saisit, appliquées à chaque position
// et au portefeuille. Trois résultats : dans la politique, à examiner (limite proche, donnée absente, point de contrôle),
// hors politique (limite dépassée). Aucune limite par défaut : l'outil n'en propose pas ; l'exemple est affiché comme tel.
// Réutilise les calculs existants : wc_fiches (niveaux, levier), wc_perf (track-record), échelle de liquidité et paye()
// (liquidation.js), besoins de cash et crédit lombard saisis dans les autres cartes. Limites gardées dans le navigateur.
// Expose window.pcmPol : { section, evaluer, methode } ; evaluer() sert aux tests (site/tests/affichage.js).
(() => {
  const P = window.pcm;
  const num = (v) => P.isNum(v);
  const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const KEY = 'pcm-portfolio-policy-v1';
  const PROCHE = 0.9;     // « limite proche » : 90 % d'une limite maximale atteints, ou moins de 10 % au-dessus d'une limite minimale
  const H = 8;            // horizon des besoins de cash, en trimestres (comme liquidation.js)
  const APPEL_STRESS = 4; // engagements non appelés supposés appelés sur quatre trimestres en stress (liquidation.js)
  const DIMS = [['c_rachats', 'Redemptions'], ['c_flux', 'Flows'], ['c_liquidite', 'Liquidity buffer'], ['c_levier', 'Leverage'],
    ['c_valorisation', 'Valuation and income'], ['c_information', 'Disclosure']];
  const LEVEL = { high: 'High', moderate: 'Moderate', low: 'Low' };
  const RANG = { low: 0, moderate: 1, high: 2 };
  const LEV = [['debt / equity', 'bdc'], ['borrowings / net assets', 'fonds'], ['debt / book assets', 'reit']];
  // exemple de saisie, repris du cadre écrit ; jamais appliqué sans un clic
  const EXEMPLE = { poids: 10, lev: { bdc: 100, fonds: 33, reit: 60 }, dims: { c_rachats: 'high' }, trimestres: 12, controles: true, jours: 200,
    classe: 40, gerant: 20, recup: 25, couvre: 8, marge: 30 };
  const VIDE = () => ({ lev: {}, dims: {} });
  const lit = () => { try { const x = JSON.parse(localStorage.getItem(KEY) || 'null'); if (x && typeof x === 'object') return { ...VIDE(), ...x, lev: { ...(x.lev || {}) }, dims: { ...(x.dims || {}) } }; } catch (e) { /* stockage indisponible */ } return VIDE(); };
  const garde = (L) => { try { localStorage.setItem(KEY, JSON.stringify(L)); } catch (e) { /* stockage indisponible : limites gardées pour la session */ } };
  let L = lit();
  const pose = (v) => num(v) && +v >= 0;
  const actives = (l) => ['poids', 'trimestres', 'jours', 'classe', 'gerant', 'recup', 'couvre', 'marge'].some((k) => pose(l[k]))
    || LEV.some(([, k]) => pose(l.lev[k])) || DIMS.some(([k]) => l.dims[k]) || !!l.controles;

  const R = { ok: ['Within policy', 'pcm-good', 2], rev: ['To review', 'pcm-warn', 1], out: ['Outside policy', 'pcm-bad', 0] };
  // limite maximale : au-delà, hors politique ; à 90 % ou plus, à examiner
  const plafond = (v, lim) => (v > lim + 1e-9 ? ['out', ''] : v >= PROCHE * lim - 1e-9 && lim > 0 ? ['rev', 'close to the limit'] : ['ok', '']);
  // limite minimale : en dessous, hors politique ; moins de 10 % au-dessus, à examiner
  const plancher = (v, lim) => (v < lim - 1e-9 ? ['out', ''] : v < lim * (2 - PROCHE) - 1e-9 ? ['rev', 'close to the limit'] : ['ok', '']);
  const absent = () => ['rev', 'data not available'];
  const jours = (s) => { if (!s) return null; const d = new Date((s.length >= 10 ? s.slice(0, 10) : `${s.slice(0, 7)}-28`) + 'T00:00:00Z'); return Number.isNaN(+d) ? null : Math.floor((Date.now() - d) / 86400000); };
  const source = (f) => f.rapport_url || f.depot || null;

  // toutes les règles posées, appliquées : [{ niveau, regle, qui, valeur, limite, res, pourquoi, lien, lienTexte }]
  // ctx : { str (échelle en stress, liquidation.js), D }
  const evaluer = (rows, tot, ctx, l = L) => {
    const out = [];
    const add = (niveau, regle, qui, valeur, limite, [res, pourquoi], lien) => out.push({ niveau, regle, qui, valeur, limite, res, pourquoi, lien });
    const perf = new Map([...(P.rows('wc_perf') || []).map((p) => [String(p.cik), p]), ...(window.pcmOwn ? window.pcmOwn.perf() : [])]);
    rows.forEach((r) => {
      const f = r.f, w = 100 * r.montant / tot, src = source(f);
      if (pose(l.poids)) add('pos', 'Weight of one fund', f.vehicule, `${P.f1(w)}%`, `at most ${P.f0(l.poids)}%`, plafond(w, +l.poids));
      const lk = (LEV.find(([d]) => d === f.levier_def) || [])[1];
      if (lk ? pose(l.lev[lk]) : LEV.some(([, k]) => pose(l.lev[k]))) {
        if (!lk || !num(f.levier_pct)) add('pos', 'Leverage of the fund', f.vehicule, 'not available', '—', absent());
        else add('pos', 'Leverage of the fund', f.vehicule, `${P.f0(f.levier_pct)}%, ${f.levier_def}`, `at most ${P.f0(l.lev[lk])}%`, plafond(+f.levier_pct, +l.lev[lk]), src);
      }
      DIMS.forEach(([k, lab]) => {
        const s = l.dims[k]; if (!s) return;
        const lim = s === 'moderate' ? 'Low only' : 'Low or Moderate';
        if (!f[k]) { add('pos', `Framework: ${lab}`, f.vehicule, 'not available', lim, absent()); return; }
        add('pos', `Framework: ${lab}`, f.vehicule, LEVEL[f[k]], lim, RANG[f[k]] >= RANG[s] ? ['out', ''] : ['ok', ''], src);
      });
      if (pose(l.trimestres)) {
        const p = perf.get(String(f.cik)), n = p && num(p.trimestres) ? +p.trimestres : null;
        if (!n) add('pos', 'Track record', f.vehicule, 'no return series', `at least ${P.f0(l.trimestres)} quarters`, absent());
        else add('pos', 'Track record', f.vehicule, `${P.f0(n)} quarters`, `at least ${P.f0(l.trimestres)} quarters`, n < +l.trimestres ? ['out', ''] : ['ok', '']);
      }
      if (pose(l.jours)) {
        const j = jours(f.date);
        if (j == null) add('pos', 'Age of the latest data', f.vehicule, 'not available', `at most ${P.f0(l.jours)} days`, absent());
        else add('pos', 'Age of the latest data', f.vehicule, `${P.f0(j)} days`, `at most ${P.f0(l.jours)} days`, plafond(j, +l.jours), src);
      }
    });
    const groupe = (cle) => { const m = new Map(); rows.forEach((r) => { const k = cle(r); m.set(k, (m.get(k) || 0) + r.montant); }); return [...m.entries()].sort((a, b) => b[1] - a[1]); };
    if (pose(l.classe)) groupe((r) => r.f.classe || 'Other').forEach(([k, v]) => add('pf', 'Weight of one asset class', k, `${P.f1(100 * v / tot)}%`, `at most ${P.f0(l.classe)}%`, plafond(100 * v / tot, +l.classe)));
    if (pose(l.gerant)) groupe((r) => r.f.gerant || r.f.vehicule).forEach(([k, v]) => add('pf', 'Weight of one manager', k, `${P.f1(100 * v / tot)}%`, `at most ${P.f0(l.gerant)}%`, plafond(100 * v / tot, +l.gerant)));
    if (pose(l.recup)) {
      const v = ctx.str && ctx.str.pts ? ctx.str.pts[3] : null;
      if (!num(v)) add('pf', 'Back within four quarters, stress', 'Portfolio', 'not available', `at least ${P.f0(l.recup)}%`, absent());
      else add('pf', 'Back within four quarters, stress', 'Portfolio', `${P.f0(v)}%`, `at least ${P.f0(l.recup)}%`, plancher(v, +l.recup));
    }
    if (pose(l.couvre)) {
      const n = Math.min(H, Math.max(1, Math.round(+l.couvre))), c = couverture(rows, ctx.D);
      const lim = `${P.f0(n)} quarters`;
      if (c == null) add('pf', 'Cash needs covered, stress', 'Portfolio', 'no need entered', lim, absent());
      else add('pf', 'Cash needs covered, stress', 'Portfolio', c >= H ? `all ${H} quarters` : `${P.f0(c)} quarters`, lim, c < n ? ['out', ''] : ['ok', '']);
    }
    if (pose(l.marge)) {
      const pr = pret();
      if (!(pr.m > 0)) add('pf', 'Room before a margin call', 'Portfolio', 'no loan entered', `fall of at least ${P.f0(l.marge)}%`, ['ok', '']);
      else if (pr.m >= tot) add('pf', 'Room before a margin call', 'Portfolio', 'loan above the portfolio', `fall of at least ${P.f0(l.marge)}%`, ['out', '']);
      else { const s = 100 * (1 - pr.m / (tot * pr.ltv / 100)); add('pf', 'Room before a margin call', 'Portfolio', s > 0 ? `fall of ${P.f1(s)}%` : 'already reached', `fall of at least ${P.f0(l.marge)}%`, s > 0 ? plancher(s, +l.marge) : ['out', '']); }
    }
    return out;
  };

  // crédit lombard et besoins de cash : saisis dans les cartes Levier (performance.js) et Besoins de cash (liquidation.js)
  const pret = () => { try { const x = JSON.parse(localStorage.getItem('pcm-portfolio-loan') || 'null'); if (x && num(x.m)) return { m: +x.m, ltv: num(x.ltv) ? +x.ltv : 60 }; } catch (e) { /* stockage indisponible */ } return { m: 0, ltv: 60 }; };
  // nombre de trimestres consécutifs, depuis le prochain, où le cash récupérable en stress couvre les besoins cumulés ; null sans besoin
  const couverture = (rows, D) => {
    let B = { cash: 0, l: [] };
    try { const x = JSON.parse(localStorage.getItem('pcm-portfolio-needs') || 'null'); if (x && Array.isArray(x.l)) B = x; } catch (e) { /* stockage indisponible */ }
    const na = rows.reduce((a, r) => a + (r.f.non_appele || 0), 0);
    if (!B.l.length && !na) return null;
    const Q = window.pcmLiq.trimestres(H);
    const X = rows.map((r) => ({ m: r.montant, p: window.pcmLiq.paye(r.f, 'str', D, r.montant, H) }));
    for (let i = 0; i < H; i += 1) {
      const besoin = B.l.filter((x) => x.q <= Q[i]).reduce((a, x) => a + x.m, 0) + na * Math.min(1, (i + 1) / APPEL_STRESS);
      const dispo = (+B.cash || 0) + X.reduce((a, x) => a + (x.p ? x.m * x.p[i] : 0), 0);
      if (dispo < besoin - 1e-9) return i;
    }
    return H;
  };

  // ------------------------------------------------------------------ carte
  const section = (rows, tot, ctx) => {
    const c = mk('div', 'pcm-card'); c.style.marginTop = 'var(--cds-gap-md)';
    c.append(mk('h3', '', 'Investment policy'));
    c.append(mk('p', 'pcm-sub', 'Your own limits, applied to each holding and to the portfolio, with the figure behind each result. The limits are yours: this page does not set or suggest any, and a result is not a recommendation to buy or sell.'));
    c.append(editeur(ctx));
    if (!actives(L)) { c.append(mk('p', 'pcm-note', 'No limit entered yet: enter the limits of your policy above, or load the example limits to see how it works.')); return c; }
    const E = evaluer(rows, tot, ctx);
    const n = (res, niv) => E.filter((x) => x.res === res && (!niv || x.niveau === niv)).length;
    const qui = (res) => new Set(E.filter((x) => x.niveau === 'pos' && x.res === res).map((x) => x.qui)).size;
    const tiles = mk('div', 'pcm-tiles'); tiles.style.margin = 'var(--cds-gap-sm) 0 var(--cds-gap-md)';
    const tile = (label, value, delta, flag) => { const t = mk('div', 'pcm-card'); t.append(mk('div', 'pcm-tile-label', label)); const v = mk('div', 'pcm-tile-value', value); if (flag) v.classList.add(flag); t.append(v); if (delta) t.append(mk('div', 'pcm-tile-delta', delta)); return t; };
    tiles.append(
      tile('Holdings outside policy', P.f0(qui('out')), `of ${rows.length} holdings`, qui('out') ? 'pcm-bad' : null),
      tile('Holdings to review', P.f0(qui('rev')), `of ${rows.length} holdings`, qui('rev') ? 'pcm-warn' : null),
      tile('Portfolio rules outside policy', P.f0(n('out', 'pf')), `of ${E.filter((x) => x.niveau === 'pf').length} portfolio checks`, n('out', 'pf') ? 'pcm-bad' : null));
    c.append(tiles);
    const table = (L2) => {
      const w = mk('div', 'pcm-tablewrap'), t = mk('table', 'pcm-table'), hr = t.createTHead().insertRow(), tb = t.createTBody(); w.append(t);
      [['Result', 1], ['Rule', 1], ['Holding or group', 1], ['Value', 1], ['Limit', 1], ['', 1]].forEach(([x, l]) => hr.append(mk('th', l ? 'pcm-l' : '', x)));
      L2.forEach((x) => {
        const tr = tb.insertRow(), cell = (v) => { const td = tr.insertCell(); td.className = 'pcm-l'; if (v instanceof Node) td.append(v); else td.textContent = v; return td; };
        const [lab, cl] = R[x.res], pill = mk('span', `pcm-pill ${cl}`, lab), a = mk('div', ''); a.append(pill); if (x.pourquoi) a.append(mk('div', 'pcm-sub', x.pourquoi));
        cell(a); cell(x.regle); cell(x.qui);
        const v = cell(x.valeur); if (x.valeur.length > 40) v.style.cssText = 'white-space:normal;min-width:240px;max-width:420px';   // faits des points de contrôle : texte long, replié
        cell(x.limite);
        if (x.lien) { const l = mk('a', '', 'Filing'); l.href = x.lien; l.target = '_blank'; l.rel = 'noopener noreferrer'; cell(l); } else cell('');
      });
      return w;
    };
    const tri = (a, b) => R[a.res][2] - R[b.res][2] || (a.niveau === b.niveau ? 0 : a.niveau === 'pf' ? -1 : 1);
    const pb = E.filter((x) => x.res !== 'ok').sort(tri), ok = E.filter((x) => x.res === 'ok');
    if (pb.length) c.append(table(pb)); else c.append(mk('p', 'pcm-note', 'Every holding and the portfolio are within the limits entered.'));
    if (ok.length) { const d = mk('details', ''); d.append(mk('summary', 'pcm-sub', `Checks within policy: ${ok.length}`), table(ok)); c.append(d); }
    const notes = [];
    if (pose(L.recup) || pose(L.couvre)) notes.push(`Stress pace: requests at ${ctx.D}% of shares in every vehicle, as chosen above; positions whose pace is unknown count as not paid back.`);
    if (pose(L.couvre)) notes.push('Cash needs and the investor’s loan come from the cards further down this page.');
    notes.forEach((t) => c.append(mk('p', 'pcm-note', t)));
    return c;
  };

  // ------------------------------------------------------------------ saisie des limites
  const editeur = (ctx) => {
    const box = mk('details', ''); box.append(mk('summary', 'pcm-sub', 'Set the limits'));
    if (!actives(L)) box.open = true;
    const lbl = (t, ctl) => { const l = mk('label', 'pcm-sub'); l.style.cssText = 'display:flex;flex-direction:column;gap:4px'; l.append(t, ctl); return l; };
    const ligne = (...xs) => { const b = mk('div', ''); b.style.cssText = 'display:flex;flex-wrap:wrap;gap:var(--cds-gap-sm);align-items:end;margin:var(--cds-gap-sm) 0'; b.append(...xs); return b; };
    const bt = (t, fn) => { const x = mk('button', 'dash-select', t); x.type = 'button'; x.style.cssText = 'cursor:pointer;background-image:none'; x.addEventListener('click', fn); return x; };
    const maj = () => { garde(L); ctx.render(); };
    const champ = (get, set, ph) => {
      const i = mk('input', 'dash-select'); i.type = 'number'; i.min = '0'; i.step = 'any'; i.placeholder = ph; i.style.cssText = 'width:120px;background-image:none';
      const v = get(); i.value = pose(v) ? String(v) : '';
      i.addEventListener('change', () => { const x = i.value.trim(); set(x === '' || !(+x >= 0) ? null : +x); maj(); });
      return i;
    };
    const choix = (opts, v, fn) => { const s = mk('select', 'dash-select'); opts.forEach(([k, t]) => { const o = mk('option', '', t); o.value = k; s.append(o); }); s.value = v; s.addEventListener('change', () => { fn(s.value); maj(); }); return s; };
    const F = (k) => champ(() => L[k], (v) => { L[k] = v; }, 'not checked');
    box.append(mk('div', 'pcm-tile-label', 'Each holding'));
    box.append(ligne(lbl('Largest weight of one fund, %', F('poids')), lbl('Shortest track record, quarters', F('trimestres')), lbl('Oldest data, days', F('jours'))));
    box.append(ligne(...LEV.map(([d, k]) => lbl(`Largest leverage, ${d}, %`, champ(() => L.lev[k], (v) => { L.lev[k] = v; }, 'not checked')))));
    box.append(ligne(...DIMS.map(([k, lab]) => lbl(`Framework: ${lab}`, choix([['', 'Not checked'], ['high', 'High not accepted'], ['moderate', 'Moderate or High not accepted']], L.dims[k] || '', (v) => { if (v) L.dims[k] = v; else delete L.dims[k]; })))));
    box.append(mk('div', 'pcm-tile-label', 'Portfolio'));
    box.append(ligne(lbl('Largest weight of one asset class, %', F('classe')), lbl('Largest weight of one manager, %', F('gerant')),
      lbl('Smallest share back within four quarters at the stress pace, %', F('recup'))));
    box.append(ligne(lbl(`Cash needs covered at the stress pace for, quarters (1 to ${H})`, F('couvre')), lbl('Smallest fall that triggers a margin call on the investor’s loan, %', F('marge'))));
    const ex = bt('Load the example limits', () => { L = { ...JSON.parse(JSON.stringify(EXEMPLE)) }; maj(); }); ex.dataset.pol = 'exemple';   // repère pour site/tests/mise_en_page.js
    box.append(ligne(ex, bt('Clear the limits', () => { L = VIDE(); maj(); })));
    box.append(mk('p', 'pcm-note', 'Empty fields are not checked. The example limits only show how the page works: they are not a suggested policy.'));
    return box;
  };

  const methode = (p) => {
    p('Investment policy: each limit you enter is checked against the latest filings and the calculations on this page. Outside policy: the limit is passed. To review: within 10% of a limit, the figure is not available, or a control point is open. A fund’s leverage is checked against the limit for its own structure. Limits stay in this browser.');
  };
  window.pcmPol = { section, evaluer, methode, EXEMPLE };
})();
