// Moteur minimal du tableau de bord pour le site statique : dash.data, dash.draw, dash.colors.
// Les jeux de données sont des fichiers data/<id>.json ({rows, ...}) chargés à la demande.
(() => {
  const S = window.__SITE;
  const allowed = new Set(S.datasets);
  const store = {};
  const fns = {};
  let pending = 0;
  // Un dessin dans un onglet masqué (largeur 0) est refait quand il devient visible ou change de largeur.
  const widths = new WeakMap();
  const one = (el) => {
    const f = fns[el.dataset.draw];
    if (!f) return;
    widths.set(el, el.clientWidth);
    if (el.matches('.pcm-chart, [data-chart]') || el.querySelector('svg')) ro.observe(el);
    try { f(el); } catch (e) { console.error(`drawing ${el.dataset.draw}`, e); }
  };
  const ro = new ResizeObserver((entries) => entries.forEach(({ target }) => {
    const w = target.clientWidth;
    if (w > 0 && w !== widths.get(target)) one(target);
  }));
  const run = (name) => {
    if (!fns[name]) return;
    document.querySelectorAll(`[data-draw="${CSS.escape(name)}"]`).forEach((el) => {
      if (el.matches('.pcm-chart, [data-chart]') && el.clientWidth === 0) { widths.set(el, 0); ro.observe(el); return; }
      one(el);
    });
  };
  // Rien n'est dessiné avant la fin du chargement des scripts : un dessin peut avoir besoin d'un script placé après le sien.
  let pret = document.readyState !== 'loading';
  if (!pret) document.addEventListener('DOMContentLoaded', () => { pret = true; all(); });
  let queued = false;
  const all = () => {
    if (queued || !pret) return;
    queued = true;
    setTimeout(() => { queued = false; Object.keys(fns).forEach(run); if (pending === 0) document.dispatchEvent(new Event('site:ready')); }, 0);
  };
  const load = (id) => {
    store[id] = { status: 'loading', data: [] };
    pending += 1;
    fetch(`${S.dataBase || ''}data/${id}.json`, { cache: 'no-cache' })
      .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
      .then((j) => { store[id] = { status: 'ok', data: j.rows, meta: j }; })
      .catch((e) => { store[id] = { status: 'error', data: [], message: String(e) }; })
      .finally(() => { pending -= 1; all(); });
  };
  window.dash = {
    colors: ['#1b2b40', '#a8895a', '#5b8299', '#6f7d5c', '#7a5a78', '#9a958c', '#3f6f6a', '#c4a77a'],   // même palette que le look du dashboard
    data(id) {
      if (!allowed.has(id)) return { status: 'missing', data: [] };
      if (!store[id]) load(id);
      return store[id];
    },
    draw(name, fn) { if (fn) fns[name] = fn; if (pret) run(name); },
    _pending: () => pending,
  };
  S.datasets.forEach((id) => { if (!store[id]) load(id); });
})();
