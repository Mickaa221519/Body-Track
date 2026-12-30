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


# Viandes, poissons, fruits de mer, charcuteries : familles Ciqual -> mots-clés.
MEAT_GROUPS = {
    'boeuf et veau': 'viande', 'porc': 'viande blanche porc', 'poulet': 'viande blanche volaille', 'dinde': 'viande blanche volaille',
    'agneau et mouton': 'viande rouge', 'autres viandes': 'viande', 'gibier': 'viande gibier', 'viandes cuites': 'viande',
    'plats de viande sans garniture': 'viande plat', 'abats': 'viande abats',
    'poissons crus': 'poisson', 'poissons cuits': 'poisson', 'plats de poisson sans garniture': 'poisson',
    'produits à base de poissons et produits de la mer': 'poisson', 'mollusques et crustacés crus': 'fruits de mer',
    'mollusques et crustacés cuits': 'fruits de mer',
    'jambons cuits': 'charcuterie', 'jambons secs et crus': 'charcuterie', 'saucisses et assimilés': 'charcuterie',
    'saucisson secs': 'charcuterie', 'pâtés et terrines': 'charcuterie', 'rillettes': 'charcuterie', 'autres spécialités charcutières': 'charcuterie',
}
SEAFOOD = re.compile(r'(crevette|crabe|moule|langoustine|langouste|homard|calmar|escargot|fruits de mer|saint-jacques|ecrevisse|huitre|poulpe|seiche|bulot|bigorneau|coque|palourde|clam|oursin)')
MEAT_ALIAS = [
    (r'^boeuf(,| )', 'viande rouge'), (r'^veau', 'viande blanche'), (r'^(cheval|cerf|chevreuil|sanglier|lievre)', 'viande rouge'),
    (r'^(canard|oie|caille|pigeon|pintade|chapon|autruche|faisan)', 'volaille'), (r'^(lapin|chevreau)', 'viande blanche'),
    (r'^saumon, (?!.*(fume|appertise))', 'pave'), (r'^(poulet|dinde), (filet|escalope|poitrine)', 'blanc aiguillettes'),
    (r'crevette tropicale', 'gambas'), (r'^cabillaud', 'dos filet morue fraiche'),
    (r'^boeuf, (steak|rumsteck|faux-filet|entrecote|bavette|onglet|hampe|tende|filet)', 'steak'), (r'steak hache', 'burger'),
    (r'^thon.*appertise', 'thon en boite conserve'), (r'^sardine.*appertisee', 'sardines en boite conserve'), (r'^surimi', 'baton de crabe'),
    (r'^lieu', 'colin'), (r'^(lieu|cabillaud|merlu|colin|eglefin|merlan|sole|limande|plie|carrelet|julienne|lotte|raie|pangas)', 'poisson blanc'),
]
MEAT_ALIAS = [(re.compile(p), a) for p, a in MEAT_ALIAS]
MEAT_PORTIONS = [
    (r'^(blanquette|boeuf bourguignon|coq au vin|tripes|poulet au curry|porc au caramel|lapin a la|langue|canard en sauce|viande en sauce|sauté|moules marinieres|moules a la|gratin ou cassolette|poisson blanc (en|a la|sauce)|saumon (farci|sauce))', [[250, '1 portion'], [350, '1 grosse portion']]),
    (r'steak hache', [[100, '1 steak'], [125, '1 gros steak']]),
    (r'^(boeuf|cheval), (steak|rumsteck|faux-filet|entrecote|bavette|onglet|hampe|tende|filet)', [[150, '1 steak'], [200, '1 gros steak']]),
    (r'^(poulet|pintade|poule)(,| blanc).*(filet|poitrine|blanc)', [[120, '1 filet'], [150, '1 gros filet']]),
    (r'escalope panee|cordon bleu', [[130, '1 escalope']]),
    (r'escalope', [[120, '1 escalope'], [150, '1 grosse escalope']]),
    (r'pilon', [[90, '1 pilon']]), (r'(aile|manchon)', [[60, '1 aile'], [180, '3 ailes']]), (r'cuisse', [[150, '1 cuisse']]),
    (r'^agneau, (cotelette|cote)', [[80, '1 côtelette'], [160, '2 côtelettes']]),
    (r'^(porc|veau), (cote|carre)', [[150, '1 côte']]),
    (r'magret', [[150, '1/2 magret'], [300, '1 magret']]),
    (r'yakitori', [[40, '1 brochette'], [160, '4 brochettes']]), (r'brochette', [[100, '1 brochette']]),
    (r'paupiette', [[130, '1 paupiette']]), (r'boulettes', [[100, '4 boulettes']]), (r'nuggets', [[100, '5 nuggets'], [20, '1 nugget']]),
    (r'(saumon fume|saumon, sauvage, fume|saumon, elevage, fume|truite.*fumee|haddock|lieu.*fume)', [[25, '1 tranche'], [50, '2 tranches']]),
    (r'^thon.*(appertise|miettes)', [[112, '1 boîte (égoutté)'], [56, '1/2 boîte']]),
    (r'^(sardine|pilchard).*appertise', [[90, '1 boîte (égouttée)'], [25, '1 sardine']]),
    (r'^maquereau, filet', [[120, '1 boîte (2 filets)']]),
    (r'^(saumon|thon|espadon)', [[125, '1 pavé'], [150, '1 gros pavé']]),
    (r'^sardine', [[25, '1 sardine'], [100, '4 sardines']]),
    (r'^huitre', [[15, '1 huître'], [90, '6 huîtres']]),
    (r'saint-jacques', [[30, '1 noix'], [120, '4 noix']]),
    (r'^moule', [[250, '1 assiette (chair)'], [100, '100 g']]),
    (r'^surimi', [[17, '1 bâtonnet'], [85, '5 bâtonnets']]),
    (r'^(tarama|rillettes|terrine|pate|foie gras)', [[30, '1 tartine'], [50, '1 belle tranche']]),
    (r'pane', [[100, '1 portion']]),
    (r'(crevette|gambas|ecrevisse|langoustine|crabe|homard|langouste|bulot|bigorneau|coque|palourde|clam|calmar|poulpe|fruits de mer|escargot|grenouille)', [[100, '1 portion']]),
    (r'^(jambon cuit|jambon de (dinde|poulet|volaille)|jambon persille|epaule de porc|rond de jambon|jambon a l.os)', [[45, '1 tranche'], [90, '2 tranches']]),
    (r'^des, allumettes', [[50, '1/2 barquette']]),
    (r'^(jambon (sec|cru)|coppa|bresaola|viande des grisons|pancetta)', [[15, '1 tranche fine'], [60, '4 tranches']]),
    (r'^(saucisson|chorizo|salami|rosette)', [[30, '5 rondelles'], [10, '2 rondelles']]),
    (r'^merguez', [[50, '1 merguez'], [100, '2 merguez']]), (r'^chipolata', [[50, '1 chipolata'], [100, '2 chipolatas']]),
    (r'saucisse cocktail', [[10, '1 mini saucisse']]),
    (r'(knack|strasbourg|francfort|viennoise|saucisse de volaille type knack)', [[35, '1 saucisse'], [70, '2 saucisses']]),
    (r'^(saucisse|diot)', [[100, '1 saucisse']]),
    (r'^lardon', [[50, '1/4 barquette'], [100, '1/2 barquette']]),
    (r'bacon', [[15, '1 tranche'], [45, '3 tranches']]),
    (r'^boudin', [[100, '1 boudin']]), (r'^andouillette', [[150, '1 andouillette']]),
    (r'(charcuterie)', [[30, '1 portion']]),
    (r'^(lieu|cabillaud|merlu|colin|eglefin|merlan|sole|limande|plie|carrelet|julienne|lotte|raie|pangas|bar |dorade|truite|maquereau|hareng|poisson|bar commun|turbot|perche|brochet|mulet|vivaneau|mahi|rascasse|roussette|anguille|carpe|fletan|morue)', [[120, '1 filet'], [180, '1 grand filet']]),
    (r'', [[150, '1 portion'], [100, '100 g']]),
]
MEAT_PORTIONS = [(re.compile(p), po) for p, po in MEAT_PORTIONS]


# Fruits et légumes : familles -> mots-clés, portions.
FV_GROUPS = {
    'fruits crus': 'fruit fruits frais', 'fruits appertisés': 'fruit fruits conserve', 'fruits séchés': 'fruit fruits secs seches',
    'fruits et leurs produits de la Martinique': 'fruit fruits', 'fruits et leurs produits de la Réunion': 'fruit fruits',
    'légumes crus': 'legume legumes crudite', 'légumes cuits': 'legume legumes', 'légumes séchés ou déshydratés': 'legume legumes',
    'légumes et leurs produits de la Martinique': 'legume legumes', 'légumes et leurs produits de la Réunion': 'legume legumes',
    'légumineuses cuites': 'legumineuse legumes secs feculent', 'légumineuses fraîches': 'legumineuse legume',
    'légumineuses sèches': 'legumineuse legumes secs feculent', 'pommes de terre et autres tubercules': 'feculent legume patate',
    'herbes fraîches': 'herbe aromate', 'fruits à coque et graines oléagineuses': 'oleagineux fruits secs fruits a coque',
}
CANON_GROUPS = {'fruits crus', 'légumes crus', 'légumes cuits', 'pommes de terre et autres tubercules', 'légumineuses cuites',
                'légumineuses sèches', 'fruits séchés'}
FV_PORTIONS = [
    (r'^salade de fruits', [[150, '1 bol']]),
    (r'^tomate cerise', [[10, '1 tomate cerise'], [100, '10 tomates cerises']]),
    (r'^tomate', [[120, '1 tomate'], [250, '2 tomates']]),
    (r'^(poire|peche|nectarine|kaki|grenade|pomme(?! de terre))', [[150, '1 fruit'], [300, '2 fruits']]),
    (r'^abricot', [[40, '1 abricot'], [120, '3 abricots']]), (r'^prune', [[35, '1 prune'], [140, '4 prunes']]),
    (r'^cerise', [[100, '1 bol'], [8, '1 cerise']]), (r'^fraise', [[125, '1 barquette'], [12, '1 fraise']]),
    (r'^(framboise|myrtille|mure|fruits rouges|groseille|cassis)', [[125, '1 barquette'], [60, '1 poignée']]),
    (r'^raisin sec', [[30, '1 poignée']]), (r'^raisin', [[125, '1 grappe']]),
    (r'^melon', [[200, '1/2 melon']]), (r'^pasteque', [[300, '1 tranche']]), (r'^ananas', [[150, '2 tranches']]),
    (r'^mangue', [[150, '1/2 mangue'], [300, '1 mangue']]), (r'^figue, crue', [[50, '1 figue']]), (r'^litchi', [[10, '1 litchi'], [100, '10 litchis']]),
    (r'^datte', [[8, '1 datte'], [40, '5 dattes']]), (r'^pruneau', [[10, '1 pruneau'], [50, '5 pruneaux']]),
    (r'^(pamplemousse|pomelo)', [[200, '1/2 pamplemousse']]), (r'^citron', [[60, '1 citron']]), (r'^fruit de la passion', [[20, '1 fruit']]),
    (r'^concombre', [[150, '1/2 concombre']]), (r'^carotte', [[80, '1 carotte'], [160, '2 carottes']]),
    (r'^courgette', [[200, '1 courgette']]), (r'^aubergine', [[250, '1 aubergine']]), (r'^poivron', [[150, '1 poivron']]),
    (r'^oignon', [[100, '1 oignon']]), (r'^(ail|echalote)', [[5, '1 gousse']]), (r'^radis', [[50, '5 radis']]),
    (r'^asperge', [[20, '1 asperge'], [120, '6 asperges']]), (r'^artichaut', [[120, '1 artichaut']]), (r'^endive', [[100, '1 endive']]),
    (r'^poireau', [[150, '1 poireau']]), (r'^(laitue|salade|mache|roquette|cresson|epinard, cru|mesclun|chicoree|scarole|frisee)', [[50, '1 assiette de salade']]),
    (r'^pomme de terre', [[150, '1 pomme de terre moyenne'], [250, '1 portion']]), (r'^patate douce', [[200, '1 patate douce']]),
    (r'^mais', [[100, '1/2 boîte'], [140, '1 boîte égouttée']]),
    (r'(^lentille|^pois chiche|^haricot (rouge|blanc|noir)|^flageolet|^pois casse|^feve).*(sec|seche)', [[60, '1 portion (sec)']]),
    (r'(fruits a coque|oleagineux)', [[30, '1 poignée']]),
    (r'(fruits secs seches)', [[30, '1 poignée']]),
    (r'(herbe aromate)', [[5, '1 c. à soupe']]),
    (r'(fruit fruits)', [[150, '1 fruit / portion']]),
    (r'(legume|feculent)', [[150, '1 portion'], [250, '1 grosse portion']]),
]
FV_PORTIONS = [(re.compile(p), po) for p, po in FV_PORTIONS]


# Céréales, pâtes, riz : familles -> mots-clés, version simple, portions sec / cuit.
GRAIN_GROUPS = {
    'pâtes, riz et céréales crus': 'feculent cereales', 'pâtes, riz et céréales cuits': 'feculent cereales',
    'céréales de petit-déjeuner': 'cereales petit dejeuner petit-dej', 'plats de céréales/pâtes': 'feculent plat',
    'barres céréalières': 'cereales barre', 'farines': 'farine',
}
GRAIN_ALIAS = [
    (r'^pates', 'pate spaghetti penne tagliatelles macaroni coquillettes fusilli farfalle torsades nouilles'),
    (r'^pates seches, au ble complet', 'pates completes'), (r'^riz thai ou basmati|^riz basmati|^riz thai', 'basmati thai'),
    (r'^semoule ou graine de couscous|^graine de couscous|^semoule de ble', 'couscous semoule taboule'),
    (r'^vermicelle', 'nouilles asiatiques'), (r'^pates ou nouilles asiatiques', 'nouilles ramen udon soba'),
    (r'^petales de mais nature', 'corn flakes cornflakes'), (r'^petales de mais glaces', 'frosties'),
    (r'^petales de cereales au chocolat', 'chocapic'), (r'^petales de cereales, nature', 'special k fitness'),
    (r'^riz souffle nature', 'rice krispies'), (r'^riz souffle chocolate', 'coco pops'),
    (r'^boules de mais soufflees au miel', 'miel pops'), (r'fourrees au chocolat', 'tresor'),
    (r'^grains de ble souffles', 'smacks'), (r'riches en fibres', 'all bran'), (r'^muesli croustillant', 'granola crunchy'),
    (r'^flocons d.avoine', 'porridge avoine'), (r'^polenta', 'polenta semoule de mais'), (r'^boulgour', 'boulgour bulgur'),
]
GRAIN_ALIAS = [(re.compile(p), a) for p, a in GRAIN_ALIAS]
# Version « par défaut » quand on tape juste « riz », « pâtes », « semoule »… (clé de recherche exacte).
GRAIN_CANON = {
    'Riz blanc, cru': 'riz', 'Riz blanc, cuit, sans sel ajouté': 'riz',
    'Pâtes sèches, standard, crues': 'pates', 'Pâtes sèches, standard, cuites, sans sel ajouté': 'pates',
    'Semoule de blé dur, crue': 'semoule', 'Semoule ou graine de couscous, cuite, sans sel ajouté': 'semoule|couscous',
    'Graine de couscous (semoule de blé dur précuite), à cuire': 'couscous',
}
GRAIN_PORTIONS = [
    (r'^barre', [[25, '1 barre']]),
    (r'^(muesli|granola)', [[50, '1 bol'], [30, '1 petit bol']]),
    (r'^flocons d.avoine bouillis', [[250, '1 bol']]), (r'^flocons d.avoine|^melange de flocons', [[40, '1 portion'], [80, '1 grande portion']]),
    (r'petit dejeuner', [[40, '1 bol'], [30, '1 petit bol']]),
    (r'^gnocchi', [[200, '1 assiette']]),
    (r'(lasagnes|cannellonis|gratin|risotto|couscous de legumes|riz cantonais|pates (en sauce|a la)|nouilles)', [[300, '1 assiette']]),
    (r'^(ravioli|pates fraiches farcies)', [[250, '1 assiette']]),
    (r'^pates.*(cuite|cuites)', [[200, '1 assiette'], [300, '1 grosse assiette']]),
    (r'^pates', [[80, '1 portion (sec)'], [120, '1 grosse portion (sec)']]),
    (r'^riz.*(cuit|cuite)', [[180, '1 portion'], [250, '1 grosse portion']]),
    (r'^riz', [[70, '1 portion (sec)'], [100, '1 grosse portion (sec)']]),
    (r'(cuit|cuite|cuits|bouilli)', [[180, '1 portion'], [250, '1 grosse portion']]),
    (r'farine', [[30, '2 c. à soupe'], [100, '100 g']]),
    (r'', [[60, '1 portion (sec)'], [100, '1 grosse portion (sec)']]),
]
GRAIN_PORTIONS = [(re.compile(p), po) for p, po in GRAIN_PORTIONS]


# Biscuits, chocolats, confiseries, apéritif : familles -> mots-clés (marques), version simple, portions.
SNACK_GROUPS = {
    'biscuits sucrés': 'biscuit gateau sec snack gouter', 'biscuits apéritifs': 'snack apero aperitif biscuit sale',
    'chocolats et produits à base de chocolat': 'chocolat snack confiserie', 'confiseries non chocolatées': 'bonbon confiserie snack sucrerie',
    'gâteaux et pâtisseries': 'gateau patisserie dessert', '_chips': 'snack apero chips',
}
SNACK_ALIAS = [
    (r'^biscuit sec petit beurre$', 'petit lu petit beurre lu'), (r'petit beurre au chocolat', 'petit ecolier'),
    (r'^gouter sec fourre.*chocolat', 'prince bn'), (r'^gouter sec fourre', 'bn'), (r'^biscuit au chocolat fourre', 'oreo'),
    (r'avec tablette de chocolat', 'petit ecolier'), (r'^speculoos', 'speculoos lotus'), (r'^biscuit sec pour petit dejeuner', 'belvita'),
    (r'^biscuit sec, sable', 'sable palet'), (r'fourre aux fruits type lunet', 'bonne maman lunettes'), (r'^biscuit \(genoise\), fourre', 'pim s pims'),
    (r'^gaufrette fourree et/ou enrobee', 'kit kat kitkat'), (r'^galette de riz souffle, nappee', 'galette riz chocolat'),
    (r'^biscuit ou cracker aperitif, a base de ble', 'tuc crackers'), (r'^biscuit ou cracker aperitif, souffle', 'curly monster munch'),
    (r'^biscuit ou cracker aperitif, mini bretzel', 'bretzel'), (r'^biscuit ou cracker aperitif, feuillete', 'apericube feuillete'),
    (r'^chips de mais', 'doritos tortilla nachos'), (r'^chips de pommes de terre', 'pringles lays'), (r'^pop-corn', 'popcorn'),
    (r'^pate a tartiner chocolat', 'nutella'), (r'^barre ou confiserie chocolatee au lait', 'kinder'), (r'^barre chocolatee non biscuitee', 'snickers mars'),
    (r'^barre chocolatee biscuitee', 'twix lion'), (r'^barre chocolat au lait avec nougat', 'toblerone'), (r'^barre a la noix de coco', 'bounty'),
    (r'^cacahuete enrobee de chocolat', 'm&m m&ms mms'), (r'^confiserie au chocolat dragee', 'smarties'), (r'^rocher chocolat', 'ferrero rocher'),
    (r'^bouchee/bonbon au chocolat fourrage gaufrettes', 'kinder bueno'), (r'^chocolat noir', 'chocolat noir'),
    (r'^bonbon gelifie', 'haribo fraise tagada dragibus crocodile'), (r'^bonbon gelifie a la reglisse', 'reglisse'),
    (r'^guimauve', 'chamallow marshmallow'), (r'^chewing-gum', 'chewing gum hollywood'), (r'^bonbon tendre', 'carambar'),
]
SNACK_ALIAS = [(re.compile(p), a) for p, a in SNACK_ALIAS]
SNACK_CANON = {
    'Chocolat, tablette (aliment moyen)': 'chocolat', 'Biscuit sec, sans précision': 'biscuit|biscuits',
    'Bonbon gélifié': 'bonbon|bonbons', 'Pop-corn ou maïs éclaté, sans huile, non salé': 'pop-corn|popcorn',
}
SNACK_PORTIONS = [
    (r'^pate a tartiner', [[15, '1 c. à soupe'], [30, '1 tartine généreuse']]),
    (r'^(barre|bouchee|rocher)', [[50, '1 barre'], [25, '1 petite barre']]),
    (r'^(cacahuete enrobee|confiserie au chocolat)', [[45, '1 sachet']]),
    (r'^chocolat', [[10, '1 carré'], [25, '1 rangée'], [100, '1 tablette']]),
    (r'^(chips|biscuit ou cracker|pop-corn|cacahuete)', [[30, '1 petit sachet'], [100, '1 bol']]),
    (r'^(bonbon|pastille|dragee|praline|calisson)', [[5, '1 bonbon'], [30, '1 poignée']]),
    (r'^chewing', [[2, '1 chewing-gum']]), (r'^guimauve', [[7, '1 guimauve']]),
    (r'^(nougat|pate de fruits|pate d.amande|marron glace)', [[20, '1 pièce']]),
    (r'^biscuit sec petit beurre', [[8, '1 biscuit'], [32, '4 biscuits']]),
    (r'^gouter sec fourre', [[19, '1 biscuit'], [38, '2 biscuits']]), (r'^biscuit au chocolat fourre', [[11, '1 biscuit'], [44, '4 biscuits']]),
    (r'^biscuit sec pour petit dejeuner', [[50, '1 sachet (4 biscuits)']]), (r'^speculoos', [[8, '1 biscuit']]),
    (r'^gaufrette', [[20, '1 barre / gaufrette']]), (r'^galette de (riz|mais)', [[15, '1 galette']]),
    (r'^(meringue|macaron sec)', [[10, '1 pièce']]),
    (r'^(biscuit|crepe dentelle|tartine craquante|cone|florentin)', [[10, '1 biscuit'], [40, '4 biscuits']]),
]
SNACK_PORTIONS = [(re.compile(p), po) for p, po in SNACK_PORTIONS]


# Sauces, condiments, épices, matières grasses, sucres : familles -> mots-clés, version simple, portions en cuillères.
SAUCE_GROUPS = {
    'sauces': 'sauce', 'sauces chaudes': 'sauce chaude', 'sauces froides': 'sauce froide condiment',
    'sauces sucrées': 'sauce sucree nappage', 'condiments': 'condiment', 'épices': 'epice epices', 'herbes séchées': 'herbe aromate epice',
    'sels': 'sel condiment', 'aides culinaires': 'aide culinaire cuisine', 'sucres, miels et assimilés': 'sucre sucrant',
    'confitures et assimilés': 'confiture tartinable', 'huiles et graisses végétales': 'huile matiere grasse',
    'beurres': 'beurre matiere grasse', 'autres matières grasses': 'matiere grasse graisse',
    'crèmes et spécialités à base de crème': 'creme fraiche creme', 'tartinables végétariens': 'tartinable apero dip sauce',
}
SAUCE_ALIAS = [
    (r'^mayonnaise', 'mayo'), (r'^sauce tomate a la viande', 'bolognaise'), (r'^sauce kebab', 'sauce blanche'),
    (r'^sauce barbecue', 'bbq barbecue'), (r'^sauce samourai', 'samourai'), (r'^sauce burger', 'big mac'),
    (r'^harissa', 'piment piquant'), (r'^sauce soja', 'soja shoyu'), (r'^ketchup', 'heinz'), (r'^sauce pommes frites', 'sauce frites'),
    (r'^creme (12|30)', 'creme fraiche creme cuisine'), (r'^creme chantilly', 'chantilly'), (r'^tomate, coulis', 'sauce tomate passata coulis'),
    (r'^tomate, concentre', 'concentre de tomate'), (r'^sel ', 'sel de table'), (r'^poivre', 'poivre'), (r'^sucre', 'sucre en poudre morceau'),
    (r'^edulcorant', 'canderel stevia sucrette'), (r'^miel', 'miel'), (r'^pate a tartiner', 'nutella'), (r'^bouillon', 'cube maggi kub'),
    (r'^huile d.olive', 'huile olive'), (r'^vinaigre balsamique', 'balsamique'),
]
SAUCE_ALIAS = [(re.compile(p), a) for p, a in SAUCE_ALIAS]
SAUCE_CANON = {
    'Mayonnaise (70% MG min.), préemballée': 'mayonnaise|mayo', 'Ketchup, préemballé': 'ketchup', 'Moutarde': 'moutarde',
    "Sauce vinaigrette (50 à 75% d'huile), préemballée": 'vinaigrette|sauce vinaigrette', 'Sauce tomate nature (cuisinée)': 'sauce tomate',
    'Huile végétale (aliment moyen)': 'huile', "Huile d'olive vierge extra": "huile d'olive|huile d olive|huile olive",
    'Beurre à 80% MG, demi-sel': 'beurre', 'Sauce soja, préemballée': 'sauce soja|soja', 'Sucre blanc': 'sucre', 'Miel': 'miel',
    'Poivre noir, poudre': 'poivre', 'Crème 30% MG, épaisse, rayon frais': 'creme fraiche|creme',
}
SAUCE_PORTIONS = [
    (r'^(sel|fleur de sel)', [[1, '1 pincée'], [5, '1 c. à café']]),
    (r'^(poivre|cannelle|curry|cumin|curcuma|paprika|gingembre, poudre|quatre epices|cardamome|coriandre|fenouil|fenugrec|carvi|pavot|clou|noix de muscade|safran|epice|ail seche)|seche', [[2, '1 pincée / c. à café rase']]),
    (r'^(bouillon|court-bouillon|fond de)', [[10, '1 cube'], [250, '1 bol reconstitué']]),
    (r'^(levure|bicarbonate|gelatine|lecithine|gelifiant)', [[5, '1 c. à café'], [11, '1 sachet']]),
    (r'^(moutarde|wasabi|harissa)', [[5, '1 c. à café'], [15, '1 c. à soupe']]),
    (r'^(sauce soja|sauce nuoc|sauce d.huitre|vinaigre|sauce piquante)', [[15, '1 c. à soupe'], [5, '1 c. à café']]),
    (r'^sauce tomate nature|^sauce tomate cuisinee|^tomate, coulis|^sauce tomate (au|aux|a la)', [[100, '1 portion pour pâtes'], [15, '1 c. à soupe']]),
    (r'^tomate, concentre', [[15, '1 c. à soupe']]),
    (r'^(cornichon|oignon au vinaigre)', [[10, '1 cornichon'], [40, '4 cornichons']]), (r'^olive', [[4, '1 olive'], [40, '10 olives']]),
    (r'^capres', [[5, '1 c. à café']]),
    (r'^(guacamole|houmous|tzatziki|tapenade|caviar)|tartinable', [[30, '2 c. à soupe'], [60, '1 petite barquette']]),
    (r'^creme chantilly', [[15, '1 c. à soupe'], [30, '1 portion']]),
    (r'^creme ', [[15, '1 c. à soupe'], [30, '2 c. à soupe']]),
    (r'^(sucre|cassonade|vergeoise|fructose)', [[5, '1 morceau / 1 c. à café'], [15, '1 c. à soupe']]),
    (r'^edulcorant', [[1, '1 sucrette / pastille']]),
    (r'^(miel|sirop d|melasse|caramel|confiture|gelee|marmelade|creme de marron|pate a tartiner)', [[20, '1 c. à soupe'], [7, '1 c. à café']]),
    (r'^(huile|matiere grasse)', [[10, '1 c. à soupe'], [5, '1 c. à café']]),
    (r'^(beurre|saindoux|graisse|lard)', [[10, '1 noisette'], [20, '1 grosse noix']]),
    (r'^(sauce bearnaise|sauce hollandaise|sauce au |sauce a la|sauce aux|sauce armoricaine|sauce chasseur|sauce madere|sauce grand|sauce indienne|sauce carbonara|sauce basquaise|sauce chaude|meloukhia|sauce au beurre)', [[30, '1 portion (2 c. à soupe)'], [60, '1 grosse portion']]),
    (r'^sauce pesto', [[30, '1 portion (2 c. à soupe)']]),
    (r'', [[15, '1 c. à soupe'], [30, '2 c. à soupe']]),
]
SAUCE_PORTIONS = [(re.compile(p), po) for p, po in SAUCE_PORTIONS]


# Plats préparés et fast-food : mots-clés, version simple, portions (appliqués en plus des règles de chaque famille).
PLAT_GROUPS = {
    'plats de viande sans garniture': 'plat prepare plat cuisine', 'plats de poisson sans garniture': 'plat prepare plat cuisine',
    'salades composées et crudités': 'salade composee traiteur plat prepare', 'sandwichs': 'sandwich fast food snacking',
    'autres plats végétariens': 'plat vegetarien veggie vegan plat prepare', 'soupes': 'soupe potage veloute plat prepare',
    'plats de viande et légumes/légumineuses': 'plat prepare plat cuisine', 'plats de légumes/légumineuses': 'plat prepare plat cuisine',
    'plats de céréales/pâtes': 'plat prepare plat cuisine', 'plats de poisson et féculents': 'plat prepare plat cuisine',
    'feuilletées et autres entrées': 'entree traiteur aperitif plat prepare', 'pizzas, tartes et crêpes salées': 'plat prepare traiteur',
    'plats de fromage': 'plat prepare plat cuisine', 'plats de viande et féculents': 'plat prepare plat cuisine', '_fastfood': 'fast food',
}
FASTFOOD = re.compile(r'(restauration rapide|^nuggets|^frites de pommes de terre|^pizza|^sandwich grec|^hot-dog|^wrap|^tenders|^ailes de poulet|'
                      r'^assiette kebab|^tacos|^burrito|^fajita|^fish and chips|^cheeseburger|^burger|^double cheeseburger|^hamburger|^onion|^nachos|'
                      r'^bucket|^sundae|^dessert glace|^big burger|^quesadilla|^sandwich sub|^poke|^bo bun|^california|^sushi|^chicken)')
PLAT_ALIAS = [
    (r'^(hamburger|cheeseburger|double cheeseburger|burger)', 'burger mcdo mcdonald quick burger king fast food'),
    (r'^cheeseburger', 'cheese'), (r'^burger au poulet', 'mcchicken chicken burger'), (r'^burger au poisson', 'filet o fish'),
    (r'^nuggets ou croquette panee de poulet', 'mcnuggets chicken nuggets'), (r'^frites de pommes de terre', 'frite mcdo fast food'),
    (r'^pizza', 'pizza domino pizza hut'), (r'^sandwich grec', 'grec kebab doner'), (r'^sandwich panini', 'panini'),
    (r'^salade cesar', 'salade cesar caesar'), (r'^soupe froide', 'gaspacho gazpacho'), (r'^nem ', 'nems nem'),
    (r'^(taboule|salade de pates|salade de riz|salade de pomme de terre|macedoine|salade de carottes|salade de celeri)', 'traiteur'),
    (r'^lasagnes', 'lasagne lasagnes'), (r'^hachis parmentier', 'hachis parmentier'), (r'^samo', 'samoussa samosa'),
    (r'^croque', 'croque monsieur'), (r'^sushi', 'sushi maki'), (r'^falafel', 'falafel'),
]
PLAT_ALIAS = [(re.compile(p), a) for p, a in PLAT_ALIAS]
PLAT_CANON = {
    'Hamburger, de restauration rapide': 'burger|hamburger', 'Pizza au fromage ou pizza margherita, préemballée': 'pizza',
    'Frites de pommes de terre, surgelées, cuites en friteuse': 'frites|frite', 'Sandwich grec ou kebab, baguette, crudités': 'kebab|grec',
    'Sandwich baguette, jambon beurre, vente à emporter': 'sandwich|jambon beurre', 'Soupe aux légumes variés, préemballée à réchauffer': 'soupe|potage',
    'Velouté de légumes maison': 'veloute|veloutes', 'Soupe de légumes maison (sans crème)': 'soupe maison',
    'Salade composée maison (crudités, protéine, vinaigrette)': 'salade composee|salades composees',
    'Quiche lorraine, préemballée': 'quiche', 'Lasagnes ou canellonis à la viande (bolognaise), préemballés': 'lasagnes|lasagne', 'Hachis parmentier à la viande, préemballé': 'hachis parmentier',
}
PLAT_PORTIONS = [
    (r'^hamburger', [[110, '1 burger']]), (r'^soupe', [[300, '1 bol'], [250, '1 assiette']]),
    (r'^salade', [[300, '1 barquette / assiette'], [150, '1 petite portion']]), (r'^(macedoine|champignons a la grecque)', [[150, '1 portion']]),
    (r'^nem ', [[60, '1 nem'], [180, '3 nems']]), (r'^rouleau de printemps', [[100, '1 rouleau']]), (r'^falafel', [[25, '1 falafel'], [100, '4 falafels']]),
    (r'^(samo|brick|beignet)', [[60, '1 pièce']]), (r'^(feuillete|friand|bouchee|croissant au jambon|gougere|cake sale|toasts)', [[100, '1 pièce / part']]),
    (r'^specialite chinoise', [[30, '1 bouchée'], [120, '4 bouchées']]), (r'^(focaccia|fougasse|pan bagnat)', [[150, '1 pièce']]),
    (r'^(galette ou pave|galette de cereales|palet ou galette)', [[100, '1 galette']]), (r'^(nuggets|batonnet pane)', [[100, '5 nuggets']]),
    (r'^(bouchees ou emince|boulette vegetale|hache vegetal|pane soja)', [[100, '1 portion']]),
    (r'^(burritos?|fajita)', [[250, '1 burrito / 2 fajitas']]), (r'^(pastilla|tielle|ficelle picarde|flammenkueche|pissaladiere|tourte)', [[150, '1 part']]),
    (r'^(soufle|fromage de chevre pane|fromage pane)', [[100, '1 portion']]),
    (r'^(petit pot|plat legumes, avec)', [[200, '1 pot']]),
    (r'', [[350, '1 assiette'], [250, '1 petite assiette']]),
]
PLAT_PORTIONS = [(re.compile(p), po) for p, po in PLAT_PORTIONS]


SPORT_CANON = {'Protéine en poudre (whey)': 'whey|proteine|proteines|protein', 'Shaker whey avec eau': 'shaker',
               'Créatine monohydrate (poudre)': 'creatine', 'Gainer (poudre prise de masse)': 'gainer'}
SPORT_NAMES = re.compile(r'^(proteine en poudre|gainer|boisson proteinee|barre proteinee|boisson isotonique|chips proteinees|cereales proteinees|'
                         r'creme dessert riche en proteines|fromage blanc proteine|barre proteinee chocolat)')


WORLD = [(re.compile(p), a) for p, a in [
    (r'(^pizza|^lasagne|^risotto|^gnocchi|carbonara|bolognaise|^pates fraiches farcies|^osso buco|^ravioli au|^tiramisu|^panna cotta|^arancini|^focaccia|^sandwich panini)', 'italien'),
    (r'(^sushi|^california|^ramen|^soupe miso|^yakitori|^nouilles udon|^nouilles soba|^riz a sushi|^gingembre marine|^wasabi|^sauce teriyaki|^gyoza|^tempura|katsu|^onigiri|^chirashi|^edamame|^poke)', 'japonais asiatique'),
    (r'(^riz cantonais|^riz saute|^chop suey|^porc au caramel|^ravioli chinois|^specialite chinoise|^canard laque|^boeuf aux oignons|^poulet aigre|^bao|^nouilles|^sauce aigre douce|^sauce soja)', 'chinois asiatique'),
    (r'(^ravioli chinois|^specialite chinoise)', 'dim sum raviolis chinois vapeur'),
    (r'(^nem |^nems|^rouleau de printemps|^bo bun|^pho|^banh|^sauce nuoc|^sauce pour nems)', 'vietnamien asiatique'),
    (r'(^pad tha|^curry vert|^curry massaman|^soupe tom yum|^sauce sweet chili)', 'thai thailandais asiatique'),
    (r'(^bibimbap|^kimchi|^poulet frit coreen)', 'coreen asiatique'),
    (r'(^poulet au curry|^poulet tandoori|^sauce indienne|^butter chicken|^poulet tikka|^poulet korma|^biryani|^dahl|^naan|^cheese naan|^palak|^chana|^samo|^lassi|^paneer|^sauce au curry)', 'indien'),
    (r'(^burrito|^fajita|^quesadilla|^nachos|^tacos mexicain|^enchiladas|^chili con carne|^guacamole|^chips de mais)', 'mexicain tex mex'),
    (r'(^houmous|^falafel|^taboule|^shawarma|^baba ganoush|^kefta|^pain pita|^tahin)', 'libanais oriental'),
    (r'(^moussaka|^tzatziki|^gyros|^souvlaki|^salade grecque|^feta|^sandwich grec)', 'grec'),
    (r'(^couscous|^tajine|^pastilla|^harira|^soupe chorba|^soupe marocaine|^kefta|^baklava|^corne de gazelle|^harissa|^merguez)', 'marocain maghrebin oriental'),
    (r'(^paella|^tortilla espagnole|^patatas bravas|^empanada|^chorizo|^gaspacho|^soupe froide)', 'espagnol'),
    (r'(^mafe|^poulet yassa|^thieboudienne|^attieke|^alloco|^meloukhia|^gari)', 'africain'),
    (r'(^accras|^colombo|^rougail|^cari de|^boudin creole)', 'antillais creole reunionnais'),
    (r'(^ceviche|^arepa|^feijoada)', 'latino'),
    (r'(^poutine|^mac and cheese|^travers de porc|^hot-dog|^hamburger|^bagel|^cheesecake|^brownie|^pancake|^cookie)', 'americain'),
    (r'(^goulash|^pierogi|^boeuf stroganoff|^fish and chips|^choucroute)', 'europeen'),
]]


BRUNCH = re.compile(r'(^oeuf (dur|au plat|brouille|poche|a la coque)|^omelette (nature|au fromage|aux|a la)|^filet de bacon|^lardon|^pain perdu|^pancake|^crepe, nature|^gaufre|'
                    r'^croissant(?! au jambon)|^pain au chocolat|^pain aux raisins|^brioche|^chausson|^biscotte|^pain de mie|^baguette|^pain complet|^pain de campagne|^tartine|'
                    r'^muesli|^granola|^porridge|^overnight|^flocons d.avoine|^cereales pour petit|^petales de|^bagel|^pain bagel|^rostis|^haricots blancs a la sauce|'
                    r'^jus d.orange|^jus de pamplemousse|^jus multifruits|^smoothie|^cafe|^the |^the,|^chocolat chaud|^cappuccino|^confiture|^miel|^beurre a 80|^pate a tartiner|'
                    r'^yaourt nature|^fromage blanc nature|^skyr|^acai|^chia|^saumon fume)')
BRUNCH_CANON = {'Oeuf dur': 'oeuf|oeufs|egg|eggs', 'Omelette nature, faite maison': 'omelette', 'Pancake nature (fait maison)': 'pancake|pancakes',
                'Crêpe, nature, préemballée, rayon frais': 'crepe|crepes', 'Crêpe nature faite maison': 'crepe maison|crepes maison|crepe faite maison|crepe fait maison', 'Oeuf brouillé, avec matière grasse': 'oeufs brouilles|oeuf brouille|oeufs brouille'}
EGG_PORTIONS = [
    (r"^oeuf, blanc .*(cru|cuit)", [[30, "1 blanc d'œuf"], [120, '4 blancs']]), (r"^oeuf, jaune .*(cru|cuit)", [[18, "1 jaune d'œuf"]]),
    (r'^oeuf, .*en poudre', [[10, '1 c. à soupe']]), (r'^oeuf de caille', [[10, '1 œuf de caille']]), (r'^oeuf (cru|de cane|de dinde|d.oie)', [[50, '1 œuf'], [100, '2 œufs']]),
    (r'^oeufs de (cabillaud|lompe|lump|saumon|truite)', [[15, '1 c. à soupe']]), (r'^pain perdu', [[80, '1 tranche'], [160, '2 tranches']]),
]
EGG_PORTIONS = [(re.compile(p), po) for p, po in EGG_PORTIONS]


def enrich(row, group=None):
    n = norm(row['nom'])
    if group == '_brunch' or BRUNCH.search(n):
        row['a'] = ' '.join(filter(None, [row.get('a', ''), 'petit dejeuner petit dej petit-dejeuner brunch'] + (['eggs'] if n.startswith(('oeuf ', 'oeufs ')) else []) + (['french toast'] if n.startswith('pain perdu') else [])))
        if row['nom'] in BRUNCH_CANON:
            row['c'], row['ck'] = 1, BRUNCH_CANON[row['nom']]
            row['a'] += ' ' + BRUNCH_CANON[row['nom']].replace('|', ' ')
        if group == '_brunch':
            return row
    pre = next((po for rx, po in EGG_PORTIONS if rx.search(n)), None)
    if pre:
        row = _enrich_rest(row, group)
        row['po'] = pre
        return row
    return _enrich_rest(row, group)


def _enrich_rest(row, group=None):
    n = norm(row['nom'])
    w = [a for rx, a in WORLD if rx.search(n)]
    if w:
        row['a'] = ' '.join(filter(None, [row.get('a', '')] + w + ['monde cuisine du monde']))
    if group == '_monde':
        return row
    if group == '_sport' or SPORT_NAMES.search(n):
        row['a'] = ' '.join(filter(None, [row.get('a', ''), 'complement sportif sport nutrition sportive musculation']))
        if row['nom'] in SPORT_CANON:
            row['c'], row['ck'] = 1, SPORT_CANON[row['nom']]
        if group == '_sport':
            return row
    if group in PLAT_GROUPS or FASTFOOD.search(n):
        tags = ([PLAT_GROUPS[group]] if group in PLAT_GROUPS else []) + (['fast food'] if FASTFOOD.search(n) else [])
        tags += [a for rx, a in PLAT_ALIAS if rx.search(n)]
        row = _enrich(row, group)
        row['a'] = ' '.join(filter(None, [row.get('a', '')] + tags))
        if row['nom'] in PLAT_CANON:
            row['c'], row['ck'] = 1, PLAT_CANON[row['nom']]
        if group in PLAT_GROUPS and 'u' not in row and (not row.get('po') or n.startswith(('hamburger', 'soupe'))):
            row['po'] = next(po for rx, po in PLAT_PORTIONS if rx.search(n))
        return row
    return _enrich(row, group)


def fv_key(nom):
    k = norm(nom).split(',')[0]
    return re.sub(r'\s*\(.*?\)|\s+sans precision', '', k).strip()


def mark_canon(rows):
    """La version simple de chaque fruit/légume (par famille) passe en tête de la recherche (« c »)."""
    best = {}
    for r in rows:
        g = r.pop('_g', None)
        if g in CANON_GROUPS:
            n = norm(r['nom'])
            score = (0 if 'aliment moyen' in n else 1, 0 if re.search(r'\b(cru|crue|cuit|cuite|sec|seche)\b', n) else 1, len(n))
            k = (g, fv_key(r['nom']))
            if k not in best or score < best[k][0]:
                best[k] = (score, r)
    for _, r in best.values():
        r['c'] = 1


def _enrich(row, group=None):
    n = norm(row['nom'])
    if 'u' not in row and DRINK.search(n) and not NOT_DRINK.search(n):
        row['u'] = 'ml'
    if group in SAUCE_GROUPS and not re.match(r'(alcool fort|vin cuisine|base de pizza|son d|son de|germe|pollen|sirop leger|sirop pour|lait de coco|levure de biere|extrait de levure|beurre de cacahuete|tahin|gelee royale)', n):
        extra = [SAUCE_GROUPS[group]] + [a for rx, a in SAUCE_ALIAS if rx.search(n)]
        row['a'] = ' '.join(filter(None, [row.get('a', '')] + extra))
        if row['nom'] in SAUCE_CANON:
            row['c'], row['ck'] = 1, SAUCE_CANON[row['nom']]
        if n.startswith('vinaigre'):
            row['u'] = 'ml'
            row.pop('po', None)
        if not row.get('po') or (row['id'] < 900000 and not re.match(r'(sel|sucre|huile|beurre|confiture|miel)', n)):
            row['po'] = next(po for rx, po in SAUCE_PORTIONS if rx.search(n))
        return row
    if n.startswith('chips de pommes de terre'):
        group = '_chips'
    if group in SNACK_GROUPS:
        extra = [SNACK_GROUPS[group]] + [a for rx, a in SNACK_ALIAS if rx.search(n)]
        row['a'] = ' '.join(filter(None, [row.get('a', '')] + extra))
        if row['nom'] in SNACK_CANON or n == 'chips de pommes de terre nature ou aromatisees':
            row['c'], row['ck'] = 1, SNACK_CANON.get(row['nom'], 'chips')
        if n.startswith('chocolat noir 70'):
            row['c'], row['ck'] = 1, 'chocolat noir'
        if 'po' not in row:
            po = next((po for rx, po in SNACK_PORTIONS if rx.search(n)), None) or next((po for rx, a, po in RULES if rx.search(n)), None)
            if po:
                row['po'] = po
        return row
    if group in GRAIN_GROUPS:
        extra = [GRAIN_GROUPS[group]] + [a for rx, a in GRAIN_ALIAS if rx.search(n)]
        row['a'] = ' '.join(filter(None, [row.get('a', '')] + extra))
        if row['nom'] in GRAIN_CANON:
            row['c'], row['ck'] = 1, GRAIN_CANON[row['nom']]
        row.setdefault('po', next(po for rx, po in GRAIN_PORTIONS if rx.search(n + ' ' + GRAIN_GROUPS[group])))
        return row
    if group in FV_GROUPS:
        row['_g'] = group
        tag = FV_GROUPS[group]
        row['a'] = ' '.join(filter(None, [row.get('a', ''), tag] + (['patate'] if n.startswith('pomme de terre') else [])))
        if 'u' not in row:  # les jus restent des boissons (portions en verres, plus bas)
            if 'po' not in row:
                pre = next((po for rx, a, po in RULES if rx.search(n)), None)
                row['po'] = pre or next(po for rx, po in FV_PORTIONS if rx.search(n) or rx.search(tag))
            return row
    if group in MEAT_GROUPS:
        tag = MEAT_GROUPS[group]
        if tag == 'poisson' and SEAFOOD.search(n):
            tag = 'fruits de mer'
        extra = [tag] + [a for rx, a in MEAT_ALIAS if rx.search(n)]
        row['a'] = ' '.join(filter(None, [row.get('a', '')] + extra))
        key = n + (' charcuterie' if tag == 'charcuterie' else '')
        row.setdefault('po', next(po for rx, po in MEAT_PORTIONS if rx.search(key)))
        return row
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
    mark_canon(out)
    out.sort(key=lambda r: r['nom'].lower())
    with open(os.path.join(ROOT, 'data/foods.json'), 'w', encoding='utf-8') as f:
        f.write('[\n' + ',\n'.join(json.dumps(r, ensure_ascii=False, separators=(',', ':')) for r in out) + '\n]\n')
    print(len(out), 'aliments dont', sum(r['id'] >= 900001 for r in out), 'ajoutés,', sum(r.get('u') == 'ml' for r in out), 'boissons en ml,', sum('po' in r for r in out), 'avec portions')


if __name__ == '__main__':
    main()
