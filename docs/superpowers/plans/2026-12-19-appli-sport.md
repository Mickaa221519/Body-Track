# Appli sport — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** une PWA installable et hors ligne pour suivre entraînement, repas, créatine, eau, poids et photos, avec objectifs calculés.

**Architecture:** un site statique, sans étape de build : HTML, CSS et modules ES. Les données sont dans IndexedDB. Un service worker met en cache l'appli et les données (exercices, aliments, images). Les calculs purs vivent dans `js/calc.js`, testé avec `node --test`. Les vues sont des modules qui rendent dans `#app`, avec un routage par hash.

**Tech Stack:** JS vanilla (modules ES), IndexedDB, Service Worker, Python 3 + Pillow pour les scripts de données, Playwright pour la vérification.

**Spec:** `docs/superpowers/specs/2026-12-19-appli-sport-design.md`

## Global Constraints

- Interface entièrement en français, unités kg / km / g / ml.
- Aucune requête réseau vers un tiers à l'exécution. Tout est servi depuis l'origine de l'appli.
- Toutes les données restent dans le navigateur (IndexedDB). Sauvegarde et restauration dans un fichier JSON unique, photos incluses en base64.
- Calories = Mifflin-St Jeor × facteur d'activité (sédentaire 1,2 · léger 1,375 · modéré 1,55 · actif 1,725 · très actif 1,9). Ajustement : prise +300, perte −400, maintien 0.
- Protéines : 2,0 g/kg en prise, 2,0 g/kg en perte, 1,8 g/kg en maintien. Lipides : 0,9 g/kg. Glucides : le reste des calories.
- Eau = round(35 × poids_kg + 500 × heures_entraînement_du_jour) ml. Créatine : 5 g par défaut.
- Tout objectif peut être fixé à la main (une surcharge l'emporte sur le calcul).
- Cibles tactiles ≥ 44 px, champs ≥ 16 px, lisible sur un écran de 360 px.

## Review Focus

1. Restauration d'un fichier de sauvegarde invalide ou d'une autre version : refuser avec un message, sans rien effacer. → Tâche 2
2. Changement de jour pendant que l'appli est ouverte (séance commencée avant minuit, journée calculée en date locale et non en UTC). → Tâche 1 (`dayKey`)
3. Profil incomplet (pas d'âge ou de taille) : les objectifs affichent « à compléter » au lieu de NaN. → Tâche 1
4. Recherche d'aliment avec accents ou majuscules (« oeuf » doit trouver « Œuf ») → Tâche 3
5. Photo très lourde (12 Mpx) : réduite avant l'enregistrement, pour ne pas saturer le stockage. → Tâche 7

---

### Task 1: Calculs purs (`js/calc.js`)

**Files:** Create `js/calc.js`, `tests/calc.test.mjs`, `package.json` (`"type":"module"`, script `test: node --test tests/`)

**Produces:**
- `dayKey(date: Date) -> "YYYY-MM-DD"` (date locale)
- `targets(profile, overrides={}, trainingMinutes=0) -> {kcal, protein, carbs, fat, water, creatine} | null` ; `null` s'il manque taille, poids, âge ou sexe. `profile = {sex:"h"|"f", age, heightCm, weightKg, activity:"sed"|"leger"|"modere"|"actif"|"tresactif", goal:"prise"|"perte"|"maintien", creatineG?}`
- `sumNutrients(items:[{grams, kcal100, prot100, carb100, fat100}]) -> {kcal, protein, carbs, fat}` (arrondi à 1 décimale, kcal à l'unité)
- `streak(dayKeys:string[], today:string) -> number` (jours consécutifs jusqu'à aujourd'hui ou hier)
- `weekStreak(dayKeys, today) -> number` (semaines consécutives avec au moins une séance)
- `remarks({totals, targets, hour, trainedToday, recentDays:[{kcal}], creatineTaken}) -> string[]`
- `estimate1RM(weight, reps) -> number` (formule d'Epley)

- [ ] Step 1 : écrire les tests.
  - h, 30 ans, 180 cm, 80 kg, modéré, prise → kcal = round((10·80+6,25·180−5·30+5)·1,55+300) = 3003 ; protéines 160 ; eau 2800 ; eau avec 60 min = 3300.
  - f, mêmes valeurs → BMR −161.
  - `targets({heightCm:180})` → `null`.
  - `overrides.kcal = 2500` → kcal 2500.
  - `dayKey(new Date(2026,0,1,23,59))` → `"2026-01-01"`.
  - `streak(["2026-01-01","2026-01-02","2026-01-03"],"2026-01-03")` → 3 ; avec today `"2026-01-04"` → 3 ; avec `"2026-01-05"` → 0.
  - `remarks` à 20 h avec 40 g de protéines manquants → contient un texte avec « 40 g de protéines ». Avec la créatine non prise à 20 h → contient « créatine ». Trois jours sous 85 % des kcal avec l'objectif prise → contient « manges trop peu ».
  - `estimate1RM(100,5)` → 116,7 (1 décimale).
- [ ] Step 2 : `npm test` → FAIL.
- [ ] Step 3 : implémenter. Remarques : protéines après 18 h si le manque dépasse 15 g, avec des exemples (skyr 150 g ≈ 15 g, thon 1 boîte ≈ 25 g, 2 œufs ≈ 12 g, blanc de poulet 120 g ≈ 30 g) ; un jour d'entraînement avec moins de 70 % des kcal après 18 h ; trois jours ou plus sous 85 % (prise) ou au-dessus de 110 % (perte) ; créatine après 18 h.
- [ ] Step 4 : `npm test` → PASS.
- [ ] Step 5 : commit.

### Task 2: Stockage (`js/store.js`)

**Files:** Create `js/store.js`, `tests/backup.test.mjs`

**Produces:** stores IndexedDB `kv` (profil, réglages, programmes), `sessions`, `meals`, `favMeals`, `days` (créatine, eau par dayKey), `weights`, `photos` (blob + dayKey + angle).
- `get(store, key)`, `put(store, value)`, `del(store, key)`, `all(store)` → Promises ; clés `id` (texte, `crypto.randomUUID()`).
- `exportBackup() -> Blob` (JSON `{app:"appli-sport", version:1, exportedAt, stores:{...}}`, photos en dataURL)
- `validateBackup(obj) -> {ok:boolean, error?:string}` (pur, testé)
- `importBackup(obj)` : valide d'abord, puis remplace tout dans une transaction unique.
- `navigator.storage.persist()` appelé au démarrage.

- [ ] Step 1 : tests `validateBackup` : `{}` → `ok:false` ; `app` différente → `false` ; `version:2` → `false` (« version plus récente ») ; un objet valide → `true`.
- [ ] Step 2 : FAIL. Step 3 : implémenter. Step 4 : PASS. Step 5 : commit.

### Task 3: Données — exercices et aliments

**Files:** Create `tools/build_exercises.py`, `tools/fr/*.json` (traductions), `data/exercises.json`, `img/ex/<id>/0.webp|1.webp`, `tools/build_foods.py`, `data/foods.json`, `js/data.js`, `tests/search.test.mjs`

**Produces:**
- `data/exercises.json` : `[{id, nom, equip, muscles:[...], muscles2:[...], niveau, cat, etapes:[...], img:2}]`. Vocabulaire français : matériel (poids du corps, barre, haltères, poulie, machine, kettlebell, élastiques, médecine-ball, swiss-ball, rouleau, barre EZ, autre) ; muscles (abdominaux, biceps, triceps, pectoraux, épaules, dorsaux, milieu du dos, bas du dos, trapèzes, avant-bras, quadriceps, ischio-jambiers, fessiers, mollets, adducteurs, abducteurs, cou).
- Images : webp, 480 px de large, qualité 70.
- `data/foods.json` : `[{id, nom, kcal, p, g, l}]` pour 100 g, depuis Ciqual.
- `js/data.js` : `norm(s)` (minuscules, sans accents, œ→oe) ; `searchFoods(foods, q, n=30)` (tous les mots de la requête présents ; ceux qui commencent par le premier mot en tête) ; `filterExercises(list, {q, equip, muscle})`.

- [ ] Step 1 : tests : `norm("Œuf")` → `"oeuf"` ; `searchFoods` avec « oeuf dur » trouve « Œuf, dur » ; `filterExercises` par `equip:"barre"`.
- [ ] Step 2 : FAIL → implémenter `js/data.js` → PASS.
- [ ] Step 3 : traduire noms et étapes (étapes réécrites en français, de façon concise) dans `tools/fr/` ; script de construction ; 887 exercices présents, aucun champ vide.
- [ ] Step 4 : Ciqual → `foods.json` (aliments avec énergie et protéines connues ; « traces » et « < x » → 0).
- [ ] Step 5 : commit.

### Task 4: Coquille de l'appli + PWA

**Files:** Create `index.html`, `css/app.css`, `js/app.js`, `js/ui.js`, `manifest.webmanifest`, `sw.js`, `icons/icon-192.png`, `icons/icon-512.png`, `icons/apple-touch-icon.png`

**Produces:** `route(name, render)` ; barre d'onglets en bas : Accueil (`#accueil`), Séance (`#seance`), Repas (`#repas`), Corps (`#corps`), Profil (`#profil`). `ui.js` : `h(html)`, `esc(s)`, `toast(msg)`, `sheet(contentEl) -> close()` (panneau bas modal).
- `sw.js` : précache de la coquille, puis cache-first pour `data/` et `img/`. Version de cache `v1` ; nettoyage des anciens caches.

- [ ] Vérif : servir avec `python3 -m http.server`, Playwright (iPhone 13) : les 5 onglets s'affichent, aucune erreur console, le manifeste est valide, le SW est enregistré, recharger hors ligne affiche l'appli. Commit.

### Task 5: Profil, objectifs, sauvegarde

**Files:** Create `js/views/profil.js`

Formulaire du profil (Task 1) ; objectifs calculés affichés, chacun modifiable (une surcharge efface le calcul et propose « revenir au calcul ») ; dose de créatine ; boutons Sauvegarder (télécharge `appli-sport-AAAA-MM-JJ.json`) et Restaurer (input fichier, confirmation dans l'appli, message d'erreur de `validateBackup`).

- [ ] Vérif Playwright : saisir le profil → kcal 3003 affiché ; recharger → conservé ; restaurer un fichier invalide → message, données intactes. Commit.

### Task 6: Repas, créatine, eau

**Files:** Create `js/views/repas.js`

Jour courant avec navigation vers les jours précédents ; repas groupés (petit-déj, déjeuner, collation, dîner) ; ajout via une recherche dans `foods.json` + grammes ; portions rapides (100 g, ou des portions connues : œuf 50 g, banane 120 g, tranche de pain 35 g) ; « Enregistrer comme repas habituel » et ajout d'un repas habituel en un clic ; totaux et barres face aux objectifs ; remarques (`remarks`).

L'accueil réutilise les composants créatine (case + quantité) et eau (+25 cl / +50 cl / annuler), exportés par `repas.js` : `creatineWidget(day)`, `waterWidget(day, target)`.

- [ ] Vérif : ajouter « riz » 150 g → totaux mis à jour ; repas habituel ajouté en un clic ; créatine cochée → visible sur l'accueil. Commit.

### Task 7: Corps — poids et photos

**Files:** Create `js/views/corps.js`

Pesée (ajout, liste, courbe SVG) ; la dernière pesée met à jour `profile.weightKg`. Photos : `<input type=file accept="image/*" capture="environment">` × face/profil/dos, réduites à 1200 px de large maximum en JPEG 0,8 via un canvas ; galerie par date ; comparaison de deux dates côte à côte, avec le poids le plus proche de chaque date.

- [ ] Vérif : une image de 4000 × 3000 est stockée à ≤ 1200 px ; comparaison affichée. Commit.

### Task 8: Exercices, programmes, séance, progrès

**Files:** Create `js/views/exercices.js`, `js/views/seance.js`, `js/views/accueil.js`

- Bibliothèque : recherche + filtres matériel/muscle ; liste virtualisée par pages de 40 ; fiche avec animation (alternance 0/1 toutes les 0,8 s, désactivée si `prefers-reduced-motion`), étapes, muscles.
- Programmes : nom, jours de la semaine, exercices ordonnés avec séries et répétitions cibles, repos (90 s par défaut).
- Séance en cours (enregistrée au fil de l'eau, reprise si l'appli est fermée) : séries pré-remplies depuis la dernière séance du même exercice ; ✓ lance le minuteur de repos (vibration si disponible) ; terminer → durée enregistrée (`trainingMinutes` pour l'eau). Cardio : durée + distance.
- Progrès : par exercice, courbe du 1RM estimé et du volume ; calendrier du mois.
- Accueil : date, séance du jour selon les jours de la semaine (ou « Repos », ou choix d'une séance), Commencer / Reprendre, série de semaines, résumé kcal/protéines, widgets créatine et eau, première remarque.

- [ ] Vérif Playwright : créer un programme de 2 exercices pour aujourd'hui → l'accueil le propose → séance → 2 séries → terminer → historique + courbe ; l'objectif d'eau augmente. Commit.

### Task 9: Mise en ligne

- [ ] Dépôt GitHub (créé par l'utilisateur), push, GitHub Pages activé sur `main`.
- [ ] Vérif : le site répond en HTTPS ; guide d'installation iPhone (Safari → Partager → Sur l'écran d'accueil) et Android (Chrome → Installer l'application) écrit dans `README.md`.
