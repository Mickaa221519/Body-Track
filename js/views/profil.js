// Profil, objectifs calculés (modifiables), sauvegarde / restauration.
import { h, esc, toast, confirmBox, fmt } from '../ui.js';
import { targets, dayKey, playlistLink } from '../calc.js';
import { getProfile, setProfile, getOverrides, setOverrides } from '../state.js';
import { exportBackup, importBackup, validateBackup } from '../store.js';

const ACT = [['sed', 'Sédentaire (peu ou pas de sport)'], ['leger', 'Léger (1 à 2 séances/sem.)'], ['modere', 'Modéré (3 à 4 séances/sem.)'], ['actif', 'Actif (5 à 6 séances/sem.)'], ['tresactif', 'Très actif (sport + métier physique)']];
const GOALS = [['prise', 'Prise de muscle'], ['perte', 'Perte de gras'], ['maintien', 'Maintien']];
const TGT = [['kcal', 'Calories', 'kcal'], ['protein', 'Protéines', 'g'], ['carbs', 'Glucides', 'g'], ['fat', 'Lipides', 'g'], ['water', 'Eau (jour sans séance)', 'ml'], ['creatine', 'Créatine', 'g']];

export async function render(root) {
  const p = await getProfile();
  const o = await getOverrides();
  const opt = (list, v) => list.map(([k, l]) => `<option value="${k}"${k === v ? ' selected' : ''}>${esc(l)}</option>`).join('');
  const el = h(`<div>
    <h1>Profil</h1>
    <form class="card" id="pf">
      <div class="field"><label>Sexe</label>
        <div class="seg" role="group"><button type="button" data-sex="h" aria-pressed="${p.sex === 'h'}">Homme</button><button type="button" data-sex="f" aria-pressed="${p.sex === 'f'}">Femme</button></div></div>
      <div class="grid3">
        <div class="field"><label for="age">Âge</label><input id="age" inputmode="numeric" type="number" min="10" max="100" value="${esc(p.age ?? '')}"></div>
        <div class="field"><label for="heightCm">Taille (cm)</label><input id="heightCm" inputmode="numeric" type="number" min="100" max="250" value="${esc(p.heightCm ?? '')}"></div>
        <div class="field"><label for="weightKg">Poids (kg)</label><input id="weightKg" inputmode="decimal" type="number" step="0.1" min="30" max="300" value="${esc(p.weightKg ?? '')}"></div>
      </div>
      <div class="field"><label for="activity">Activité</label><select id="activity">${opt(ACT, p.activity || 'modere')}</select></div>
      <div class="field"><label for="goal">Objectif</label><select id="goal">${opt(GOALS, p.goal || 'prise')}</select></div>
      <div class="field"><label for="creatineG">Dose de créatine habituelle (g)</label><input id="creatineG" inputmode="decimal" type="number" step="0.5" min="0" max="30" value="${esc(p.creatineG ?? 5)}"></div>
    </form>
    <h2>Mes objectifs du jour</h2>
    <div class="card" id="tg"></div>
    <h2>Ma musique</h2>
    <div class="card">
      <div class="field" style="margin:0"><label for="pl">Lien de ma playlist muscu</label>
        <input id="pl" type="url" inputmode="url" autocomplete="off" placeholder="Colle le lien Deezer, Apple Music ou Spotify" value="${esc(p.playlist ?? '')}"></div>
      <small class="mute" id="plm">Dans Deezer ou Apple Music : ta playlist → Partager → Copier le lien, puis colle-le ici. Un bouton 🎵 l'ouvrira depuis l'onglet Chrono.</small>
    </div>
    <h2>Sauvegarde</h2>
    <div class="card">
      <p class="mute">Tes données restent sur ce téléphone. Fais une sauvegarde de temps en temps (photos comprises) pour ne rien perdre, ou pour changer de téléphone.</p>
      <div class="grid2"><button id="bk" class="primary">Sauvegarder</button><button id="rs">Restaurer</button></div>
      <input id="rsf" type="file" accept="application/json,.json" class="hidden">
    </div>
    <p class="mute" style="font-size:13px">Exercices : free-exercise-db (domaine public). Aliments : table Ciqual, Anses.</p>
  </div>`);
  root.append(el);

  const form = el.querySelector('#pf');
  let sex = p.sex;
  const read = () => ({
    ...p, sex,
    age: +form.age.value || undefined, heightCm: +form.heightCm.value || undefined, weightKg: +form.weightKg.value || undefined,
    activity: form.activity.value, goal: form.goal.value, creatineG: +form.creatineG.value || 5,
  });
  const save = async () => { Object.assign(p, read()); await setProfile(p); drawTargets(); };
  form.addEventListener('change', save);
  const pl = el.querySelector('#pl'), plm = el.querySelector('#plm');
  const showPl = () => {
    const r = playlistLink(pl.value);
    if (!pl.value.trim()) plm.textContent = 'Dans Deezer ou Apple Music : ta playlist → Partager → Copier le lien, puis colle-le ici. Un bouton 🎵 l\'ouvrira depuis l\'onglet Chrono.';
    else plm.innerHTML = r ? `<b style="color:var(--ok)">✓ Playlist ${esc(r.service)} enregistrée</b>` : '<b style="color:var(--warn)">Lien non reconnu : il faut un lien Deezer, Apple Music ou Spotify.</b>';
  };
  pl.onchange = async () => {
    const r = playlistLink(pl.value);
    if (r) pl.value = r.url;
    p.playlist = r ? r.url : (pl.value.trim() ? p.playlist : '');
    await setProfile(p);
    showPl();
  };
  showPl();
  form.addEventListener('input', e => { if (e.target.tagName === 'INPUT') save(); });
  form.querySelectorAll('[data-sex]').forEach(b => b.onclick = () => {
    sex = b.dataset.sex;
    form.querySelectorAll('[data-sex]').forEach(x => x.setAttribute('aria-pressed', x === b));
    save();
  });

  const tg = el.querySelector('#tg');
  function drawTargets() {
    const calc = targets(p, {});
    const cur = targets(p, o);
    if (!calc) {
      tg.innerHTML = '<p class="mute">À compléter : indique ton sexe, ton âge, ta taille et ton poids pour calculer tes objectifs.</p>';
      return;
    }
    tg.innerHTML = TGT.map(([k, label, unit]) => `
      <div class="row" style="padding:6px 0">
        <label for="t-${k}" class="grow" style="margin:0;color:var(--ink)">${label}${o[k] ? ' <small>(perso)</small>' : ''}</label>
        <input id="t-${k}" data-k="${k}" type="number" inputmode="decimal" style="width:110px;text-align:right" value="${cur[k]}">
        <span class="mute" style="width:32px">${unit}</span>
      </div>
      ${o[k] ? `<button class="ghost small" data-reset="${k}">Revenir au calcul (${fmt(calc[k])} ${unit})</button>` : ''}`).join('')
      + '<p class="mute" style="margin-top:8px;font-size:13px">Les jours d\'entraînement, l\'objectif d\'eau augmente d\'environ 0,5 L par heure de séance.</p>';
    tg.querySelectorAll('input').forEach(i => i.onchange = async () => {
      const v = +i.value;
      if (v > 0 && v !== calc[i.dataset.k]) o[i.dataset.k] = v; else delete o[i.dataset.k];
      await setOverrides(o); drawTargets();
    });
    tg.querySelectorAll('[data-reset]').forEach(b => b.onclick = async () => { delete o[b.dataset.reset]; await setOverrides(o); drawTargets(); });
  }
  drawTargets();

  el.querySelector('#bk').onclick = async () => {
    const blob = await exportBackup();
    const a = h(`<a download="body-track-${dayKey()}.json"></a>`);
    a.href = URL.createObjectURL(blob);
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    toast('Sauvegarde créée');
  };
  const file = el.querySelector('#rsf');
  el.querySelector('#rs').onclick = () => file.click();
  file.onchange = async () => {
    const f = file.files[0];
    file.value = '';
    if (!f) return;
    let obj;
    try { obj = JSON.parse(await f.text()); } catch { obj = null; }
    const v = validateBackup(obj);
    if (!v.ok) { toast(v.error); return; }
    if (!await confirmBox('Remplacer toutes les données de ce téléphone par cette sauvegarde ?', 'Restaurer', true)) return;
    try { await importBackup(obj); toast('Données restaurées'); location.hash = '#accueil'; }
    catch (e) { toast('Restauration impossible : ' + e.message); }
  };
}
