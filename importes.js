// Fonds importés par l'utilisateur (hedge funds, fonds fermés, autres) : lecture d'un tableau de rendements, de NAV ou de flux,
// track-record calculé comme dans wc_perf.py, conditions de rachat saisies à la main.
// Tout reste dans le navigateur (localStorage) : aucun appel réseau dans ce fichier.
// Identité de chaque fonds (gérant, ISIN, ticker, LEI, CIK SEC, devise, domicile, forme, classe de parts, lancement) : lue dans le fichier
// (lignes d'identité sous l'en-tête, colonnes d'un fichier de flux, ou fichier d'identités) ou saisie dans le tableau. Chaque identifiant est
// vérifié ici (format, clé de contrôle) ; aucun n'est cherché ni complété en ligne : un ISIN ou un ticker absent reste absent.
// Expose window.pcmOwn : { fiches, perf, series, version, ui, lire, fonds, regle, identite } ; repris par portefeuille.js, performance.js et liquidation.js.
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

  // ------------------------------------------------------------------ identité
  const CHAMPS = [['gerant', 'Manager', /^(manager|asset manager|investment manager|sponsor|advis[eo]r|g[ée]rant|soci[ée]t[ée] de gestion)$/],
    ['isin', 'ISIN', /^isin( code)?$/], ['ticker', 'Ticker', /^(ticker|symbol|ticker symbol|bloomberg( ticker)?)$/], ['lei', 'LEI', /^lei( code)?$/],
    ['cik', 'SEC CIK', /^(sec )?cik$/], ['devise', 'Currency', /^(currency|ccy|devise|monnaie)$/], ['domicile', 'Domicile', /^(domicile|country of domicile|pays|pays de domicile)$/],
    ['forme', 'Legal form', /^(legal form|structure|vehicle type|wrapper|forme( juridique)?)$/], ['part', 'Share class', /^(share class|class of shares|classe de parts|classe)$/],
    ['lancement', 'Inception', /^(inception|inception date|launch|launch date|lancement|date de lancement)$/]];
  const champDe = (h) => { const x = String(h || '').trim().toLowerCase().replace(/[_\s]+/g, ' '); return (CHAMPS.find(([, , re]) => re.test(x)) || [])[0] || (/^asset class$/.test(x) ? 'classe' : null); };
  const chiffres = (x) => [...x].map((c) => (/\d/.test(c) ? c : String(c.charCodeAt(0) - 55))).join('');
  const luhn = (d) => { let t = 0; [...d].reverse().forEach((c, i) => { let v = +c; if (i % 2) { v *= 2; if (v > 9) v -= 9; } t += v; }); return t % 10 === 0; };
  const mod97 = (d) => [...d].reduce((r, c) => (r * 10 + +c) % 97, 0);
  const REGION = (() => { try { return new Intl.DisplayNames(['en'], { type: 'region', fallback: 'none' }); } catch (e) { return null; } })();
  const DEVISES = (() => { try { return new Set(Intl.supportedValuesOf('currency')); } catch (e) { return null; } })();
  const texte = (v) => String(v).replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
  // valeur normalisée, null si vide ; Refus si elle ne peut pas être juste
  const norme = (c, v) => {
    if (v === null || v === undefined || !String(v).trim()) return null;
    const x = String(v).trim(), X = x.toUpperCase().replace(/\s+/g, '');
    if (c === 'isin') { if (!/^[A-Z]{2}[A-Z0-9]{9}\d$/.test(X)) throw new Refus('An ISIN has 12 characters: two letters, nine letters or digits, one check digit. Not read:', x);
      if (!luhn(chiffres(X))) throw new Refus('This ISIN fails its check digit: a character is wrong.', x); return X; }
    if (c === 'lei') { if (!/^[A-Z0-9]{18}\d{2}$/.test(X)) throw new Refus('A LEI has 20 characters, the last two digits. Not read:', x);
      if (mod97(chiffres(X)) !== 1) throw new Refus('This LEI fails its check digits: a character is wrong.', x); return X; }
    if (c === 'cik') { if (!/^\d{1,10}$/.test(X)) throw new Refus('A SEC CIK is a number of up to 10 digits. Not read:', x); return String(+X); }
    if (c === 'ticker') { const t = x.toUpperCase().replace(/\s+/g, ' '); if (!/^[A-Z0-9][A-Z0-9./:\- ]{0,29}$/.test(t)) throw new Refus('Ticker not read:', x); return t; }
    if (c === 'devise') { if (!/^[A-Z]{3}$/.test(X) || (DEVISES && !DEVISES.has(X))) throw new Refus('Use the three-letter ISO code of the currency (USD, EUR, CHF…). Not read:', x); return X; }
    if (c === 'domicile') { if (!/^[A-Z]{2}$/.test(X) || X === 'ZZ' || (REGION && !REGION.of(X))) throw new Refus('Use the two-letter ISO code of the country (US, LU, IE, KY…). Not read:', x); return X; }
    if (c === 'lancement') { const [o] = dates([x]); const d = `${o.a}-${String(o.m).padStart(2, '0')}${o.j && !o.t ? `-${String(o.j).padStart(2, '0')}` : ''}`;
      if (jour(o) > Date.now() + 864e5 * 31) throw new Refus('Inception date in the future:', x); return d; }
    if (c === 'classe') { const k = CLASSES.find((z) => z.toLowerCase() === x.toLowerCase()); if (!k) throw new Refus('Asset class not read: use Private credit, Private equity, Real estate, Hedge funds or Other.', x); return k; }
    return texte(x);
  };
  // identité d'un fonds : un champ par colonne reconnue ; deux valeurs différentes pour le même fonds sont refusées
  const ajoute = (id, nom, c, v) => { const n = norme(c, v); if (n === null) return; if (id[c] !== undefined && id[c] !== n) throw new Refus('Two different values of the same identity field for one fund:', `${nom}: ${id[c]}, ${n}`); id[c] = n; };
  // fichier d'identités : une ligne par fonds, première colonne (ou colonne fund / name) : le nom
  const identites = ({ T }) => {
    const h = T[0], cn = Math.max(0, h.findIndex((x) => /^(fund|fund name|name|fonds|nom)$/i.test(x.trim()))), cols = h.map((x, i) => (i === cn ? null : champDe(x)));
    if (!cols.some(Boolean)) throw new Refus('No identity column recognised. Use for example: fund, manager, isin, ticker, lei, cik, currency, domicile, legal form, share class, inception.');
    const vus = new Set();
    return T.slice(1).map((r) => {
      const nom = texte(r[cn] || ''); if (!nom) throw new Refus('A line has no fund name.');
      if (vus.has(nom.toLowerCase())) throw new Refus('This fund appears on two lines:', nom); vus.add(nom.toLowerCase());
      const id = {}; cols.forEach((c, i) => { if (c) ajoute(id, nom, c, r[i]); });
      return { nom, genre: 'identity', id };
    });
  };

  // tableau large : date, puis une colonne par fonds. unite : 'pct', 'dec' ou 'nav'
  const rendements = ({ T }, unite) => {
    const noms = T[0].slice(1); if (!noms.length || noms.some((n) => !n)) throw new Refus('The first line must give a name to every column.');
    // lignes d'identité (isin, ticker, currency…) entre l'en-tête et les données : première case reconnue comme un champ
    const ID = noms.map(() => ({})), R = T.slice(1).filter((r) => { const c = champDe(r[0]); if (!c) return true; noms.forEach((n, j) => ajoute(ID[j], n, c, r[j + 1])); return false; });
    if (!R.length) throw new Refus('At least a header line and one line of data are needed.');
    const D = dates(R.map((r) => r[0] || '')), lit = lecteur(R.flatMap((r) => r.slice(1)), false);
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
      return { nom, genre: unite === 'nav' ? 'nav' : 'returns', s: c, m, id: ID[j], alerte: petits ? 'Every return is below 0.2%, check that the file is not in decimals. Column:' : null };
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
    const R = T.slice(1), D = dates(R.map((r) => r[c[1]] || '')), lit = lecteur(R.map((r) => r[c[3]] || ''), true), G = new Map(), ID = new Map();
    const ci = h.map((x, i) => (c.includes(i) ? null : champDe(x)));
    R.forEach((r, i) => {
      const ty = (TYPES.find(([re]) => re.test(r[c[2]] || '')) || [])[1]; if (!ty) throw new Refus('Use call, distribution or nav. Type not read:', r[c[2]] || '');
      const v = lit(r[c[3]] || ''); if (v === null) return;
      const nom = r[c[0]]; if (!nom) throw new Refus('A line has no fund name.');
      if (!G.has(nom)) { G.set(nom, []); ID.set(nom, {}); }
      ci.forEach((k, j) => { if (k) ajoute(ID.get(nom), nom, k, r[j]); });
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
      return { nom, genre: 'flows', s: contigu(s), montant: nav, id: ID.get(nom),
        k: { appele: pi, distribue: di, nav, tvpi: (di + nav) / pi, dpi: di / pi, tri: tri([...fl, [Math.max(dn.t, X[X.length - 1].t), nav]].sort((a, b) => a[0] - b[0])) } };
    });
  };
  const lire = (txt, unite) => { const d = decoupe(txt); return unite === 'flux' ? flux(d) : unite === 'id' ? identites(d) : rendements(d, unite); };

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
  // contrôles d'un ensemble d'identités : refus (même ISIN ou LEI pour deux fonds) et remarques (CIK déjà suivi, préfixe ISIN)
  const croise = (liste) => {
    const R = [], par = (c) => { const m = new Map(); liste.forEach((f) => { const v = f.ident && f.ident[c]; if (v) m.set(v, [...(m.get(v) || []), f.nom]); }); return [...m].filter(([, n]) => n.length > 1); };
    par('isin').forEach(([v, n]) => R.push({ grave: true, t: 'The same ISIN is given to two funds:', d: `${v} (${n.join(', ')})` }));
    par('lei').forEach(([v, n]) => R.push({ grave: false, t: 'The same LEI is given to several funds, which is normal only for share classes of one fund:', d: `${v} (${n.join(', ')})` }));
    par('ticker').forEach(([v, n]) => R.push({ grave: false, t: 'The same ticker is given to two funds:', d: `${v} (${n.join(', ')})` }));
    const suivis = new Map((P.rows('wc_fiches') || []).map((x) => [String(x.cik), x.vehicule]));
    liste.forEach((f) => {
      const i = f.ident || {};
      if (i.cik && suivis.has(i.cik)) R.push({ grave: false, t: 'This SEC CIK is a vehicle already covered here: add it from the fund list to get its full sheet.', d: `${f.nom} → ${suivis.get(i.cik)}` });
      if (i.isin && i.domicile && !['XS', 'EU'].includes(i.isin.slice(0, 2)) && i.isin.slice(0, 2) !== i.domicile) R.push({ grave: false, t: 'The country of the ISIN and the domicile differ: check both.', d: `${f.nom}: ${i.isin}, ${i.domicile}` });
    });
    return R;
  };

  let memo = null;
  const calc = () => { const base = P.rows('wc_perf'); if (!memo || memo.V !== V || memo.base !== base) memo = { V, base, L: L.map((f) => [f.id, stats(f)]) }; return memo.L; };

  // ligne du même format que wc_fiches, pour les positions
  const fiches = () => L.map((f) => ({ cik: f.id, vehicule: f.nom, classe: f.classe, type: f.ident && f.ident.forme ? f.ident.forme : 'Imported fund', gerant: (f.ident && f.ident.gerant) || null, taille_md: null, importe: true,
    isin: (f.ident && f.ident.isin) || null, ticker: (f.ident && f.ident.ticker) || null, devise: (f.ident && f.ident.devise) || null,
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
      flux: 'fund,date,type,amount,currency\nFund C,2022-03-15,call,2.0,USD\nFund C,2024-06-30,distribution,0.5,USD\nFund C,2026-09-30,nav,2.3,USD',
      id: 'fund,manager,isin,ticker,lei,cik,currency,domicile,legal form,share class,inception\nFund A,Manager A,(ISIN),(ticker),(LEI),,USD,KY,Feeder fund,Class A,2019-06' };
    const ta = mk('textarea', 'dash-select'); ta.rows = 5; ta.style.cssText = 'width:100%;background-image:none;font-family:inherit'; ta.setAttribute('translate', 'no'); ta.placeholder = EX.pct;
    ta.setAttribute('aria-label', 'Data to import');
    const fic = mk('input', 'pcm-sub'); fic.type = 'file'; fic.accept = '.csv,.txt,.tsv';
    fic.addEventListener('change', () => { const f = fic.files && fic.files[0]; if (f) f.text().then((t) => { ta.value = t; }); });
    const note = (t, cls, detail) => { const p = mk('p', cls || 'pcm-note'); p.append(mk('span', '', t)); if (detail) { const s = mk('span', '', detail); s.setAttribute('translate', 'no'); p.append(' ', s); } return p; };
    const importer = () => {
      msg.replaceChildren();
      let N; try { N = lire(ta.value, unite); } catch (e) { if (!(e instanceof Refus)) throw e; msg.append(note(e.message, 'pcm-bad', e.detail), note('Nothing was imported.')); return; }
      // sur une copie : rien n'est enregistré si un contrôle croisé refuse
      const L2 = L.map((f) => ({ ...f, ident: { ...(f.ident || {}) } })), cree = [];
      N.forEach((x) => {
        const id = `own:${x.nom.toLowerCase()}`, isin = x.id && x.id.isin;
        const old = L2.find((f) => f.id === id) || (isin && L2.find((f) => f.ident.isin === isin));
        const f = old || { id, nom: x.nom, classe: unite === 'flux' ? 'Private equity' : 'Hedge funds', freq: unite === 'flux' ? '0' : '', genre: 'identity', s: {}, ident: {} };
        if (x.genre !== 'identity') { f.genre = x.genre; f.s = x.s; f.m = x.m || null; f.k = x.k || null; f.montant = x.montant ?? null; }
        const { classe, ...reste } = x.id || {}; Object.assign(f.ident, reste); if (classe) f.classe = classe;
        if (!old) { L2.push(f); cree.push(x.nom); }
        if (x.alerte) msg.append(note(x.alerte, 'pcm-warn', x.nom));
      });
      const C = croise(L2), refus = C.filter((c) => c.grave);
      if (refus.length) { msg.replaceChildren(...refus.map((c) => note(c.t, 'pcm-bad', c.d)), note('Nothing was imported.')); return; }
      L = L2; C.forEach((c) => msg.append(note(c.t, 'pcm-warn', c.d)));
      const ok = save(); msg.prepend(note(unite === 'id' ? `Identities read: ${N.length}, of which new funds without a track record: ${cree.length}.` : `Funds read: ${N.length}. Enter their terms, then add them to the positions above.`));
      if (!ok) msg.append(note('This browser refuses to store the data: it will be lost when the page closes.', 'pcm-warn'));
      ta.value = ''; tables(); change();
    };
    const intro = mk('div', '');
    intro.append(note('Monthly or quarterly returns, NAV per share, or the cash flows of a closed-end fund. Amounts in $m. The data stay in this browser: nothing is sent, and clearing the browser’s data deletes them.'));
    const barre = mk('div'); barre.style.cssText = 'display:flex;flex-wrap:wrap;gap:var(--cds-gap-sm);align-items:end;margin:var(--cds-gap-sm) 0';
    barre.append(lbl('Content', sel([['pct', 'Returns, in %'], ['dec', 'Returns, as decimals'], ['nav', 'NAV per share'], ['flux', 'Cash flows and NAV'], ['id', 'Fund identities']], unite, (v) => { unite = v; ta.placeholder = EX[v]; })), lbl('CSV file', fic));
    intro.append(barre, ta, note('Identity: in a returns file, lines such as isin, ticker, currency or manager can follow the header line, one value per fund; in a cash-flow file, as extra columns; or on its own, one line per fund. ISIN and LEI are checked against their check digits; nothing is looked up online, and nothing missing is filled in.'), bt('Import', importer), msg);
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
      // fonds sans historique (identité seule) : absents de ce tableau, signalés sous le tableau d'identité
      const avec = L.filter((f) => Object.keys(f.s || {}).length);
      avec.forEach((f) => { const o = S.get(f.id).o, k = f.k || {}; a.row([nomNode(f), P.f0(o.trimestres), o.fin ? P.date(o.fin) : '—', p(o.r_1a), p(o.r_3a), q(o.vol), q(o.vol_delissee), p(o.perte_max), x(k.tvpi), x(k.dpi), p(k.tri)]); });
      if (avec.length) T.append(mk('h4', '', 'Track records of your funds'), a.w);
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
      // identité : saisie vérifiée champ par champ ; une valeur refusée n'est pas enregistrée
      const im = mk('div', ''), gerants = [...new Set((P.rows('wc_fiches') || []).map((x) => x.gerant).filter(Boolean))].sort();
      const dl = mk('datalist', ''); dl.id = 'pcm-own-gerants'; gerants.forEach((g) => { const o = mk('option', ''); o.value = g; dl.append(o); });
      const larg = { gerant: 150, isin: 120, ticker: 100, lei: 170, cik: 90, devise: 60, domicile: 60, forme: 120, part: 90, lancement: 90 };
      const idc = (f, c, nomc) => { const i = mk('input', 'dash-select'); i.type = 'text'; i.value = (f.ident && f.ident[c]) || ''; i.style.cssText = `width:${larg[c]}px;background-image:none`; i.setAttribute('aria-label', nomc); i.setAttribute('translate', 'no'); i.spellcheck = false;
        if (c === 'gerant') i.setAttribute('list', dl.id);
        i.addEventListener('change', () => {
          im.replaceChildren();
          let v; try { v = norme(c, i.value); } catch (e) { if (!(e instanceof Refus)) throw e; im.append(note(e.message, 'pcm-bad', e.detail), note('Not saved.')); i.value = (f.ident && f.ident[c]) || ''; return; }
          const essai = L.map((z) => (z === f ? { ...z, ident: { ...(z.ident || {}), [c]: v || undefined } } : z)), C = croise(essai), r = C.filter((x) => x.grave);
          if (r.length) { im.append(...r.map((x) => note(x.t, 'pcm-bad', x.d)), note('Not saved.')); i.value = (f.ident && f.ident[c]) || ''; return; }
          f.ident = { ...(f.ident || {}) }; if (v) f.ident[c] = v; else delete f.ident[c]; i.value = v || '';
          C.forEach((x) => im.append(note(x.t, 'pcm-warn', x.d))); save(); change();
        }); return i; };
      const d = tab([['Fund', 1], ...CHAMPS.map(([, n]) => [n, 1])]);
      L.forEach((f) => d.row([nomNode(f), ...CHAMPS.map(([c, n]) => idc(f, c, n))]));
      const pas = L.filter((f) => !Object.keys(f.s || {}).length).length;
      T.append(mk('h4', '', 'Identity, from the fund documents'), d.w, dl, im,
        note('Manager: pick the spelling of the fund list when the manager is already covered, so that its weight adds up across your funds. Legal form replaces “Imported fund” in the positions.'));
      if (pas) T.append(note(`Funds without a track record yet: ${pas}. Import their returns, NAV or cash flows under the same name.`));
      croise(L).forEach((x) => T.append(note(x.t, 'pcm-warn', x.d)));
      T.append(mk('h4', '', 'Terms, from the fund documents'), b.w,
        note('Gate: the most that can be redeemed at each date, as a share of your holding; leave empty if there is none. Expected end: closed-end funds only. Unfunded: what the fund can still call.'));
    };
    tables();
    return box;
  };

  window.pcmOwn = { fiches, perf: () => calc().map(([id, x]) => [id, x.o]), series: () => calc().map(([id, x]) => [id, x.m]), version: () => V, ui, lire,
    fonds: () => L, regle: (id, c, v) => { const f = L.find((x) => x.id === id); if (f) { f[c] = v; save(); } },
    identite: { norme, champDe, croise, CHAMPS: CHAMPS.map(([c, n]) => [c, n]) } };
})();
