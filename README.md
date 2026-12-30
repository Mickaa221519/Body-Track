# BODY TRACK

Carnet d'entraînement personnel, installable sur le téléphone, qui marche sans connexion.

- **Séances** : programmes par jour de la semaine, séries, minuteur de repos, historique, courbes de progrès. Gainage, isométrie et étirements tenus se comptent en secondes (avec chrono de la série) ; chaque exercice peut basculer rép. ⇄ sec.
- **887 exercices** en français (barre, haltères, machines, poids du corps…) avec une mini-animation pour chacun.
- **Repas** : table officielle Ciqual (Anses), repas habituels, calories / protéines / glucides / lipides par rapport à tes objectifs, remarques quand tu ne manges pas assez.
- **Créatine** (dose réglable) et **eau** (objectif adapté au poids et à l'entraînement du jour).
- **Corps** : pesées avec courbe, photos face / profil / dos comparées côte à côte.
- **Profil** : objectifs calculés selon sexe, âge, taille, poids, activité et objectif ; chacun modifiable à la main.

Toutes les données restent **sur le téléphone**. Rien n'est envoyé nulle part.
Pense à faire de temps en temps **Profil → Sauvegarder** : ça crée un fichier que tu peux garder (iCloud, Drive, mail…) et recharger avec **Restaurer**.

## Installer sur le téléphone

Ouvre l'adresse de l'appli (par ex. `https://<ton-pseudo>.github.io/body-track/`), puis :

**iPhone** : dans **Safari** → bouton **Partager** (carré avec une flèche) → **Sur l'écran d'accueil** → **Ajouter**.

**Android** : dans **Chrome** → menu **⋮** → **Installer l'application** (ou « Ajouter à l'écran d'accueil »).

L'icône « BODY TRACK » apparaît sur l'écran d'accueil. Au premier lancement, reste en Wi-Fi une minute : l'appli télécharge les images des exercices (≈ 28 Mo) pour marcher ensuite hors ligne.

## Pour les curieux

- Site statique, sans serveur : HTML, CSS, JavaScript (modules), stockage IndexedDB, service worker.
- Tests : `npm test` (calculs, sauvegarde, recherche) ; `node tests/e2e.mjs` (parcours complets dans un navigateur, serveur local sur le port 8765).
- Données : `tools/build_exercises.py` (exercices, d'après free-exercise-db, domaine public) et `tools/build_foods.py` (table Ciqual de l'Anses, + `tools/foods_extra.py` : boissons, cocktails, plats courants, pains du boulanger, fromages, yaourts et desserts lactés, viandes et poissons, fruits et légumes, céréales, pâtes et riz, biscuits, chocolats et snacks, sauces et condiments, plats préparés et fast-food, boissons protéinées et compléments sportifs, plats du monde, petits-déjeuners et brunchs, soupes et salades composées, avec mots-clés, unité ml et portions). `tools/build_extra.py` ajoute les machines et variantes manquantes (`data/exercises-extra.json`).
