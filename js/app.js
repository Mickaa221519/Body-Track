// Démarrage, navigation par onglets, service worker.
import { persist, kvGet, kvSet } from './store.js';
import { ICON } from './ui.js';

const TABS = [
  ['accueil', 'Accueil', ICON.home],
  ['seance', 'Séance', ICON.lift],
  ['repas', 'Repas', ICON.food],
  ['corps', 'Corps', ICON.body],
  ['profil', 'Profil', ICON.user],
];
const VIEWS = {
  accueil: () => import('./views/accueil.js'),
  seance: () => import('./views/seance.js'),
  exercices: () => import('./views/exercices.js'),
  repas: () => import('./views/repas.js'),
  corps: () => import('./views/corps.js'),
  profil: () => import('./views/profil.js'),
};
const TAB_OF = { exercices: 'seance' };

const main = document.getElementById('app');
const nav = document.querySelector('nav.tabs');
nav.innerHTML = TABS.map(([id, label, icon]) => `<a href="#${id}" data-tab="${id}">${icon}<span>${label}</span></a>`).join('');

let renderId = 0;
export async function render() {
  const name = (location.hash.slice(1) || 'accueil').split('-')[0];
  const view = VIEWS[name] ? name : 'accueil';
  const tab = TAB_OF[view] || view;
  for (const a of nav.querySelectorAll('a')) {
    if (a.dataset.tab === tab) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }
  const id = ++renderId;
  try {
    const mod = await VIEWS[view]();
    if (id !== renderId) return;
    main.replaceChildren();
    await mod.render(main, location.hash.slice(1));
    if (id === renderId) window.scrollTo(0, 0);
  } catch (e) {
    console.error(e);
    main.innerHTML = '<div class="empty">Un problème est survenu. Recharge l\'appli.</div>';
  }
}

addEventListener('hashchange', render);
// Rafraîchir l'accueil quand on revient sur l'appli un autre jour
let lastDay = new Date().toDateString();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && new Date().toDateString() !== lastDay) { lastDay = new Date().toDateString(); render(); }
});

persist();
render();

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').then(() => prefetchImages()).catch(() => {});
}

// Met en cache toutes les images d'exercices en arrière-plan, une seule fois, pour le hors ligne.
async function prefetchImages() {
  try {
    if (await kvGet('imgsCached')) return;
    await navigator.serviceWorker.ready;
    const ex = await (await fetch('data/exercises.json')).json();
    const urls = ex.flatMap(e => Array.from({ length: e.img }, (_, i) => `img/ex/${e.id}/${i}.webp`));
    const idle = () => new Promise(r => (window.requestIdleCallback || setTimeout)(r, 50));
    for (let i = 0; i < urls.length; i += 6) {
      await Promise.all(urls.slice(i, i + 6).map(u => fetch(u).catch(() => {})));
      await idle();
    }
    await kvSet('imgsCached', true);
  } catch { /* on réessaiera au prochain lancement */ }
}
