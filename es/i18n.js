// Traduction du site statique, phrase par phrase, au moment de l'affichage.
// L'anglais est la langue de référence (LANGUE.md) : le texte anglais (balisage, dessins, données) est ramené à un
// gabarit où nombres, dates, trimestres et noms propres deviennent {0}, {1}… ; le gabarit est cherché dans le
// dictionnaire de la langue (window.__I18N), puis rempli avec les valeurs mises au format de la langue. Un gabarit
// absent laisse la phrase en anglais : rien n'est inventé.
// Mode collecte (?harvest sur la version anglaise) : window.__i18nHarvest liste les gabarits rencontrés.
(() => {
  const SOURCE = 'en';
  const S = window.__SITE || {};
  const LANG = S.lang || SOURCE;
  const HARVEST = LANG === SOURCE && /[?&]harvest\b/.test(location.search);
  if (LANG === SOURCE && !HARVEST) return;
  const DICT = window.__I18N || {};
  const ENT = (S.entities || []).filter((e) => e.length >= 3).sort((a, b) => b.length - a.length);
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const L = '\\p{L}';
  const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MON = MONTHS_EN.join('|');
  // formats reconnus (textfmt.py, window.pcm) : nom propre ; trimestre Q3 2026, Q3 26 ; date 11 Dec 2026, 2026-12-11 ;
  // mois Dec 2026, 2026-12 ; montant $8.4bn ; levier 12.3x ; nombre 1,234.5
  const NUM = '[−+-]?\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|[−+-]?\\d+(?:\\.\\d+)?';
  const parts = [];
  if (ENT.length) parts.push(`(?<![${L}\\d])(?<ent>${ENT.map(esc).join('|')})(?![${L}\\d])`);
  parts.push(`(?<![${L}\\d])Q(?<qn>[1-4]) (?<qy>\\d{4}|\\d{2})(?!\\d)`);
  parts.push(`(?<![${L}\\d])(?<qy2>\\d{4})[ -][QT](?<qn2>[1-4])(?![${L}\\d])`);
  parts.push(`(?<![${L}\\d])(?<dd>\\d{1,2}) (?<dmon>${MON}) (?<dy>\\d{4})(?!\\d)`);
  parts.push('(?<![\\d/-])(?<iy>\\d{4})-(?<im>\\d{2})-(?<id>\\d{2})(?![\\d/-])');
  parts.push(`(?<![${L}\\d])(?<mmon>${MON}) (?<my>\\d{4})(?!\\d)`);
  parts.push('(?<![\\d/-])(?<ym>\\d{4})-(?<ym2>\\d{2})(?![\\d/-])');
  parts.push(`(?<=\\$)(?<money>\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?)(?=(?:bn|tn|m)(?![${L}]))`);
  parts.push(`(?<![${L}\\d\\-/.,])(?<numx>[−+-]?\\d+(?:\\.\\d+)?)x(?![${L}\\d])`);
  parts.push(`(?<![${L}\\d\\-/.,])(?<num>${NUM})(?![${L}\\d]|-${L}|\\.\\d|,\\d)`);
  const TOK = new RegExp(parts.join('|'), 'gu');
  const norm = (s) => s.replace(/[\s  ]+/g, ' ').trim();
  const hasLetter = (s) => /\p{L}{2,}/u.test(s);
  // texte sans mot à traduire une fois les noms propres, nombres et unités retirés, ou valeur pas encore calculée
  const nothing = (key) => !hasLetter(key.replace(/\{\d+\}x?/g, ' ').replace(/\$|\b(?:bn|tn|m|bp|pts?|x)\b|%/g, ' '));
  const broken = (s) => /\bNaN\b|\bundefined\b/.test(s);

  // gabarit d'un fragment déjà normalisé : [clé, valeurs]
  const skeleton = (s) => {
    const vals = [];
    const key = s.replace(TOK, (...a) => {
      const g = a[a.length - 1];
      let v;
      if (g.ent) v = { t: 'ent', s: g.ent };
      else if (g.qn) v = { t: 'q', n: g.qn, y: g.qy };
      else if (g.qn2) v = { t: 'q', n: g.qn2, y: g.qy2 };
      else if (g.dd) v = { t: 'date', d: g.dd.padStart(2, '0'), m: String(MONTHS_EN.indexOf(g.dmon) + 1).padStart(2, '0'), y: g.dy };
      else if (g.iy) v = { t: 'date', d: g.id, m: g.im, y: g.iy };
      else if (g.mmon) v = { t: 'month', m: String(MONTHS_EN.indexOf(g.mmon) + 1).padStart(2, '0'), y: g.my };
      else if (g.ym) v = { t: 'month', m: g.ym2, y: g.ym };
      else v = { t: 'num', s: (g.money || g.numx || g.num).replace(/^-/, '−') };
      vals.push(v);
      return `{${vals.length - 1}}${g.numx ? 'x' : ''}`;
    });
    return [key, vals];
  };

  const group = (int, sep) => int.replace(/\B(?=(\d{3})+(?!\d))/g, sep);
  const fmt = (v) => {
    if (v.t === 'ent') return v.s;
    if (v.t === 'q') return `${LANG === 'en' || LANG === 'de' ? 'Q' : 'T'}${v.n} ${v.y}`;
    if (v.t === 'date') {
      if (LANG === 'en') return `${+v.d} ${MONTHS_EN[+v.m - 1]} ${v.y}`;
      if (LANG === 'de') return `${v.d}.${v.m}.${v.y}`;
      return `${v.d}/${v.m}/${v.y}`;
    }
    if (v.t === 'month') return LANG === 'en' ? `${MONTHS_EN[+v.m - 1]} ${v.y}` : `${v.m}/${v.y}`;
    const m = v.s.match(/^([−+]?)([\d,]+)(?:\.(\d+))?$/);
    if (!m) return v.s;
    const grouped = m[2].includes(',');
    const int = m[2].replace(/,/g, '');
    const [ts, ds] = LANG === 'en' ? [',', '.'] : LANG === 'fr' ? [' ', ','] : ['.', ','];
    return m[1] + (grouped ? group(int, ts) : int) + (m[3] ? ds + m[3] : '');
  };
  const fill = (tpl, vals) => tpl.replace(/\{(\d+)\}/g, (x, i) => (vals[+i] ? fmt(vals[+i]) : x));

  // unités seules (libellés d'axes, unités des tuiles, valeurs isolées) : écrites à la façon de la langue
  const SP = LANG === 'it' ? '' : ' ';   // espace avant % (fr, de, es)
  const UNITS = {
    fr: [[/\$\{(\d+)\}tn/g, '{$1} k Md$'], [/\$\{(\d+)\}bn/g, '{$1} Md$'], [/\$\{(\d+)\}m\b/g, '{$1} M$'], [/\$tn\b/g, 'k Md$'], [/\$bn\b/g, 'Md$'], [/\$m\b/g, 'M$'], [/\bbp\b/g, 'pb']],
    de: [[/\$\{(\d+)\}tn/g, '{$1} Bio. $'], [/\$\{(\d+)\}bn/g, '{$1} Mrd. $'], [/\$\{(\d+)\}m\b/g, '{$1} Mio. $'], [/\$tn\b/g, 'Bio. $'], [/\$bn\b/g, 'Mrd. $'], [/\$m\b/g, 'Mio. $'], [/\bbp\b/g, 'Bp.'], [/\bpts?\b/g, 'Pkt.']],
    es: [[/\$\{(\d+)\}tn/g, '{$1} bn$'], [/\$\{(\d+)\}bn/g, '{$1} mm$'], [/\$\{(\d+)\}m\b/g, '{$1} M$'], [/\$tn\b/g, 'bn$'], [/\$bn\b/g, 'mm$'], [/\$m\b/g, 'M$'], [/\bbp\b/g, 'pb']],
    it: [[/\$\{(\d+)\}tn/g, '{$1} mila mld $'], [/\$\{(\d+)\}bn/g, '{$1} mld $'], [/\$\{(\d+)\}m\b/g, '{$1} mln $'], [/\$tn\b/g, 'mila mld $'], [/\$bn\b/g, 'mld $'], [/\$m\b/g, 'mln $'], [/\bbp\b/g, 'pb']],
  }[LANG] || [];
  // appliqué au gabarit (avant remplissage), pour que les montants changent de place : « ${0}bn » → « {0} Md$ »
  // tuile « $<span>8.4</span>bn » : « $ », le nombre et « bn » sont des nœuds texte distincts
  const ALONE = { fr: ['', ' Md$', ' k Md$', ' M$'], de: ['', ' Mrd. $', ' Bio. $', ' Mio. $'], es: ['', ' mm$', ' bn$', ' M$'],
    it: ['', ' mld $', ' mila mld $', ' mln $'] }[LANG];
  const alone = (k) => {
    if (!ALONE) return null;
    const i = ['$', 'bn', 'tn', 'm'].indexOf(k);
    return i < 0 ? null : ALONE[i];
  };
  const unitsKey = (k) => alone(k) ?? UNITS.reduce((a, [re, r]) => a.replace(re, r), k).replace(/\}%/g, `}${SP}%`);
  // libellé tronqué par un dessin (« Multi-stratég… ») : traduction du seul gabarit qui commence ainsi, tronquée pareil
  const KEYS = Object.keys(DICT);
  const DONE = new Set(Object.values(DICT));   // texte déjà traduit (recopié d'un élément traduit) : ne pas y toucher
  const truncated = (key, vals) => {
    const head = key.slice(0, -1);
    if (head.length < 4) return null;
    const hits = KEYS.filter((k) => k.startsWith(head));
    if (!hits.length || new Set(hits.map((k) => DICT[k])).size > 1) return null;
    const full = fill(DICT[hits[0]], vals);
    const n = Math.max(head.length, 4);
    return full.length > n + 1 ? full.slice(0, n).trimEnd() + '…' : full;
  };

  // découpe en phrases (et sur « · », séparateur des sous-titres de tuiles), séparateurs conservés
  const SPLIT = /(?<=[.!?…])\s+(?=[\p{Lu}\d«"“(])|\s+·\s+|\s*;\s+/u;
  const sentences = (s) => {
    const out = [];
    let rest = s;
    for (;;) {
      const m = rest.match(SPLIT);
      if (!m) { out.push([rest, '']); break; }
      out.push([rest.slice(0, m.index), m[0]]);
      rest = rest.slice(m.index + m[0].length);
    }
    return out;
  };
  const seen = window.__i18nHarvest = window.__i18nHarvest || new Map();
  const missing = window.__i18nMissing = window.__i18nMissing || new Map();
  const note = (map, key, ex) => { if (!map.has(key)) map.set(key, ex); };

  // traduit un texte ; renvoie null s'il faut le laisser tel quel
  const translate = (raw) => {
    const s = norm(raw);
    if (!s || !hasLetter(s)) {
      if (!s || HARVEST) return null;
      const [k, vals] = skeleton(s);   // nombres seuls (axes, valeurs) : format de la langue
      const out = fill(unitsKey(k), vals);
      return out === s ? null : out;
    }
    const [key, vals] = skeleton(s);
    if (nothing(key) || broken(s)) { if (HARVEST) return null; const o = fill(unitsKey(key), vals); return o === s ? null : o; }
    const segs = sentences(s);
    if (HARVEST) {
      if (segs.length === 1) note(seen, key, s);
      else segs.forEach(([t]) => { const t2 = t.trim(); const k2 = skeleton(t2)[0]; if (hasLetter(t2) && !nothing(k2)) note(seen, k2, t2); });
      return null;
    }
    if (DICT[key] !== undefined) return fill(DICT[key], vals);
    if (DONE.has(key)) return null;
    // libellé tronqué (« Multi-strat… ») ; une liste coupée (« A; B; … ») se traduit plutôt phrase par phrase
    if (key.endsWith('…') && segs.length === 1) return truncated(key, vals);
    if (segs.length === 1) { note(missing, key, s); return null; }
    let ok = true;
    const out = segs.map(([t, sep]) => {
      const t2 = t.trim();
      if (!hasLetter(t2) || nothing(skeleton(t2)[0])) { const [k3, v3] = skeleton(t2); return fill(unitsKey(k3), v3) + (sep.includes('·') ? ' · ' : sep.includes(';') ? '; ' : sep ? ' ' : ''); }
      const [k2, v2] = skeleton(t2);
      if (DICT[k2] === undefined) { ok = false; note(missing, k2, t2); return t2 + (sep.includes('·') ? ' · ' : sep.includes(';') ? '; ' : sep ? ' ' : ''); }
      return fill(DICT[k2], v2) + (sep.includes('·') ? ' · ' : sep.includes(';') ? '; ' : sep ? ' ' : '');
    }).join('');
    return out.trim() || null;
  };

  const done = new WeakMap();   // nœud texte → texte qu'on y a écrit (évite de retraduire sa propre sortie)
  const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA']);
  const doText = (n) => {
    const p = n.parentNode;
    if (!p || SKIP.has(p.nodeName) || (p.closest && p.closest('[translate="no"]'))) return;
    if (done.get(n) === n.data) return;
    let t = translate(n.data);
    // « % » collé au nombre dans un nœud à part (tuile « <span>4.3</span>% of shares ») : espace avant % (fr, de, es)
    if (SP && /^%/.test(n.data.trimStart()) && n.previousSibling && n.previousSibling.nodeType === 1) t = SP + (t ?? n.data.trimStart());
    if (t !== null && t !== n.data) {
      const lead = n.data.match(/^\s*/)[0];
      // espace finale gardée (« Read the <a>… ») sauf après une élision (« Lisez l'<a>… »)
      const trail = /['’]$/.test(t) ? '' : n.data.match(/\s*$/)[0];
      n.data = lead + t + trail;
    }
    done.set(n, n.data);
  };
  const ATTRS = ['aria-label', 'placeholder', 'title', 'alt'];
  const doneAttr = new WeakMap();   // élément → { attribut: valeur qu'on y a écrite }
  const doAttrs = (el) => {
    ATTRS.forEach((a) => {
      const v = el.getAttribute(a);
      if (!v) return;
      if (a === 'placeholder' && el.closest && el.closest('[translate="no"]')) return;   // exemple de fichier à saisir : du code, pas une phrase
      const mine = doneAttr.get(el) || {};
      if (mine[a] === v) return;
      const t = translate(v);
      if (t !== null && t !== v) { mine[a] = t; doneAttr.set(el, mine); el.setAttribute(a, t); }
    });
  };
  const walk = (root) => {
    if (root.nodeType === 3) { doText(root); return; }
    if (root.nodeType !== 1 || SKIP.has(root.nodeName)) return;
    doAttrs(root);
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      if (n.nodeType === 3) doText(n);
      else if (!SKIP.has(n.nodeName)) doAttrs(n);
    }
  };
  const start = () => {
    walk(document.body);
    if (!HARVEST) { const t = translate(document.title); if (t) document.title = t; }
    new MutationObserver((ms) => ms.forEach((m) => {
      if (m.type === 'characterData') doText(m.target);
      else if (m.type === 'attributes') doAttrs(m.target);
      else m.addedNodes.forEach(walk);
    })).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  };
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
  window.__i18n = { translate, skeleton, norm, sentences };
})();
