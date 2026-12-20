import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeCustomExercise } from '../js/calc.js';

test('exercice perso : champs normalisés, comme ceux de la bibliothèque', () => {
  const e = makeCustomExercise({ nom: '  Presse Technogym  ', equip: 'machine', muscle: 'quadriceps', notes: 'Siège cran 4\n\nPieds hauts ', photo: null }, 'perso_1');
  assert.deepEqual(e, { id: 'perso_1', nom: 'Presse Technogym', equip: 'machine', muscles: ['quadriceps'], muscles2: [], niveau: 'perso', cat: 'musculation',
    etapes: ['Siège cran 4', 'Pieds hauts'], img: 0, photo: null, perso: true });
});

test('exercice perso cardio', () => {
  assert.equal(makeCustomExercise({ nom: 'Assault bike', equip: 'machine', muscle: 'quadriceps', cardio: true }, 'p').cat, 'cardio');
});

test('exercice perso : nom obligatoire, valeurs inconnues remplacées', () => {
  assert.equal(makeCustomExercise({ nom: '   ' }, 'p'), null);
  const e = makeCustomExercise({ nom: 'X', equip: 'n\'importe quoi', muscle: 'zzz' }, 'p');
  assert.equal(e.equip, 'autre');
  assert.deepEqual(e.muscles, []);
  assert.deepEqual(e.etapes, []);
});
