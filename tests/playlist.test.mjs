import { test } from 'node:test';
import assert from 'node:assert/strict';
import { playlistLink } from '../js/calc.js';

test('Deezer : lien web -> ouvre l\'app Deezer', () => {
  assert.deepEqual(playlistLink('https://www.deezer.com/fr/playlist/1234567890'),
    { service: 'Deezer', url: 'https://www.deezer.com/fr/playlist/1234567890', app: 'deezer://www.deezer.com/playlist/1234567890' });
});

test('Deezer : lien de partage avec texte autour -> lien gardé tel quel', () => {
  const r = playlistLink('Écoute ma playlist Muscu sur Deezer ! https://link.deezer.com/s/31abcXYZ');
  assert.equal(r.service, 'Deezer');
  assert.equal(r.url, 'https://link.deezer.com/s/31abcXYZ');
  assert.equal(r.app, null);
  assert.equal(playlistLink('https://deezer.page.link/AbC123').service, 'Deezer');
});

test('Apple Music -> ouvre l\'app Musique', () => {
  assert.deepEqual(playlistLink('https://music.apple.com/fr/playlist/muscu/pl.u-abc123'),
    { service: 'Apple Music', url: 'https://music.apple.com/fr/playlist/muscu/pl.u-abc123', app: 'music://music.apple.com/fr/playlist/muscu/pl.u-abc123' });
});

test('Spotify', () => {
  assert.deepEqual(playlistLink('https://open.spotify.com/playlist/37i9dQZF1DX76Wlfdnj7AP?si=x'),
    { service: 'Spotify', url: 'https://open.spotify.com/playlist/37i9dQZF1DX76Wlfdnj7AP?si=x', app: 'spotify:playlist:37i9dQZF1DX76Wlfdnj7AP' });
});

test('autre lien ou texte -> refusé', () => {
  assert.equal(playlistLink('https://example.com/playlist'), null);
  assert.equal(playlistLink('ma playlist'), null);
  assert.equal(playlistLink(''), null);
  assert.equal(playlistLink('javascript:alert(1)'), null);
});
