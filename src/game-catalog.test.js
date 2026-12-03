import test from 'node:test';
import assert from 'node:assert/strict';
import { isPublishedGame } from './lib/selected-games.js';

test('reward eligibility follows catalog additions, removals and recoverable outages', async t => {
  let now = Date.now();
  let catalog = ['saltwake', 'cloud-skipper'];
  let calls = 0;
  t.mock.method(Date, 'now', () => now);
  t.mock.method(globalThis, 'fetch', async url => {
    assert.equal(url, 'https://playloot.pages.dev/grogames/manifest.json');
    calls++;
    return catalog ? Response.json(catalog.map(id => ({ id }))) : new Response('', {status: 503});
  });
  assert.equal(await isPublishedGame('saltwake'), true);
  assert.equal(await isPublishedGame('cloud-skipper'), true);
  assert.equal(await isPublishedGame('unlisted'), false);
  assert.equal(calls, 1);
  now += 65_000;
  catalog = ['new-racer'];
  assert.equal(await isPublishedGame('new-racer'), true);
  assert.equal(await isPublishedGame('saltwake'), false);
  now += 65_000;
  catalog = null;
  assert.equal(await isPublishedGame('new-racer'), true);
  await assert.rejects(isPublishedGame('unlisted'));
  now += 310_000;
  await assert.rejects(isPublishedGame('new-racer'));
  now += 6000;
  catalog = [];
  assert.equal(await isPublishedGame('new-racer'), false);
});
