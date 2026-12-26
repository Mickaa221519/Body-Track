// Service worker : l'appli fonctionne hors ligne.
// Coquille et données : servies depuis le cache, mises à jour en arrière-plan.
// Images d'exercices : cache d'abord.
const VERSION = 'v17';
const SHELL = `shell-${VERSION}`;
const IMG = 'img-v1';
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/app.js', 'js/intro.js', 'js/ui.js', 'js/timer.js', 'js/sante.js', 'js/calc.js', 'js/store.js', 'js/data.js', 'js/state.js',
  'js/views/accueil.js', 'js/views/seance.js', 'js/views/exercices.js', 'js/views/repas.js',
  'js/views/corps.js', 'js/views/profil.js', 'js/views/chrono.js', 'js/views/sante.js',
  'data/exercises.json', 'data/exercises-extra.json', 'data/foods.json',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable.png', 'icons/apple-touch-icon.png',
];

self.addEventListener('install', e => {
  // cache: 'reload' : on prend les fichiers frais du serveur, pas ceux du cache HTTP.
  // La nouvelle version attend que l'utilisateur touche « mettre à jour » (message SKIP).
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))));
});

self.addEventListener('message', e => { if (e.data === 'SKIP') self.skipWaiting(); });

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      // Domaine github.io partagé avec d'autres applis (mah-jong…) : n'effacer que nos anciens caches.
      .then(keys => Promise.all(keys.filter(k => /^(shell|img)-v\d+$/.test(k) && k !== SHELL && k !== IMG).map(k => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.includes('/img/ex/')) {
    e.respondWith(caches.open(IMG).then(async c => {
      const hit = await c.match(e.request);
      if (hit) return hit;
      const res = await fetch(e.request);
      if (res.ok) c.put(e.request, res.clone());
      return res;
    }));
    return;
  }
  e.respondWith(caches.open(SHELL).then(async c => {
    const hit = await c.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request).then(res => { if (res.ok) c.put(e.request, res.clone()); return res; }).catch(() => hit);
    return hit || net;
  }));
});
