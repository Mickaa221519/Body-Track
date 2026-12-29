import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { searchFoods } from '../js/data.js';
import { foodPortions } from '../js/calc.js';

const foods = JSON.parse(readFileSync(new URL('../data/foods.json', import.meta.url)));
const names = (q, n = 1000) => searchFoods(foods, q, n).map(f => f.nom);
const first = n => foodPortions(foods.find(x => x.nom === n))[0];

test('la version simple en tête', () => {
  assert.equal(names('soupe')[0], 'Soupe aux légumes variés, préemballée à réchauffer');
  assert.equal(names('veloute')[0], 'Velouté de légumes maison');
  assert.equal(names('salade composee')[0], 'Salade composée maison (crudités, protéine, vinaigrette)');
  assert.equal(names('soupe maison')[0], 'Soupe de légumes maison (sans crème)');
});

test('soupes et salades trouvables', () => {
  for (const [q, n] of [['potiron', 'Velouté de potiron'], ['butternut', 'Velouté de butternut'], ['veloute champignon', 'Velouté de champignons'],
    ['brocoli', 'Velouté de brocoli'], ['courgette', 'Velouté de courgette'], ['soupe lentilles', 'Soupe de lentilles corail'],
    ['soupe pois chiches', 'Soupe de pois chiches'], ['soupe chinoise', 'Soupe chinoise'], ['bouillon', 'Bouillon de volaille'],
    ['potage', 'Soupe aux légumes variés'], ['chevre chaud', 'Salade de chèvre chaud'], ['cesar', 'Salade César'], ['nicoise', 'Salade niçoise'],
    ['caprese', 'Salade caprese'], ['tomate mozzarella', 'Salade caprese'], ['landaise', 'Salade landaise'], ['lyonnaise', 'Salade lyonnaise'],
    ['quinoa', 'Salade de quinoa'], ['salade poulet', 'Salade de poulet'], ['salade thon', 'Salade de thon'], ['perigourdine', 'Salade périgourdine'],
    ['salade lentilles', 'Salade de lentilles'], ['salade pois chiches', 'Salade de pois chiches'], ['endive', "Salade d'endives"],
    ['haricots verts', 'Salade de haricots verts'], ['coleslaw', 'Salade de chou et carotte'], ['grecque', 'Salade grecque'], ['taboule', 'Taboulé'],
    ['salade composee', 'Salade composée à base de crudités et poulet'], ['buddha', 'Buddha bowl']])
    assert.ok(names(q).some(x => x.startsWith(n)), `${q} → ${n}`);
});

test('portions', () => {
  assert.deepEqual(first('Velouté de légumes maison'), [300, '1 bol']);
  assert.deepEqual(first('Salade de chèvre chaud'), [350, '1 assiette']);
  assert.deepEqual(first('Salade de fruits, crue'), [150, '1 bol']);
  assert.deepEqual(first('Salade composée maison (crudités, protéine, vinaigrette)'), [350, '1 grande assiette']);
});
