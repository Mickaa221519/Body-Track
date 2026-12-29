import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { searchFoods } from '../js/data.js';
import { foodPortions } from '../js/calc.js';

const foods = JSON.parse(readFileSync(new URL('../data/foods.json', import.meta.url)));
const names = (q, n = 1000) => searchFoods(foods, q, n).map(f => f.nom);
const first = n => foodPortions(foods.find(x => x.nom.startsWith(n)))[0];

test('plats du monde trouvables par leur nom', () => {
  for (const [q, n] of [['butter chicken', 'Butter chicken'], ['tikka', 'Poulet tikka masala'], ['biryani', 'Biryani'], ['dahl', 'Dahl'],
    ['naan', 'Naan nature'], ['cheese naan', 'Cheese naan'], ['curry vert', 'Curry vert'], ['poulet coco', 'Curry vert'], ['gyoza', 'Gyoza'],
    ['tempura', 'Tempura'], ['katsu', 'Poulet katsu'], ['onigiri', 'Onigiri'], ['canard laque', 'Canard laqué'], ['dim sum', 'Ravioli chinois'],
    ['bao', 'Bao'], ['bibimbap', 'Bibimbap'], ['kimchi', 'Kimchi'], ['pho', 'Phở'], ['banh mi', 'Bánh mì'], ['tacos mexicain', 'Tacos mexicain'],
    ['enchiladas', 'Enchiladas'], ['ceviche', 'Ceviche'], ['empanada', 'Empanada'], ['poutine', 'Poutine'], ['shawarma', 'Shawarma'],
    ['baba ganoush', 'Baba ganoush'], ['gyros', 'Gyros'], ['mafe', 'Mafé'], ['yassa', 'Poulet yassa'], ['thieb', 'Thiéboudienne'],
    ['accras', 'Accras'], ['colombo', 'Colombo'], ['rougail', 'Rougail'], ['goulash', 'Goulash'], ['tortilla espagnole', 'Tortilla espagnole'],
    ['arancini', 'Arancini'], ['mac and cheese', 'Mac and cheese'], ['harira', 'Harira'], ['attieke', 'Attiéké'], ['ribs', 'Travers de porc']])
    assert.ok(names(q).some(x => x.startsWith(n)), `${q} → ${n}`);
});

test('par cuisine', () => {
  for (const [q, n] of [['indien', 'Butter chicken'], ['japonais', 'Sushi'], ['chinois', 'Riz cantonais'], ['thai', 'Pad thaï'],
    ['mexicain', 'Burrito'], ['italien', 'Pizza'], ['libanais', 'Houmous'], ['marocain', 'Tajine'], ['africain', 'Mafé'],
    ['antillais', 'Accras'], ['grec', 'Moussaka'], ['espagnol', 'Paëlla'], ['monde', 'Bibimbap'], ['asiatique', 'Nems au porc']])
    assert.ok(names(q).some(x => x.startsWith(n)), `${q} → ${n}`);
});

test('portions', () => {
  assert.deepEqual(first('Butter chicken'), [350, '1 assiette']);
  assert.deepEqual(first('Naan nature'), [90, '1 naan']);
  assert.deepEqual(first('Gyoza'), [25, '1 gyoza']);
  assert.deepEqual(first('Phở'), [500, '1 bol']);
  assert.deepEqual(first('Accras'), [20, '1 accra']);
  assert.deepEqual(first('Tacos mexicain'), [100, '1 taco']);
});
