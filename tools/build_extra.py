"""Exercices ajoutés à la main (machines de salle et variantes courantes absentes de free-exercise-db).
Génère data/exercises-extra.json. Pas d'images : la fiche affiche seulement les étapes."""
import json, re, unicodedata, pathlib

D, I, A = 'débutant', 'intermédiaire', 'avancé'
X = [
  # --- Machines : haut du corps ---
  ("Rowing assis à la machine convergente", "machine", ["milieu du dos"], ["dorsaux", "biceps"], D,
   ["Assis, poitrine contre l'appui, saisis les poignées.", "Tire les coudes vers l'arrière en serrant les omoplates.", "Reviens lentement bras tendus."]),
  ("Rowing un bras à la machine iso-latérale", "machine", ["milieu du dos"], ["dorsaux", "biceps"], D,
   ["Poitrine contre l'appui, une main sur la poignée.", "Tire le coude vers l'arrière, épaule basse.", "Reviens lentement, puis change de bras."]),
  ("Tirage vertical à la machine convergente", "machine", ["dorsaux"], ["biceps", "milieu du dos"], D,
   ["Assis, cuisses bloquées, saisis les poignées en haut.", "Tire les coudes vers les hanches en sortant la poitrine.", "Remonte lentement bras tendus."]),
  ("Tirage vertical un bras à la machine", "machine", ["dorsaux"], ["biceps"], D,
   ["Assis, cuisses bloquées, une main sur la poignée.", "Tire le coude vers la hanche.", "Remonte lentement, puis change de bras."]),
  ("Rowing haut à la machine (high row)", "machine", ["dorsaux"], ["milieu du dos", "biceps"], D,
   ["Assis, saisis les poignées placées au-dessus et devant toi.", "Tire vers le bas et l'arrière, coudes près du corps.", "Reviens lentement."]),
  ("Rowing bas à la machine (low row)", "machine", ["milieu du dos"], ["dorsaux", "biceps"], D,
   ["Assis, pieds calés, saisis les poignées basses.", "Tire vers le ventre, buste droit, omoplates serrées.", "Reviens lentement bras tendus."]),
  ("Pull-over à la machine", "machine", ["dorsaux"], ["pectoraux", "triceps"], I,
   ["Assis, coudes contre les appuis au-dessus de la tête.", "Ramène les bras vers le bas jusqu'aux hanches.", "Remonte lentement en étirant le dos."]),
  ("Traction assistée à la machine", "machine", ["dorsaux"], ["biceps", "milieu du dos"], D,
   ["Genoux sur la plateforme, choisis le contrepoids, mains sur la barre.", "Monte jusqu'à passer le menton au-dessus des mains.", "Redescends lentement bras tendus."]),
  ("Dips assistés à la machine", "machine", ["triceps"], ["pectoraux", "épaules"], D,
   ["Genoux sur la plateforme, mains sur les poignées, bras tendus.", "Descends en pliant les coudes jusqu'à 90°.", "Pousse pour remonter bras tendus."]),
  ("Développé incliné à la machine convergente", "machine", ["pectoraux"], ["épaules", "triceps"], D,
   ["Assis, dos plaqué, poignées à hauteur du haut des pectoraux.", "Pousse vers le haut et l'avant jusqu'à bras tendus.", "Reviens lentement en contrôlant."]),
  ("Développé épaules à la machine convergente", "machine", ["épaules"], ["triceps"], D,
   ["Assis, dos plaqué, poignées à hauteur des épaules.", "Pousse vers le haut jusqu'à bras presque tendus.", "Redescends lentement."]),
  ("Élévations latérales à la machine", "machine", ["épaules"], ["trapèzes"], D,
   ["Assis, bras contre les coussins, coudes légèrement fléchis.", "Monte les bras sur les côtés jusqu'à hauteur des épaules.", "Redescends lentement."]),
  ("Pec deck inversé (oiseau à la machine)", "machine", ["épaules"], ["milieu du dos", "trapèzes"], D,
   ["Assis face à l'appui, saisis les poignées bras tendus devant toi.", "Ouvre les bras vers l'arrière, omoplates serrées.", "Reviens lentement."]),
  ("Curl biceps à la machine convergente", "machine", ["biceps"], ["avant-bras"], D,
   ["Assis, haut des bras sur le pupitre, saisis les poignées.", "Plie les coudes pour monter les poignées.", "Redescends lentement jusqu'à bras presque tendus."]),
  ("Rotation du buste à la machine", "machine", ["abdominaux"], [], D,
   ["Assis, bassin bloqué, bras sur les appuis.", "Tourne le buste d'un côté en contractant les abdos.", "Reviens lentement, puis fais l'autre côté."]),
  # --- Machines : bas du corps ---
  ("Presse à cuisses horizontale", "machine", ["quadriceps"], ["fessiers", "ischio-jambiers"], D,
   ["Assis, dos plaqué, pieds à largeur d'épaules sur la plateforme.", "Plie les genoux vers la poitrine.", "Pousse jusqu'à jambes presque tendues."]),
  ("Presse à cuisses une jambe", "machine", ["quadriceps"], ["fessiers"], I,
   ["Installé à la presse, un seul pied au centre de la plateforme.", "Descends en pliant le genou, bassin collé au dossier.", "Pousse pour remonter, puis change de jambe."]),
  ("Pendulum squat", "machine", ["quadriceps"], ["fessiers"], I,
   ["Dos contre l'appui, épaules sous les coussins, pieds sur la plateforme.", "Descends le plus bas possible en gardant le dos plaqué.", "Pousse dans les pieds pour remonter."]),
  ("Belt squat", "machine", ["quadriceps"], ["fessiers", "adducteurs"], I,
   ["Ceinture accrochée aux hanches, pieds sur la plateforme.", "Descends en squat, buste droit.", "Remonte en poussant dans les talons."]),
  ("Hip thrust à la machine", "machine", ["fessiers"], ["ischio-jambiers"], D,
   ["Haut du dos contre l'appui, ceinture ou coussin sur les hanches.", "Pousse les hanches vers le haut en serrant les fessiers.", "Redescends lentement."]),
  ("Kickback fessier à la machine", "machine", ["fessiers"], ["ischio-jambiers"], D,
   ["Face à la machine, une jambe contre l'appui.", "Pousse la jambe vers l'arrière en serrant le fessier.", "Reviens lentement, puis change de jambe."]),
  ("Abduction de hanche debout à la machine", "machine", ["abducteurs"], ["fessiers"], D,
   ["Debout de côté, coussin contre l'extérieur de la jambe.", "Écarte la jambe sur le côté.", "Reviens lentement, puis change de côté."]),
  ("Extension lombaire à 45°", "machine", ["bas du dos"], ["fessiers", "ischio-jambiers"], D,
   ["Hanches sur le coussin, pieds calés, buste penché vers le bas.", "Remonte jusqu'à aligner le buste et les jambes.", "Redescends lentement."]),
  ("Squat bulgare à la Smith", "machine", ["quadriceps"], ["fessiers"], I,
   ["Barre guidée sur les épaules, pied arrière posé sur un banc.", "Descends le genou arrière vers le sol.", "Remonte en poussant dans le pied avant, puis change."]),
  ("Hip thrust à la Smith", "machine", ["fessiers"], ["ischio-jambiers"], I,
   ["Haut du dos sur un banc, barre guidée sur les hanches.", "Pousse les hanches vers le haut en serrant les fessiers.", "Redescends lentement."]),
  # --- Poulie ---
  ("Curl bayésien à la poulie", "poulie", ["biceps"], [], I,
   ["Dos à la poulie basse, poignée en main, bras tiré vers l'arrière.", "Plie le coude sans avancer le bras.", "Redescends lentement en étirant le biceps."]),
  ("Extension triceps kickback à la poulie", "poulie", ["triceps"], [], D,
   ["Penché en avant, poignée de la poulie basse en main, coude au corps.", "Tends le bras vers l'arrière.", "Reviens lentement."]),
  ("Élévation en Y à la poulie", "poulie", ["épaules"], ["trapèzes"], I,
   ["Face aux poulies basses, câbles croisés en main.", "Monte les bras en diagonale pour former un Y.", "Redescends lentement."]),
  ("Élévation latérale penchée à la poulie", "poulie", ["épaules"], ["milieu du dos"], I,
   ["Buste penché, poignée de la poulie basse du côté opposé.", "Ouvre le bras sur le côté jusqu'à l'horizontale.", "Reviens lentement, puis change de bras."]),
  ("Tirage vertical bras tendus à la corde", "poulie", ["dorsaux"], ["triceps"], D,
   ["Face à la poulie haute, corde en main, bras tendus.", "Descends les mains vers les cuisses en gardant les bras tendus.", "Remonte lentement."]),
  ("Écartés poulie haute vers le bas", "poulie", ["pectoraux"], ["épaules"], D,
   ["Entre deux poulies hautes, une poignée dans chaque main.", "Ramène les mains devant le bas du ventre.", "Reviens lentement bras ouverts."]),
  ("Écartés poulie basse vers le haut", "poulie", ["pectoraux"], ["épaules"], D,
   ["Entre deux poulies basses, une poignée dans chaque main.", "Monte les mains devant le visage en arc de cercle.", "Redescends lentement."]),
  ("Kickback fessier à la poulie", "poulie", ["fessiers"], ["ischio-jambiers"], D,
   ["Sangle à la cheville, face à la poulie basse.", "Pousse la jambe vers l'arrière en serrant le fessier.", "Reviens lentement, puis change de jambe."]),
  ("Abduction de hanche à la poulie", "poulie", ["abducteurs"], ["fessiers"], D,
   ["Sangle à la cheville extérieure, de côté à la poulie basse.", "Écarte la jambe sur le côté.", "Reviens lentement, puis change de côté."]),
  ("Rowing assis à la poulie prise large", "poulie", ["milieu du dos"], ["épaules", "trapèzes"], D,
   ["Assis, barre large en main, buste droit.", "Tire vers le bas de la poitrine, coudes écartés.", "Reviens lentement bras tendus."]),
  # --- Barre / haltères ---
  ("Rowing Pendlay", "barre", ["milieu du dos"], ["dorsaux", "biceps"], I,
   ["Buste parallèle au sol, barre posée au sol devant les pieds.", "Tire explosivement la barre vers le bas des pectoraux.", "Repose la barre au sol à chaque répétition."]),
  ("Rowing Yates (supination)", "barre", ["milieu du dos"], ["dorsaux", "biceps"], I,
   ["Buste penché à 45°, barre en supination (paumes vers le haut).", "Tire la barre vers le nombril.", "Redescends lentement."]),
  ("Rowing buste appuyé aux haltères", "haltères", ["milieu du dos"], ["dorsaux", "biceps"], D,
   ["Allongé ventre sur un banc incliné, un haltère dans chaque main.", "Tire les coudes vers l'arrière en serrant les omoplates.", "Redescends lentement."]),
  ("Seal row", "barre", ["milieu du dos"], ["dorsaux", "biceps"], I,
   ["Allongé ventre sur un banc haut, barre ou haltères sous toi.", "Tire jusqu'à toucher le dessous du banc.", "Redescends lentement bras tendus."]),
  ("Rowing Meadows", "barre", ["milieu du dos"], ["dorsaux", "biceps"], A,
   ["De côté à une barre calée dans un coin, saisis le bout de la barre.", "Tire le coude haut vers l'arrière.", "Redescends lentement, puis change de côté."]),
  ("Spider curl", "barre EZ", ["biceps"], [], I,
   ["Allongé ventre sur un banc incliné, bras pendants, barre en main.", "Plie les coudes sans bouger les bras.", "Redescends lentement."]),
  ("Curl incliné aux haltères", "haltères", ["biceps"], [], D,
   ["Assis sur un banc incliné, bras pendants, haltères en main.", "Plie les coudes en gardant les bras immobiles.", "Redescends lentement jusqu'à bras tendus."]),
  ("Développé couché aux haltères prise neutre", "haltères", ["pectoraux"], ["triceps", "épaules"], D,
   ["Allongé, haltères au-dessus de la poitrine, paumes face à face.", "Descends les haltères au niveau des pectoraux.", "Pousse pour remonter bras tendus."]),
  ("Fentes bulgares aux haltères (squat bulgare)", "haltères", ["quadriceps"], ["fessiers"], I,
   ["Pied arrière sur un banc, un haltère dans chaque main.", "Descends le genou arrière vers le sol, buste droit.", "Remonte en poussant dans le pied avant, puis change."]),
  ("Step-up aux haltères", "haltères", ["quadriceps"], ["fessiers"], D,
   ["Debout face à un banc, haltères en main.", "Monte un pied sur le banc et pousse pour te hisser.", "Redescends doucement, puis alterne."]),
  ("Hip thrust aux haltères", "haltères", ["fessiers"], ["ischio-jambiers"], D,
   ["Haut du dos sur un banc, haltère posé sur les hanches.", "Pousse les hanches vers le haut en serrant les fessiers.", "Redescends lentement."]),
  ("Soulevé de terre roumain aux haltères", "haltères", ["ischio-jambiers"], ["fessiers", "bas du dos"], D,
   ["Debout, haltères devant les cuisses, genoux légèrement fléchis.", "Penche le buste en reculant les hanches, dos droit.", "Remonte en serrant les fessiers."]),
  ("Soulevé de terre à la barre hexagonale", "barre", ["quadriceps"], ["fessiers", "ischio-jambiers", "bas du dos"], D,
   ["Debout au centre de la barre hexagonale, saisis les poignées.", "Pousse dans le sol en gardant le dos droit.", "Redescends en contrôlant."]),
  ("Shrug aux haltères", "haltères", ["trapèzes"], [], D,
   ["Debout, un haltère dans chaque main, bras tendus.", "Monte les épaules vers les oreilles.", "Redescends lentement."]),
  ("Développé landmine un bras", "barre", ["épaules"], ["pectoraux", "triceps"], I,
   ["Bout de la barre calé au sol, l'autre bout à hauteur d'épaule.", "Pousse la barre vers le haut et l'avant.", "Redescends lentement, puis change de bras."]),
  # --- Poids du corps ---
  ("Nordic curl (ischios nordiques)", "poids du corps", ["ischio-jambiers"], ["fessiers"], A,
   ["À genoux, chevilles bloquées sous un appui.", "Descends le buste vers l'avant le plus lentement possible.", "Rattrape-toi avec les mains et remonte."]),
  ("Reverse nordic", "poids du corps", ["quadriceps"], [], I,
   ["À genoux, buste droit, chevilles au sol.", "Penche-toi en arrière en gardant hanches et buste alignés.", "Reviens en contractant les quadriceps."]),
  ("Gainage Copenhague", "poids du corps", ["adducteurs"], ["abdominaux"], A,
   ["Sur le côté, avant-bras au sol, pied du dessus posé sur un banc.", "Soulève les hanches pour aligner le corps.", "Tiens la position, puis change de côté."]),
  ("Pompes déclinées", "poids du corps", ["pectoraux"], ["épaules", "triceps"], I,
   ["Pieds sur un banc, mains au sol à largeur d'épaules.", "Descends la poitrine vers le sol.", "Pousse pour remonter bras tendus."]),
  ("Pompes diamant", "poids du corps", ["triceps"], ["pectoraux"], I,
   ["Mains rapprochées sous la poitrine, index et pouces en losange.", "Descends en gardant les coudes près du corps.", "Pousse pour remonter."]),
  ("Pompes surélevées (mains sur banc)", "poids du corps", ["pectoraux"], ["triceps"], D,
   ["Mains sur un banc, corps gainé.", "Descends la poitrine vers le banc.", "Pousse pour remonter."]),
]

def slug(s):
    s = unicodedata.normalize('NFD', s).encode('ascii', 'ignore').decode()
    return 'X_' + re.sub(r'[^A-Za-z0-9]+', '_', s).strip('_')

out = [{"id": slug(nom), "nom": nom, "equip": eq, "muscles": m, "muscles2": m2, "niveau": niv, "cat": "musculation", "etapes": et, "img": 0}
       for nom, eq, m, m2, niv, et in X]
ids = [o['id'] for o in out]
assert len(ids) == len(set(ids)), 'id en double'
root = pathlib.Path(__file__).resolve().parent.parent
base = {e['nom'].lower() for e in json.load(open(root / 'data/exercises.json'))}
dup = [o['nom'] for o in out if o['nom'].lower() in base]
assert not dup, f'déjà présents : {dup}'
(root / 'data/exercises-extra.json').write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')))
print(len(out), 'exercices ajoutés')
