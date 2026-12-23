// Revue des changements (lot C du cadre), onglet Portfolio : ce qui a changé pour chaque position depuis la dernière revue que
// la banque a enregistrée, et rien d'autre. Sources, toutes datées : rapports périodiques déposés et changements de niveau du
// cadre (wc_changements, revue.py) ; résultats des offres de rachat et événements déposés, retards et auditeurs compris
// (wc_calendrier) ; points de contrôle ouverts depuis (version interne seulement) ; résultats de la politique du client,
// comparés à ceux gardés le jour de la revue (politique.js). La date de revue et ces résultats restent dans le navigateur.
// Expose window.pcmRev : { section, changements, methode } ; changements() sert au dossier de comité (comite.js) et aux tests.
(() => {
  const P = window.pcm;
  const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const nom = (t) => { const s = mk('span', '', t); s.setAttribute('translate', 'no'); return s; };
  const KEY = 'pcm-portfolio-review-v1';
  const DEFAUT = 90;    // sans revue enregistrée : les 90 derniers jours
  const iso = (d) => d.toISOString().slice(0, 10);
  const plus = (s, n) => { const d = new Date(`${s}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
  const url = (cik, doc) => (/^\d{18}\/[\w./-]*$/.test(doc || '') ? `https://www.sec.gov/Archives/edgar/data/${+cik}/${doc}` : null);
  const DIMS = { c_rachats: 'Redemptions', c_flux: 'Flows', c_liquidite: 'Liquidity buffer', c_levier: 'Leverage', c_valorisation: 'Valuation and income', c_information: 'Disclosure' };
  const LEVEL = { high: 'High', moderate: 'Moderate', low: 'Low' };
  const RANG = { low: 0, moderate: 1, high: 2 };
  const RES = { ok: ['Within policy', 0], rev: ['To review', 1], out: ['Outside policy', 2] };
  const STATUT = { 'Paying in full': 0, 'No requests': 0, 'Not stated': 1, 'Pro rata': 2, Limited: 2, Suspended: 3 };

  // texte fait de morceaux : chaînes traduites une à une, { no } jamais traduit (formulaires SEC, codes)
  const morceaux = (L) => { const s = mk('span', ''); L.forEach((y) => s.append(typeof y === 'string' ? (/\p{L}{2}/u.test(y) ? mk('span', '', y) : y) : nom(y.no))); return s; };
  const lit = () => { try { const x = JSON.parse(localStorage.getItem(KEY) || 'null'); return x && /^\d{4}-\d{2}-\d{2}$/.test(x.date || '') ? x : null; } catch (e) { return null; } };
  const garde = (x) => { try { localStorage.setItem(KEY, JSON.stringify(x)); } catch (e) { /* stockage indisponible : revue gardée pour la session */ } };
  let REV = lit();
  let VUE = null;     // date choisie à l'écran, sans enregistrer de revue
  const cle = (x) => `${x.niveau}|${x.qui}|${x.regle}`;

  // changements depuis `depuis` (exclu) : { depuis, enregistree, L: [{ date, cik, qui, quoi, detail, lien, sens }], sans, lecture }
  // sens : 1 plus mauvais, -1 meilleur, 0 neutre
  const changements = (rows, tot, ctx) => {
    const auj = iso(new Date());
    const depuis = VUE || (REV && REV.date) || plus(auj, -DEFAUT);
    const mes = new Map(rows.map((r) => [String(r.f.cik), r.f]));
    const qui = (cik) => { const f = mes.get(String(cik)); return f ? (f.court || f.vehicule) : String(cik); };
    const L = [];
    const apres = (d) => d && d > depuis && d <= auj;
    const C = P.rows('wc_changements') || [];
    const lecture = C.filter((x) => x.genre === 'lecture' && apres(x.date)).map((x) => x.date);
    C.filter((x) => mes.has(String(x.cik)) && apres(x.date)).forEach((x) => {
      if (x.genre === 'depot') L.push({ date: x.date, cik: x.cik, quoi: 'Report filed', parts: [{ no: x.champ }, ...(x.periode ? [`, period ended ${P.date(x.periode)}`] : [])], lien: url(x.cik, x.doc), sens: 0 });
      else if (x.genre === 'niveau' && x.champ === 'statut_liquidite') {
        const s = Math.sign((STATUT[x.apres] ?? 1) - (STATUT[x.avant] ?? 1));
        L.push({ date: x.date, cik: x.cik, quoi: 'Redemption status changed', parts: [x.avant, ' → ', x.apres], lien: null, sens: s });
      } else if (x.genre === 'niveau') {
        L.push({ date: x.date, cik: x.cik, quoi: 'Framework level changed', parts: [DIMS[x.champ] || x.champ, ': ', LEVEL[x.avant] || x.avant, ' → ', LEVEL[x.apres] || x.apres], lien: null, sens: Math.sign(RANG[x.apres] - RANG[x.avant]) });
      }
    });
    (P.rows('wc_calendrier') || []).filter((x) => mes.has(String(x.cik)) && apres(x.depot)).forEach((x) => {
      if (x.genre === 'resultat') {
        const d = P.isNum(x.servi_pct) ? `${P.f0(x.servi_pct)}% of requests paid` + (P.isNum(x.demande_pct) ? `, requests of ${P.f1(x.demande_pct)}% of shares` : '') : 'result filed';
        L.push({ date: x.depot, cik: x.cik, quoi: 'Repurchase offer result', parts: [d], lien: url(x.cik, x.doc), sens: P.isNum(x.servi_pct) && x.servi_pct < 100 ? 1 : 0 });
      } else if (x.genre === 'evenement') {
        const grave = /^NT|4\.01|4\.02|3\.01|2\.04|2\.06/.test(x.code || '');
        L.push({ date: x.depot, cik: x.cik, quoi: /^NT/.test(x.code || '') ? 'Late filing notice' : 'Event filed', parts: [x.libelle || '', ' (', { no: x.code }, ')'], lien: url(x.cik, x.doc), sens: grave ? 1 : 0 });
      }
    });
    // politique : résultats d'aujourd'hui comparés à ceux gardés le jour de la revue
    let pol = null;
    if (REV && REV.pol && !VUE && window.pcmPol && ctx) {
      pol = 0;
      window.pcmPol.evaluer(rows, tot, ctx).forEach((x) => {
        const av = REV.pol[cle(x)];
        if (!av || av === x.res) return;
        pol += 1;
        const r = x.niveau === 'pos' ? rows.find((y) => (y.f.court || y.f.vehicule) === x.qui || y.f.vehicule === x.qui) : null;
        L.push({ date: auj, cik: r ? r.f.cik : null, qui: r ? null : x.qui, quoi: 'Policy result changed', parts: [x.regle, ': ', RES[av][0], ' → ', RES[x.res][0]], lien: x.lien || null, sens: Math.sign(RES[x.res][1] - RES[av][1]) });
      });
    }
    L.forEach((x) => { if (!x.qui) x.qui = qui(x.cik); x.detail = x.parts.map((y) => (typeof y === 'string' ? y : y.no)).join(''); });
    L.sort((a, b) => b.sens - a.sens || b.date.localeCompare(a.date));
    const vus = new Set(L.map((x) => String(x.cik)));
    return { depuis, enregistree: !!REV && !VUE, L, sans: rows.filter((r) => !vus.has(String(r.f.cik))), lecture, pol };
  };

  const section = (rows, tot, ctx) => {
    const X = changements(rows, tot, ctx);
    const c = mk('div', 'pcm-card'); c.style.marginTop = 'var(--cds-gap-md)';
    c.append(mk('h3', '', 'Changes since the last review'),
      mk('p', 'pcm-sub', 'What is new on each of your holdings since the date of your last review: reports filed, repurchase results, events, changes in the framework levels and in the results of your policy.'));
    const bar = mk('div', ''); bar.style.cssText = 'display:flex;flex-wrap:wrap;gap:var(--cds-gap-sm);align-items:end;margin:var(--cds-gap-sm) 0';
    const lab = mk('label', 'pcm-sub'); lab.style.cssText = 'display:flex;flex-direction:column;gap:4px';
    const d = mk('input', 'dash-select'); d.type = 'date'; d.value = X.depuis; d.max = iso(new Date()); d.style.backgroundImage = 'none';
    d.addEventListener('change', () => { VUE = /^\d{4}-\d{2}-\d{2}$/.test(d.value) && (!REV || d.value !== REV.date) ? d.value : null; ctx.render(); });
    lab.append('Changes since', d);
    const bt = (t, fn) => { const x = mk('button', 'dash-select', t); x.type = 'button'; x.style.cssText = 'cursor:pointer;background-image:none'; x.addEventListener('click', fn); return x; };
    const fait = bt('Record a review today', () => {
      const pol = {}; if (window.pcmPol) window.pcmPol.evaluer(rows, tot, ctx).forEach((x) => { pol[cle(x)] = x.res; });
      REV = { date: iso(new Date()), pol }; VUE = null; garde(REV); ctx.render();
    });
    fait.dataset.rev = 'fait';    // repère pour site/tests/mise_en_page.js
    bar.append(lab, fait);
    c.append(bar);
    c.append(mk('p', 'pcm-note', REV ? (X.enregistree ? `Last review recorded on ${P.date(REV.date)}. Recording a review keeps today’s date and today’s policy results in this browser.`
      : `Shown since the date chosen above; last review recorded on ${P.date(REV.date)}. Policy results are compared only from a recorded review.`)
      : `No review recorded yet in this browser: the last ${DEFAUT} days are shown. Recording a review keeps today’s date and today’s policy results, to compare against next time.`));

    const plus_ = X.L.filter((x) => x.sens > 0), cpos = new Set(plus_.map((x) => String(x.cik))).size;
    const tiles = mk('div', 'pcm-tiles'); tiles.style.margin = 'var(--cds-gap-sm) 0 var(--cds-gap-md)';
    const tile = (label, value, delta, flag) => { const t = mk('div', 'pcm-card'); t.append(mk('div', 'pcm-tile-label', label)); const v = mk('div', 'pcm-tile-value', value); if (flag) v.classList.add(flag); t.append(v); if (delta) t.append(mk('div', 'pcm-tile-delta', delta)); return t; };
    tiles.append(
      tile('Holdings with a change', P.f0(rows.length - X.sans.length), `of ${rows.length} holdings`),
      tile('Changes for the worse', P.f0(plus_.length), `on ${cpos} ${cpos === 1 ? 'holding' : 'holdings'}`, plus_.length ? 'pcm-warn' : null),
      tile('Policy results changed', X.pol == null ? '—' : P.f0(X.pol), X.pol == null ? 'compared from a recorded review' : 'since the recorded review', X.pol ? 'pcm-warn' : null));
    c.append(tiles);

    if (X.L.length) {
      const w = mk('div', 'pcm-tablewrap'), t = mk('table', 'pcm-table'), hr = t.createTHead().insertRow(), tb = t.createTBody(); w.append(t);
      [['Date', 1], ['Holding', 1], ['Change', 1], ['Detail', 1], ['', 1]].forEach(([x, l]) => hr.append(mk('th', l ? 'pcm-l' : '', x)));
      X.L.forEach((x) => {
        const tr = tb.insertRow(), cell = (v) => { const td = tr.insertCell(); td.className = 'pcm-l'; if (v instanceof Node) td.append(v); else td.textContent = v; return td; };
        cell(P.date(x.date)); cell(nom(x.qui));
        const q = mk('span', x.sens > 0 ? 'pcm-pill pcm-warn' : x.sens < 0 ? 'pcm-pill pcm-good' : '', x.quoi); cell(q);
        const v = cell(morceaux(x.parts)); if ((x.detail || '').length > 40) v.style.cssText = 'white-space:normal;min-width:240px;max-width:460px';
        if (x.lien) { const a = mk('a', '', 'Filing'); a.href = x.lien; a.target = '_blank'; a.rel = 'noopener noreferrer'; cell(a); } else cell('');
      });
      c.append(w);
    } else c.append(mk('p', 'pcm-note', 'Nothing new on your holdings over this period.'));
    if (X.sans.length && X.L.length) { const n = mk('p', 'pcm-note', 'No change: '); X.sans.forEach((r, i) => { if (i) n.append(', '); n.append(nom(r.f.court || r.f.vehicule)); }); n.append('.'); c.append(n); }
    if (X.lecture.length) c.append(mk('p', 'pcm-note', `The way the filings are read changed on ${X.lecture.map(P.date).join(', ')}: framework levels are not compared across that date, so a change of level may be missing.`));
    const debut = ((P.rows('wc_changements') || []).filter((x) => x.genre !== 'depot').map((x) => x.date).sort()[0]) || null;
    c.append(mk('p', 'pcm-note', 'Framework levels are compared from one daily reading to the next' + (debut ? `, kept since ${P.date(debut)}` : '') + '. Loans in default or on non-accrual are not read yet: see the fund’s latest report.'));
    return c;
  };

  const methode = (p) => {
    p('Changes since the last review: reports filed (10-K, 10-Q, N-CSR and their amendments), repurchase offer results, events filed (8-K, late filing notices), changes in the six framework levels and in the redemption status, and, from a recorded review, changes in the results of your policy. '
      + 'Changes for the worse come first: a level that rises, a status that tightens, a repurchase that pays less than every request, a late filing, an auditor change or a policy result that worsens. A reading of the filings that changed with the code is not counted as a change.');
  };

  window.pcmRev = { section, changements, methode, morceaux };
})();
