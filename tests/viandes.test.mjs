import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { searchFoods } from '../js/data.js';
import { foodPortions } from '../js/calc.js';

const foods = JSON.parse(readFileSync(new URL('../data/foods.json', import.meta.url)));
const names = (q, n = 1000) => searchFoods(foods, q, n).map(f => f.nom);
const f = n => foods.find(x => x.nom === n);
const first = n => foodPortions(f(n))[0];

test('« viande » trouve boeuf, veau, porc, agneau, volaille, gibier', () => {
  const v = names('viande');
  for (const n of ['Boeuf, entrecôte crue', 'Veau, escalope cuite', 'Porc, filet mignon cuit', 'Agneau, gigot rôti/cuit au four',
    'Poulet, filet sans peau grillé/poêlé', 'Canard, magret grillé/poêlé', 'Chevreuil, viande rôtie/cuite au four']) assert.ok(v.includes(n), n);
  assert.ok(!v.includes('Cabillaud, cuit à la vapeur'));
  assert.ok(names('viande rouge').includes('Boeuf, faux-filet grillé/poêlé'));
  assert.ok(names('volaille').includes('Dinde, escalope grillée/poêlée'));
  assert.ok(!names('viande rouge').includes('Poulet, filet sans peau grillé/poêlé'));
});

test('« poisson » et « fruits de mer »', () => {
  const p = names('poisson');
  for (const n of ['Cabillaud, cuit à la vapeur', 'Saumon, grillé/poêlé', 'Thon, au naturel, appertisé, égoutté', 'Sardine, à l\'huile, appertisée, égouttée', 'Saumon fumé'])
    assert.ok(p.includes(n), n);
  assert.ok(!p.includes('Crevette, cuite'));
  assert.ok(names('fruits de mer').includes('Crevette, cuite'));
  assert.ok(names('fruits de mer').includes('Moule, bouillie/cuite à l\'eau'));
  assert.ok(names('charcuterie').includes('Jambon cuit, supérieur'));
  assert.ok(names('charcuterie').includes('Saucisse de Toulouse cuite'));
});

test('noms courants', () => {
  assert.ok(names('pave saumon').includes('Saumon, grillé/poêlé'));
  assert.ok(names('blanc de poulet').includes('Poulet, filet sans peau grillé/poêlé'));
  assert.ok(names('gambas').some(n => n.startsWith('Crevette tropicale')));
  assert.ok(names('steak').includes('Boeuf, steak ou bifteck grillé/poêlé'));
  assert.ok(names('cote de boeuf').includes('Côte de bœuf grillée'));
  assert.ok(names('tartare').includes('Tartare de bœuf préparé'));
});

test('portions', () => {
  assert.deepEqual(first('Boeuf, steak ou bifteck grillé/poêlé'), [150, '1 steak']);
  assert.deepEqual(first('Poulet, filet sans peau grillé/poêlé'), [120, '1 filet']);
  assert.deepEqual(first('Saumon, grillé/poêlé'), [125, '1 pavé']);
  assert.deepEqual(first('Cabillaud, cuit à la vapeur'), [120, '1 filet']);
  assert.deepEqual(first('Agneau, côtelette grillée/poêlée'), [80, '1 côtelette']);
  assert.deepEqual(first('Saucisse de Toulouse cuite'), [100, '1 saucisse']);
  assert.deepEqual(first('Merguez, boeuf et mouton, cuite'), [50, '1 merguez']);
  assert.deepEqual(first('Jambon cuit, supérieur'), [45, '1 tranche']);
  assert.deepEqual(first('Saumon fumé'), [25, '1 tranche']);
  assert.deepEqual(first('Thon, au naturel, appertisé, égoutté'), [112, '1 boîte (égoutté)']);
  assert.deepEqual(first('Crevette, cuite'), [100, '1 portion']);
  assert.deepEqual(first('Boeuf, steak haché 5% MG cuit'), [100, '1 steak']);
});
