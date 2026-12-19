// Petits outils d'interface.

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function h(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

let toastTimer;
export function toast(msg) {
  document.querySelector('.toast')?.remove();
  const el = h(`<div class="toast" role="status">${esc(msg)}</div>`);
  document.body.append(el);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.remove(), 2600);
}

// Panneau qui monte du bas. Renvoie close().
export function sheet(content, { onClose } = {}) {
  const bg = h('<div class="sheet-bg"><div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div></div></div>');
  const box = bg.firstElementChild;
  box.append(typeof content === 'string' ? h(`<div>${content}</div>`) : content);
  const close = () => { bg.remove(); document.removeEventListener('keydown', onKey); onClose?.(); };
  const onKey = e => { if (e.key === 'Escape') close(); };
  bg.addEventListener('click', e => { if (e.target === bg) close(); });
  document.addEventListener('keydown', onKey);
  document.body.append(bg);
  box.querySelector('input,button')?.focus({ preventScroll: true });
  return close;
}

export function confirmBox(message, okLabel = 'Confirmer', danger = false) {
  return new Promise(res => {
    const el = h(`<div><p>${esc(message)}</p><div class="grid2"><button data-no>Annuler</button><button data-ok class="${danger ? 'danger' : 'primary'}">${esc(okLabel)}</button></div></div>`);
    let answered = false;
    const close = sheet(el, { onClose: () => { if (!answered) res(false); } });
    el.querySelector('[data-no]').onclick = () => close();
    el.querySelector('[data-ok]').onclick = () => { answered = true; res(true); close(); };
  });
}

export const fmtDate = (d, opts = { weekday: 'long', day: 'numeric', month: 'long' }) => d.toLocaleDateString('fr-FR', opts);
export const fmt = (n, dec = 0) => Number(n || 0).toLocaleString('fr-FR', { maximumFractionDigits: dec, minimumFractionDigits: 0 });
export const pct = (v, t) => (t > 0 ? Math.max(0, Math.min(100, (v / t) * 100)) : 0);

export const ICON = {
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M3 11 12 4l9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>',
  lift: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 7v10M3 9v6M18 7v10M21 9v6M6 12h12"/></svg>',
  food: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 3c-2 0-3 3-3 6s1 4 3 4v8"/></svg>',
  body: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="5" r="2.5"/><path d="M5 10h14M12 10v5M12 15l-4 6M12 15l4 6"/></svg>',
  timer: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9.5 2h5M12 2v3"/></svg>',
  user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/></svg>',
};

// Courbe simple dessinée à la largeur du conteneur. pts = [{label, y}]
export function lineChart(container, pts, unit = '') {
  const draw = () => {
    const W = container.clientWidth || 320, H = 160, pl = 36, pr = 10, pt = 12, pb = 22;
    if (pts.length < 2) { container.innerHTML = '<p class="mute">Il faut au moins deux valeurs pour tracer une courbe.</p>'; return; }
    const ys = pts.map(p => p.y);
    let lo = Math.min(...ys), hi = Math.max(...ys);
    if (hi - lo < 1) { lo -= 1; hi += 1; }
    const x = i => pl + (i * (W - pl - pr)) / (pts.length - 1);
    const y = v => pt + (1 - (v - lo) / (hi - lo)) * (H - pt - pb);
    const d = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.y).toFixed(1)}`).join('');
    const last = pts[pts.length - 1];
    container.innerHTML = `<svg class="chart" width="${W}" height="${H}" role="img" aria-label="Courbe">
      <line x1="${pl}" x2="${W - pr}" y1="${y(hi)}" y2="${y(hi)}" stroke="var(--line)"/><line x1="${pl}" x2="${W - pr}" y1="${y(lo)}" y2="${y(lo)}" stroke="var(--line)"/>
      <text x="0" y="${y(hi) + 4}">${fmt(hi, 1)}</text><text x="0" y="${y(lo) + 4}">${fmt(lo, 1)}</text>
      <path d="${d}" fill="none" stroke="var(--acc)" stroke-width="2.5" stroke-linejoin="round"/>
      <circle cx="${x(pts.length - 1)}" cy="${y(last.y)}" r="4" fill="var(--acc)"/>
      <text x="${pl}" y="${H - 4}">${esc(pts[0].label)}</text><text x="${W - pr}" y="${H - 4}" text-anchor="end">${esc(last.label)} · ${fmt(last.y, 1)} ${esc(unit)}</text>
    </svg>`;
  };
  draw();
  const ro = new ResizeObserver(() => draw());
  ro.observe(container);
}

// Réduit une image (fichier) à `max` px de large au plus, en JPEG.
export async function resizeImage(file, max = 1200, quality = 0.8) {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, max / bmp.width);
  const w = Math.round(bmp.width * scale), hgt = Math.round(bmp.height * scale);
  const c = document.createElement('canvas');
  c.width = w; c.height = hgt;
  c.getContext('2d').drawImage(bmp, 0, 0, w, hgt);
  bmp.close?.();
  const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', quality));
  return { blob, w, h: hgt };
}
