// Lien avec l'app Santé de l'iPhone, via le raccourci Apple « BODY TRACK ».
// Aller : l'appli ouvre le raccourci avec ce qui reste à envoyer (eau, kcal, protéines, pesée).
// Retour : le raccourci copie « BT;pas=…;actif=… » ; l'appli le récupère (presse-papiers).
import { all, kvGet, kvSet } from './store.js';
import { healthPayload, parseHealth } from './calc.js';
import { today, getDay, saveDay, totalsOf } from './state.js';

export const SHORTCUT = 'BODY TRACK';
export const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

async function dayData(k) {
  const [d, tot, weights] = await Promise.all([getDay(k), totalsOf(k), all('weights')]);
  return { eau: d.water || 0, kcal: tot.kcal, prot: tot.protein, poids: weights.find(w => w.day === k)?.kg || 0 };
}

/** Lien qui lance le raccourci avec les données à envoyer à Santé. */
export async function syncUrl() {
  const k = today();
  const [data, d] = await Promise.all([dayData(k), getDay(k)]);
  const payload = healthPayload(data, d.santeSent?.day === k ? d.santeSent : {});
  await kvSet('santePending', { day: k, data, t: Date.now() });
  return `shortcuts://run-shortcut?name=${encodeURIComponent(SHORTCUT)}&input=text&text=${encodeURIComponent(JSON.stringify(payload))}`;
}

/** Enregistre le texte renvoyé par le raccourci. Renvoie { pas, actif } ou null si le texte n'est pas reconnu. */
export async function importHealth(text) {
  const r = parseHealth(text);
  if (!r) return null;
  // Aucun chiffre trouvé : le raccourci est mal réglé. On n'écrase rien (l'objectif calories ne doit pas baisser).
  if (!r.pas && !r.actif) return { ...r, vide: true, brut: String(text).trim() };
  const k = today();
  const d = await getDay(k);
  d.sante = { pas: r.pas, actif: r.actif, t: Date.now() };
  const pending = await kvGet('santePending');
  // On ne note « envoyé » que si le raccourci confirme avoir écrit dans Santé (version complète).
  if (pending?.day === k && r.envoi) d.santeSent = { ...pending.data, day: k };
  await kvSet('santePending', null);
  await saveDay(d);
  await kvSet('santeUsed', true); // le raccourci marche : on pourra rappeler de synchroniser
  return r;
}
