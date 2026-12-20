import { test } from 'node:test';
import assert from 'node:assert/strict';
import { introMessage, INTRO_QUOTES } from '../js/calc.js';

test('intro : salutation selon l\'heure', () => {
  assert.equal(introMessage(7, []).hello, 'Bonjour');
  assert.equal(introMessage(14, []).hello, 'Bon après-midi');
  assert.equal(introMessage(20, []).hello, 'Bonsoir');
  assert.equal(introMessage(2, []).hello, 'Encore debout ?');
});

test('intro : la séance du jour passe avant les citations', () => {
  assert.equal(introMessage(9, ['Push']).line, 'Au programme : Push 💪');
  assert.equal(introMessage(9, ['Push', 'Abdos']).line, 'Au programme : Push + Abdos 💪');
});

test('intro : sans séance, une phrase de motivation (choix stable par graine)', () => {
  const a = introMessage(9, [], 0.0).line, b = introMessage(9, [], 0.999).line;
  assert.ok(INTRO_QUOTES.includes(a) && INTRO_QUOTES.includes(b));
  assert.equal(a, INTRO_QUOTES[0]);
  assert.equal(b, INTRO_QUOTES[INTRO_QUOTES.length - 1]);
});
