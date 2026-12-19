import test from 'node:test';
import assert from 'node:assert/strict';
import { validateBackup, STORES } from '../js/store.js';

const ok = { app: 'appli-sport', version: 1, exportedAt: '2026-12-19', stores: Object.fromEntries(STORES.map(s => [s, []])) };
test('vide', () => assert.equal(validateBackup({}).ok, false));
test('null', () => assert.equal(validateBackup(null).ok, false));
test('autre app', () => assert.equal(validateBackup({ ...ok, app: 'x' }).ok, false));
test('version plus récente', () => {
  const r = validateBackup({ ...ok, version: 2 });
  assert.equal(r.ok, false);
  assert.match(r.error, /version plus récente/);
});
test('store non tableau', () => assert.equal(validateBackup({ ...ok, stores: { ...ok.stores, meals: 3 } }).ok, false));
test('valide', () => assert.equal(validateBackup(ok).ok, true));
