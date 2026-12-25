// Chevauchements par transparence (lot B du cadre), onglet Portfolio : ce que les fonds de crédit du client prêtent, additionné
// emprunteur par emprunteur à travers tous ses fonds, d'après le dernier inventaire ligne à ligne de chaque BDC non cotée
// (jeux wc_transparence et wc_transparence_fonds, transparence.py). Part du client sur un emprunteur : montant placé dans le
// fonds × poids de l'emprunteur dans l'actif net du fonds. Les noms des sociétés et les libellés des dépôts ne sont jamais
// traduits. Données SEC seulement : les deux variantes. Expose window.pcmTr : { section, calcul, methode }.
(() => {
  const P = window.pcm;
  const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const nom = (t) => { const s = mk('span', '', t); s.setAttribute('translate', 'no'); return s; };
  const lien = (href, t) => { const a = mk('a', '', t); a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; };
  const TOP = 15;

  // expositions du portefeuille par emprunteur : { lus, credit, couvert, E: [{ cle, nom, md, fonds: [{ f, md, pct, noms }] }] }
  const calcul = (rows) => {
    const R = P.rows('wc_transparence'), S = P.rows('wc_transparence_fonds');
    if (!R || !S) return null;
    const syn = new Map(S.map((s) => [String(s.cik), s]));
    const credit = rows.filter((r) => r.f.classe === 'Private credit');
    const lus = credit.filter((r) => (syn.get(String(r.f.cik)) || {}).lu);
    const par = new Map();
    R.forEach((x) => { const k = String(x.cik); if (!par.has(k)) par.set(k, []); par.get(k).push(x); });
    const E = new Map();
    lus.forEach((r) => (par.get(String(r.f.cik)) || []).forEach((x) => {
      const md = r.montant * x.pct_actif / 100;
      const e = E.get(x.cle) || { cle: x.cle, nom: x.societe, md: 0, fonds: [] };
      e.md += md; e.fonds.push({ f: r.f, md, pct: x.pct_actif, noms: x.noms, depot: (syn.get(String(r.f.cik)) || {}).depot });
      E.set(x.cle, e);
    }));
    return { syn, credit, lus, couvert: lus.reduce((a, r) => a + r.montant, 0), E: [...E.values()].sort((a, b) => b.md - a.md) };
  };

  const section = (rows, tot) => {
    const X = calcul(rows);
    if (!X || !X.credit.length) return null;
    const c = mk('div', 'pcm-card'); c.style.marginTop = 'var(--cds-gap-md)';
    c.append(mk('h3', '', 'Concentration by borrower'),
      mk('p', 'pcm-sub', 'What your private credit funds lend to, added up borrower by borrower across all of them, from the latest schedule of investments each fund filed. '
        + 'Your share of a borrower: the amount you hold in the fund times the borrower’s weight in the fund’s net assets.'));
    if (!X.lus.length) {
      c.append(mk('p', 'pcm-note', 'None of your private credit holdings is read line by line here: the look-through covers the non-traded BDCs, which publish their loans in their quarterly reports.'));
      return c;
    }
    const credTot = X.credit.reduce((a, r) => a + r.montant, 0);
    const multi = X.E.filter((e) => e.fonds.length >= 2);
    const sm = multi.reduce((a, e) => a + e.md, 0);
    const top = X.E[0];
    const tiles = mk('div', 'pcm-tiles'); tiles.style.margin = 'var(--cds-gap-sm) 0 var(--cds-gap-md)';
    const tile = (label, value, delta, flag) => { const t = mk('div', 'pcm-card'); t.append(mk('div', 'pcm-tile-label', label)); const v = mk('div', 'pcm-tile-value', value); if (flag) v.classList.add(flag); t.append(v); if (delta) t.append(delta instanceof Node ? delta : mk('div', 'pcm-tile-delta', delta)); return t; };
    const dTop = mk('div', 'pcm-tile-delta'); if (top) dTop.append(nom(top.nom), mk('span', '', `, ${P.f2(100 * top.md / tot)}% of the portfolio`));
    tiles.append(
      tile('Private credit read line by line', `${P.f0(100 * X.couvert / credTot)}%`, `of $${P.f1(credTot)}m in private credit`),
      tile('Borrowers held through two or more of your funds', P.f0(multi.length), X.lus.length >= 2 ? `$${P.f1(sm)}m, ${P.f1(100 * sm / X.couvert)}% of the credit read` : 'one credit fund read: no overlap possible', multi.length ? 'pcm-warn' : null),
      tile('Largest single borrower', top ? `$${P.f2(top.md)}m` : '—', top ? dTop : null));
    c.append(tiles);

    const table = (L) => {
      const w = mk('div', 'pcm-tablewrap'), t = mk('table', 'pcm-table'), hr = t.createTHead().insertRow(), tb = t.createTBody(); w.append(t);
      [['Borrower', 1], ['Through', 1], ['$m'], ['% of portfolio'], ['As written in the filings', 1]].forEach(([x, l]) => hr.append(mk('th', l ? 'pcm-l' : '', x)));
      L.forEach((e) => {
        const tr = tb.insertRow(), cell = (v, l) => { const td = tr.insertCell(); if (l) td.className = 'pcm-l'; if (v instanceof Node) td.append(v); else td.textContent = v; return td; };
        cell(nom(e.nom), 1);
        const via = mk('div', '');
        e.fonds.sort((a, b) => b.md - a.md).forEach((x, i) => { if (i) via.append(mk('br')); via.append(nom(x.f.court || x.f.vehicule), mk('span', 'pcm-sub', ` $${P.f2(x.md)}m`)); });
        cell(via, 1); cell(P.f2(e.md)); cell(P.f2(100 * e.md / tot));
        const d = mk('details', ''); d.append(mk('summary', 'pcm-sub', `${e.fonds.length} ${e.fonds.length > 1 ? 'filings' : 'filing'}`));
        e.fonds.forEach((x) => { const p = mk('div', 'pcm-sub'); p.style.cssText = 'white-space:normal;max-width:420px'; p.append(nom(`${x.f.court || x.f.vehicule}: ${x.noms || e.nom}`)); if (x.depot) p.append(' ', lien(x.depot, 'Filing')); d.append(p); });
        cell(d, 1);
      });
      return w;
    };
    if (multi.length) {
      c.append(mk('div', 'pcm-tile-label', 'Held through two or more of your funds'), table(multi.slice(0, TOP)));
      if (multi.length > TOP) { const d = mk('details', ''); d.append(mk('summary', 'pcm-sub', `All borrowers held through two or more funds: ${multi.length}`), table(multi.slice(TOP))); c.append(d); }
    }
    c.append(mk('div', 'pcm-tile-label', 'Largest exposures'), table(X.E.slice(0, TOP)));

    const dates = [...new Set(X.lus.map((r) => X.syn.get(String(r.f.cik)).date))].sort();
    c.append(mk('p', 'pcm-note', `Schedules of investments as of ${dates.map(P.date).join(', ')}: they are at least one quarter old.`));
    const hors = X.credit.filter((r) => !X.lus.includes(r));
    const ecart = hors.filter((r) => X.syn.has(String(r.f.cik))), autres = hors.filter((r) => !X.syn.has(String(r.f.cik)));
    const liste = (L, debut, fin) => { const n = mk('p', 'pcm-note', debut); L.forEach((r, i) => { if (i) n.append(', '); n.append(nom(r.f.vehicule)); }); n.append(mk('span', '', fin)); c.append(n); };
    if (ecart.length) liste(ecart, 'Left out: ', '. Their latest schedule of investments does not add up to the total investments on their balance sheet; counting it would misstate their borrowers.');
    if (autres.length) liste(autres, 'Not read line by line: ', '. Interval and tender funds file their holdings in monthly reports, not read here yet.');
    c.append(mk('p', 'pcm-note', 'Borrowers are matched by name, once legal forms are removed. A missed match understates the overlap; two companies with the same name overstate it: check the names as written in each filing. '
      + 'Each fund’s 25 largest lines and every borrower held by two funds or more are kept; smaller lines held by one fund alone are left out.'));
    return c;
  };

  const methode = (p) => {
    p('Concentration by borrower: for each non-traded BDC, every line of its latest schedule of investments (XBRL of its 10-Q or 10-K), grouped by borrower: loans of every rank, delayed draws, equity and bonds. '
      + 'Each borrower is weighted by its fair value over the fund’s net assets on the same date. A fund with debt holds more than 100% of its net assets in investments, so a dollar placed in it carries more than a dollar of loans. '
      + 'Your share of a borrower is the amount you hold in the fund times that weight, added up across your funds. '
      + 'A schedule is used only if its lines add up, within 1%, to the total investments on the same balance sheet, once totals, cash, lines repeated from the affiliates table and the holdings of joint ventures already counted through the fund’s stake are set aside.');
  };

  window.pcmTr = { section, calcul, methode };
})();
