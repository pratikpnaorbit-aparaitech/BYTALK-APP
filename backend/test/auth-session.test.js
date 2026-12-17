import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SESSION_DURATION_SECONDS,
  signJwt,
  verifyJwt,
  requireAuth,
} from '../src/auth.js';

test('auth session duration defaults to exactly 5 hours (18000 seconds)', () => {
  assert.equal(SESSION_DURATION_SECONDS, 5 * 60 * 60);
  const token = signJwt({ userId: 'user-1', email: 'a@example.com' });
  const decoded = verifyJwt(token);
  assert.ok(decoded);
  assert.equal(decoded.userId, 'user-1');
  assert.equal(decoded.exp - decoded.iat, 5 * 60 * 60);
});

test('verifyJwt rejects expired tokens', () => {
  const expiredToken = signJwt({ userId: 'user-1' }, 0);
  assert.equal(verifyJwt(expiredToken), null);
});

test('requireAuth rejects missing and expired tokens and accepts valid 5h token', () => {
  const store = { users: [{ id: 'user-1', email: 'a@example.com' }] };
  const middleware = requireAuth(store);

  let statusCode = null;
  let body = null;
  let nextCalled = false;
  const makeRes = () => ({
    status(code) {
      statusCode = code;
      return this;
    },
    json(payload) {
      body = payload;
      return this;
    },
  });

  middleware({ headers: {} }, makeRes(), () => { nextCalled = true; });
  assert.equal(statusCode, 401);
  assert.equal(nextCalled, false);

  statusCode = null;
  const expiredToken = signJwt({ userId: 'user-1' }, -5);
  middleware({ headers: { authorization: `Bearer ${expiredToken}` } }, makeRes(), () => { nextCalled = true; });
  assert.equal(statusCode, 401);
  assert.equal(nextCalled, false);

  statusCode = null;
  body = null;
  const validToken = signJwt({ userId: 'user-1' });
  const req = { headers: { authorization: `Bearer ${validToken}` } };
  middleware(req, makeRes(), () => { nextCalled = true; });
  assert.equal(nextCalled, true);
  assert.equal(statusCode, null);
  assert.equal(req.user.id, 'user-1');
});
