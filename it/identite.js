// Identité visuelle (direction « Cartographie », choisie le 23 décembre 2026) : grotesque noire pour les titres et les chiffres,
// filet noir en tête, logo en trois barres, rubriques en onglets carrés, un seul accent cobalt (le logo).
// Uniquement des variables et des formes : les couleurs du thème restent celles de la page, clair comme sombre.
// Les couleurs propres au site public (fond blanc, rouge, ocre) sont dans site/site.css. Les deux variantes.
(() => {
  const page = document.querySelector('.pcm');
  if (!page) return;
  const style = document.createElement('style');
  style.textContent = `html .pcm { --font-anthropic-serif: "Space Grotesk", "Helvetica Neue", Helvetica, Arial, sans-serif; --pcm-accent: #2541B2; }
html .pcm #entete { border-top: 8px solid var(--color-fg); padding-top: 20px; }
html .pcm h1 { font-weight: 700; font-size: 30px; line-height: 1.05; letter-spacing: -0.02em; display: flex; align-items: center; gap: 14px; }
html .pcm h2 { font-family: var(--font-anthropic-serif); font-weight: 700; letter-spacing: -0.01em; }
html .pcm .pcm-logo { flex: none; width: 40px; height: 40px; color: var(--color-fg); }
html .pcm .pcm-tile-value { font-weight: 700; letter-spacing: -0.02em; }
html .pcm .pcm-tiles > .pcm-card { border: 0; border-top: 2px solid var(--color-fg); border-radius: 0; background: none; padding: 12px 0 0; }
html .pcm .pcm-groups { gap: 0; border-bottom: 2px solid var(--color-fg); margin-top: var(--cds-gap-lg); }
html .pcm .pcm-groups button { border: 0; border-radius: 0; padding: 10px 20px; font-family: var(--font-anthropic-serif); font-weight: 500; font-size: 15px; color: var(--color-fg); }
html .pcm .pcm-groups button:hover { background: color-mix(in srgb, var(--color-fg) 6%, transparent); }
html .pcm .pcm-groups button[aria-current="true"] { background: var(--color-fg); color: var(--color-bg); font-weight: 700; }
html .pcm .pcm-groups + .pcm-tabs { margin-top: var(--cds-gap-xs); }
@media (max-width: 640px) { html .pcm h1 { font-size: 23px; gap: 10px; } html .pcm .pcm-logo { width: 32px; height: 32px; } html .pcm .pcm-groups button { padding: 10px 14px; } }`;
  document.head.append(style);

  const h1 = page.querySelector('#entete h1');
  if (h1 && !h1.querySelector('.pcm-logo')) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('class', 'pcm-logo'); svg.setAttribute('viewBox', '0 0 40 40'); svg.setAttribute('aria-hidden', 'true');
    [[0, 0, 40, 40, 'currentColor'], [6, 22, 6, 12, 'var(--color-bg)'], [17, 14, 6, 20, 'var(--color-bg)'], [28, 6, 6, 28, 'var(--pcm-accent)']].forEach(([x, y, w, h, f]) => {
      const r = document.createElementNS(ns, 'rect');
      r.setAttribute('x', x); r.setAttribute('y', y); r.setAttribute('width', w); r.setAttribute('height', h); r.style.fill = f;
      svg.append(r);
    });
    h1.prepend(svg);
  }
})();
