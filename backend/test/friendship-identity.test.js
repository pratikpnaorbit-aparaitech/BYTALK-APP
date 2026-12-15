import test from 'node:test';
import assert from 'node:assert/strict';
import { userIdentityAliases } from '../src/friendshipIdentity.js';

test('userIdentityAliases includes canonical ids and case-insensitive profile aliases', () => {
  const aliases = userIdentityAliases({
    _id: 'mongo-id',
    id: 'public-id',
    name: 'Jane Doe',
    displayName: 'Jane D',
    email: 'Jane@Example.com',
  }, ['requested-id']);

  assert.deepEqual(aliases, [
    'requested-id',
    'mongo-id',
    'public-id',
    'Jane Doe',
    'jane doe',
    'Jane D',
    'jane d',
    'Jane@Example.com',
    'jane@example.com',
  ]);
});
