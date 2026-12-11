// Proxies publics : décote implicite des rachats de BDC (SEC), stress de crédit (OFR, Réserve fédérale), longs encombrés
// aux prix 13F (SEC). Mêmes dessins dans les deux versions ; la version publique reçoit les jeux sans les colonnes
// de contrôle (val_*, marche_*, hy, retour_cours) : les phrases de contrôle disparaissent alors d'elles-mêmes.
(() => {
  const P = window.pcm;
  const C = dash.colors;
  const num = P.isNum;
  const K = () => { const r = P.rows('px_chiffres'); return r && r[0]; };
  const ql = (s) => (s ? `T${Math.ceil(+s.slice(5, 7) / 3)} ${s.slice(0, 4)}` : '—');
  const fail = (el, id, msg) => { if (P.status(id) === 'error') { el.textContent = msg; return true; } return false; };
  const legend = (name, items) => dash.draw(name, (el) => {
    el.replaceChildren();
    items.forEach(([lab, col]) => { const s = document.createElement('span'); const i = document.createElement('i'); i.className = 'pcm-line'; i.style.background = col; s.append(i, lab); el.append(s); });
  });
  const pts = (r, f, dateF) => r.map((d) => [P.parse(dateF(d)), num(d[f]) ? +d[f] : null]);

  // ------------------------------------------------------------ décote implicite
  legend('lg-px-decote', [['Rachats', C[0]], ['Émissions', C[1]]]);
  dash.draw('ch-px-decote', (el) => {
    if (fail(el, 'px_decote', 'Échec du chargement.')) return;
    const r = (P.rows('px_decote') || []).filter((d) => d.trimestre >= '2022-01-01');
    if (!r.length) { el.textContent = '—'; return; }
    window.pcmLines(el, [
      // un trimestre à une seule observation est trop bruité pour une médiane : point non tracé
      { name: 'Rachats', color: C[0], points: pts(r, 'rachat_med', (d) => d.trimestre).map((p, i) => (r[i].n_rachat >= 2 ? p : [p[0], null])) },
      { name: 'Émissions', color: C[1], points: pts(r, 'emission_med', (d) => d.trimestre).map((p, i) => (r[i].n_emission >= 2 ? p : [p[0], null])) },
    ], { fmt: P.f0, fmtTip: P.f1, unit: '% de la NAV', zero: true, markers: true, dateLabel: (i) => `${ql(r[i].trimestre)} · ${r[i].n_rachat} rachat(s), ${r[i].n_emission} émission(s)` });
  });
  dash.draw('px-decote-note', (el) => {
    const k = K(); if (!k || !num(k.dec_rachat_med)) { el.textContent = '—'; return; }
    const rows = P.rows('px_decote') || [];
    const last = rows.find((d) => d.trimestre === k.dec_dernier_trimestre);
    let t = `${ql(k.dec_trimestre)} : ${k.dec_n_rachat} BDC cotées ont racheté leurs actions à ${P.f1(-k.dec_rachat_med)} % sous leur NAV, en médiane`;
    t += num(k.dec_emission_med) ? ` ; ${k.dec_n_emission} en ont émis à ${P.f1(k.dec_emission_med)} % au-dessus.` : '.';
    if (last && k.dec_dernier_trimestre > k.dec_trimestre) t += ` ${ql(k.dec_dernier_trimestre)} en cours de dépôt : ${last.n_rachat} rachat(s) et ${last.n_emission} émission(s) déclarés à ce jour.`;
    t += ' Limite : seules les BDC qui rachètent ou émettent apparaissent, et elles rachètent surtout quand la décote est forte. Source : SEC EDGAR, 10-Q et 10-K.';
    if (num(k.val_dec_ecart_abs_med)) t += ` Contrôle interne : écart médian de ${P.f1(k.val_dec_ecart_abs_med)} pt avec la décote calculée sur les cours du même trimestre (${k.val_dec_n} observations), biais ${P.s1(k.val_dec_biais_med)} pt.`;
    el.textContent = t;
  });

  // tuile : la date du trimestre et du dernier dépôt est mise en avant, le chiffre a plusieurs mois de retard
  dash.draw('t-px-dec', (el) => { const k = K(); el.textContent = k && num(k.dec_rachat_med) ? P.f1(+k.dec_rachat_med) : '—'; });
  dash.draw('t-px-dec-d', (el) => {
    const k = K(); el.replaceChildren(); if (!k || !num(k.dec_rachat_med)) { el.textContent = '—'; return; }
    const s = document.createElement('span'); s.className = 'pcm-warn'; s.textContent = `${ql(k.dec_trimestre)}, ${k.dec_n_rachat} BDC`;
    el.append(s, ` · dernier dépôt le ${P.date(k.dec_depot)}`);
  });

  // ------------------------------------------------------------ stress de crédit
  dash.draw('ch-px-ofr', (el) => {
    if (fail(el, 'px_stress', 'Échec du chargement.')) return;
    const r = (P.rows('px_stress') || []).filter((d) => d.date >= '2019-01-01');
    if (!r.length) { el.textContent = '—'; return; }
    window.pcmLines(el, [{ name: 'Crédit (OFR)', color: C[0], points: pts(r, 'credit', (d) => d.date) }],
      { fmt: P.f0, fmtTip: P.f2, unit: '', zero: true, h: 170 });
  });
  legend('lg-px-gz', [['Spread GZ', C[0]], ['Excess bond premium', C[1]]]);
  dash.draw('ch-px-gz', (el) => {
    if (fail(el, 'px_gz', 'Échec du chargement.')) return;
    const r = (P.rows('px_gz') || []).filter((d) => d.mois >= '2019-01');
    if (!r.length) { el.textContent = '—'; return; }
    window.pcmLines(el, [
      { name: 'Spread GZ', color: C[0], points: pts(r, 'gz', (d) => `${d.mois}-01`) },
      { name: 'Excess bond premium', color: C[1], points: pts(r, 'ebp', (d) => `${d.mois}-01`) },
    ], { fmt: P.f0, fmtTip: P.f2, unit: '%', zero: true, h: 170, dateLabel: (i) => r[i].mois.split('-').reverse().join('/') });
  });
  dash.draw('px-stress-note', (el) => {
    const k = K(); if (!k || !num(k.fsi_credit)) { el.textContent = '—'; return; }
    let t = `Au ${P.date(k.fsi_date)}, composante crédit de l'OFR : ${P.f2(k.fsi_credit)}`;
    if (num(k.fsi_credit_3m)) t += ` (${P.s2(k.fsi_credit_3m)} sur 3 mois)`;
    if (num(k.fsi_credit_rang)) t += `, plus bas que ${P.f0(100 - k.fsi_credit_rang)} % des jours depuis 2000`;
    t += `. Spread GZ ${P.f2(k.gz)} % et excess bond premium ${P.f2(k.ebp)} % en ${k.gz_mois.split('-').reverse().join('/')}.`;
    t += " Ce sont des mesures de régime de stress, pas un spread high yield en points de base. Sources : Office of Financial Research ; Board of Governors of the Federal Reserve System (Gilchrist et Zakrajšek).";
    if (num(k.val_fsi_corr)) t += ` Contrôle interne : corrélation avec le spread HY ICE BofA de ${P.f2(k.val_fsi_corr)} (OFR, hebdomadaire) et ${P.f2(k.val_gz_corr)} (GZ, mensuel).`;
    el.textContent = t;
  });

  // ------------------------------------------------------------ longs encombrés aux prix 13F
  legend('lg-px-13f', [['Panier long encombré', C[0]], ['S&P 500 (SPDR)', C[1]]]);
  dash.draw('ch-px-13f', (el) => {
    if (fail(el, 'px_13f', 'Échec du chargement.')) return;
    const r = P.rows('px_13f') || [];
    if (!r.length) { el.textContent = 'Indisponible.'; return; }
    const base = { fin: r[0].debut, indice: 100, indice_spy: 100 };
    const s = [base, ...r];
    window.pcmLines(el, [
      { name: 'Panier', color: C[0], points: pts(s, 'indice', (d) => d.fin) },
      { name: 'S&P 500', color: C[1], points: pts(s, 'indice_spy', (d) => d.fin) },
    ], { fmt: P.f0, fmtTip: P.f1, unit: '', ref: 100, markers: true,
      dateLabel: (i) => (i === 0 ? `${ql(s[0].fin)} · base 100` : `${ql(s[i].fin)} · écart du trimestre ${P.s1(s[i].ecart)} pts`) });
  });
  dash.draw('px-13f-note', (el) => {
    const k = K(); if (!k || !num(k.p13_ecart)) { el.textContent = '—'; return; }
    let t = `Dernier trimestre connu, ${ql(k.p13_debut)} → ${ql(k.p13_fin)} (publié le ${P.date(k.p13_connu_le)}) : panier ${P.s1(k.p13_retour)} %, S&P 500 ${P.s1(k.p13_spy)} %, soit ${P.s1(k.p13_ecart)} pts ; ${P.s1(k.p13_ecart_4t)} pts sur quatre trimestres.`;
    t += " Rendements de prix, hors dividendes et scissions ; un écart très négatif sur un trimestre est le signe, a posteriori, d'un désendettement. Source : SEC EDGAR, 13F-HR.";
    if (num(k.val_13f_corr)) t += ` Contrôle interne : corrélation de ${P.f2(k.val_13f_corr)} avec le même panier valorisé aux cours de marché, écart médian ${P.f1(k.val_13f_ecart_abs_med)} pt par trimestre.`;
    el.textContent = t;
  });
})();
