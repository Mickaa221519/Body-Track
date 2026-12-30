import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isTimed, makeCustomExercise, holdStats } from '../js/calc.js';

const ex = [...JSON.parse(readFileSync(new URL('../data/exercises.json', import.meta.url))),
  ...JSON.parse(readFileSync(new URL('../data/exercises-extra.json', import.meta.url)))];
const byName = n => ex.find(e => e.nom === n);

test('gainage, isométrie et étirements tenus : en secondes', () => {
  for (const n of ['Gainage (planche)', 'Gainage latéral', 'Gainage Copenhague', 'Isométrie du cou latérale', 'Vacuum abdominal',
    'Suspension un bras', "Posture de l'enfant", 'Chaise contre le mur', 'Hollow body hold', 'L-sit', 'Suspension à la barre (dead hang)',
    'Gainage inversé (planche dorsale)', 'Gainage bras tendus (planche haute)'])
    assert.ok(isTimed(byName(n)), n);
});

test('les exercices à répétitions restent en répétitions', () => {
  for (const n of ['Pompe et gainage latéral', 'Pont fessier', 'Développé couché aux haltères prise neutre', 'Relevé de jambes suspendu',
    'Arraché suspendu', 'Battements avec planche', 'Cercles de bras', 'Rowing suspendu'])
    assert.ok(byName(n) && !isTimed(byName(n)), n);
  assert.equal(isTimed(null), false);
});

test('exercice perso en secondes', () => {
  const e = makeCustomExercise({ nom: 'Planche sur swiss-ball', equip: 'swiss-ball', muscle: 'abdominaux', temps: true }, 'p');
  assert.equal(e.temps, true);
  assert.ok(isTimed(e));
  assert.equal(makeCustomExercise({ nom: 'Squat', temps: false }, 'p').temps, undefined);
  assert.equal(makeCustomExercise({ nom: 'Vélo', cardio: true, temps: true }, 'p').temps, undefined);
});

test('progrès en secondes : meilleur temps et temps total', () => {
  assert.deepEqual(holdStats([{ sec: 45, done: true }, { sec: 60, done: true }, { sec: '', done: true }]), { best: 60, total: 105 });
});

test('leg raises : exercice au sol, en répétitions, trouvable', async () => {
  const { filterExercises } = await import('../js/data.js');
  const e = byName('Leg raises (relevé de jambes au sol)');
  assert.ok(e && !isTimed(e));
  assert.deepEqual(e.muscles, ['abdominaux']);
  for (const q of ['leg raises', 'leg raise', 'releve de jambes', 'relevé de jambes'])
    assert.ok(filterExercises(ex, { q }).some(x => x.id === e.id), q);
});
