// Dossier de comité (lot D du cadre), onglet Portfolio : un document imprimable du portefeuille, repris des cartes de la page
// sans nouveau calcul. Synthèse (politique, changements depuis la revue, questions à poser aux gérants), portefeuille (grille
// des dimensions, liquidité, levier), concentration (par emprunteur, gérant, classe), une fiche courte par position, annexe
// (sources, dates, limites de la méthode). Affiché à la place des cartes, imprimé avec la commande d'impression du navigateur :
// la feuille de style d'impression ne garde que le dossier. Expose window.pcmCom : { carte, dossier, questions }.
(() => {
  const P = window.pcm;
  const num = (v) => P.isNum(v);
  const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const nom = (t) => { const s = mk('span', '', t); s.setAttribute('translate', 'no'); return s; };
  const lien = (href, t) => { const a = mk('a', '', t); a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; };
  const court = (f) => f.court || f.vehicule;
  const DIMS = [['c_rachats', 'Redemptions'], ['c_flux', 'Flows'], ['c_liquidite', 'Liquidity buffer'], ['c_levier', 'Leverage'], ['c_valorisation', 'Valuation and income'], ['c_information', 'Disclosure']];
  const LEVEL = { high: ['High', 'pcm-bad'], moderate: ['Moderate', 'pcm-warn'], low: ['Low', 'pcm-good'] };
  const RES = { ok: 'Within policy', rev: 'To review', out: 'Outside policy' };

  const style = document.createElement('style');
  style.textContent = `
.pcm-comite { max-width: 1100px; }
.pcm-comite h2 { font-size: 1.15rem; margin: var(--cds-gap-lg) 0 var(--cds-gap-sm); }
.pcm-comite section { margin-bottom: var(--cds-gap-md); }
.pcm-comite .pcm-comite-pos { border-top: 1px solid var(--cds-border, #d9d9d9); padding-top: var(--cds-gap-sm); margin-top: var(--cds-gap-sm); }
.pcm-comite ol, .pcm-comite ul { padding-left: 2.2em; margin: 4px 0; }
.pcm-comite .pcm-table td, .pcm-comite .pcm-table th { white-space: normal; }
.pcm-comite li { margin: 3px 0; }
@media print {
  @page { size: A4 landscape; margin: 12mm; }
  body * { visibility: hidden !important; }
  .pcm-comite, .pcm-comite * { visibility: visible !important; }
  .pcm-comite { position: absolute; left: 0; top: 0; width: 100%; max-width: none; }
  .pcm-comite-barre { display: none !important; }
  .pcm-comite h2 { break-after: avoid; }
  .pcm-comite .pcm-comite-pos, .pcm-comite tr { break-inside: avoid; }
  .pcm-comite .pcm-saut { break-before: page; }
  .pcm-comite .pcm-tablewrap { overflow: visible !important; }
  .pcm-comite a { color: inherit; }
}`;
  if (document.head) document.head.append(style);   // absent du DOM simulé des tests

  const tableau = (tetes, lignes) => {
    const w = mk('div', 'pcm-tablewrap'), t = mk('table', 'pcm-table'), hr = t.createTHead().insertRow(), tb = t.createTBody(); w.append(t);
    tetes.forEach(([x, l]) => hr.append(mk('th', l ? 'pcm-l' : '', x)));
    lignes.forEach((L) => { const tr = tb.insertRow(); L.forEach((v, i) => { const td = tr.insertCell(); if (tetes[i][1]) td.className = 'pcm-l'; if (v instanceof Node) td.append(v); else td.textContent = v == null ? '—' : v; }); });
    return w;
  };
  const niveau = (v) => (LEVEL[v] ? mk('span', `pcm-pill ${LEVEL[v][1]}`, LEVEL[v][0]) : '—');

  // questions à poser aux gérants ou à trancher en comité, tirées des faits ci-dessus ; aucune n'est une recommandation.
  // [position, morceaux du fait (revue.js), question] : le fait et la question sont traduits chacun de son côté
  const DECIDER = 'For the committee: keep the position, reduce it or record an exception.';
  const QUESTION = {
    'Repurchase offer result': 'What pace of repurchases does the manager expect over the next rounds, and how will they be funded?',
    'Framework level changed': 'What changed, and what does the manager plan to do about it?',
    'Redemption status changed': 'When does the manager expect to pay requests in full again?',
    'Late filing notice': 'Why the delay, and when will the report be filed?',
    'Event filed': 'What does it change for holders?',
    'Policy result changed': DECIDER,
  };
  const questions = (rows, E, X) => {
    const Q = [];
    (X ? X.L : []).filter((x) => x.sens > 0).forEach((x) => Q.push([x.qui, [...x.parts, ` (${P.date(x.date)}).`], QUESTION[x.quoi] || 'How does the manager explain it?']));
    E.filter((x) => x.res === 'out' && !(X && X.L.some((y) => y.quoi === 'Policy result changed' && y.qui === x.qui && y.parts[0] === x.regle)))
      .forEach((x) => Q.push([x.qui, [x.regle, ': ', x.valeur, '; limit: ', x.limite, '.'], DECIDER]));
    return Q;
  };

  const dossier = (rows, tot, ctx) => {
    const doc = mk('div', 'pcm-comite');
    const auj = new Date().toISOString().slice(0, 10);
    // barre d'outils, absente à l'impression
    const barre = mk('div', 'pcm-comite-barre'); barre.style.cssText = 'display:flex;flex-wrap:wrap;gap:var(--cds-gap-sm);align-items:center;margin:var(--cds-gap-md) 0';
    const bt = (t, fn) => { const x = mk('button', 'dash-select', t); x.type = 'button'; x.style.cssText = 'cursor:pointer;background-image:none'; x.addEventListener('click', fn); return x; };
    const imp = bt('Print or save as PDF', () => { try { window.print(); } catch (e) { /* impression refusée par le cadre : commande du navigateur */ } });
    const ret = bt('Back to the portfolio', ctx.fermer); ret.dataset.com = 'fermer';
    barre.append(ret, imp, mk('span', 'pcm-sub', 'If the button does nothing, use the browser’s own print command: only the pack is printed.'));
    doc.append(barre);

    doc.append(mk('h1', '', 'Committee pack'));
    doc.append(mk('p', 'pcm-sub', `Portfolio of ${rows.length} holdings, $${P.f1(tot)}m, as of ${P.date(auj)}. Built from the funds’ SEC filings and the limits entered on this page. It describes the holdings; it is not a recommendation to buy, keep or sell.`));

    // 1. synthèse
    const E = window.pcmPol ? window.pcmPol.evaluer(rows, tot, ctx) : [];
    const X = window.pcmRev ? window.pcmRev.changements(rows, tot, ctx) : null;
    const s1 = mk('section', ''); s1.append(mk('h2', '', '1. Summary'));
    const ul = mk('ul', 'pcm-sub');
    const li = (t) => ul.append(mk('li', '', t));
    if (E.length) {
      const q = (r) => new Set(E.filter((x) => x.niveau === 'pos' && x.res === r).map((x) => x.qui)).size;
      li(`Policy: ${q('out')} holdings outside policy, ${q('rev')} to review; ${E.filter((x) => x.niveau === 'pf' && x.res === 'out').length} portfolio rules outside policy, of ${E.filter((x) => x.niveau === 'pf').length}.`);
    } else li('Policy: no limit entered on this page, so no holding is checked against a policy.');
    if (X) li(`Changes since ${P.date(X.depuis)}${X.enregistree ? ' (last recorded review)' : ''}: ${X.L.length} in all, ${X.L.filter((x) => x.sens > 0).length} for the worse, on ${rows.length - X.sans.length} of ${rows.length} holdings.`);
    if (ctx.cur && num(ctx.cur.pts[0])) li(`Liquidity: ${P.f0(ctx.cur.pts[0])}% of the portfolio back next quarter at the current pace if every position is tendered in full; ${num(ctx.str.pts[0]) ? `${P.f0(ctx.str.pts[0])}%` : '—'} at the stress pace of ${ctx.D}% a quarter.`);
    s1.append(ul);
    const pb = E.filter((x) => x.res !== 'ok').sort((a, b) => (a.res === 'out' ? 0 : 1) - (b.res === 'out' ? 0 : 1));
    if (pb.length) s1.append(mk('div', 'pcm-tile-label', 'Policy results outside or to review'), tableau([['Result', 1], ['Rule', 1], ['Holding or group', 1], ['Value', 1], ['Limit', 1]], pb.map((x) => [mk('span', `pcm-pill ${x.res === 'out' ? 'pcm-bad' : 'pcm-warn'}`, RES[x.res]), x.regle, nom(x.qui), x.valeur, x.limite])));
    if (X && X.L.length) s1.append(mk('div', 'pcm-tile-label', 'Changes since the last review'), tableau([['Date', 1], ['Holding', 1], ['Change', 1], ['Detail', 1]], X.L.map((x) => [P.date(x.date), nom(x.qui), mk('span', x.sens > 0 ? 'pcm-pill pcm-warn' : '', x.quoi), window.pcmRev.morceaux(x.parts)])));
    const Q = questions(rows, E, X);
    s1.append(mk('div', 'pcm-tile-label', 'Questions for the managers and the committee'));
    if (Q.length) { const ol = mk('ol', 'pcm-sub'); Q.forEach(([q, f, t]) => { const l = mk('li', ''); l.append(nom(q), ': ', window.pcmRev.morceaux(f), ' ', mk('span', '', t)); ol.append(l); }); s1.append(ol); } else s1.append(mk('p', 'pcm-note', 'No change for the worse and no policy result outside the limits: no question raised by the filings.'));
    doc.append(s1);

    // 2. portefeuille
    const s2 = mk('section', 'pcm-saut'); s2.append(mk('h2', '', '2. Portfolio'));
    const tri = [...rows].sort((a, b) => b.montant - a.montant);
    s2.append(mk('div', 'pcm-tile-label', 'Holdings and framework levels'), tableau([['Holding', 1], ['Type', 1], ['$m'], ['%'], ...DIMS.map(([, l]) => [l, 1]), ['Redemptions now', 1]],
      tri.map((r) => [nom(court(r.f)), r.f.type, P.f1(r.montant), P.f1(100 * r.montant / tot), ...DIMS.map(([k]) => niveau(r.f[k])), r.f.statut_liquidite || '—'])));
    s2.append(mk('div', 'pcm-tile-label', 'Liquidity and leverage'), tableau([['Holding', 1], ['Last requests, % of shares'], ['Paid, % of requests'], ['Net flows, 4 quarters, %'], ['Cash, % of net assets'], ['Undrawn credit, % of net assets'], ['Leverage, %'], ['Measured as', 1]],
      tri.map((r) => [nom(court(r.f)), num(r.f.demande_pct) ? P.f1(r.f.demande_pct) : '—', num(r.f.servi_pct) ? P.f0(r.f.servi_pct) : '—', num(r.f.net_4t_pct) ? P.f1(r.f.net_4t_pct) : '—',
        num(r.f.cash_pct) ? P.f1(r.f.cash_pct) : '—', num(r.f.credit_pct) ? P.f1(r.f.credit_pct) : '—', num(r.f.levier_pct) ? P.f0(r.f.levier_pct) : '—', r.f.levier_def || '—'])));
    if (ctx.cur && ctx.cur.pts) {
      const n = Math.min(8, ctx.cur.pts.length);
      s2.append(mk('div', 'pcm-tile-label', 'Share of the portfolio back by the end of each quarter, every position tendered in full'), tableau([['Pace', 1], ...Array.from({ length: n }, (_, i) => [`Q+${i + 1}`])],
        [['Current pace', ...ctx.cur.pts.slice(0, n).map((v) => (num(v) ? P.f0(v) : '—'))], [`Stress, ${ctx.D}% a quarter`, ...ctx.str.pts.slice(0, n).map((v) => (num(v) ? P.f0(v) : '—'))]]));
    }
    doc.append(s2);

    // 3. concentration
    const s3 = mk('section', ''); s3.append(mk('h2', '', '3. Concentration'));
    const grp = (k) => { const m = new Map(); rows.forEach((r) => { const g = r.f[k] || court(r.f); m.set(g, (m.get(g) || 0) + r.montant); }); return [...m.entries()].sort((a, b) => b[1] - a[1]); };
    const deux = mk('div', ''); deux.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:var(--cds-gap-md)';
    const bloc = (t, L) => { const b = mk('div', ''); b.append(mk('div', 'pcm-tile-label', t), tableau([['', 1], ['$m'], ['%']], L.map(([g, v]) => [nom(g), P.f1(v), P.f1(100 * v / tot)]))); return b; };
    deux.append(bloc('By asset class', grp('classe')), bloc('By manager', grp('gerant')));
    s3.append(deux);
    const T = window.pcmTr ? window.pcmTr.calcul(rows) : null;
    if (T && T.lus.length) {
      s3.append(mk('div', 'pcm-tile-label', 'Largest borrowers, through the private credit funds read line by line'), tableau([['Borrower', 1], ['Through', 1], ['$m'], ['% of portfolio']],
        T.E.slice(0, 10).map((e) => { const v = mk('div', ''); e.fonds.forEach((x, i) => { if (i) v.append(', '); v.append(nom(court(x.f))); }); return [nom(e.nom), v, P.f2(e.md), P.f2(100 * e.md / tot)]; })));
      const m = T.E.filter((e) => e.fonds.length >= 2);
      s3.append(mk('p', 'pcm-note', `${m.length} borrowers are held through two or more of your funds, for $${P.f1(m.reduce((a, e) => a + e.md, 0))}m. Schedules of investments are at least one quarter old.`));
    }
    doc.append(s3);

    // 4. positions
    const s4 = mk('section', 'pcm-saut'); s4.append(mk('h2', '', '4. Holdings'));
    tri.forEach((r) => {
      const f = r.f, b = mk('div', 'pcm-comite-pos');
      const h = mk('div', ''); h.style.fontWeight = '600'; h.append(nom(f.vehicule)); b.append(h);
      const id = mk('div', 'pcm-sub'); id.append(mk('span', '', f.type), ', ', mk('span', '', f.classe), ' · ', mk('span', '', `$${P.f1(r.montant)}m, ${P.f1(100 * r.montant / tot)}% of the portfolio`));
      if (num(f.taille_md)) id.append(' · ', mk('span', '', `net assets $${P.f1(f.taille_md)}bn`));
      b.append(id);
      const c = (f.constats || '').split(' | ').filter(Boolean), nv = (f.constats_niveaux || '').split(' | ');
      if (c.length) { const u = mk('ul', 'pcm-sub'); c.forEach((t, i) => { const l = mk('li', ''); if (LEVEL[nv[i]]) l.append(mk('span', `pcm-pill ${LEVEL[nv[i]][1]}`, LEVEL[nv[i]][0]), ' '); l.append(t); u.append(l); }); b.append(u); }
      const src = mk('div', 'pcm-sub');
      if (f.rapport_url) src.append(lien(f.rapport_url, `Report for the period ended ${P.date(f.rapport_date)}`));
      if (f.depot && f.depot !== f.rapport_url) { if (f.rapport_url) src.append(' · '); src.append(lien(f.depot, 'Latest repurchase filing')); }
      b.append(src);
      s4.append(b);
    });
    doc.append(s4);


    // 5. annexe
    const s5 = mk('section', 'pcm-saut'); s5.append(mk('h2', '', '5. Sources and limits'));
    s5.append(tableau([['Holding', 1], ['Latest report', 1], ['Data as of', 1]], tri.map((r) => [nom(court(r.f)), r.f.rapport_url ? lien(r.f.rapport_url, P.date(r.f.rapport_date)) : '—', r.f.date ? P.date(r.f.date) : '—'])));
    const p = (t) => s5.append(mk('p', 'pcm-sub', t));
    p('Every figure comes from the funds’ filings with the SEC (EDGAR): annual and quarterly reports, current reports, repurchase offers and their results. Nothing comes from the managers directly, and nothing is estimated where a filing is silent: a missing figure is shown as missing.');
    p('The framework levels are fixed reading marks, the same for every fund; they are not calibrated against later outcomes and are not a rating. Filings are late by nature: a quarterly report comes out four to six weeks after the quarter, an annual report up to ninety days after the year.');
    if (window.pcmPol) window.pcmPol.methode(p);
    if (window.pcmRev) window.pcmRev.methode(p);
    if (window.pcmTr) window.pcmTr.methode(p);
    doc.append(s5);
    return doc;
  };

  const carte = (ouvrir) => {
    const c = mk('div', 'pcm-card'); c.style.marginTop = 'var(--cds-gap-md)';
    c.append(mk('h3', '', 'Committee pack'), mk('p', 'pcm-sub', 'One printable document for the investment committee: summary, policy results, changes since the last review and questions for the managers, then the portfolio, its concentration, one page per holding and the sources.'));
    const b = mk('button', 'dash-select', 'Open the committee pack'); b.type = 'button'; b.style.cssText = 'cursor:pointer;background-image:none'; b.dataset.com = 'ouvrir';
    b.addEventListener('click', ouvrir); c.append(b);
    return c;
  };

  window.pcmCom = { carte, dossier, questions };
})();
