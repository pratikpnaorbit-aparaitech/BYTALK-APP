import test from 'node:test';
import assert from 'node:assert/strict';

// Test suite for BYTALK practice matching, 3-user concurrency, cancel, and friend flow
test('Practice Matching: 3-user concurrency pairs 2 users and leaves 3rd user searching', () => {
  const practiceMatchQueue = new Map();
  const practiceActiveMatches = new Map();
  const practiceRecentPartners = new Map();
  const userCalls = new Map();
  const userSockets = new Map();

  // Simulated connected sockets
  userSockets.set('user1', new Set(['sock1']));
  userSockets.set('user2', new Set(['sock2']));
  userSockets.set('user3', new Set(['sock3']));

  function findPartner(userId, userDoc) {
    // Check if self is reserved
    const isSelfReserved = Array.from(practiceActiveMatches.values()).some(
      (m) => m.callerId === userId || m.receiverId === userId
    );
    if (isSelfReserved) {
      return { error: 'You are currently connecting to a practice session.' };
    }

    practiceMatchQueue.delete(userId);

    let matchedCandidate = null;
    const recentPartners = practiceRecentPartners.get(userId) || new Set();

    for (const [candidateId, entry] of practiceMatchQueue.entries()) {
      if (candidateId === userId) continue;

      // Socket check
      const candidateSockets = userSockets.get(candidateId);
      if (!candidateSockets || candidateSockets.size === 0) {
        practiceMatchQueue.delete(candidateId);
        continue;
      }

      // In call check
      if (userCalls.has(candidateId)) {
        practiceMatchQueue.delete(candidateId);
        continue;
      }

      // Active match reserved check
      const isCandidateReserved = Array.from(practiceActiveMatches.values()).some(
        (m) => m.callerId === candidateId || m.receiverId === candidateId
      );
      if (isCandidateReserved) {
        practiceMatchQueue.delete(candidateId);
        continue;
      }

      // Block check
      if (userDoc?.blockedUsers?.includes(candidateId) || entry.userDoc?.blockedUsers?.includes(userId)) {
        continue;
      }

      // Avoid immediate rematch if others exist
      if (recentPartners.has(candidateId) && practiceMatchQueue.size > 1) {
        continue;
      }

      matchedCandidate = entry;
      practiceMatchQueue.delete(candidateId);
      break;
    }

    if (matchedCandidate) {
      const matchId = `match_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
      const candidateId = matchedCandidate.userId;

      practiceActiveMatches.set(matchId, {
        matchId,
        callerId: userId,
        receiverId: candidateId,
        status: 'connecting',
      });

      return {
        matched: true,
        matchId,
        callerId: userId,
        receiverId: candidateId,
      };
    }

    practiceMatchQueue.set(userId, {
      userId,
      socketId: `sock_${userId}`,
      userDoc,
      joinedAt: Date.now(),
    });

    return { matched: false, status: 'searching' };
  }

  function cancelPractice(userId) {
    practiceMatchQueue.delete(userId);
    for (const [mId, mEntry] of practiceActiveMatches.entries()) {
      if (mEntry.callerId === userId || mEntry.receiverId === userId) {
        practiceActiveMatches.delete(mId);
      }
    }
    return { ok: true };
  }

  // 1. User 1 searches -> No partner in queue -> added to queue
  const res1 = findPartner('user1', { id: 'user1', name: 'Alice', gender: 'female' });
  assert.equal(res1.matched, false);
  assert.equal(res1.status, 'searching');
  assert.equal(practiceMatchQueue.size, 1);
  assert.ok(practiceMatchQueue.has('user1'));

  // 2. User 2 searches simultaneously -> Matches with User 1!
  const res2 = findPartner('user2', { id: 'user2', name: 'Bob', gender: 'male' });
  assert.equal(res2.matched, true);
  assert.equal(res2.callerId, 'user2');
  assert.equal(res2.receiverId, 'user1');
  assert.equal(practiceMatchQueue.size, 0); // Both removed from search queue
  assert.equal(practiceActiveMatches.size, 1); // Placed in active connecting match

  // 3. User 3 searches at the same time -> Users 1 & 2 are reserved, so User 3 remains searching
  const res3 = findPartner('user3', { id: 'user3', name: 'Charlie', gender: 'male' });
  assert.equal(res3.matched, false);
  assert.equal(res3.status, 'searching');
  assert.equal(practiceMatchQueue.size, 1);
  assert.ok(practiceMatchQueue.has('user3'));

  // 4. Repeated taps from User 1 or User 2 while connecting are blocked
  const resDuplicate = findPartner('user1', { id: 'user1', name: 'Alice' });
  assert.ok(resDuplicate.error);
  assert.match(resDuplicate.error, /currently connecting/);

  // 5. User 3 decides to cancel search -> Cleanly removed from queue
  const cancelRes = cancelPractice('user3');
  assert.equal(cancelRes.ok, true);
  assert.equal(practiceMatchQueue.size, 0);
  assert.equal(practiceMatchQueue.has('user3'), false);
});

test('Practice Matching: Universal matching without gender filters', () => {
  const practiceMatchQueue = new Map();
  const practiceActiveMatches = new Map();
  const userSockets = new Map();

  userSockets.set('u_male1', new Set(['s1']));
  userSockets.set('u_male2', new Set(['s2']));

  function findPartner(userId, userDoc) {
    practiceMatchQueue.delete(userId);
    let matchedCandidate = null;

    for (const [candidateId, entry] of practiceMatchQueue.entries()) {
      if (candidateId === userId) continue;
      matchedCandidate = entry;
      practiceMatchQueue.delete(candidateId);
      break;
    }

    if (matchedCandidate) {
      return { matched: true, partner: matchedCandidate.userId };
    }

    practiceMatchQueue.set(userId, { userId, userDoc });
    return { matched: false };
  }

  // Two male users searching match directly without gender filter blockage
  const r1 = findPartner('u_male1', { gender: 'male' });
  assert.equal(r1.matched, false);

  const r2 = findPartner('u_male2', { gender: 'male' });
  assert.equal(r2.matched, true);
  assert.equal(r2.partner, 'u_male1');
});

test('Practice Matching: Excludes blocked users and users already in call', () => {
  const practiceMatchQueue = new Map();
  const practiceActiveMatches = new Map();
  const userCalls = new Map();
  const userSockets = new Map();

  userSockets.set('uA', new Set(['sA']));
  userSockets.set('uB', new Set(['sB']));
  userSockets.set('uC', new Set(['sC']));

  function matchUser(userId, userDoc) {
    practiceMatchQueue.delete(userId);
    let matchedCandidate = null;

    for (const [candId, entry] of practiceMatchQueue.entries()) {
      if (candId === userId) continue;
      if (userCalls.has(candId)) continue;
      if (userDoc?.blockedUsers?.includes(candId) || entry.userDoc?.blockedUsers?.includes(userId)) {
        continue;
      }
      matchedCandidate = entry;
      practiceMatchQueue.delete(candId);
      break;
    }

    if (matchedCandidate) return { matched: true, partner: matchedCandidate.userId };
    practiceMatchQueue.set(userId, { userId, userDoc });
    return { matched: false };
  }

  // uB has blocked uA
  practiceMatchQueue.set('uB', { userId: 'uB', userDoc: { id: 'uB', blockedUsers: ['uA'] } });

  // uA searches -> cannot match uB
  const resA = matchUser('uA', { id: 'uA', blockedUsers: [] });
  assert.equal(resA.matched, false);

  // Clear queue for next check
  practiceMatchQueue.clear();

  // uC is currently in a call
  userCalls.set('uC', { callId: 'c1' });
  practiceMatchQueue.set('uC', { userId: 'uC', userDoc: { id: 'uC' } });

  // uD searches -> cannot match uC (in call)
  const resD = matchUser('uD', { id: 'uD' });
  assert.equal(resD.matched, false);
});

test('Friend Request: Practice call partners can send friend requests without PRO subscription', () => {
  function checkCanSendFriendRequest(sender, reqBody) {
    const isPaid = sender?.subscription?.plan?.id === 'pro' || sender?.subscription?.active === true;
    const isPracticeCall = Boolean(reqBody?.isPracticeCall || reqBody?.practicePartner);

    if (!isPaid && !isPracticeCall) {
      return { allowed: false, status: 403, error: 'subscription_required' };
    }
    return { allowed: true, status: 200 };
  }

  const freeUser = { id: 'user_free', name: 'Free Learner', subscription: { active: false } };
  const proUser = { id: 'user_pro', name: 'Pro Learner', subscription: { active: true, plan: { id: 'pro' } } };

  // 1. Unsolicited friend request from free user -> 403
  const unsolicitedRes = checkCanSendFriendRequest(freeUser, { targetUserId: 'target_1' });
  assert.equal(unsolicitedRes.allowed, false);
  assert.equal(unsolicitedRes.status, 403);

  // 2. Friend request from free user during/after practice call -> ALLOWED
  const practiceRes = checkCanSendFriendRequest(freeUser, { targetUserId: 'target_1', isPracticeCall: true });
  assert.equal(practiceRes.allowed, true);
  assert.equal(practiceRes.status, 200);

  // 3. Pro user can always send friend requests -> ALLOWED
  const proRes = checkCanSendFriendRequest(proUser, { targetUserId: 'target_1' });
  assert.equal(proRes.allowed, true);
  assert.equal(proRes.status, 200);
});
