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
  user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/></svg>',
};
