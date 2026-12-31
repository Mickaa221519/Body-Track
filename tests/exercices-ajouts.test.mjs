import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { filterExercises } from '../js/data.js';
import { isTimed } from '../js/calc.js';

const ex = [...JSON.parse(readFileSync(new URL('../data/exercises.json', import.meta.url))),
  ...JSON.parse(readFileSync(new URL('../data/exercises-extra.json', import.meta.url)))];
const find = q => filterExercises(ex, { q }).map(e => e.nom);

test('tirages unilatéraux aux haltères', () => {
  for (const n of ['Rowing haltère un bras', 'Tirage unilatéral haltère buste appuyé (banc incliné)', 'Kroc row (tirage unilatéral lourd)',
    'Tirage unilatéral haltère debout (main en appui)'])
    assert.ok(find('tirage unilateral haltere').includes(n), n);
  assert.ok(find('tirage unilatéral').includes('Tirage horizontal un bras'));
  assert.ok(find('unilateral').includes('Curl un bras à la poulie'));
});

test('nouveaux exercices présents, au bon format', () => {
  const noms = ['Traction prise neutre', 'Tirage vertical prise neutre', 'Tirage horizontal prise neutre (triangle)', 'Pompes sur les genoux',
    'Pompes piquées (pike push-up)', 'Fente latérale haltère', 'Hip thrust unilatéral', 'Soulevé de terre roumain unilatéral haltère',
    'Mollets debout unilatéral haltère', 'Clamshell (abduction allongé)', 'Fire hydrant (abduction à quatre pattes)', 'Toes to bar',
    'Relevé de genoux suspendu', 'Bird dog', 'Planche commando (gainage dynamique)', 'Gainage avec touchers d\'épaules', 'Box jump (saut sur caisse)',
    'Wall ball', 'Swing kettlebell (deux mains)', 'Squat sumo haltère'];
  for (const n of noms) {
    const e = ex.find(x => x.nom === n);
    assert.ok(e, n);
    assert.ok(e.muscles.length && e.etapes.length === 3, n);
  }
  assert.equal(ex.find(x => x.nom === 'Box jump (saut sur caisse)').cat, 'pliométrie');
  assert.ok(!isTimed(ex.find(x => x.nom === 'Planche commando (gainage dynamique)')), 'commando en répétitions');
  assert.ok(!isTimed(ex.find(x => x.nom === "Gainage avec touchers d'épaules")), 'touchers en répétitions');
  const base = JSON.parse(readFileSync(new URL('../data/exercises.json', import.meta.url))).map(e => e.nom.toLowerCase());
  for (const n of noms) assert.ok(!base.includes(n.toLowerCase()), `déjà dans la base : ${n}`);
});

test('recherche aussi en anglais et par noms courants', () => {
  for (const [q, n] of [['one arm dumbbell row', 'Rowing haltère un bras'], ['pull up', 'Traction'], ['bench press', 'Développé couché barre'],
    ['deadlift', 'Soulevé de terre'], ['lunge', 'Fentes haltères'], ['push up', 'Pompes'], ['lat pulldown', 'Tirage vertical prise large'],
    ['leg raise', 'Relevé de jambes suspendu'], ['rowing unilateral', 'Rowing haltère un bras'], ['tirage haltere', 'Rowing haltère un bras']])
    assert.ok(find(q).includes(n), `${q} → ${n}`);
});
