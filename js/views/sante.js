// Carte « Santé » de l'accueil + guide pour créer le raccourci Apple.
import { h, esc, fmt, toast, sheet } from '../ui.js';
import { needsSyncReminder } from '../calc.js';
import { kvGet } from '../store.js';
import { isIOS, syncUrl, importHealth, SHORTCUT } from '../sante.js';

async function syncNow(onChange) {
  const u = await syncUrl();
  window.__raccourci = u;
  location.href = u;
  setTimeout(onChange, 800);
}

/** Rappel du soir en haut de l'accueil (null s'il n'y a pas lieu). */
export async function syncReminder(d, onChange) {
  if (!needsSyncReminder({ lastSync: d.sante?.t ?? null, used: await kvGet('santeUsed') })) return null;
  const el = h(`<div class="remark" id="rappel"><div class="row" style="gap:10px">
    <span class="grow">C'est le soir : synchronise Santé pour mettre à jour tes pas et ton objectif calories.</span>
    <button class="primary small" id="rsync">Synchroniser</button></div></div>`);
  el.querySelector('#rsync').onclick = () => syncNow(onChange);
  return el;
}

export async function santeCard(d, t, onChange) {
  const pending = await kvGet('santePending');
  if (!isIOS() && !d.sante) return null;
  const s = d.sante && (d.sante.pas > 0 || d.sante.actif > 0) ? d.sante : null;
  const el = h(`<div class="card" id="sante">
    <div class="row"><h3 class="grow">Santé</h3><button class="ghost small" id="sg">Comment ça marche ?</button></div>
    ${s ? `<div class="grid2" style="margin:6px 0 4px">
        <div><div class="big num" style="font-size:26px">${fmt(s.pas)}</div><small>pas aujourd'hui</small></div>
        <div><div class="big num" style="font-size:26px">${s.actif > 0 ? fmt(s.actif) : "–"}</div><small>kcal brûlées (actives)</small></div></div>
        <small class="mute">Mis à jour à ${new Date(s.t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}${t?.kcalSource === 'sante' ? ' · ton objectif calories en tient compte' : ''}</small>`
      : '<p class="mute" style="margin:4px 0 0">Relie BODY TRACK à Santé : tes pas et les calories brûlées ajustent ton objectif, et tes repas, ton eau et ton poids partent dans Santé.</p>'}
    <div class="grid2" style="margin-top:12px">
      <button class="primary" id="sync">Synchroniser</button>
      <button id="paste"${pending ? '' : ' class="ghost"'}>${pending ? 'Récupérer le résultat' : 'Coller un résultat'}</button>
    </div>
  </div>`);
  el.querySelector('#sg').onclick = guide;
  el.querySelector('#sync').onclick = () => syncNow(onChange);
  el.querySelector('#paste').onclick = async () => {
    let text = null;
    try { text = await navigator.clipboard.readText(); } catch { /* refusé ou indisponible */ }
    if (text && await done(text)) return;
    pasteSheet(done);
  };
  async function done(text) {
    const r = await importHealth(text);
    if (!r) return false;
    if (r.vide) { emptySheet(r.brut); return true; }
    toast(`Santé : ${fmt(r.pas)} pas, ${fmt(r.actif)} kcal actives`);
    onChange();
    return true;
  }
  return el;
}

function emptySheet(brut) {
  const el = h(`<div><h2 style="margin-top:0">Le raccourci n'a trouvé aucun chiffre</h2>
    <p>BODY TRACK a bien reçu ceci :</p>
    <pre id="brut" style="white-space:pre-wrap;word-break:break-word;background:var(--card2);padding:12px;border-radius:12px;font-size:15px">${esc(brut)}</pre>
    <p class="mute">Il devrait y avoir des chiffres après <b>pas=</b> et <b>actif=</b>. Ton objectif calories n'a pas été modifié.</p>
    <p class="mute">À vérifier dans le raccourci : type <b>Pas</b> / <b>Énergie active</b>, date de début <b>aujourd'hui</b>, et l'accès à Santé autorisé (Réglages → Santé → Accès aux données → Raccourcis).</p>
    <p class="mute">Fais une capture de cet écran et du raccourci pour obtenir de l'aide.</p>
    <button class="block" id="x">Fermer</button></div>`);
  const close = sheet(el);
  el.querySelector('#x').onclick = close;
}

function pasteSheet(done) {
  const el = h(`<div><h2 style="margin-top:0">Coller le résultat</h2>
    <p class="mute">Touche la case, puis « Coller ». Le texte commence par <b>BT;</b></p>
    <textarea id="pt" rows="3" style="width:100%" placeholder="BT;pas=…;actif=…"></textarea>
    <button class="primary block" id="ok" style="margin-top:10px">Valider</button></div>`);
  const close = sheet(el);
  el.querySelector('#ok').onclick = async () => {
    if (await done(el.querySelector('#pt').value)) close();
    else toast('Texte non reconnu : relance le raccourci puis recolle.');
  };
}

function guide() {
  const li = (title, body) => `<li><b>${title}</b>${body ? `<div class="mute" style="font-size:15px">${body}</div>` : ''}</li>`;
  const send = (cle, type, unite) => li(`Envoyer « ${cle} »`,
    `<b>Obtenir la valeur du dictionnaire</b> → clé <b>${cle}</b> ; puis <b>Si</b> « Valeur du dictionnaire » <b>est supérieur à</b> 0 ; dans le Si : <b>Enregistrer un échantillon de santé</b> → <b>${type}</b>, valeur « Valeur du dictionnaire », unité <b>${unite}</b>.`);
  const el = h(`<div class="guide"><h2 style="margin-top:0">Relier BODY TRACK à Santé</h2>
    <p>On crée un <b>raccourci</b> dans l'app <b>Raccourcis</b> (déjà sur ton iPhone), une seule fois.</p>
    <h3>Version simple : tes pas et tes calories brûlées (4 étapes)</h3>
    <ol>
      ${li('Ouvre Raccourcis, touche « + » en haut à droite.', 'Touche le titre en haut → <b>Renommer</b> → écris <b>BODY TRACK</b>.')}
      ${li('Cherche « rechercher » en bas et touche « <u>Rechercher</u> des échantillons de santé ».', '⚠️ Pas « Enregistrer un échantillon » (celle-là écrit dans Santé au lieu de lire). Règle : type <b>Nombre de pas</b> · date de début <b>aujourd\'hui</b> · « Grouper par » <b>Jour</b> si proposé.')}
      ${li('Ajoute la même action une 2ᵉ fois.', 'Cette fois type <b>Énergie en activité</b> (ou « Énergie active ») · aujourd\'hui.')}
      ${li('Cherche « texte » et touche « Texte ». Écris :', '<code>BT;pas=</code> puis touche <b>Échantillons de santé</b> (le 1ᵉʳ) au-dessus du clavier, puis <code>;actif=</code> puis <b>Échantillons de santé</b> (le 2ᵉ).')}
      ${li('Cherche « presse » et touche « Copier dans le presse-papiers ». Touche OK.', 'Au premier essai, autorise Raccourcis à lire tes <b>pas</b> et ton <b>énergie active</b>.')}
    </ol>
    <h3>À chaque fois</h3>
    <ol>
      ${li('Dans BODY TRACK, touche « Synchroniser ».', 'Le raccourci s\'ouvre et copie tes chiffres.')}
      ${li('Reviens dans BODY TRACK, touche « Récupérer le résultat ».', 'Si l\'iPhone affiche « Coller », touche-le.')}
    </ol>
    <details><summary><b>Version complète (optionnel) : envoyer aussi repas, eau et poids à Santé</b></summary>
      <ol>
        ${li('Tout en haut du raccourci, ajoute « Obtenir le dictionnaire à partir de l\'entrée ».', 'Entrée : <b>Entrée du raccourci</b>. Règle « Recevoir <b>Texte</b> », « Si aucune entrée : <b>Continuer</b> ».')}
        ${send('eau', 'Eau', 'mL')}
        ${send('kcal', 'Énergie alimentaire', 'kcal')}
        ${send('prot', 'Protéines', 'g')}
        ${send('poids', 'Poids', 'kg')}
        ${li('À la fin du texte, ajoute <code>;envoi=1</code>', 'Ça dit à BODY TRACK que l\'envoi a marché : la fois suivante, seul le nouveau part (pas de doublons).')}
      </ol>
    </details>
    <p class="mute" style="font-size:14px;margin-top:12px">Bloqué ? Envoie une capture d'écran du raccourci à celui qui t'a donné l'appli.</p>
    <button class="block" id="x">Fermer</button></div>`);
  const close = sheet(el);
  el.querySelector('#x').onclick = close;
}
