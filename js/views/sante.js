// Carte « Santé » de l'accueil + guide pour créer le raccourci Apple.
import { h, esc, fmt, toast, sheet } from '../ui.js';
import { kvGet } from '../store.js';
import { isIOS, syncUrl, importHealth, SHORTCUT } from '../sante.js';

export async function santeCard(d, t, onChange) {
  const pending = await kvGet('santePending');
  if (!isIOS() && !d.sante) return null;
  const s = d.sante;
  const el = h(`<div class="card" id="sante">
    <div class="row"><h3 class="grow">Santé</h3><button class="ghost small" id="sg">Comment ça marche ?</button></div>
    ${s ? `<div class="grid2" style="margin:6px 0 4px">
        <div><div class="big num" style="font-size:26px">${fmt(s.pas)}</div><small>pas aujourd'hui</small></div>
        <div><div class="big num" style="font-size:26px">${fmt(s.actif)}</div><small>kcal brûlées (actives)</small></div></div>
        <small class="mute">Mis à jour à ${new Date(s.t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}${t?.kcalSource === 'sante' ? ' · ton objectif calories en tient compte' : ''}</small>`
      : '<p class="mute" style="margin:4px 0 0">Relie BODY TRACK à Santé : tes pas et les calories brûlées ajustent ton objectif, et tes repas, ton eau et ton poids partent dans Santé.</p>'}
    <div class="grid2" style="margin-top:12px">
      <button class="primary" id="sync">Synchroniser</button>
      <button id="paste"${pending ? '' : ' class="ghost"'}>${pending ? 'Récupérer le résultat' : 'Coller un résultat'}</button>
    </div>
  </div>`);
  el.querySelector('#sg').onclick = guide;
  el.querySelector('#sync').onclick = async () => { const u = await syncUrl(); window.__raccourci = u; location.href = u; setTimeout(onChange, 800); };
  el.querySelector('#paste').onclick = async () => {
    let text = null;
    try { text = await navigator.clipboard.readText(); } catch { /* refusé ou indisponible */ }
    if (text && await done(text)) return;
    pasteSheet(done);
  };
  async function done(text) {
    const r = await importHealth(text);
    if (!r) return false;
    toast(`Santé : ${fmt(r.pas)} pas, ${fmt(r.actif)} kcal actives`);
    onChange();
    return true;
  }
  return el;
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
  const step = (n, title, body) => `<li><b>${title}</b>${body ? `<div class="mute" style="font-size:15px">${body}</div>` : ''}</li>`;
  const send = (cle, type, unite) => step('', `Envoyer « ${cle} »`,
    `Ajoute <b>Obtenir la valeur du dictionnaire</b> → clé <b>${cle}</b>.<br>Ajoute <b>Si</b> → « Valeur du dictionnaire » <b>est supérieur à</b> 0.<br>Dans le Si, ajoute <b>Enregistrer un échantillon de santé</b> (cherche « échantillon ») → type <b>${type}</b>, valeur « Valeur du dictionnaire », unité <b>${unite}</b>.`);
  const el = h(`<div class="guide"><h2 style="margin-top:0">Relier BODY TRACK à Santé</h2>
    <p>L'iPhone ne laisse pas une appli web parler à Santé directement. On passe donc par un <b>raccourci</b>, à créer une seule fois (10 minutes) dans l'app <b>Raccourcis</b>.</p>
    <h3>1. Créer le raccourci</h3>
    <ol>
      ${step(1, 'Ouvre Raccourcis → « + » en haut à droite.', `Nomme-le exactement <b>${esc(SHORTCUT)}</b> (touche le nom en haut).`)}
      ${step(2, 'Ajoute « Obtenir le dictionnaire à partir de l\'entrée ».', 'Entrée : <b>Entrée du raccourci</b>. En haut, règle « Recevoir <b>Texte</b> » et « Si aucune entrée : <b>Continuer</b> ».')}
      ${send('eau', 'Eau', 'mL')}
      ${send('kcal', 'Énergie alimentaire', 'kcal')}
      ${send('prot', 'Protéines', 'g')}
      ${send('poids', 'Poids', 'kg')}
      ${step(7, 'Lire les pas', 'Ajoute <b>Rechercher des échantillons de santé</b> → type <b>Pas</b>, « Date de début » <b>est aujourd\'hui</b>, « Grouper par » <b>Jour</b>. Puis <b>Obtenir les détails des échantillons de santé</b> → <b>Valeur</b>.')}
      ${step(8, 'Lire les calories brûlées', 'Pareil avec le type <b>Énergie active</b> : Rechercher (aujourd\'hui, groupé par jour), puis détails → <b>Valeur</b>.')}
      ${step(9, 'Ajoute « Texte » et écris :', '<code>BT;pas=</code> puis la valeur des pas, puis <code>;actif=</code> puis la valeur de l\'énergie active. (Pour insérer une valeur : touche longuement → « Sélectionner la variable » → touche le résultat de l\'étape 7 ou 8.)')}
      ${step(10, 'Ajoute « Copier dans le presse-papiers ».', 'Optionnel : « Afficher la notification » avec « Reviens dans BODY TRACK ».')}
      ${step(11, 'Touche OK.', 'Au premier lancement, l\'iPhone demande l\'accès à Santé : autorise la lecture des pas et de l\'énergie active, et l\'écriture de l\'eau, de l\'énergie alimentaire, des protéines et du poids.')}
    </ol>
    <h3>2. À chaque fois</h3>
    <ol>
      ${step(1, 'Dans BODY TRACK, touche « Synchroniser ».', 'Le raccourci s\'ouvre, envoie tes repas, ton eau et ta pesée à Santé, et copie tes pas.')}
      ${step(2, 'Reviens dans BODY TRACK et touche « Récupérer le résultat ».', 'Si l\'iPhone affiche « Coller », touche-le.')}
    </ol>
    <p class="mute" style="font-size:14px">Seul ce qui est nouveau depuis la dernière synchronisation est envoyé : pas de doublons dans Santé. Un repas supprimé après coup ne peut pas être retiré de Santé automatiquement.</p>
    <button class="block" id="x">Fermer</button></div>`);
  const close = sheet(el);
  el.querySelector('#x').onclick = close;
}
