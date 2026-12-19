#!/usr/bin/env python3
"""Construit data/foods.json depuis la table Ciqual (Anses).

Source : export de l'API de recherche publique de ciqual.anses.fr, enregistré dans
tools/ciqual_raw.json (voir README). Valeurs pour 100 g. « traces » et « < x » → 0.
Usage : python3 tools/build_foods.py
"""
import json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KEYS = {
    'kcal': ['Energie, Règlement UE N° 1169/2011 (kcal/100 g)', 'Energie, N x facteur Jones, avec fibres (kcal/100 g)'],
    'p': ['Protéines, N x facteur de Jones (g/100 g)', 'Protéines, N x 6.25 (g/100 g)'],
    'g': ['Glucides (g/100 g)'],
    'l': ['Lipides (g/100 g)'],
}


def num(v):
    if v is None:
        return None
    v = str(v).strip().lower()
    if v in ('', '-'):
        return None
    if 'trace' in v or v.startswith('<'):
        return 0.0
    m = re.match(r'^\d+(?:,\d+)?', v)
    return float(m.group(0).replace(',', '.')) if m else None


def main():
    raw = json.load(open(os.path.join(ROOT, 'tools/ciqual_raw.json'), encoding='utf-8'))
    out = []
    for h in raw['hits']['hits']:
        s = h['_source']
        comp = {c['constNomFr']: c.get('compoTeneur') for c in s.get('compos', [])}
        row = {'id': int(s['code']), 'nom': s['nomFr'].strip()}
        for k, names in KEYS.items():
            row[k] = next((num(comp.get(n)) for n in names if num(comp.get(n)) is not None), None)
        if row['kcal'] is None or row['p'] is None:
            continue
        row['g'] = row['g'] or 0.0
        row['l'] = row['l'] or 0.0
        for k in ('kcal', 'p', 'g', 'l'):
            row[k] = round(row[k]) if k == 'kcal' else round(row[k], 1)
        out.append(row)
    out.sort(key=lambda r: r['nom'].lower())
    with open(os.path.join(ROOT, 'data/foods.json'), 'w', encoding='utf-8') as f:
        f.write('[\n' + ',\n'.join(json.dumps(r, ensure_ascii=False, separators=(',', ':')) for r in out) + '\n]\n')
    print(len(out), 'aliments')


if __name__ == '__main__':
    main()
