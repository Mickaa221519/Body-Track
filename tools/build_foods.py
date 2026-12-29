#!/usr/bin/env python3
"""Construit data/foods.json depuis la table Ciqual (Anses).

Source : export de l'API de recherche publique de ciqual.anses.fr, enregistré dans
tools/ciqual_raw.json (voir README). Valeurs pour 100 g. « traces » et « < x » → 0.
Ajoute aussi tools/foods_extra.py (boissons, cocktails, plats courants, pains du boulanger),
des mots-clés de recherche (« soda » trouve « Cola, sucré »), l'unité (ml pour les boissons)
et des portions usuelles (canette, pinte, demi-baguette…).
Usage : python3 tools/build_foods.py
"""
import json, os, re, sys, unicodedata

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from foods_extra import E as EXTRA  # noqa: E402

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


def norm(s):
    s = s.lower().replace('œ', 'oe').replace('æ', 'ae')
    return ' '.join(unicodedata.normalize('NFD', s).encode('ascii', 'ignore').decode().split())


# Boissons : quantité en ml (1 ml ≈ 1 g pour les calculs).
DRINK = re.compile(r"^(boisson|jus |jus$|nectar|vin |vin$|biere|cidre|champagne|limonade|cola|tonic|the |the,|cafe|tisane|cocktail|"
                   r"whisky|vodka|rhum|gin$|gin |pastis|kir|sangria|eau |eau$|lait (entier|demi|ecreme|de chevre|de brebis|fermente ou yaourt a boire|fermente a boire|a [0-9])|lait,|smoothie|milkshake|diabolo|"
                   r"liqueur|aperitif|panache|kombucha|chocolat chaud|soda|eau de vie)")
NOT_DRINK = re.compile(r"(^boisson concentree|^lait concentre|poudre|soluble|feuille|grain|moulu|sauce|vinaigre|cuisine|lyophilise|"
                       r"saucisse|confit|en morceaux|a cuire|cru$|cuit|seche|deshydrate)")

CAN = [[330, '1 canette 33 cl'], [500, '1 bouteille 50 cl'], [250, '1 verre 25 cl']]
# (motif sur le nom normalisé, mots-clés ajoutés à la recherche, portions) : la première règle qui correspond s'applique.
RULES = [
    (r'^boisson energisante', 'red bull monster energy drink soda', [[250, '1 canette 25 cl'], [500, '1 grande canette 50 cl']]),
    (r'^cola', 'soda coca coke pepsi', CAN),
    (r'^limonade', 'soda sprite 7up', CAN),
    (r'^tonic', 'soda schweppes', CAN),
    (r'^(biere|panache)', 'pinte demi', [[250, '1 demi 25 cl'], [330, '1 bouteille 33 cl'], [500, '1 pinte 50 cl']]),
    (r'^(champagne|vin blanc mousseux|cremant)', 'bulles coupe', [[100, '1 coupe 10 cl']]),
    (r'^kir', '', [[120, '1 verre 12 cl']]),
    (r'^aperitif a base de vin', 'martini porto vermouth', [[60, '1 verre 6 cl']]),
    (r'^(vin|sangria)', 'verre de vin', [[125, '1 verre 12,5 cl'], [750, '1 bouteille 75 cl']]),
    (r'^cidre', 'bolee', [[250, '1 bolée 25 cl'], [330, '1 bouteille 33 cl']]),
    (r'^eau de vie de vin', 'cognac armagnac digestif', [[40, '1 verre 4 cl']]),
    (r'^(whisky|vodka|rhum|gin$|eau de vie|liqueur)', 'alcool fort shot', [[40, '1 verre 4 cl'], [20, '1 shot 2 cl']]),
    (r'^pastis', 'ricard anis', [[20, "1 dose 2 cl (sans l'eau)"]]),
    (r'^cocktail', '', [[200, '1 verre 20 cl']]),
    (r'^cafe expresso', 'cafe noir espresso', [[40, '1 expresso 4 cl']]),
    (r'^(cafe|the |the,|tisane|chocolat chaud)', '', [[200, '1 tasse 20 cl'], [300, '1 mug 30 cl']]),
    (r'^milkshake', '', [[300, '1 milkshake 30 cl']]),
    (r'^lait (entier|demi|ecreme)', '', [[250, '1 verre / bol 25 cl'], [20, 'dans un café 2 cl']]),
    (r'^eau', '', [[250, '1 verre 25 cl'], [500, '1 bouteille 50 cl']]),
    (r'^(jus|nectar|smoothie|boisson|kombucha)', '', [[200, '1 verre 20 cl'], [330, '1 bouteille 33 cl']]),
    (r'^pain blanc', 'baguette boule', [[250, '1 baguette'], [125, '1/2 baguette'], [60, '1/4 baguette'], [40, '1 tranche']]),
    (r'^pain de tradition', 'baguette tradi', [[250, '1 baguette'], [125, '1/2 baguette'], [60, '1/4 baguette'], [40, '1 tranche']]),
    (r'^pain de mie', '', [[25, '1 tranche'], [50, '2 tranches']]),
    (r'^pain (pour burger|pita)', 'bun', [[60, '1 pain']]),
    (r'^pain au chocolat', 'chocolatine viennoiserie', [[70, '1 pain au chocolat']]),
    (r'^pain aux raisins', 'viennoiserie', [[100, '1 pain aux raisins']]),
    (r'^pain au lait', 'viennoiserie', [[35, '1 pain au lait']]),
    (r'^pain', '', [[40, '1 tranche'], [80, '2 tranches']]),
    (r'^croissant aux amandes', 'viennoiserie', [[90, '1 croissant']]),
    (r'^croissant', 'viennoiserie', [[60, '1 croissant']]),
    (r'^chausson', 'viennoiserie', [[110, '1 chausson']]),
    (r'^brioche', 'viennoiserie', [[50, '1 part / briochette']]),
    (r'^chouquette', 'viennoiserie', [[10, '1 chouquette'], [100, '10 chouquettes']]),
    (r'^kouign', 'viennoiserie', [[100, '1 part']]),
    (r'^(eclair|gateau paris-brest)', '', [[90, '1 pièce']]),
    (r'^(flan patissier|tarte|gateau)', '', [[120, '1 part']]),
    (r'^cookie', '', [[20, '1 cookie de paquet']]),
    (r'^muffin anglais', '', [[60, '1 muffin']]),
    (r'^muffin', '', [[90, '1 muffin']]),
    (r'^beignet ou donut', 'donut', [[70, '1 beignet']]),
    (r'^madeleine', '', [[25, '1 madeleine']]),
    (r'^macaron', '', [[15, '1 macaron']]),
    (r'^pizza', '', [[100, '1 part'], [400, '1 pizza']]),
    (r'^double cheeseburger', 'burger', [[170, '1 burger']]),
    (r'^cheeseburger', 'burger', [[120, '1 burger']]),
    (r'^burger', '', [[200, '1 burger']]),
    (r'^sandwich grec ou kebab', 'kebab', [[350, '1 kebab']]),
    (r'^sandwich', '', [[250, '1 sandwich']]),
    (r'^wrap', '', [[200, '1 wrap']]),
    (r'^croque', '', [[150, '1 croque']]),
    (r'^hot-dog', 'hot dog', [[150, '1 hot-dog']]),
    (r'^sushi', '', [[30, '1 pièce'], [240, '8 pièces']]),
    (r'^(quiche|tarte ou quiche)', '', [[150, '1 part']]),
    (r'^(lasagnes|hachis|gratin|tartiflette|boeuf bourguignon|blanquette|chili|couscous|riz cantonais|pates a la|taboule|ratatouille|paella)', '', [[350, '1 assiette']]),
    (r'^crepe', '', [[60, '1 crêpe']]),
    (r'^pancake', '', [[40, '1 pancake']]),
    (r'^poulet, viande et peau roties', 'poulet roti', [[150, '1 portion']]),
    (r'^oeuf(,| dur| brouille| a la coque| au plat| poche| entier)', '', [[50, '1 œuf'], [100, '2 œufs']]),
    (r'^omelette', '', [[120, '1 omelette (2 œufs)']]),
    (r'^banane', '', [[120, '1 banane']]),
    (r'^pomme(?! de terre)(?! cannelle| cajou| liane| d)', '', [[150, '1 pomme']]),
    (r'^(kiwi)', '', [[75, '1 kiwi']]),
    (r'^orange', '', [[150, '1 orange']]),
    (r'^(clementine|mandarine)', '', [[60, '1 fruit']]),
    (r'^avocat', '', [[100, '1/2 avocat']]),
    (r'^(yaourt|yogourt)', '', [[125, '1 pot']]),
    (r'^skyr', '', [[150, '1 pot']]),
    (r'^fromage blanc', '', [[100, '1 portion']]),
    (r'^thon.*(appertise|au naturel|a l.huile)', '', [[112, '1 boîte (égoutté)']]),
    (r'^jambon', '', [[45, '1 tranche']]),
    (r'^sucre (blanc|roux)', '', [[5, '1 morceau / 1 c. à café']]),
    (r'^beurre de cacahuete', '', [[15, '1 c. à soupe']]),
    (r'^beurre', '', [[10, '1 noisette']]),
    (r'^huile', '', [[10, '1 c. à soupe']]),
    (r'^(confiture|miel|pate a tartiner)', '', [[20, '1 c. à soupe']]),
    (r"^flocons d.avoine", 'porridge avoine', [[40, '1 portion'], [80, '1 grande portion']]),
    (r'^muesli', '', [[50, '1 bol']]),
    (r'^(riz .*cuit|pates .*cuites|quinoa.*cuit)', '', [[150, '1 portion'], [250, '1 grosse portion']]),
    (r'steak hache', '', [[100, '1 steak'], [125, '1 gros steak']]),
    (r'^(poulet|dinde), (filet|escalope)', '', [[120, '1 filet']]),
    (r'^frites', '', [[115, '1 cornet moyen'], [150, '1 grand cornet']]),
    (r'^chips', '', [[30, '1 poignée']]),
    (r'^(amande|noix|noisette|cacahuete|pistache)', 'oleagineux', [[30, '1 poignée']]),
]
RULES = [(re.compile(p), a, po) for p, a, po in RULES]


# Fromages : Ciqual les range par famille ; leur nom ne contient souvent pas « fromage » (Comté, Emmental…).
CHEESE_GROUPS = {
    'fromages à pâte molle': 'pate molle', 'fromages à pâte persillée': 'bleu persille', 'fromages à pâte pressée ou dure': 'pate dure pressee',
    'fromage fondus': 'fondu', 'fromages blancs': 'frais', 'autres fromages et spécialités': '', 'fromages et alternatives végétales': '',
    'alternatives végétales aux fromages': 'vegetal vegan',
}
NOT_CHEESE = re.compile(r'(souffle|gougere|snack|pane|aligot|tartiflette|fondue savoyarde)')
# Noms courants (marques comprises, pour la recherche seulement).
CHEESE_ALIAS = [
    (r'triangle', 'vache qui rit'), (r'fromage blanc fondu en portion', 'kiri carre'), (r'enrobe de cire', 'babybel mini'),
    (r'ail et fines herbes', 'boursin'), (r'fromage frais ou specialite fromagere non affinee, nature', 'saint moret carre frais'),
    (r'double creme', 'caprice des dieux'), (r'triple creme', 'brillat savarin'), (r'croute lavee, non allege', 'chaumes'),
    (r'maasdam', 'leerdammer'), (r'brebis a pate pressee non cuite des pyrenees', 'etorki'), (r'bleu au lait de vache, non allege', 'saint agur'),
    (r'chevre buche', 'soignon'), (r'chevre frais', 'chavroux petit billy'), (r'melange de fromages rapes', 'rape gruyere rape emmental rape'),
    (r'^mozzarella', 'mozza'), (r'petit suisse', 'petit-suisse'), (r'fondu en tranchettes', 'cheddar burger tranche'),
]
CHEESE_ALIAS = [(re.compile(p), a) for p, a in CHEESE_ALIAS]
CHEESE_PORTIONS = [
    (r'triangle', [[17, '1 portion (triangle)'], [34, '2 portions']]),
    (r'fromage blanc fondu en portion', [[20, '1 carré'], [40, '2 carrés']]),
    (r'enrobe de cire', [[22, '1 mini'], [30, '1 portion']]),
    (r'^(mozzarella|burrata)', [[125, '1 boule'], [60, '1/2 boule']]),
    (r'petit suisse', [[60, '1 petit-suisse'], [120, '2 petits-suisses']]),
    (r'^(fromage blanc|faisselle|mousse de fromage blanc)', [[100, '1 portion'], [200, '1 bol']]),
    (r'(a tartiner|^mascarpone|^ricotta|cream cheese)', [[20, '1 tartine (c. à soupe)'], [100, '100 g']]),
    (r'rape', [[20, '1 poignée'], [10, '1 c. à soupe']]),
    (r'^(camembert|coulommiers|brie|carre de l.est|pont l.eveque|maroilles|livarot|munster|neufchatel|chaource|langres|epoisses|reblochon)', [[30, '1 part (1/8)'], [60, '2 parts']]),
    (r'^raclette', [[30, '1 tranche'], [200, '1 repas raclette']]),
    (r'^(parmesan|grana|pecorino)', [[10, '1 c. à soupe râpé'], [30, '1 portion']]),
    (r'feta', [[50, '1/4 de paquet'], [30, '1 portion']]),
    (r'(crottin|chabichou|picodon|pelardon|rocamadour|cabecou|selles|valencay|pouligny|saint-marcellin|saint-felicien)', [[30, '1 portion'], [60, '1 petit fromage entier']]),
    (r'^cancoillotte', [[30, '1 c. à soupe']]),
    (r'', [[30, '1 portion'], [20, '1 tranche fine']]),
]
CHEESE_PORTIONS = [(re.compile(p), po) for p, po in CHEESE_PORTIONS]


# Yaourts, desserts lactés, glaces, compotes : même principe que les fromages.
DESSERT_GROUPS = {
    'yaourts et spécialités laitières type yaourt': 'yaourt yogourt laitage dessert lacte',
    'desserts lactés': 'dessert lacte laitage',
    'desserts végétaux': 'dessert vegetal yaourt vegetal laitage vegan',
    'autres desserts': 'dessert',
    'glaces': 'glace dessert glace creme glacee', 'desserts glacés': 'glace dessert glace', 'sorbets': 'glace sorbet dessert glace',
    'compotes et assimilés': 'compote dessert fruits',
}
DESSERT_ALIAS = [
    (r'^creme dessert', 'danette mont blanc'), (r'^creme aux oeufs', 'pot de creme la laitiere'), (r'bifidus', 'activia'),
    (r'l casei', 'actimel yakult'), (r'^lait fermente ou yaourt a boire', 'yop yaourt a boire'), (r'riche en proteines', 'hipro yopro proteine'),
    (r'a la creme', 'gervita'), (r'sur lit de fruits', 'panier fruits'), (r'^yaourt ou lait fermente, aux fruits', 'panier fruits'),
    (r'^liegeois', 'liegeois'), (r'^dessert au soja', 'alpro sojasun yaourt soja'), (r'^dessert vegetal sans soja', 'yaourt coco amande avoine'),
    (r'batonnet enrobage chocolat', 'magnum'), (r'cone', 'cornetto extreme'), (r'gourmande', 'haagen dazs ben jerry'), (r'en bac', 'carte d or'),
    (r'^glace a l.eau', 'mister freeze'), (r'^compote de pomme', 'pom potes'), (r'^puree de (fruits|pommes)', 'compote sans sucres'),
]
DESSERT_ALIAS = [(re.compile(p), a) for p, a in DESSERT_ALIAS]
DESSERT_PORTIONS = [
    (r'l casei', [[100, '1 petite bouteille 10 cl']]),
    (r'(a boire|ribot)', [[250, '1 bouteille 25 cl'], [180, '1 petite bouteille 18 cl']]),
    (r'^kefir', [[200, '1 verre 20 cl']]),
    (r'grecque', [[150, '1 pot'], [100, '100 g']]),
    (r'riche en proteines', [[160, '1 pot'], [200, '1 grand pot']]),
    (r'^mousse au chocolat', [[60, '1 pot'], [120, '2 pots']]),
    (r'^(liegeois|mousse liegeoise|creme caramel|creme brulee|creme aux oeufs|oeufs au lait)', [[100, '1 pot']]),
    (r'^(panna cotta|flan|clafoutis|fondant|profiteroles|tiramisu)', [[120, '1 part / 1 pot']]),
    (r'^(ile flottante|creme dessert|riz au lait|semoule au lait|gateau de (riz|semoule)|lait (gelifie|empresure))', [[125, '1 pot'], [100, '100 g']]),
    (r'^(glace ou creme glacee, (en bac|bac|gourmande, en bac)|sorbet, en bac)', [[60, '1 boule'], [120, '2 boules']]),
    (r'gourmande, en pot', [[100, '1/4 de pot'], [400, '1 pot entier']]),
    (r'batonnet', [[70, '1 bâtonnet']]),
    (r'mini cone', [[35, '1 mini cône']]),
    (r'cone', [[75, '1 cône']]),
    (r'(pot individuel)', [[100, '1 pot']]),
    (r'petit pot enfant', [[50, '1 petit pot']]),
    (r'^glace a l.eau', [[50, '1 glace']]),
    (r'^(compote|puree de|dessert de fruits|specialite de fruits)', [[100, '1 pot'], [90, '1 gourde']]),
    (r'', [[125, '1 pot'], [100, '100 g']]),
]
DESSERT_PORTIONS = [(re.compile(p), po) for p, po in DESSERT_PORTIONS]


def enrich(row, group=None):
    n = norm(row['nom'])
    if group in DESSERT_GROUPS and not row['nom'].startswith('Milkshake'):
        extra = [DESSERT_GROUPS[group]] + [a for rx, a in DESSERT_ALIAS if rx.search(n)]
        row['a'] = ' '.join(filter(None, [row.get('a', '')] + extra))
        if 'u' not in row and re.search(r'(a boire|ribot|^kefir)', n):
            row['u'] = 'ml'
        row.setdefault('po', next(po for rx, po in DESSERT_PORTIONS if rx.search(n)))
        return row
    if group in CHEESE_GROUPS and not NOT_CHEESE.search(n):
        extra = ['fromage', CHEESE_GROUPS[group]] + [a for rx, a in CHEESE_ALIAS if rx.search(n)]
        row['a'] = ' '.join(filter(None, [row.get('a', '')] + extra))
        row.setdefault('po', next(po for rx, po in CHEESE_PORTIONS if rx.search(n)))
        return row
    if 'u' not in row and DRINK.search(n) and not NOT_DRINK.search(n):
        row['u'] = 'ml'
    for rx, a, po in RULES:
        if rx.search(n):
            if a:
                row['a'] = ' '.join(filter(None, [row.get('a', ''), a]))
            row.setdefault('po', po)
            break
    return row


def extras(base):
    by_name = {r['nom']: r for r in base}
    out = []
    for i, e in enumerate(EXTRA):
        if isinstance(e, dict):
            ref = by_name[e['ref']]
            row = {'id': 900001 + i, 'nom': e['nom'], **{k: ref[k] for k in ('kcal', 'p', 'g', 'l')}, 'a': e['a'], 'po': e['po']}
        else:
            nom, kcal, p, g, l, a, u, po, *grp = e
            row = {'id': 900001 + i, 'nom': nom, 'kcal': round(kcal), 'p': p, 'g': g, 'l': l, 'a': a, **({'po': po} if po else {})}
            if u:
                row['u'] = u
        assert row['nom'] not in by_name, f"déjà dans Ciqual : {row['nom']}"
        out.append(enrich(row, grp[0] if not isinstance(e, dict) and grp else None))
    names = [r['nom'] for r in out]
    assert len(names) == len(set(names)), 'doublon dans foods_extra'
    return out


def main():
    raw = json.load(open(os.path.join(ROOT, 'tools/ciqual_raw.json'), encoding='utf-8'))
    out = []
    for h in raw['hits']['hits']:
        s = h['_source']
        comp = {c['constNomFr']: c.get('compoTeneur') for c in s.get('compos', [])}
        row = {'id': int(s['code']), 'nom': s['nomFr'].strip()}
        for k, names in KEYS.items():
            row[k] = next((num(comp.get(n)) for n in names if num(comp.get(n)) is not None), None)
        # Calories absentes mais macros connues (Ricotta, Feta de brebis…) : on les recalcule
        # (règlement UE : protéines et glucides 4, lipides 9, alcool 7, fibres 2 kcal par g).
        if row['kcal'] is None and None not in (row['p'], row['g'], row['l']):
            alc = num(comp.get('Alcool (éthanol) (g/100 g)'))
            fib = num(comp.get('Fibres alimentaires (g/100 g)')) or 0
            if alc is not None or not re.search(r'(eau de vie|pastis|alcool|liqueur|rhum|vin)', norm(row['nom'])):
                row['kcal'] = 4 * row['p'] + 4 * row['g'] + 9 * row['l'] + 7 * (alc or 0) + 2 * fib
        if row['kcal'] is None or row['p'] is None:
            continue
        row['g'] = row['g'] or 0.0
        row['l'] = row['l'] or 0.0
        for k in ('kcal', 'p', 'g', 'l'):
            row[k] = round(row[k]) if k == 'kcal' else round(row[k], 1)
        out.append(enrich(row, s['groupeAfficheFr']))
    out += extras(out)
    out.sort(key=lambda r: r['nom'].lower())
    with open(os.path.join(ROOT, 'data/foods.json'), 'w', encoding='utf-8') as f:
        f.write('[\n' + ',\n'.join(json.dumps(r, ensure_ascii=False, separators=(',', ':')) for r in out) + '\n]\n')
    print(len(out), 'aliments dont', sum(r['id'] >= 900001 for r in out), 'ajoutés,', sum(r.get('u') == 'ml' for r in out), 'boissons en ml,', sum('po' in r for r in out), 'avec portions')


if __name__ == '__main__':
    main()
