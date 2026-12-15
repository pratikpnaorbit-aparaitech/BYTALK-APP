import test from 'node:test';
import assert from 'node:assert/strict';
import { RandomMatchTickets } from '../src/callMatching.js';

test('random-match tickets are bound to their caller and selected recipient, and consumed once', () => {
  const tickets = new RandomMatchTickets({ now: () => 1_000 });
  const token = tickets.issue('caller-a', 'recipient-b');

  assert.equal(tickets.matches(token, 'caller-a', 'recipient-b'), true);
  assert.equal(tickets.matches(token, 'caller-a', 'recipient-c'), false);
  assert.equal(tickets.consume(token, 'caller-a', 'recipient-b'), true);
  assert.equal(tickets.consume(token, 'caller-a', 'recipient-b'), false);
});

test('random-match tickets expire and a new match invalidates the caller previous ticket', () => {
  let now = 1_000;
  const tickets = new RandomMatchTickets({ ttlMs: 100, now: () => now });
  const firstToken = tickets.issue('caller-a', 'recipient-b');
  const nextToken = tickets.issue('caller-a', 'recipient-c');

  assert.equal(tickets.matches(firstToken, 'caller-a', 'recipient-b'), false);
  assert.equal(tickets.matches(nextToken, 'caller-a', 'recipient-c'), true);
  now += 101;
  assert.equal(tickets.consume(nextToken, 'caller-a', 'recipient-c'), false);
});
