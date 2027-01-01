// Calculs purs : objectifs, totaux, séries, remarques.

const ACTIVITY = { sed: 1.2, leger: 1.375, modere: 1.55, actif: 1.725, tresactif: 1.9 };
const GOAL_KCAL = { prise: 300, perte: -400, maintien: 0 };
const GOAL_PROT = { prise: 2.0, perte: 2.0, maintien: 1.8 };

const r1 = x => Math.round(x * 10) / 10;
const pad = n => String(n).padStart(2, '0');

export function dayKey(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseDay(k) {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(k, n) {
  const d = parseDay(k);
  d.setDate(d.getDate() + n);
  return dayKey(d);
}

/**
 * Objectifs du jour. `activeKcal` : calories actives venues de Santé (null si inconnues).
 * Avec Santé : BMR × 1,1 + calories actives, jamais moins qu'une journée sédentaire (BMR × 1,2).
 */
export function targets(p, overrides = {}, trainingMinutes = 0, activeKcal = null) {
  if (!p || !(p.heightCm > 0) || !(p.weightKg > 0) || !(p.age > 0) || !p.sex) return null;
  const bmr = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age + (p.sex === 'f' ? -161 : 5);
  const goal = p.goal in GOAL_KCAL ? p.goal : 'maintien';
  const sante = Number.isFinite(activeKcal) && activeKcal >= 0;
  const kcal = Math.round((sante ? Math.max(bmr * 1.2, bmr * 1.1 + activeKcal) : bmr * (ACTIVITY[p.activity] || 1.55)) + GOAL_KCAL[goal]);
  const protein = Math.round(GOAL_PROT[goal] * p.weightKg);
  const fat = Math.round(0.9 * p.weightKg);
  const t = {
    kcal,
    protein,
    fat,
    carbs: Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4)),
    water: Math.round(35 * p.weightKg + 500 * (trainingMinutes / 60)),
    creatine: p.creatineG > 0 ? p.creatineG : 5,
  };
  for (const k of Object.keys(t)) if (overrides[k] > 0) t[k] = overrides[k];
  t.goal = goal;
  t.kcalSource = sante ? 'sante' : 'profil';
  return t;
}

export function sumNutrients(items) {
  const s = { kcal: 0, protein: 0, carbs: 0, fat: 0 };
  for (const i of items) {
    const f = (i.grams || 0) / 100;
    s.kcal += f * (i.kcal100 || 0);
    s.protein += f * (i.prot100 || 0);
    s.carbs += f * (i.carb100 || 0);
    s.fat += f * (i.fat100 || 0);
  }
  return { kcal: Math.round(s.kcal), protein: r1(s.protein), carbs: r1(s.carbs), fat: r1(s.fat) };
}

export function streak(keys, today) {
  const set = new Set(keys);
  let k = set.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (set.has(k)) { n++; k = addDays(k, -1); }
  return n;
}

function mondayOf(k) {
  const d = parseDay(k);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return dayKey(d);
}

export function weekStreak(keys, today) {
  const weeks = new Set(keys.map(mondayOf));
  let w = mondayOf(today);
  if (!weeks.has(w)) w = addDays(w, -7);
  let n = 0;
  while (weeks.has(w)) { n++; w = addDays(w, -7); }
  return n;
}

const PROT_IDEAS = [
  [30, 'un blanc de poulet (120 g, ≈ 30 g)'],
  [25, 'une boîte de thon (≈ 25 g)'],
  [15, 'un skyr (150 g, ≈ 15 g)'],
  [12, '2 œufs (≈ 12 g)'],
];

function protIdeas(missing) {
  const out = [];
  let left = missing;
  for (const [g, txt] of PROT_IDEAS) {
    if (left <= 0 || out.length >= 2) break;
    if (g <= left + 8) { out.push(txt); left -= g; }
  }
  if (!out.length) out.push(PROT_IDEAS[PROT_IDEAS.length - 1][1]);
  return out.join(' et ');
}

export function remarks({ totals, targets: t, hour, trainedToday, recentDays = [], creatineTaken }) {
  const out = [];
  if (!t) return out;
  const evening = hour >= 18;
  const missP = Math.round(t.protein - totals.protein);
  if (evening && missP > 15) {
    out.push(`Il te manque ${missP} g de protéines aujourd'hui : ${protIdeas(missP)} peuvent suffire.`);
  }
  if (evening && trainedToday && totals.kcal < 0.7 * t.kcal) {
    out.push(`Jour d'entraînement : tu es à ${totals.kcal} kcal sur ${t.kcal}. Un vrai repas ce soir aidera la récupération.`);
  }
  const last3 = recentDays.slice(-3);
  if (last3.length === 3) {
    if (t.goal === 'prise' && last3.every(d => d.kcal < 0.85 * t.kcal)) {
      out.push(`Ces 3 derniers jours, tu manges trop peu pour ta prise de muscle (moins de ${Math.round(0.85 * t.kcal)} kcal). Ajoute une collation : fromage blanc, fruits secs, pain complet.`);
    }
    if (t.goal === 'perte' && last3.every(d => d.kcal > 1.1 * t.kcal)) {
      out.push(`Ces 3 derniers jours, tu dépasses ton objectif de plus de 10 %. Pas grave : vise des repas plus riches en légumes et en protéines.`);
    }
  }
  if (evening && !creatineTaken) out.push(`Pense à ta créatine (${t.creatine} g) avant la fin de la journée.`);
  return out;
}

export function estimate1RM(weight, reps) {
  if (!(weight > 0) || !(reps > 0)) return 0;
  return reps === 1 ? weight : r1(weight * (1 + reps / 30));
}

// ---------- Chronomètre de repos ----------
export const REST_WARN_MS = 15_000;
/** Phase du repos selon le temps restant (ms). Si le repos total est ≤ 15 s, pas d'alerte anticipée. */
export function restPhase(leftMs, totalMs = Infinity) {
  if (leftMs <= 0) return 'fini';
  if (totalMs > REST_WARN_MS && leftMs <= REST_WARN_MS) return 'alerte';
  return 'repos';
}
/** Secondes -> « m:ss » ou « h:mm:ss ». */
export function fmtClock(sec) {
  const s = Math.max(0, Math.round(sec));
  const hh = Math.floor(s / 3600), mm = Math.floor(s % 3600 / 60), ss = String(s % 60).padStart(2, '0');
  return hh ? `${hh}:${String(mm).padStart(2, '0')}:${ss}` : `${mm}:${ss}`;
}

// ---------- Lien avec Santé (via un raccourci Apple) ----------
const num = v => { const n = parseFloat(String(v ?? '').replace(/[\s\u00a0\u202f]/g, '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };
/** Texte renvoyé par le raccourci, « BT;pas=8 123;actif=345,6 » -> { pas, actif } (null si ce n'en est pas un). */
export function parseHealth(text) {
  const t = String(text || '').trim();
  if (!/^BT[;=]/.test(t)) return null;
  const o = {};
  const parts = t.slice(2).split(';');
  if (parts[0].startsWith('=')) o.pas = parts[0].slice(1); // « BT=9301;… » : le mot « pas » a été oublié
  for (const part of parts) { const [k, v] = part.split('='); if (k?.trim()) o[k.trim()] = v; }
  const total = v => String(v ?? '').split(/[\r\n]+/).reduce((n, line) => n + num(line), 0); // une valeur par ligne -> somme
  return { pas: Math.round(total(o.pas)), actif: Math.round(total(o.actif)), envoi: String(o.envoi ?? '').trim() === '1' };
}
/** Ce qu'il reste à envoyer à Santé : différence avec ce qui a déjà été envoyé ce jour-là (jamais négatif). */
export function healthPayload(day, sent = {}) {
  const d = k => Math.max(0, Math.round((day[k] || 0) - (sent[k] || 0)));
  return { eau: d('eau'), kcal: d('kcal'), prot: d('prot'), poids: day.poids > 0 && day.poids !== sent.poids ? day.poids : 0 };
}
/** Rappel du soir : à partir de 18 h, si aucune synchro Santé depuis 3 h (lastSync = ms de la dernière synchro du jour, ou null). */
export function needsSyncReminder({ now = Date.now(), lastSync = null, used = false }) {
  if (!used || new Date(now).getHours() < 18) return false;
  return !lastSync || now - lastSync > 3 * 3600_000;
}

// ---------- Ma playlist ----------
/** Lien de playlist collé (avec ou sans texte autour) -> { service, url, app } ; app = lien qui ouvre directement l'appli (ou null). */
export function playlistLink(text) {
  const m = String(text || '').match(/https:\/\/[^\s"'<>]+/);
  if (!m) return null;
  let u;
  try { u = new URL(m[0]); } catch { return null; }
  const host = u.hostname.replace(/^www\./, '');
  const url = u.href;
  if (host === 'deezer.com') {
    const p = u.pathname.match(/\/(playlist|album|artist|track)\/(\d+)/);
    return { service: 'Deezer', url, app: p ? `deezer://www.deezer.com/${p[1]}/${p[2]}` : null };
  }
  if (host === 'link.deezer.com' || host === 'deezer.page.link') return { service: 'Deezer', url, app: null };
  if (host === 'music.apple.com') return { service: 'Apple Music', url, app: url.replace(/^https:/, 'music:') };
  if (host === 'open.spotify.com') {
    const p = u.pathname.match(/\/(playlist|album|artist|track)\/([A-Za-z0-9]+)/);
    return { service: 'Spotify', url, app: p ? `spotify:${p[1]}:${p[2]}` : null };
  }
  return null;
}

// ---------- Historique des repas ----------
/** Jours avec repas sur les n derniers jours (jusqu'à `k` inclus), du plus récent au plus ancien. */
export function mealHistory(meals, k, n = 30) {
  const from = Number.isFinite(n) ? addDays(k, -(n - 1)) : '';
  const byDay = new Map();
  for (const x of meals) if (x.day <= k && x.day >= from) (byDay.get(x.day) || byDay.set(x.day, []).get(x.day)).push(x);
  return [...byDay.entries()].sort((a, b) => b[0].localeCompare(a[0]))
    .map(([day, items]) => ({ day, ...sumNutrients(items), count: items.length, noms: items.map(i => i.nom) }));
}
/** Moyennes kcal / protéines par jour noté. */
export function historyAverages(rows) {
  if (!rows.length) return { kcal: 0, protein: 0, days: 0 };
  const s = rows.reduce((a, r) => ({ kcal: a.kcal + r.kcal, protein: a.protein + r.protein }), { kcal: 0, protein: 0 });
  return { kcal: Math.round(s.kcal / rows.length), protein: Math.round(s.protein / rows.length), days: rows.length };
}

// ---------- Exercices perso ----------
export const EQUIPS = ['barre', 'haltères', 'poulie', 'machine', 'poids du corps', 'kettlebell', 'barre EZ', 'élastiques', 'médecine-ball', 'swiss-ball', 'rouleau', 'autre'];
export const MUSCLE_LIST = ['pectoraux', 'dorsaux', 'milieu du dos', 'bas du dos', 'épaules', 'trapèzes', 'biceps', 'triceps', 'avant-bras', 'abdominaux', 'quadriceps', 'ischio-jambiers', 'fessiers', 'mollets', 'adducteurs', 'abducteurs', 'cou'];
/** Formulaire « Créer mon exercice » -> exercice au même format que la bibliothèque (null si pas de nom). */
// Exercices tenus (gainage, isométrie, étirements, suspensions) : la série se compte en secondes, pas en répétitions.
const plain = s => String(s || '').toLowerCase().replace(/œ/g, 'oe').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const TIMED = /(gainage|^planche|plank|isometri|chaise contre le mur|wall sit|hollow|^l-sit|^suspension|dead hang|vacuum|^etirement|^auto-massage|^posture|croix de fer|^superman)/;
const NOT_TIMED = /(^pompe et gainage|commando|touchers d.epaules)/;
export const isTimed = e => !!e && e.cat !== 'cardio' && (e.temps === true || (TIMED.test(plain(e.nom)) && !NOT_TIMED.test(plain(e.nom))));
/** Séries faites d'un exercice en secondes -> meilleur temps et temps total (s). */
/** Répétitions d'un programme : « 10 » (exact) ou « 8-12 » / « 8 à 12 » (fourchette). */
export function parseReps(v) {
  const m = String(v ?? '').trim().match(/^(\d+)\s*(?:[-–—\/]|a|à)?\s*(\d+)?$/i);
  if (!m) return null;
  let a = +m[1], b = m[2] ? +m[2] : a;
  if (a > b) [a, b] = [b, a];
  if (!(a > 0)) return null;
  return b > a ? { reps: a, repsMax: b } : { reps: a };
}
export const repsLabel = it => (it.repsMax > (it.reps ?? 0) ? `${it.reps}-${it.repsMax}` : String(it.reps ?? 10));
/** Haut de la fourchette atteint sur toutes les séries faites → on peut monter la charge. */
export const topOfRange = (it, sets) => { const d = (sets || []).filter(s => s.done); return !!it.repsMax && d.length > 0 && d.every(s => +s.reps >= it.repsMax); };
export function holdStats(sets) {
  const v = sets.filter(s => s.done).map(s => +s.sec || 0);
  return { best: v.length ? Math.max(...v) : 0, total: v.reduce((a, b) => a + b, 0) };
}

export function makeCustomExercise({ nom, equip, muscle, cardio = false, temps = false, notes = '', photo = null }, id) {
  const n = String(nom || '').trim().replace(/\s+/g, ' ');
  if (!n) return null;
  return {
    id, nom: n,
    equip: EQUIPS.includes(equip) ? equip : 'autre',
    muscles: MUSCLE_LIST.includes(muscle) ? [muscle] : [], muscles2: [],
    niveau: 'perso', cat: cardio ? 'cardio' : 'musculation',
    etapes: String(notes || '').split('\n').map(s => s.trim()).filter(Boolean),
    img: 0, photo: photo || null, perso: true,
    ...(temps && !cardio ? { temps: true } : {}),
  };
}

// Eau saisie à la main : texte + unité (ml, cl, L) -> ml ; 0 si invalide ou > 5 L d'un coup.
export function waterMl(text, unit = 'cl') {
  const v = parseFloat(String(text ?? '').trim().replace(',', '.'));
  const ml = Math.round(v * ({ ml: 1, cl: 10, L: 1000 }[unit] || 10));
  return Number.isFinite(ml) && ml > 0 && ml <= 5000 ? ml : 0;
}

// Intro au lancement : salutation selon l'heure + séance du jour ou phrase de motivation.
export const INTRO_QUOTES = [
  'Chaque rep compte.',
  'Un jour de plus vers ton objectif.',
  'La régularité bat le talent.',
  'Récupère bien, reviens plus fort.',
  'Pense à boire et à manger tes protéines.',
  'Petit pas aujourd\'hui, grand changement demain.',
];
export function introMessage(hour, programsToday = [], seed = Math.random()) {
  const hello = hour >= 5 && hour < 12 ? 'Bonjour' : hour >= 12 && hour < 18 ? 'Bon après-midi' : hour >= 18 && hour < 24 ? 'Bonsoir' : 'Encore debout ?';
  const line = programsToday.length
    ? `Au programme : ${programsToday.join(' + ')} 💪`
    : INTRO_QUOTES[Math.min(INTRO_QUOTES.length - 1, Math.floor(seed * INTRO_QUOTES.length))];
  return { hello, line };
}

// Aliments : unité de saisie (ml pour les boissons, 1 ml ≈ 1 g) et portions usuelles.
export const foodUnit = f => (f?.u === 'ml' ? 'ml' : 'g');
export function foodPortions(f) {
  return [...(Array.isArray(f?.po) ? f.po : []), [100, `100 ${foodUnit(f)}`]];
}
