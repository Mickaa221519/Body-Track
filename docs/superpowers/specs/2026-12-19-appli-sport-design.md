# Appli sport — document de conception

*19 décembre 2026*

## Intention

Une appli personnelle, installée sur le téléphone, pour suivre **à la fois l'entraînement, l'alimentation et l'évolution du corps**. L'idée est de voir la « plus-value » : ce que je mange et comment je m'entraîne font-ils progresser mon corps vers mon objectif ?

Pour une seule personne. Pas de compte, pas de partage, pas de réseau social.

## Objectifs

1. **Entraînement**
   - Accueil : séance du jour (ou « Repos »), bouton **Commencer**, série de semaines actives.
   - Bibliothèque de **887 exercices** (barre, haltères, poulie, machine, kettlebell, poids du corps, élastiques…), en français, filtrables par matériel et par muscle, avec recherche.
   - Fiche exercice : **mini-animation** (les deux photos départ/arrivée alternent en boucle), consignes pas à pas, muscles principaux et secondaires, niveau.
   - Programmes : je crée mes séances types une fois et je les réutilise.
   - Pendant la séance : je saisis répétitions et poids (ou durée et distance) par série en un geste. Les valeurs de la dernière fois sont pré-remplies. Un minuteur de repos démarre seul après chaque série. La durée de la séance est enregistrée.
   - Progrès : courbe par exercice (charge max, volume, temps au km), calendrier des séances.
2. **Alimentation**
   - Saisie des repas avec la **table Ciqual** (Anses), embarquée dans l'appli : je cherche un aliment, je choisis, je mets la quantité en grammes.
   - **Repas habituels** enregistrés, à ajouter en un clic.
   - Totaux du jour face aux objectifs : calories, protéines, glucides, lipides.
   - **Remarques** automatiques, bienveillantes et concrètes :
     - le soir, s'il manque des protéines, avec des exemples d'aliments pour compléter ;
     - un apport trop bas plusieurs jours de suite alors que l'objectif est la prise de muscle (et l'inverse en perte de gras) ;
     - un jour d'entraînement, une suggestion de se rapprocher de l'objectif.
3. **Créatine** : dose habituelle réglable (5 g par défaut), case à cocher par jour, quantité modifiable pour un jour donné, série de jours consécutifs, rappel dans l'appli si la case n'est pas cochée le soir.
4. **Eau** : objectif quotidien = environ 35 ml par kg de poids + environ 0,5 L par heure d'entraînement ce jour-là (calculé à partir de la durée des séances enregistrées). Ajout par +25 cl / +50 cl. Objectif modifiable à la main.
5. **Corps**
   - Pesées avec courbe du poids.
   - **Photos** (face, profil, dos) datées, prises avec l'appareil photo du téléphone. Comparaison de deux dates côte à côte, avec le poids de chaque date.
6. **Profil et objectifs** : taille, poids, âge, sexe, niveau d'activité, but (prise de muscle, perte de gras, maintien).
   - L'appli calcule les calories (Mifflin-St Jeor × facteur d'activité ; environ +300 kcal en prise de muscle, environ −400 kcal en perte de gras) et les protéines (1,8 à 2 g/kg).
   - Chaque objectif peut être fixé à la main.
   - Les objectifs se recalculent quand le poids change.

## Non-objectifs

- Pas de vraies vidéos par exercice : aucune base gratuite n'en propose pour tous les exercices. L'utilisateur a choisi l'animation à deux images.
- Pas d'estimation des repas par Claude à partir d'une phrase : elle demande une clé payante. L'utilisateur a choisi la table d'aliments.
- Pas d'App Store ni de Play Store, pas de compte utilisateur, pas de synchronisation entre appareils.
- Pas de notifications système. Les rappels sont affichés dans l'appli.

## Anti-objectifs (échec même si « ça marche »)

- **Perdre des données**, surtout l'historique et les photos.
- **Envoyer des photos du corps ou des données** hors du téléphone.
- Saisie trop lente à la salle ou au moment du repas : si noter une série ou un repas prend plus de quelques secondes, l'appli ne sera pas utilisée.
- Remarques culpabilisantes ou alarmistes sur l'alimentation.

## Contraintes

- **Installable** sur l'écran d'accueil (iPhone et Android), en plein écran, et **utilisable hors ligne** à la salle.
- Toutes les données restent sur le téléphone, photos comprises.
- Bouton **Sauvegarder / Restaurer** produisant un fichier de secours (données + photos), pour changer de téléphone ou se protéger d'un effacement.
- Hébergement gratuit. L'utilisateur n'a pas encore de compte GitHub : il faudra le créer.
- Interface en français, pensée pour une main sur un téléphone.

## Approches considérées

| Approche | Avantages | Inconvénients | Retenue ? |
|---|---|---|---|
| Page Claude (artifact) | Rien à installer pour l'utilisateur, estimation des repas par Claude incluse | Ne s'installe pas sur le téléphone, pas de hors ligne | Non : l'utilisateur veut une appli installée |
| **Appli web installable (PWA) hébergée sur GitHub Pages** | Gratuite, iPhone + Android, hors ligne, données locales | Création d'un compte GitHub ; pas de notifications fiables | **Oui** |
| Appli native (stores) | Notifications, rendu natif | 99 €/an Apple, validation, beaucoup plus long | Non |

## Décisions de l'utilisateur

- Carnet d'entraînement + alimentation + créatine + eau + photos + objectifs calculés.
- Exercices : base libre de 887 exercices, animation à deux images.
- Repas : table Ciqual embarquée, avec repas habituels.
- Créatine : quantité réglable.
- Eau : objectif selon le poids et les exercices faits.
- Appli installée sur le téléphone, via une PWA sur GitHub Pages.

## Choix laissés au constructeur (avec mes propositions)

- **Données des exercices** : free-exercise-db (domaine public, 887 exercices, 2 images chacun, en anglais). Noms et consignes traduits en français une fois, au moment de la construction. Images recompressées (environ 20 Ko chacune) et embarquées pour le hors ligne.
- **Données alimentaires** : table Ciqual (fichier public de l'Anses, fourni par l'utilisateur ou téléchargé). On garde nom, énergie, protéines, glucides, lipides et quelques portions usuelles (« 1 œuf ≈ 50 g »).
- **Séance du jour** : chaque programme peut être associé à des jours de la semaine (« Haut du corps : lundi, jeudi »). Sans association, l'accueil propose de choisir une séance. Unités en kg et km.
- **Stockage** : IndexedDB, avec une demande de stockage persistant au navigateur. Photos réduites (environ 1200 px) avant enregistrement.
- **Hors ligne** : service worker qui met en cache l'appli, les images d'exercices et la table d'aliments.
- **Technique** : HTML/CSS/JS sans framework lourd, pour que l'appli reste légère et facile à modifier.
- **Visuel** : à proposer au moment de construire. Une base sombre, lisible à la salle, avec une couleur d'accent nette.
- **Tests** : calculs (objectifs, eau, totaux nutritionnels, séries) testés automatiquement. Parcours principaux vérifiés dans un navigateur de téléphone simulé.

## Questions ouvertes

- Création du compte GitHub par l'utilisateur, puis connexion à Claude pour publier.
- Accès réseau à ciqual.anses.fr depuis l'environnement de construction, pour récupérer la table.
