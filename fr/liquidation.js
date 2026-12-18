// Analyse de liquidation de l'onglet Portfolio : délai pour récupérer 25, 50 et 90 % de chaque position, ce qui reste
// entre-temps, décote équivalente à l'attente, et besoins de cash comparés au cash récupérable.
// Données SEC (wc_fiches, wc_fiches_hist) et conditions saisies pour les fonds importés. Saisies gardées dans le navigateur.
// Expose window.pcmLiq : { paye, section, trimestres, methode } ; paye() est aussi la base de l'échelle de liquidité (portefeuille.js).
(() => {
  const P = window.pcm;
  const num = (v) => P.isNum(v);
  const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const card = (title, sub) => { const c = mk('div', 'pcm-card'); c.style.marginTop = 'var(--cds-gap-md)'; c.append(mk('h3', '', title)); if (sub) c.append(mk('p', 'pcm-sub', sub)); return c; };
  const MAX = 40;            // horizon de calcul : dix ans
  const PLAFOND = 5;         // plafond usuel de rachat, % des parts par trimestre
  const APPEL = { cur: 12, low: 12, str: 4 };   // trimestres sur lesquels le non-appelé est supposé appelé
  const fin = (k) => new Date(Date.UTC(+k.slice(0, 4), +k.slice(6) * 3, 0));
  // le premier trimestre de paiement est le prochain trimestre civil complet
  const trimestres = (n) => {
    const d = new Date(); let y = d.getUTCFullYear(), q = Math.floor(d.getUTCMonth() / 3) + 1;
    return Array.from({ length: n }, () => { q += 1; if (q > 4) { q = 1; y += 1; } return `${y}-T${q}`; });
  };

  let memo = null;
  const basse = (f) => {     // part servie la plus basse des quatre dernières fenêtres publiées, en comptant la dernière
    const H = P.rows('wc_fiches_hist') || [];
    if (!memo || memo.H !== H) { const m = new Map(); H.forEach((h) => { if (num(h.servi_pct)) { const k = String(h.cik); if (!m.has(k)) m.set(k, []); m.get(k).push([h.trimestre, +h.servi_pct]); } }); m.forEach((v) => v.sort((a, b) => (a[0] < b[0] ? -1 : 1))); memo = { H, m }; }
    const v = (memo.m.get(String(f.cik)) || []).slice(-4).map((x) => x[1]);
    return v.length ? Math.min(...v) / 100 : null;
  };
  // part servie par trimestre d'un véhicule SEC si le porteur demande tout ce qui lui reste ; null : non publiée
  // montant (M$) : la demande du porteur s'ajoute à celles des autres et dilue la part servie
  const part = (f, mode, D, montant) => {
    if (f.statut_liquidite === 'Listed') return 1;
    if (f.statut_liquidite === 'Suspended') return 0;
    let s = num(f.servi_pct) ? f.servi_pct / 100 : (f.statut_liquidite === 'Paying in full' ? 1 : null);
    if (s == null) return null;
    let dem = num(f.demande_pct) ? +f.demande_pct : null;
    if (mode === 'low') { const b = basse(f); if (b != null && b < s) { s = b; dem = null; } }
    if (mode === 'str' && PLAFOND / D < s) { s = PLAFOND / D; dem = D; }
    const moi = montant > 0 && f.taille_md > 0 ? montant / (10 * f.taille_md) : 0;   // position en % de l'actif net
    if (!moi) return s;
    if (s >= 1) { const cap = Math.max(PLAFOND, dem || 0), tot = (dem || 0) + moi; return Math.min(1, cap / tot); }
    const autres = dem || PLAFOND / s;     // demandes non publiées : celles qu'implique une offre de 5 %
    return s * autres / (autres + moi);
  };
  // part cumulée remboursée à la fin de chacun des n prochains trimestres ; null : inconnue
  const paye = (f, mode, D, montant, n) => {
    if (!f.importe) { const s = part(f, mode, D, montant); return s == null ? null : Array.from({ length: n }, (_, i) => 1 - (1 - s) ** (i + 1)); }
    const c = f.conditions || {}, Q = trimestres(n), now = Date.now();
    if (c.freq === '') return null;
    if (c.freq === '0') {     // fonds fermé : distributions étalées jusqu'à la fin attendue ; aucune en stress
      if (!c.fin) return null;
      const N = Q.length ? (+c.fin - +Q[0].slice(0, 4)) * 4 + 4 - +Q[0].slice(6) + 1 : 0;
      return Q.map((_, i) => (mode === 'str' || N <= 0 ? 0 : Math.min(1, (i + 1) / N)));
    }
    let dates = 0;
    return Q.map((k, i) => {
      const ouvert = i >= c.bloque && +k.slice(6) % +c.freq === 0 && fin(k).getTime() - now >= c.preavis * 86400000;
      if (ouvert) dates += 1;
      return Math.min(1, dates * (c.gate > 0 ? c.gate / 100 : 1));
    });
  };

  const KB = 'pcm-portfolio-needs';
  let B = (() => { try { const x = JSON.parse(localStorage.getItem(KB) || 'null'); if (x && Array.isArray(x.l)) return x; } catch (e) { /* stockage indisponible */ } return { cash: 0, l: [] }; })();
  const garde = () => { try { localStorage.setItem(KB, JSON.stringify(B)); } catch (e) { /* stockage indisponible */ } };
  let mode = 'cur', cout = 5;

  const atteint = (p, x) => { if (!p) return null; const i = p.findIndex((v) => v >= x - 0.001); return i < 0 ? -1 : i; };
  // décote à laquelle vendre tout de suite revient au même qu'attendre, pour un coût d'attente annuel c
  const decote = (p, c, Q) => {
    if (!p) return null; const now = Date.now(); let va = 0;
    p.forEach((v, i) => { va += (v - (i ? p[i - 1] : 0)) / (1 + c / 100) ** ((fin(Q[i]).getTime() - now) / 31557600000); });
    return p[p.length - 1] < 0.9 ? null : 100 * (1 - va / p[p.length - 1]);
  };

  // ctx : { D, render }
  const section = (rows, tot, ctx) => {
    const out = mk('div', ''), Q = trimestres(MAX);
    const lbl = (t, ctl) => { const l = mk('label', 'pcm-sub'); l.style.cssText = 'display:flex;flex-direction:column;gap:4px'; l.append(t, ctl); return l; };
    const barre = (...xs) => { const b = mk('div'); b.style.cssText = 'display:flex;flex-wrap:wrap;gap:var(--cds-gap-sm);align-items:end;margin:var(--cds-gap-sm) 0'; b.append(...xs); return b; };
    const choix = (opts, v, fn) => { const s = mk('select', 'dash-select'); opts.forEach(([k, t]) => { const o = mk('option', '', t); o.value = k; s.append(o); }); s.value = v; s.addEventListener('change', () => fn(s.value)); return s; };
    const saisie = (v, ph, w = 130) => { const i = mk('input', 'dash-select'); i.type = 'number'; i.min = '0'; i.step = 'any'; i.value = v || ''; i.placeholder = ph; i.style.cssText = `width:${w}px;background-image:none`; return i; };
    const bt = (t, fn) => { const x = mk('button', 'dash-select', t); x.type = 'button'; x.style.cssText = 'cursor:pointer;background-image:none'; x.addEventListener('click', fn); return x; };
    const table = (heads) => {
      const w = mk('div', 'pcm-tablewrap'), t = mk('table', 'pcm-table'), hr = t.createTHead().insertRow(), tb = t.createTBody(); w.append(t);
      heads.forEach(([x, l, tip]) => { const th = mk('th', l ? 'pcm-l' : '', x); if (tip) th.title = tip; hr.append(th); });
      const row = (cs, where) => { const tr = (where || tb).insertRow(); cs.forEach((v, i) => { const td = tr.insertCell(); if (heads[i][1]) td.className = 'pcm-l'; const [x, c] = Array.isArray(v) ? v : [v]; if (x instanceof Node) td.append(x); else td.textContent = x ?? ''; if (c) td.classList.add(c); }); };
      return { w, row, foot: (cs) => row(cs, t.tFoot || t.createTFoot()) };
    };
    const LIB = { cur: 'Current pace', low: 'Lowest of the last four rounds', str: 'Stress' };
    const courbes = (m) => rows.map((r) => ({ r, p: paye(r.f, m, ctx.D, r.montant, MAX) }));
    const somme = (X) => Q.map((_, i) => X.reduce((a, x) => a + (x.p ? x.r.montant * x.p[i] : 0), 0));

    // 1. délais
    const X = courbes(mode), S = somme(X);
    const c1 = card('Time to exit', 'Every position is tendered in full each quarter until nothing is left. Dates are ends of quarters, starting with the next full quarter.');
    const ic = saisie(cout, '%', 110); ic.value = cout; ic.addEventListener('change', () => { cout = Math.min(50, Math.max(0, +ic.value || 0)); ctx.render(); });
    c1.append(barre(lbl('Pace', choix(Object.entries(LIB), mode, (v) => { mode = v; ctx.render(); })), lbl('Cost of waiting, % a year', ic)));
    const inconnu = X.filter((x) => !x.p).reduce((a, x) => a + x.r.montant, 0);
    // à l'échelle du portefeuille, un seuil hors d'atteinte à cause des rythmes inconnus est inconnu, pas lointain
    const quand = (p, x, trou = 0) => { const i = atteint(p, x); return i == null || (trou > 0.001 && 1 - trou < x + 0.001) ? mk('span', 'pcm-sub', 'unknown') : i < 0 ? [p[MAX - 1] > 0 ? 'over 10 years' : 'no payment', 'pcm-bad'] : [P.date(Q[i]), i >= 7 ? 'pcm-warn' : null]; };
    const t = table([['Fund', 1], ['$m'], ['Paid next quarter, %'], ['25% back'], ['50% back'], ['90% back'], ['Left after four quarters, $m'], ['Break-even discount, %', 0, 'Discount at which selling today is worth the same as waiting'], ['5% offers covered by liquid assets', 0, 'Cash and liquid assets of the fund, divided by one quarterly offer of 5% of net assets']]);
    [...X].sort((a, b) => (a.p ? a.p[3] : -1) - (b.p ? b.p[3] : -1) || b.r.montant - a.r.montant).forEach(({ r, p }) => {
      const d = decote(p, cout, Q), l = num(r.f.liquide_pct) ? Math.max(0, r.f.liquide_pct) / PLAFOND : null;
      t.row([r.f.vehicule, P.f1(r.montant), p ? P.f0(100 * p[0]) : '—', quand(p, 0.25), quand(p, 0.5), quand(p, 0.9), p ? P.f1(r.montant * (1 - p[3])) : P.f1(r.montant), num(d) ? P.f1(d) : '—', num(l) ? [P.f1(l), l < 1 ? 'pcm-bad' : null] : '—']);
    });
    const pf = S.map((v) => v / tot), reste = tot - S[3];
    t.foot(['Portfolio', P.f1(tot), P.f0(100 * pf[0]), ...[0.25, 0.5, 0.9].map((x) => quand(pf, x, inconnu / tot + 1e-6)), P.f1(reste), '', '']);
    c1.append(t.w);
    if (inconnu > 0.005 * tot) c1.append(mk('p', 'pcm-note', `${P.f0(100 * inconnu / tot)}% of the portfolio has no known pace: counted as not paid back.`));
    if (reste > 0.005 * tot) {
      const rest = X.map((x) => [x.r.f.vehicule, x.r.montant * (1 - (x.p ? x.p[3] : 0)), x.r.montant]).sort((a, b) => b[1] - a[1]), [nom, v, v0] = rest[0];
      const pp = mk('p', 'pcm-sub'); const s = mk('span', '', nom); s.setAttribute('translate', 'no');
      pp.append(mk('span', '', `After four quarters ${P.f0(100 * reste / tot)}% of the portfolio is still invested. Largest remaining position:`), ' ', s, ' ', mk('span', '', `(${P.f0(100 * v / reste)}% of what is left, against ${P.f0(100 * v0 / tot)}% today).`));
      c1.append(pp);
    }
    c1.append(mk('p', 'pcm-note', 'Break-even discount: what waiting costs, given the yearly cost above, meaning what the money could earn elsewhere minus what the fund earns. It leaves out any fall in NAV while waiting.'));
    if (mode === 'str') c1.append(mk('p', 'pcm-note', `Stress: requests at ${ctx.D}% of shares in every vehicle, 5% paid each quarter. Imported funds keep their contract terms; closed-end funds pay nothing.`));
    out.append(c1);

    // 2. besoins de cash
    const c2 = card('Cash needed against cash recoverable', 'Enter what you must pay and when: capital calls, spending, loan repayments.');
    const H = 8, Q8 = Q.slice(0, H);
    const ca = saisie(B.cash, '$m'); ca.addEventListener('change', () => { B.cash = Math.max(0, +ca.value || 0); garde(); ctx.render(); });
    let q0 = Q8[0]; const im = saisie('', '$m');
    c2.append(barre(lbl('Cash held outside these funds, $m', ca), lbl('Due by the end of', choix(Q8.map((k) => [k, P.date(k)]), q0, (v) => { q0 = v; })), lbl('Amount, $m', im),
      bt('Add', () => { const v = +im.value; if (!(v > 0)) return; B.l.push({ q: q0, m: v }); B.l.sort((a, b) => (a.q < b.q ? -1 : 1)); garde(); ctx.render(); })));
    const na = rows.reduce((a, r) => a + (r.f.non_appele || 0), 0);
    if (B.l.length) {
      const d = mk('div', ''); d.style.cssText = 'display:flex;flex-wrap:wrap;gap:var(--cds-gap-sm);margin-bottom:var(--cds-gap-sm)';
      B.l.forEach((x) => { const b = bt('', () => { B.l = B.l.filter((z) => z !== x); garde(); ctx.render(); }); b.append(mk('span', '', `${P.date(x.q)}: $${P.f1(x.m)}m`), ' ', mk('span', '', 'Remove')); d.append(b); });
      c2.append(d);
    }
    if (!B.l.length && !na) c2.append(mk('p', 'pcm-note', 'No need entered yet.'));
    else {
      // un besoin échu avant le premier trimestre compte dès le premier
      const besoin = (m) => Q8.map((k, i) => B.l.filter((x) => x.q <= k).reduce((a, x) => a + x.m, 0) + na * Math.min(1, (i + 1) / APPEL[m]));
      const R = Object.fromEntries(['cur', 'low', 'str'].map((m) => [m, { b: besoin(m), s: somme(courbes(m)).slice(0, H) }]));
      const t2 = table([['Quarter', 1], ['Needed so far, $m'], ['Recoverable: current pace, $m'], ['Recoverable: lowest of four rounds, $m'], ['Recoverable: stress, $m'], ['Short in stress, $m']]);
      Q8.forEach((k, i) => {
        const f = (m) => [P.f1(B.cash + R[m].s[i]), B.cash + R[m].s[i] < R[m].b[i] - 1e-9 ? 'pcm-bad' : null], e = R.str.b[i] - B.cash - R.str.s[i];
        t2.row([P.date(k), P.f1(R.cur.b[i]), f('cur'), f('low'), f('str'), e > 1e-9 ? [P.f1(e), 'pcm-bad'] : '—']);
      });
      c2.append(t2.w, mk('p', 'pcm-note', 'Cumulative amounts, cash held outside included, if everything is tendered from now on. In red: not enough to cover the need.'));
      const t3 = table([['Pace', 1], ['First quarter short', 1], ['Largest gap, $m'], ['Share of every position to tender, %']]);
      Object.entries(R).forEach(([m, x]) => {
        const e = Q8.map((_, i) => x.b[i] - B.cash - x.s[i]), i0 = e.findIndex((v) => v > 1e-9), g = Math.max(...e);
        const phi = Math.max(0, ...Q8.map((_, i) => (x.b[i] - B.cash > 1e-9 ? (x.s[i] > 0 ? (x.b[i] - B.cash) / x.s[i] : Infinity) : 0)));
        t3.row([LIB[m], i0 < 0 ? 'none' : [P.date(Q8[i0]), 'pcm-bad'], g > 1e-9 ? [P.f1(g), 'pcm-bad'] : '—', phi > 1 + 1e-9 ? ['not enough', 'pcm-bad'] : P.f0(100 * phi)]);
      });
      c2.append(t3.w, mk('p', 'pcm-note', 'Share to tender: the same part of every position, requested again each quarter until paid, that covers every need on time. It is a measure of the margin, not a choice of funds to sell.'));
      if (na) c2.append(mk('p', 'pcm-note', `Unfunded commitments of $${P.f1(na)}m are included: called evenly over ${APPEL.cur} quarters, and over ${APPEL.str} in stress.`));
    }
    out.append(c2);
    return out;
  };

  const methode = (p) => {
    p('Time to exit: a vehicle pays the same share of what is left each quarter. Your own request is added to those of other holders and reduces the share paid when the position is large for the vehicle. Lowest of the last four rounds: the smallest share of requests paid in the last four published rounds. Early redemption fees and notice periods of the vehicles covered here are not included: check the prospectus.');
    p('Imported funds: redemptions follow the terms you enter, paid at the redemption date; the manager can also suspend them or hold back part of the money, which is not modelled. Closed-end funds: distributions spread evenly until the expected end.');
  };
  window.pcmLiq = { paye, section, trimestres, methode };
})();
