import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createIceServers } from '../src/rtcConfig.js';

test('createIceServers uses configured STUN and issues short-lived TURN credentials', () => {
  const now = 1_800_000_000_000;
  const servers = createIceServers({
    stunUrls: 'stun:one.example:3478, stun:two.example:3478',
    turnUrls: 'turn:relay.example:3478?transport=udp,turn:relay.example:3478?transport=tcp',
    turnSharedSecret: 'test-secret',
    userId: 'user-123',
    now,
  });

  assert.deepEqual(servers.slice(0, 2), [
    { urls: 'stun:one.example:3478' },
    { urls: 'stun:two.example:3478' },
  ]);
  const customTurn = servers.at(-1);
  const expiresAt = Math.floor(now / 1000) + 15 * 60;
  const username = `${expiresAt}:user-123`;
  assert.deepEqual(customTurn.urls, [
    'turn:relay.example:3478?transport=udp',
    'turn:relay.example:3478?transport=tcp',
  ]);
  assert.equal(customTurn.username, username);
  assert.equal(
    customTurn.credential,
    crypto.createHmac('sha1', 'test-secret').update(username).digest('base64')
  );
});

test('createIceServers uses default STUN servers and omits custom TURN without its secret', () => {
  const servers = createIceServers({
    stunUrls: '',
    turnUrls: 'turn:relay.example:3478',
    turnSharedSecret: '',
    userId: 'user-123',
  });

  assert.equal(servers[0].urls, 'stun:stun.l.google.com:19302');
  assert.ok(servers.some((server) => server.urls === 'turn:openrelay.metered.ca:443'));
  assert.equal(servers.some((server) => server.urls?.includes('relay.example')), false);
});
