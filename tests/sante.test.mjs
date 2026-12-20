import { test } from 'node:test';
import assert from 'node:assert/strict';
import { targets, parseHealth, healthPayload } from '../js/calc.js';

const P = { sex: 'h', age: 30, heightCm: 180, weightKg: 80, activity: 'modere', goal: 'prise' };
// BMR = 800 + 1125 - 150 + 5 = 1780

test('targets sans Santé : inchangé (3059)', () => {
  assert.equal(targets(P).kcal, 3059);
  assert.equal(targets(P).kcalSource, 'profil');
});

test('targets avec calories actives : BMR × 1,1 + actives + objectif', () => {
  const t = targets(P, {}, 0, 900); // 1958 + 900 + 300
  assert.equal(t.kcal, 3158);
  assert.equal(t.kcalSource, 'sante');
  assert.equal(t.carbs, Math.round((3158 - 160 * 4 - 72 * 9) / 4));
});

test('targets avec peu de mouvement (matin) : plancher journée sédentaire', () => {
  assert.equal(targets(P, {}, 0, 20).kcal, Math.round(1780 * 1.2 + 300)); // 2436
});

test('targets : un objectif kcal perso reste prioritaire', () => {
  assert.equal(targets(P, { kcal: 2500 }, 0, 900).kcal, 2500);
});

test('parseHealth : formats du raccourci (virgule, espaces, vide)', () => {
  assert.deepEqual(parseHealth('BT;pas=8 123;actif=345,6'), { pas: 8123, actif: 346, envoi: false });
  assert.deepEqual(parseHealth('BT;pas=12\u202f034;actif=1\u00a0020,4'), { pas: 12034, actif: 1020, envoi: false });
  assert.deepEqual(parseHealth('BT;pas=;actif='), { pas: 0, actif: 0, envoi: false });
  assert.deepEqual(parseHealth('  BT;actif=10;pas=5\n'), { pas: 5, actif: 10, envoi: false });
  assert.equal(parseHealth('bonjour'), null);
  assert.equal(parseHealth(''), null);
});

test('parseHealth : valeurs avec unité (version mini du raccourci)', () => {
  assert.deepEqual(parseHealth('BT;pas=8 123 pas;actif=412,3 kcal'), { pas: 8123, actif: 412, envoi: false });
});

test('parseHealth : plusieurs valeurs sur des lignes -> additionnées', () => {
  assert.deepEqual(parseHealth('BT;pas=1 200\n3 400;actif=100\n50,5'), { pas: 4600, actif: 151, envoi: false });
});

test('parseHealth : envoi=1 seulement si le raccourci a écrit dans Santé', () => {
  assert.equal(parseHealth('BT;pas=5;actif=1;envoi=1').envoi, true);
});

test('healthPayload : envoie seulement ce qui n\'a pas encore été envoyé', () => {
  const day = { eau: 1500, kcal: 1800, prot: 120.4, poids: 79.4 };
  assert.deepEqual(healthPayload(day, {}), { eau: 1500, kcal: 1800, prot: 120, poids: 79.4 });
  assert.deepEqual(healthPayload(day, { eau: 1000, kcal: 1800, prot: 100, poids: 79.4 }), { eau: 500, kcal: 0, prot: 20, poids: 0 });
  // repas supprimé après envoi : on n'envoie pas de négatif
  assert.deepEqual(healthPayload({ eau: 500, kcal: 1000, prot: 50, poids: 0 }, { eau: 1000, kcal: 1800, prot: 100 }), { eau: 0, kcal: 0, prot: 0, poids: 0 });
  // nouvelle pesée
  assert.equal(healthPayload({ ...day, poids: 79.1 }, { ...day }).poids, 79.1);
});

test('parseHealth : « BT=… » sans le mot pas (raccourci mal tapé) -> 1re valeur = pas', () => {
  assert.deepEqual(parseHealth('BT=9301;actif=412'), { pas: 9301, actif: 412, envoi: false });
});
