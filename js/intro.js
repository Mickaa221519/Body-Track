// Petite intro au lancement : logo qui apparaît avec un reflet, salutation,
// séance du jour (ou phrase de motivation). Une fois par ouverture ; un toucher la passe.
import { introMessage } from './calc.js';
import { getPrograms } from './state.js';

const DUREE = 2600;

export function intro() {
  const el = document.getElementById('intro');
  if (!el) return;
  const force = /[?&]intro\b/.test(location.search);
  let seen = false;
  try { seen = sessionStorage.getItem('introVue') === '1'; sessionStorage.setItem('introVue', '1'); } catch { /* navigation privée */ }
  // Déjà vue pendant cette ouverture, ou navigateur piloté par les tests : pas d'intro.
  if (!force && (seen || navigator.webdriver)) { el.remove(); return; }

  const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wd = (new Date().getDay() + 6) % 7;
  const { hello } = introMessage(new Date().getHours(), []);
  el.querySelector('.in-hello').textContent = hello;
  getPrograms().then(ps => {
    el.querySelector('.in-line').textContent = introMessage(new Date().getHours(), ps.filter(p => p.jours?.includes(wd)).map(p => p.nom)).line;
  }).catch(() => {});
  el.classList.add('go');

  let fini = false;
  const fin = () => {
    if (fini) return;
    fini = true;
    el.classList.add('out');
    setTimeout(() => el.remove(), reduit ? 150 : 450);
  };
  el.addEventListener('click', fin);
  setTimeout(fin, reduit ? 1400 : DUREE);
}
