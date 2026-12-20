import { test } from 'node:test';
import assert from 'node:assert/strict';
import { waterMl } from '../js/calc.js';

test('eau saisie à la main : conversion en ml selon l\'unité', () => {
  assert.equal(waterMl('33', 'cl'), 330);
  assert.equal(waterMl('1,5', 'L'), 1500);
  assert.equal(waterMl('0.75', 'L'), 750);
  assert.equal(waterMl('200', 'ml'), 200);
  assert.equal(waterMl(' 12,5 ', 'cl'), 125);
});

test('eau saisie à la main : valeurs invalides ou absurdes refusées', () => {
  assert.equal(waterMl('', 'cl'), 0);
  assert.equal(waterMl('abc', 'cl'), 0);
  assert.equal(waterMl('-2', 'L'), 0);
  assert.equal(waterMl('0', 'ml'), 0);
  assert.equal(waterMl('12', 'L'), 0); // plus de 5 L d'un coup : faute de frappe
});
