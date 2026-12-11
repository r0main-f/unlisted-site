// Proxies publics : décote implicite des rachats de BDC (SEC), stress de crédit (OFR, Réserve fédérale), longs encombrés
// aux prix 13F (SEC). Mêmes dessins dans les deux versions ; la version publique reçoit les jeux sans les colonnes
// de contrôle (val_*, marche_*, hy, retour_cours) : les phrases de contrôle disparaissent alors d'elles-mêmes.
(() => {
  const P = window.pcm;
  const C = dash.colors;
  const num = P.isNum;
  const K = () => { const r = P.rows('px_chiffres'); return r && r[0]; };
  const ql = (s) => (s ? `Q${Math.ceil(+s.slice(5, 7) / 3)} ${s.slice(0, 4)}` : '—');
  const fail = (el, id, msg) => { if (P.status(id) === 'error') { el.textContent = msg; return true; } return false; };
  const legend = (name, items) => dash.draw(name, (el) => {
    el.replaceChildren();
    items.forEach(([lab, col]) => { const s = document.createElement('span'); const i = document.createElement('i'); i.className = 'pcm-line'; i.style.background = col; s.append(i, lab); el.append(s); });
  });
  const pts = (r, f, dateF) => r.map((d) => [P.parse(dateF(d)), num(d[f]) ? +d[f] : null]);

  // ------------------------------------------------------------ décote implicite
  legend('lg-px-decote', [['Buybacks', C[0]], ['Issuance', C[1]]]);
  dash.draw('ch-px-decote', (el) => {
    if (fail(el, 'px_decote', 'Failed to load.')) return;
    const r = (P.rows('px_decote') || []).filter((d) => d.trimestre >= '2022-01-01');
    if (!r.length) { el.textContent = '—'; return; }
    window.pcmLines(el, [
      // un trimestre à une seule observation est trop bruité pour une médiane : point non tracé
      { name: 'Buybacks', color: C[0], points: pts(r, 'rachat_med', (d) => d.trimestre).map((p, i) => (r[i].n_rachat >= 2 ? p : [p[0], null])) },
      { name: 'Issuance', color: C[1], points: pts(r, 'emission_med', (d) => d.trimestre).map((p, i) => (r[i].n_emission >= 2 ? p : [p[0], null])) },
    ], { fmt: P.f0, fmtTip: P.f1, unit: '% of NAV', zero: true, markers: true, dateLabel: (i) => `${ql(r[i].trimestre)} · ${r[i].n_rachat} buyback(s), ${r[i].n_emission} issuance(s)` });
  });
  dash.draw('px-decote-note', (el) => {
    const k = K(); if (!k || !num(k.dec_rachat_med)) { el.textContent = '—'; return; }
    const rows = P.rows('px_decote') || [];
    const last = rows.find((d) => d.trimestre === k.dec_dernier_trimestre);
    let t = `${ql(k.dec_trimestre)}: ${k.dec_n_rachat} listed BDCs bought back their shares at a median ${P.f1(-k.dec_rachat_med)}% below NAV`;
    t += num(k.dec_emission_med) ? `; ${k.dec_n_emission} issued shares at ${P.f1(k.dec_emission_med)}% above.` : '.';
    if (last && k.dec_dernier_trimestre > k.dec_trimestre) t += ` ${ql(k.dec_dernier_trimestre)} filings in progress: ${last.n_rachat} buyback(s) and ${last.n_emission} issuance(s) reported to date.`;
    t += ' Limitation: only BDCs that buy back or issue shares appear, and they buy back mostly when the discount is wide. Source: SEC EDGAR, 10-Q and 10-K.';
    if (num(k.val_dec_ecart_abs_med)) t += ` Internal check: median gap of ${P.f1(k.val_dec_ecart_abs_med)} pt with the discount computed from prices in the same quarter (${k.val_dec_n} observations), bias ${P.s1(k.val_dec_biais_med)} pt.`;
    el.textContent = t;
  });

  // tuile : la date du trimestre et du dernier dépôt est mise en avant, le chiffre a plusieurs mois de retard
  dash.draw('t-px-dec', (el) => { const k = K(); el.textContent = k && num(k.dec_rachat_med) ? P.f1(+k.dec_rachat_med) : '—'; });
  dash.draw('t-px-dec-d', (el) => {
    const k = K(); el.replaceChildren(); if (!k || !num(k.dec_rachat_med)) { el.textContent = '—'; return; }
    const s = document.createElement('span'); s.className = 'pcm-warn'; s.textContent = `${ql(k.dec_trimestre)}, ${k.dec_n_rachat} BDC`;
    el.append(s, ` · latest filing on ${P.date(k.dec_depot)}`);
  });

  // ------------------------------------------------------------ stress de crédit
  dash.draw('ch-px-ofr', (el) => {
    if (fail(el, 'px_stress', 'Failed to load.')) return;
    const r = (P.rows('px_stress') || []).filter((d) => d.date >= '2019-01-01');
    if (!r.length) { el.textContent = '—'; return; }
    window.pcmLines(el, [{ name: 'Credit (OFR)', color: C[0], points: pts(r, 'credit', (d) => d.date) }],
      { fmt: P.f0, fmtTip: P.f2, unit: '', zero: true, h: 170 });
  });
  legend('lg-px-gz', [['GZ spread', C[0]], ['Excess bond premium', C[1]]]);
  dash.draw('ch-px-gz', (el) => {
    if (fail(el, 'px_gz', 'Failed to load.')) return;
    const r = (P.rows('px_gz') || []).filter((d) => d.mois >= '2019-01');
    if (!r.length) { el.textContent = '—'; return; }
    window.pcmLines(el, [
      { name: 'GZ spread', color: C[0], points: pts(r, 'gz', (d) => `${d.mois}-01`) },
      { name: 'Excess bond premium', color: C[1], points: pts(r, 'ebp', (d) => `${d.mois}-01`) },
    ], { fmt: P.f0, fmtTip: P.f2, unit: '%', zero: true, h: 170, dateLabel: (i) => P.month(r[i].mois) });
  });
  dash.draw('px-stress-note', (el) => {
    const k = K(); if (!k || !num(k.fsi_credit)) { el.textContent = '—'; return; }
    let t = `As of ${P.date(k.fsi_date)}, OFR credit component: ${P.f2(k.fsi_credit)}`;
    if (num(k.fsi_credit_3m)) t += ` (${P.s2(k.fsi_credit_3m)} over 3 months)`;
    if (num(k.fsi_credit_rang)) t += `, lower than on ${P.f0(100 - k.fsi_credit_rang)}% of days since 2000`;
    t += `. GZ spread ${P.f2(k.gz)}% and excess bond premium ${P.f2(k.ebp)}% in ${P.month(k.gz_mois)}.`;
    t += ' These are measures of the stress regime, not a high yield spread in basis points. Sources: Office of Financial Research; Board of Governors of the Federal Reserve System (Gilchrist and Zakrajšek).';
    if (num(k.val_fsi_corr)) t += ` Internal check: correlation with the ICE BofA HY spread of ${P.f2(k.val_fsi_corr)} (OFR, weekly) and ${P.f2(k.val_gz_corr)} (GZ, monthly).`;
    el.textContent = t;
  });

  // ------------------------------------------------------------ longs encombrés aux prix 13F
  legend('lg-px-13f', [['Crowded long basket', C[0]], ['S&P 500 (SPDR)', C[1]]]);
  dash.draw('ch-px-13f', (el) => {
    if (fail(el, 'px_13f', 'Failed to load.')) return;
    const r = P.rows('px_13f') || [];
    if (!r.length) { el.textContent = 'Unavailable.'; return; }
    const base = { fin: r[0].debut, indice: 100, indice_spy: 100 };
    const s = [base, ...r];
    window.pcmLines(el, [
      { name: 'Basket', color: C[0], points: pts(s, 'indice', (d) => d.fin) },
      { name: 'S&P 500', color: C[1], points: pts(s, 'indice_spy', (d) => d.fin) },
    ], { fmt: P.f0, fmtTip: P.f1, unit: '', ref: 100, markers: true,
      dateLabel: (i) => (i === 0 ? `${ql(s[0].fin)} · base 100` : `${ql(s[i].fin)} · quarter gap ${P.s1(s[i].ecart)} pts`) });
  });
  dash.draw('px-13f-note', (el) => {
    const k = K(); if (!k || !num(k.p13_ecart)) { el.textContent = '—'; return; }
    let t = `Latest known quarter, ${ql(k.p13_debut)} → ${ql(k.p13_fin)} (published on ${P.date(k.p13_connu_le)}): basket ${P.s1(k.p13_retour)}%, S&P 500 ${P.s1(k.p13_spy)}%, i.e. ${P.s1(k.p13_ecart)} pts; ${P.s1(k.p13_ecart_4t)} pts over four quarters.`;
    t += ' Price returns, excluding dividends and spin-offs; a very negative gap over a quarter is, with hindsight, the sign of deleveraging. Source: SEC EDGAR, 13F-HR.';
    if (num(k.val_13f_corr)) t += ` Internal check: correlation of ${P.f2(k.val_13f_corr)} with the same basket valued at market prices, median gap ${P.f1(k.val_13f_ecart_abs_med)} pt per quarter.`;
    el.textContent = t;
  });
})();
