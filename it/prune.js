// Variante publique : retire ce qui dépend de données non publiées, puis les conteneurs vides.
(() => {
  const S = window.__SITE;
  if (!S.prune) return;
  const allowed = new Set(S.datasets);
  const box = (el) => el.closest('details, .pcm-card') || el.closest('p, li, tr') || el;
  const removeAll = (els) => els.forEach((el) => { if (el.isConnected) el.remove(); });

  const structural = () => {
    document.querySelectorAll('[data-source]').forEach((el) => {
      const ids = el.getAttribute('data-source').split(/\s+/).filter(Boolean);
      if (ids.some((id) => !allowed.has(id))) removeAll([box(el)]);
    });
    S.remove.forEach((sel) => document.querySelectorAll(sel).forEach((el) => removeAll([el.matches('[data-draw], [data-source]') ? box(el) : el])));
  };

  // final : données reçues et dessins faits. Avant cela, un onglet dont le contenu reste à dessiner (Fund sheets, Portfolio) est
  // vide sans être inutile : le retirer le faisait disparaître pour les visiteurs dont les données arrivaient après la page.
  const empty = (final) => {
    for (let pass = 0; pass < 3; pass += 1) {
      document.querySelectorAll('.pcm-tiles, .pcm-grid2, .pcm-grid3').forEach((g) => { if (!g.children.length) g.remove(); });
      document.querySelectorAll('.pcm-panel section, .pcm-panel > div').forEach((s) => {
        if (!s.querySelector('.pcm-card, table, .pcm-chart, details, .pcm-lede') && (final || !s.querySelector('[data-draw]') && !s.matches('[data-draw]'))) s.remove();
      });
      document.querySelectorAll('details').forEach((d) => { if (!d.querySelector('table, ul, ol, .pcm-chart, p')) d.remove(); });
      document.querySelectorAll('.pcm-annex').forEach((a) => { if (!a.querySelector('details')) a.remove(); });
    }
    document.querySelectorAll('.pcm-tabs [role="tab"]').forEach((t) => {
      const p = document.getElementById(`panel-${t.dataset.tab}`);
      if (!p || (!p.querySelector('.pcm-card, table') && (final || !p.querySelector('[data-draw]')))) { if (p) p.remove(); t.remove(); }
    });
    const tabs = [...document.querySelectorAll('.pcm-tabs [role="tab"]')];
    if (tabs.length && !tabs.some((t) => t.getAttribute('aria-selected') === 'true')) tabs[0].click();
  };

  // Tuiles dont la valeur n'a pas pu être calculée avec les seules données publiques
  const blanks = () => {
    const broken = (txt) => /undefined|NaN/.test(txt);
    document.querySelectorAll('.pcm-tiles > .pcm-card').forEach((t) => {
      const v = t.querySelector('.pcm-tile-value');
      if (!v) return;
      const vals = [...v.querySelectorAll('[data-draw]')].map((e) => e.textContent.trim());
      if (!/\d/.test(v.textContent) || vals.some((x) => x === '—' || x === '') || broken(t.textContent)) t.remove();
    });
    document.querySelectorAll('.pcm-panel p, .pcm-panel li').forEach((el) => { if (broken(el.textContent)) el.remove(); });
    empty(true);
  };

  structural();
  empty(false);
  document.addEventListener('site:ready', blanks);
})();
