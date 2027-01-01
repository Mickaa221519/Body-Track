import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseReps, repsLabel, topOfRange } from '../js/calc.js';

test('parseReps : nombre exact ou fourchette', () => {
  assert.deepEqual(parseReps('10'), { reps: 10 });
  assert.deepEqual(parseReps(12), { reps: 12 });
  for (const v of ['8-12', '8 - 12', '8–12', '8 à 12', '8/12', '8a12', '12-8']) assert.deepEqual(parseReps(v), { reps: 8, repsMax: 12 }, v);
  assert.deepEqual(parseReps('10-10'), { reps: 10 });
  assert.equal(parseReps(''), null);
  assert.equal(parseReps('abc'), null);
  assert.equal(parseReps('0'), null);
});

test('repsLabel', () => {
  assert.equal(repsLabel({ reps: 10 }), '10');
  assert.equal(repsLabel({ reps: 8, repsMax: 12 }), '8-12');
  assert.equal(repsLabel({}), '10');
});

test('topOfRange : toutes les séries faites au haut de la fourchette', () => {
  assert.equal(topOfRange({ repsMax: 12 }, [{ reps: 12, done: true }, { reps: 13, done: true }]), true);
  assert.equal(topOfRange({ repsMax: 12 }, [{ reps: 12, done: true }, { reps: 10, done: true }]), false);
  assert.equal(topOfRange({ repsMax: 12 }, []), false);
  assert.equal(topOfRange({ reps: 10 }, [{ reps: 12, done: true }]), false);
});
