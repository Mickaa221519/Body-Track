#!/usr/bin/env python3
"""Construit data/exercises.json (français) et img/ex/<id>/{0,1}.webp
à partir de free-exercise-db (domaine public) et des traductions de tools/fr/.

Usage : python3 tools/build_exercises.py [--no-images]
"""
import glob, io, json, os, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/'

EQUIP = {
    'body only': 'poids du corps', 'barbell': 'barre', 'dumbbell': 'haltères', 'cable': 'poulie',
    'machine': 'machine', 'kettlebells': 'kettlebell', 'bands': 'élastiques', 'medicine ball': 'médecine-ball',
    'exercise ball': 'swiss-ball', 'foam roll': 'rouleau', 'e-z curl bar': 'barre EZ', 'other': 'autre', None: 'autre',
}
MUSCLE = {
    'abdominals': 'abdominaux', 'biceps': 'biceps', 'triceps': 'triceps', 'chest': 'pectoraux', 'shoulders': 'épaules',
    'lats': 'dorsaux', 'middle back': 'milieu du dos', 'lower back': 'bas du dos', 'traps': 'trapèzes',
    'forearms': 'avant-bras', 'quadriceps': 'quadriceps', 'hamstrings': 'ischio-jambiers', 'glutes': 'fessiers',
    'calves': 'mollets', 'adductors': 'adducteurs', 'abductors': 'abducteurs', 'neck': 'cou',
}
LEVEL = {'beginner': 'débutant', 'intermediate': 'intermédiaire', 'expert': 'avancé'}
CAT = {
    'strength': 'musculation', 'stretching': 'étirement', 'cardio': 'cardio', 'plyometrics': 'pliométrie',
    'powerlifting': 'force', 'olympic weightlifting': 'haltérophilie', 'strongman': 'strongman',
}


def load_fr():
    fr = {}
    for f in sorted(glob.glob(os.path.join(ROOT, 'tools/fr/b*.txt'))):
        for ln in open(f, encoding='utf-8'):
            p = ln.rstrip('\n').split('|')
            if len(p) >= 4:
                fr[p[0]] = (p[1], p[2:])
    return fr


def fetch_img(job):
    ex_id, i, rel = job
    out = os.path.join(ROOT, 'img/ex', ex_id, f'{i}.webp')
    if os.path.exists(out):
        return True
    from PIL import Image
    try:
        raw = urllib.request.urlopen(SRC + rel, timeout=30).read()
    except Exception as e:  # noqa: BLE001
        print('échec', rel, e, file=sys.stderr)
        return False
    im = Image.open(io.BytesIO(raw)).convert('RGB')
    if im.width > 480:
        im = im.resize((480, round(im.height * 480 / im.width)), Image.LANCZOS)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    im.save(out, 'WEBP', quality=70, method=6)
    return True


def main():
    src = json.load(open(os.path.join(ROOT, 'tools/exercises.en.json'), encoding='utf-8'))
    fr = load_fr()
    out, jobs = [], []
    for x in src:
        nom, etapes = fr[x['id']]
        out.append({
            'id': x['id'], 'nom': nom, 'equip': EQUIP[x.get('equipment')],
            'muscles': [MUSCLE[m] for m in x['primaryMuscles']],
            'muscles2': [MUSCLE[m] for m in x['secondaryMuscles']],
            'niveau': LEVEL[x['level']], 'cat': CAT[x['category']], 'etapes': etapes,
            'img': min(2, len(x['images'])),
        })
        jobs += [(x['id'], i, rel) for i, rel in enumerate(x['images'][:2])]
    out.sort(key=lambda e: e['nom'].lower())
    os.makedirs(os.path.join(ROOT, 'data'), exist_ok=True)
    with open(os.path.join(ROOT, 'data/exercises.json'), 'w', encoding='utf-8') as f:
        f.write('[\n' + ',\n'.join(json.dumps(e, ensure_ascii=False, separators=(',', ':')) for e in out) + '\n]\n')
    print(len(out), 'exercices')
    if '--no-images' not in sys.argv:
        with ThreadPoolExecutor(16) as pool:
            ok = sum(pool.map(fetch_img, jobs))
        print(ok, '/', len(jobs), 'images')


if __name__ == '__main__':
    main()
