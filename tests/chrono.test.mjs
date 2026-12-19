import { test } from 'node:test';
import assert from 'node:assert/strict';
import { restPhase, fmtClock } from '../js/calc.js';

test('restPhase : repos, avertissement à 15 s, fin', () => {
  assert.equal(restPhase(90_000), 'repos');
  assert.equal(restPhase(15_001), 'repos');
  assert.equal(restPhase(15_000), 'alerte');
  assert.equal(restPhase(1), 'alerte');
  assert.equal(restPhase(0), 'fini');
  assert.equal(restPhase(-500), 'fini');
});

test('restPhase : repos court (≤ 15 s) -> pas d\'alerte au départ, seulement la fin', () => {
  assert.equal(restPhase(10_000, 10_000), 'repos');
  assert.equal(restPhase(0, 10_000), 'fini');
});

test('fmtClock : m:ss puis h:mm:ss', () => {
  assert.equal(fmtClock(0), '0:00');
  assert.equal(fmtClock(75), '1:15');
  assert.equal(fmtClock(59.6), '1:00');
  assert.equal(fmtClock(3725), '1:02:05');
  assert.equal(fmtClock(-4), '0:00');
});
