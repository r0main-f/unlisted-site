// Fonds importés par l'utilisateur (hedge funds, fonds fermés, autres) : lecture d'un tableau de rendements, de NAV ou de flux,
// track-record calculé comme dans wc_perf.py, conditions de rachat saisies à la main.
// Tout reste dans le navigateur (localStorage) : aucun appel réseau dans ce fichier.
// Expose window.pcmOwn : { fiches, perf, series, version, ui, lire, fonds, regle } ; repris par portefeuille.js, performance.js et liquidation.js.
(() => {
  const P = window.pcm;
  const KEY = 'pcm-own-funds-v1';
  const CLASSES = ['Private credit', 'Private equity', 'Real estate', 'Hedge funds', 'Other'];
  const FREQ = [['', 'Not entered'], ['1', 'Monthly or quarterly'], ['2', 'Half-yearly'], ['4', 'Yearly'], ['0', 'No redemption (closed-end)']];
  const num = (v) => P.isNum(v);
  const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const qi = (k) => +k.slice(0, 4) * 4 + (+k.slice(6)) - 1;
  const qk = (i) => `${Math.floor(i / 4)}-T${(i % 4) + 1}`;
  const mean = (v) => v.reduce((a, b) => a + b, 0) / v.length;
  const sd = (v) => { const m = mean(v); return Math.sqrt(v.reduce((a, x) => a + (x - m) ** 2, 0) / (v.length - 1)); };
  const median = (xs) => { const v = xs.filter(num).map(Number).sort((a, b) => a - b); if (!v.length) return null; const m = Math.floor(v.length / 2); return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2; };

  // ------------------------------------------------------------------ stockage
  let V = 1;
  let L = (() => { try { const x = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(x) ? x.filter((f) => f && f.id && f.nom) : []; } catch (e) { return []; } })();
  const save = () => { V += 1; try { localStorage.setItem(KEY, JSON.stringify(L)); return true; } catch (e) { return false; } };

  // ------------------------------------------------------------------ lecture d'un texte
  class Refus extends Error { constructor(m, detail) { super(m); this.detail = detail; } }   // detail : nom ou valeur en cause, jamais traduit
  const decoupe = (txt) => {
    const lignes = txt.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim());
    if (lignes.length < 2) throw new Refus('At least a header line and one line of data are needed.');
    const sep = lignes[0].includes('\t') ? '\t' : lignes[0].includes(';') ? ';' : ',';
    const T = lignes.map((l) => {
      const out = []; let cur = '', q = false;
      for (let i = 0; i < l.length; i++) {
        const c = l[i];
        if (c === '"') { if (q && l[i + 1] === '"') { cur += '"'; i += 1; } else q = !q; } else if (c === sep && !q) { out.push(cur.trim()); cur = ''; } else cur += c;
      }
      out.push(cur.trim()); return out;
    });
    return { sep, T };
  };
  // séparateur décimal déterminé sur tout le fichier, jamais valeur par valeur
  const lecteur = (vals, flux) => {
    const v = vals.map((x) => x.replace(/[\s\u00A0\u202F%$€]/g, '').replace(/^[−–]/, '-')).filter(Boolean);
    const virg = v.filter((x) => x.includes(',')), pts = v.filter((x) => x.includes('.'));
    let dec = '.';
    if (virg.length) {
      const deux = v.filter((x) => x.includes(',') && x.includes('.'));
      if (deux.length) dec = deux.every((x) => x.lastIndexOf(',') > x.lastIndexOf('.')) ? ',' : '.';
      else if (virg.some((x) => !/,\d{3}$/.test(x.replace(/\)$/, '')))) dec = ',';
      else if (pts.length) dec = '.';
      else if (flux) throw new Refus('Amounts such as 1,234 can be read two ways: write them without a thousands separator.');
      else dec = ',';
    }
    return (s) => {
      let x = String(s).replace(/[\s\u00A0\u202F%$€]/g, '').replace(/^[−–]/, '-');
      if (!x || /^(-|n\/?a|nan)$/i.test(x)) return null;
      const neg = /^\(.*\)$/.test(x); if (neg) x = x.slice(1, -1);
      x = dec === ',' ? x.replace(/\./g, '').replace(',', '.') : x.replace(/,/g, '');
      if (!/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(x)) throw new Refus('Value not read as a number:', s);
      return neg ? -(+x) : +x;
    };
  };
  const MOIS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  // { a, m, j } ; j nul si le jour n'est pas donné ; t : trimestre seul
  const dates = (S) => {
    const sl = S.map((s) => s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})$/)).filter(Boolean);
    const jm = sl.some((m) => +m[1] > 12), mj = sl.some((m) => +m[2] > 12);
    if (jm && mj) throw new Refus('Dates mix two formats: use YYYY-MM-DD.');
    if (sl.length && !jm && !mj) throw new Refus('Day and month cannot be told apart in these dates: use YYYY-MM-DD.');
    const an = (x) => (x.length === 2 ? 2000 + +x : +x);
    return S.map((s) => {
      let m, o = null;
      if ((m = s.match(/^(\d{4})[-/.](\d{1,2})(?:[-/.](\d{1,2}))?(?:[T ].*)?$/))) o = { a: +m[1], m: +m[2], j: m[3] ? +m[3] : null };
      else if ((m = s.match(/^(\d{4})[- ]?[TQ]([1-4])$/i))) o = { a: +m[1], m: +m[2] * 3, j: null, t: true };
      else if ((m = s.match(/^[TQ]([1-4])[- ]?(\d{4})$/i))) o = { a: +m[2], m: +m[1] * 3, j: null, t: true };
      else if ((m = s.match(/^(\d{1,2})[/.-](\d{4})$/))) o = { a: +m[2], m: +m[1], j: null };
      else if ((m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})$/))) o = jm ? { a: an(m[3]), m: +m[2], j: +m[1] } : { a: an(m[3]), m: +m[1], j: +m[2] };
      else if ((m = s.match(/^(?:(\d{1,2})[- ])?([A-Za-z]{3})[a-z]*[-. ]+(\d{4}|\d{2})$/)) && MOIS.includes(m[2].toLowerCase())) o = { a: an(m[3]), m: MOIS.indexOf(m[2].toLowerCase()) + 1, j: m[1] ? +m[1] : null };
      if (!o || o.m < 1 || o.m > 12 || o.a < 1970 || o.a > 2100 || (o.j !== null && (o.j < 1 || o.j > 31))) throw new Refus('Date not read:', s);
      return o;
    });
  };
  const qde = (o) => `${o.a}-T${Math.ceil(o.m / 3)}`;
  const jour = (o) => Date.UTC(o.a, o.m - 1, o.j || new Date(Date.UTC(o.a, o.m, 0)).getUTCDate());
  // plus longue suite de trimestres sans trou qui finit au dernier trimestre (comme wc_perf.py)
  const contigu = (s) => {
    const ks = Object.keys(s).sort(); if (!ks.length) return {};
    const o = {}; let i = qi(ks[ks.length - 1]); while (s[qk(i)] !== undefined) { o[qk(i)] = s[qk(i)]; i -= 1; }
    return Object.fromEntries(Object.entries(o).sort());
  };

  // tableau large : date, puis une colonne par fonds. unite : 'pct', 'dec' ou 'nav'
  const rendements = ({ T }, unite) => {
    const noms = T[0].slice(1); if (!noms.length || noms.some((n) => !n)) throw new Refus('The first line must give a name to every column.');
    const R = T.slice(1), D = dates(R.map((r) => r[0] || '')), lit = lecteur(R.flatMap((r) => r.slice(1)), false);
    const cle = D.map((o) => (o.t ? qde(o) : `${o.a}-${String(o.m).padStart(2, '0')}`));
    if (new Set(cle).size !== cle.length) throw new Refus('Two lines fall in the same month or quarter: one line per period is needed.');
    return noms.map((nom, j) => {
      const X = R.map((r, i) => ({ o: D[i], v: lit(r[j + 1] ?? '') })).filter((x) => x.v !== null).sort((a, b) => jour(a.o) - jour(b.o));
      if (!X.length) throw new Refus('No value in this column:', nom);
      const parQ = {}; X.forEach((x) => { (parQ[qde(x.o)] ??= []).push(x); });
      const mensuel = Object.values(parQ).some((v) => v.length > 1), s = {};
      if (unite === 'nav') {
        if (X.some((x) => x.v <= 0)) throw new Refus('NAV at or below zero in this column:', nom);
        const fin = {}; X.forEach((x) => { if (x.o.m % 3 === 0) fin[qde(x.o)] = x.v; });
        Object.keys(fin).forEach((k) => { const a = fin[qk(qi(k) - 1)]; if (a) s[k] = 100 * (fin[k] / a - 1); });
      } else {
        const f = unite === 'dec' ? 100 : 1;
        if (X.some((x) => x.v * f <= -100)) throw new Refus('Return at or below −100%, check the unit. Column:', nom);
        Object.entries(parQ).forEach(([k, v]) => { if (!mensuel || v.length === 3) s[k] = 100 * (v.reduce((a, x) => a * (1 + x.v * f / 100), 1) - 1); });
      }
      const c = contigu(s); if (!Object.keys(c).length) throw new Refus('No complete quarter in this column:', nom);
      let m = null;   // rendements mensuels des mêmes trimestres, gardés pour les tests qui demandent plus de points
      if (mensuel) {
        const V = {}; X.forEach((x) => { V[x.o.a * 12 + x.o.m - 1] = x.v; }); m = {};
        Object.keys(V).forEach((k) => { const i = +k, a = V[i - 1], r = unite === 'nav' ? (a ? 100 * (V[i] / a - 1) : null) : V[i] * (unite === 'dec' ? 100 : 1), mo = i % 12 + 1, an = Math.floor(i / 12); if (r !== null && c[`${an}-T${Math.ceil(mo / 3)}`] !== undefined) m[`${an}-${String(mo).padStart(2, '0')}`] = r; });
      }
      const petits = unite === 'pct' && Math.max(...X.map((x) => Math.abs(x.v))) < 0.2;
      return { nom, genre: unite === 'nav' ? 'nav' : 'returns', s: c, m, alerte: petits ? 'Every return is below 0.2%, check that the file is not in decimals. Column:' : null };
    });
  };

  // flux : fund, date, type, amount. type : call, distribution ou nav
  const TYPES = [[/^(call|capital call|contribution|paid[- ]?in|drawdown|appel)/i, 'c'], [/^(dist|distribution)/i, 'd'], [/^(nav|valuation|value|net asset)/i, 'n']];
  const tri = (F) => {   // taux annuel qui annule la valeur actuelle des flux
    const t0 = F[0][0], van = (r) => F.reduce((a, [t, v]) => a + v / (1 + r) ** ((t - t0) / 31557600000), 0);
    let a = -0.99, b = 10, fa = van(a); if (!(F.some((x) => x[1] < 0) && F.some((x) => x[1] > 0)) || fa * van(b) > 0) return null;
    for (let i = 0; i < 200; i++) { const m = (a + b) / 2, fm = van(m); if (fa * fm <= 0) b = m; else { a = m; fa = fm; } }
    return 100 * (a + b) / 2;
  };
  const flux = ({ T }) => {
    const h = T[0].map((x) => x.toLowerCase()), col = (re) => h.findIndex((x) => re.test(x));
    const c = [col(/fund|name|fonds/), col(/date/), col(/type/), col(/amount|montant|value/)];
    if (c.some((i) => i < 0)) throw new Refus('The first line must contain: fund, date, type, amount.');
    const R = T.slice(1), D = dates(R.map((r) => r[c[1]] || '')), lit = lecteur(R.map((r) => r[c[3]] || ''), true), G = new Map();
    R.forEach((r, i) => {
      const ty = (TYPES.find(([re]) => re.test(r[c[2]] || '')) || [])[1]; if (!ty) throw new Refus('Use call, distribution or nav. Type not read:', r[c[2]] || '');
      const v = lit(r[c[3]] || ''); if (v === null) return;
      const nom = r[c[0]]; if (!nom) throw new Refus('A line has no fund name.');
      if (!G.has(nom)) G.set(nom, []);
      G.get(nom).push({ t: jour(D[i]), q: qde(D[i]), finQ: D[i].m % 3 === 0, ty, v: Math.abs(v) });
    });
    return [...G].map(([nom, X]) => {
      X.sort((a, b) => a.t - b.t);
      const navs = X.filter((x) => x.ty === 'n'), dn = navs[navs.length - 1]; if (!dn) throw new Refus('The latest NAV is needed. Missing for:', nom);
      const som = (ty, f = () => true) => X.filter((x) => x.ty === ty && f(x)).reduce((a, x) => a + x.v, 0);
      const pi = som('c'), di = som('d'); if (!pi) throw new Refus('No capital call for:', nom);
      // NAV ramenée à aujourd'hui : appels et distributions postérieurs à la dernière valorisation
      const apres = (x) => x.t > dn.t, nav = Math.max(0, dn.v + som('c', apres) - som('d', apres));
      const fl = X.filter((x) => x.ty !== 'n').map((x) => [x.t, x.ty === 'c' ? -x.v : x.v]);
      const s = {}, fin = {}; navs.forEach((x) => { if (x.finQ) fin[x.q] = x.v; });
      Object.keys(fin).forEach((k) => {   // Dietz modifié, flux pondérés par la part du trimestre restante
        const a = fin[qk(qi(k) - 1)]; if (!(a > 0)) return;
        const i = qi(k), t0 = Date.UTC(Math.floor(i / 4), (i % 4) * 3, 0), t1 = Date.UTC(Math.floor(i / 4), (i % 4) * 3 + 3, 0);
        const fq = X.filter((x) => x.ty !== 'n' && x.t > t0 && x.t <= t1).map((x) => [(t1 - x.t) / (t1 - t0), x.ty === 'c' ? x.v : -x.v]);
        const base = a + fq.reduce((z, [w, v]) => z + w * v, 0); if (base > 0) s[k] = 100 * (fin[k] - a - fq.reduce((z, [, v]) => z + v, 0)) / base;
      });
      return { nom, genre: 'flows', s: contigu(s), montant: nav,
        k: { appele: pi, distribue: di, nav, tvpi: (di + nav) / pi, dpi: di / pi, tri: tri([...fl, [Math.max(dn.t, X[X.length - 1].t), nav]].sort((a, b) => a[0] - b[0])) } };
    });
  };
  const lire = (txt, unite) => { const d = decoupe(txt); return unite === 'flux' ? flux(d) : rendements(d, unite); };

  // ------------------------------------------------------------------ track-record : mêmes formules que wc_perf.py
  const autocorr = (x) => { const m = mean(x), v = x.reduce((a, b) => a + (b - m) ** 2, 0); return v ? x.slice(1).reduce((a, b, i) => a + (b - m) * (x[i] - m), 0) / v : 0; };
  const stats = (f) => {
    const ks = Object.keys(f.s).sort(), xs = ks.map((k) => f.s[k]), n = xs.length;
    const o = { cik: f.id, vehicule: f.nom, classe: f.classe, trimestres: n, debut: ks[0] || null, fin: ks[n - 1] || null, source_rendement: null,
      dette_nav: num(f.dette) ? +f.dette : null, dette_base: 'net assets', limite_dette_nav: null, marge_actifs: null, marge_nav: null, vol: null, vol_delissee: null, lissage: null, importe: true };
    const an = (v) => 100 * (v.reduce((a, x) => a * (1 + x / 100), 1) ** (4 / v.length) - 1);
    [['r_1a', 4], ['r_3a', 12], ['r_5a', 20]].forEach(([c, m]) => { o[c] = n >= m ? an(xs.slice(-m)) : null; });
    let c = 1, top = 1, bas = 0; xs.forEach((x) => { c *= 1 + x / 100; top = Math.max(top, c); bas = Math.min(bas, c / top - 1); });
    o.perte_max = n ? 100 * bas : null; o.pire_trim = n ? Math.min(...xs) : null; o.part_neg = n ? 100 * xs.filter((x) => x < 0).length / n : null;
    // ρ : moyenne du fonds et de la médiane de sa classe ; pour les hedge funds et autres, sans classe de référence, le fonds seul
    const med = median((P.rows('wc_perf') || []).filter((p) => p.classe === f.classe).map((p) => p.lissage)), ac = n >= 12 ? autocorr(xs) : null;
    const rho = Math.min(0.7, Math.max(0, ac === null ? med ?? 0 : med === null ? ac : (ac + med) / 2));
    o.lissage = ac;
    const del = xs.map((x, i) => (i ? (x - rho * xs[i - 1]) / (1 - rho) : null));
    if (n >= 8) { o.vol = 2 * sd(xs.slice(1)); o.vol_delissee = 2 * sd(del.slice(1)); }
    return { o, m: new Map(ks.map((k, i) => [k, { r: xs[i], d: del[i] }])) };
  };
  let memo = null;
  const calc = () => { const base = P.rows('wc_perf'); if (!memo || memo.V !== V || memo.base !== base) memo = { V, base, L: L.map((f) => [f.id, stats(f)]) }; return memo.L; };

  // ligne du même format que wc_fiches, pour les positions
  const fiches = () => L.map((f) => ({ cik: f.id, vehicule: f.nom, classe: f.classe, type: 'Imported fund', gerant: null, taille_md: null, importe: true,
    statut_liquidite: f.freq === '0' ? 'Closed-end' : f.freq ? 'Contract terms' : 'Terms not entered', conditions: { freq: f.freq || '', preavis: +f.preavis || 0, gate: +f.gate || 0, bloque: +f.bloque || 0, fin: f.fin || '' },
    non_appele: +f.non_appele || 0, montant_lu: f.montant ?? null, constats: '', constats_niveaux: '' }));

  // ------------------------------------------------------------------ interface : dans la carte « Positions »
  const ui = (change) => {
    const box = mk('details', ''); box.append(mk('summary', 'pcm-sub', 'Import your own funds'));
    if (L.length) box.open = true;
    const dans = mk('div', ''); box.append(dans);
    const sel = (opts, v, fn) => { const s = mk('select', 'dash-select'); opts.forEach(([k, t]) => { const o = mk('option', '', t); o.value = k; s.append(o); }); s.value = v; s.addEventListener('change', () => fn(s.value)); return s; };
    const lbl = (t, ctl) => { const l = mk('label', 'pcm-sub'); l.style.cssText = 'display:flex;flex-direction:column;gap:4px'; l.append(t, ctl); return l; };
    const bt = (t, fn) => { const x = mk('button', 'dash-select', t); x.type = 'button'; x.style.cssText = 'cursor:pointer;background-image:none'; x.addEventListener('click', fn); return x; };
    let unite = 'pct'; const msg = mk('div', '');
    const EX = { pct: 'date,Fund A,Fund B\n2025-01,1.2,0.4\n2025-02,-0.6,0.5', dec: 'date,Fund A,Fund B\n2025-01,0.012,0.004\n2025-02,-0.006,0.005', nav: 'date,Fund A\n2025-03-31,102.4\n2025-06-30,104.1',
      flux: 'fund,date,type,amount\nFund C,2022-03-15,call,2.0\nFund C,2024-06-30,distribution,0.5\nFund C,2026-09-30,nav,2.3' };
    const ta = mk('textarea', 'dash-select'); ta.rows = 5; ta.style.cssText = 'width:100%;background-image:none;font-family:inherit'; ta.setAttribute('translate', 'no'); ta.placeholder = EX.pct;
    ta.setAttribute('aria-label', 'Data to import');
    const fic = mk('input', 'pcm-sub'); fic.type = 'file'; fic.accept = '.csv,.txt,.tsv';
    fic.addEventListener('change', () => { const f = fic.files && fic.files[0]; if (f) f.text().then((t) => { ta.value = t; }); });
    const note = (t, cls, detail) => { const p = mk('p', cls || 'pcm-note'); p.append(mk('span', '', t)); if (detail) { const s = mk('span', '', detail); s.setAttribute('translate', 'no'); p.append(' ', s); } return p; };
    const importer = () => {
      msg.replaceChildren();
      let N; try { N = lire(ta.value, unite); } catch (e) { if (!(e instanceof Refus)) throw e; msg.append(note(e.message, 'pcm-bad', e.detail), note('Nothing was imported.')); return; }
      N.forEach((x) => {
        const id = `own:${x.nom.toLowerCase()}`, old = L.find((f) => f.id === id), f = old || { id, nom: x.nom, classe: unite === 'flux' ? 'Private equity' : 'Hedge funds', freq: unite === 'flux' ? '0' : '' };
        f.genre = x.genre; f.s = x.s; f.m = x.m || null; f.k = x.k || null; f.montant = x.montant ?? null;
        if (!old) L.push(f);
        if (x.alerte) msg.append(note(x.alerte, 'pcm-warn', x.nom));
      });
      const ok = save(); msg.prepend(note(`Funds read: ${N.length}. Enter their terms, then add them to the positions above.`));
      if (!ok) msg.append(note('This browser refuses to store the data: it will be lost when the page closes.', 'pcm-warn'));
      ta.value = ''; tables(); change();
    };
    const intro = mk('div', '');
    intro.append(note('Monthly or quarterly returns, NAV per share, or the cash flows of a closed-end fund. Amounts in $m. The data stay in this browser: nothing is sent, and clearing the browser’s data deletes them.'));
    const barre = mk('div'); barre.style.cssText = 'display:flex;flex-wrap:wrap;gap:var(--cds-gap-sm);align-items:end;margin:var(--cds-gap-sm) 0';
    barre.append(lbl('Content', sel([['pct', 'Returns, in %'], ['dec', 'Returns, as decimals'], ['nav', 'NAV per share'], ['flux', 'Cash flows and NAV']], unite, (v) => { unite = v; ta.placeholder = EX[v]; })), lbl('CSV file', fic));
    intro.append(barre, ta, bt('Import', importer), msg);
    const T = mk('div', ''); dans.append(intro, T);

    const tab = (heads) => {
      const w = mk('div', 'pcm-tablewrap'), t = mk('table', 'pcm-table'), hr = t.createTHead().insertRow(), tb = t.createTBody();
      heads.forEach(([x, l]) => hr.append(mk('th', l ? 'pcm-l' : '', x))); w.append(t);
      return { w, row: (cs) => { const tr = tb.insertRow(); cs.forEach((v, i) => { const td = tr.insertCell(); if (heads[i][1]) td.className = 'pcm-l'; if (v instanceof Node) td.append(v); else td.textContent = v; }); } };
    };
    const nomNode = (f) => { const s = mk('span', '', f.nom); s.setAttribute('translate', 'no'); return s; };
    const tables = () => {
      T.replaceChildren(); if (!L.length) return;
      const S = new Map(calc()), p = (v) => (num(v) ? `${P.s1(v)}%` : '—'), q = (v) => (num(v) ? `${P.f1(v)}%` : '—'), x = (v) => (num(v) ? `${P.f2(v)}x` : '—');
      const a = tab([['Fund', 1], ['Quarters'], ['Last quarter'], ['Last year'], ['3 years, a year'], ['Volatility'], ['Smoothing removed'], ['Largest fall'], ['TVPI'], ['DPI'], ['IRR']]);
      L.forEach((f) => { const o = S.get(f.id).o, k = f.k || {}; a.row([nomNode(f), P.f0(o.trimestres), o.fin ? P.date(o.fin) : '—', p(o.r_1a), p(o.r_3a), q(o.vol), q(o.vol_delissee), p(o.perte_max), x(k.tvpi), x(k.dpi), p(k.tri)]); });
      const h = mk('h4', '', 'Track records of your funds'); T.append(h, a.w);
      if (L.some((f) => f.genre === 'nav')) T.append(note('NAV per share: distributions are not in the file, so the return is understated for funds that pay them.'));
      const b = tab([['Fund', 1], ['Asset class', 1], ['Redemptions', 1], ['Notice, days'], ['Gate, % of the holding'], ['Locked for, quarters'], ['Expected end', 1], ['Unfunded, $m'], ['Debt, % of net assets'], ['']]);
      const maj = (f, c) => (v) => { f[c] = v; save(); change(); };
      const AIDE = { preavis: 'Notice, days', gate: 'Gate, % of the holding', bloque: 'Locked for, quarters', non_appele: 'Unfunded, $m', dette: 'Debt, % of net assets' };
      const champ = (f, c, max) => { const i = mk('input', 'dash-select'); i.type = 'number'; i.min = '0'; if (max) i.max = String(max); i.step = 'any'; i.value = f[c] ?? ''; i.style.cssText = 'width:80px;background-image:none'; i.setAttribute('aria-label', AIDE[c]);
        i.addEventListener('change', () => maj(f, c)(i.value === '' ? '' : String(Math.min(max || Infinity, Math.max(0, +i.value || 0))))); return i; };
      const y0 = new Date().getUTCFullYear();
      const ans = [['', 'Not entered'], ...Array.from({ length: 12 }, (_, i) => [String(y0 + 1 + i), String(y0 + 1 + i)])];
      L.forEach((f) => b.row([nomNode(f), sel(CLASSES.map((c) => [c, c]), f.classe, (v) => { maj(f, 'classe')(v); tables(); }), sel(FREQ, f.freq || '', maj(f, 'freq')), champ(f, 'preavis', 730), champ(f, 'gate', 100), champ(f, 'bloque', 40),
        sel(ans, f.fin || '', maj(f, 'fin')), champ(f, 'non_appele'), champ(f, 'dette', 1000), bt('Delete', () => { L = L.filter((z) => z !== f); save(); tables(); change(f.id); })]));
      T.append(mk('h4', '', 'Terms, from the fund documents'), b.w,
        note('Gate: the most that can be redeemed at each date, as a share of your holding; leave empty if there is none. Expected end: closed-end funds only. Unfunded: what the fund can still call.'));
    };
    tables();
    return box;
  };

  window.pcmOwn = { fiches, perf: () => calc().map(([id, x]) => [id, x.o]), series: () => calc().map(([id, x]) => [id, x.m]), version: () => V, ui, lire,
    fonds: () => L, regle: (id, c, v) => { const f = L.find((x) => x.id === id); if (f) { f[c] = v; save(); } } };
})();
