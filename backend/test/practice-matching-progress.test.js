import { test } from 'node:test';
import assert from 'node:assert';
import { io as Client } from '../../mobile/node_modules/socket.io-client/build/esm/index.js';

const BASE_URL = 'http://localhost:4000';

test('Practice & Progress: GET /api/practice/progress returns valid activity stats', async () => {
  // Register or login a test user
  const userEmail = `practicetest_${Date.now()}@bytalk.com`;
  const regRes = await fetch(`${BASE_URL}/api/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Practice Learner', email: userEmail, password: 'Password123!' }),
  });
  const regData = await regRes.json();
  const token = regData.token;
  assert.ok(token, 'Expected auth token');

  // Test GET /api/practice/progress
  const progRes = await fetch(`${BASE_URL}/api/practice/progress`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.strictEqual(progRes.status, 200);
  const progData = await progRes.json();
  assert.ok(progData.ok, 'Expected ok: true');
  assert.ok(typeof progData.totalCallsLast30Days === 'number', 'Expected totalCallsLast30Days number');
  assert.ok(typeof progData.callRating === 'number', 'Expected callRating number');
  assert.ok(Array.isArray(progData.weeklyActivity), 'Expected weeklyActivity array');
  assert.strictEqual(progData.weeklyActivity.length, 7, 'Expected 7 days for weekly activity chart');
  assert.ok(progData.weeklyActivity.some((d) => d.day === 'SAT'), 'Expected SAT in weekly activity');
});

test('Practice & Progress: GET /api/practice/history returns caller history', async () => {
  const userEmail = `histtest_${Date.now()}@bytalk.com`;
  const regRes = await fetch(`${BASE_URL}/api/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'History Learner', email: userEmail, password: 'Password123!' }),
  });
  const regData = await regRes.json();
  const token = regData.token;

  const histRes = await fetch(`${BASE_URL}/api/practice/history`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.strictEqual(histRes.status, 200);
  const histData = await histRes.json();
  assert.ok(histData.ok, 'Expected ok: true');
  assert.ok(Array.isArray(histData.history), 'Expected history array');
  assert.ok(histData.history.length >= 3, 'Expected at least 3 caller history items');

  const rajItem = histData.history.find((h) => h.partnerName === 'Raj');
  assert.ok(rajItem, 'Expected Raj caller history item');
  assert.strictEqual(rajItem.durationText, '57secs');
});

test('Practice Matching: socket events practice:find_partner and practice:cancel work', async () => {
  // Grant PRO to user A so matching proceeds
  const emailA = `match_a_${Date.now()}@bytalk.com`;
  const regA = await fetch(`${BASE_URL}/api/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Learner A', email: emailA, password: 'Password123!' }),
  }).then((r) => r.json());

  // Grant PRO to user A
  await fetch(`${BASE_URL}/api/admin/users/${regA.user.id}/grant-pro`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ durationDays: 30 }),
  });

  const socketA = Client(BASE_URL, {
    auth: { token: regA.token, userId: regA.user.id },
    transports: ['websocket'],
  });

  await new Promise((resolve) => socketA.on('connect', resolve));

  // User A searches for a partner -> enters queue
  const searchAck = await new Promise((resolve) => {
    socketA.emit('practice:find_partner', { preferredGender: 'all' }, resolve);
  });
  assert.ok(searchAck.ok, 'Expected search ack');
  assert.strictEqual(searchAck.matched, false, 'Expected matched: false while waiting');

  // Cancel search
  const cancelAck = await new Promise((resolve) => {
    socketA.emit('practice:cancel', {}, resolve);
  });
  assert.ok(cancelAck.ok, 'Expected cancel ok: true');

  socketA.disconnect();
});
