const { io } = (() => {
  try {
    return require('socket.io-client');
  } catch {
    return require('../../mobile/node_modules/socket.io-client');
  }
})();
const dns = require('dns');
dns.setServers(['8.8.8.8', '1.1.1.1']);

const BACKEND_URL = 'http://localhost:4000';

async function registerOrLogin(name, email, password) {
  const regRes = await fetch(`${BACKEND_URL}/api/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, email, password }),
  });
  const regData = await regRes.json();
  if (regRes.ok && regData.token) return regData;

  const loginRes = await fetch(`${BACKEND_URL}/api/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const loginData = await loginRes.json();
  if (!loginRes.ok) throw new Error(loginData.error || 'Auth failed');
  return loginData;
}

function connectClient(userToken) {
  return io(BACKEND_URL, {
    auth: { token: userToken },
    transports: ['websocket'],
    forceNew: true,
  });
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

(async () => {
  console.log('=== STARTING 3-ACCOUNT PRACTICE CALL VERIFICATION ===\n');

  const ts = Date.now();
  console.log('Step 1: Registering / logging in 3 distinct test accounts...');
  const user1Data = await registerOrLogin('Learner Alice', `alice_${ts}@bytalk.test`, 'Pass1234!');
  const user2Data = await registerOrLogin('Learner Bob', `bob_${ts}@bytalk.test`, 'Pass1234!');
  const user3Data = await registerOrLogin('Learner Charlie', `charlie_${ts}@bytalk.test`, 'Pass1234!');

  const u1 = user1Data.user;
  const u2 = user2Data.user;
  const u3 = user3Data.user;

  console.log(`- Account 1: ${u1.name} (ID: ${u1.id || u1._id})`);
  console.log(`- Account 2: ${u2.name} (ID: ${u2.id || u2._id})`);
  console.log(`- Account 3: ${u3.name} (ID: ${u3.id || u3._id})\n`);

  console.log('Step 2: Connecting 3 isolated Socket.IO clients...');
  const s1 = connectClient(user1Data.token);
  const s2 = connectClient(user2Data.token);
  const s3 = connectClient(user3Data.token);

  await Promise.all([
    new Promise((res) => s1.on('connect', res)),
    new Promise((res) => s2.on('connect', res)),
    new Promise((res) => s3.on('connect', res)),
  ]);
  console.log('All 3 sockets connected successfully.\n');

  // Track events for each socket
  const events1 = [];
  const events2 = [];
  const events3 = [];

  s1.on('practice:matched', (data) => events1.push({ type: 'practice:matched', data }));
  s2.on('practice:matched', (data) => events2.push({ type: 'practice:matched', data }));
  s3.on('practice:matched', (data) => events3.push({ type: 'practice:matched', data }));

  console.log('Step 3: All 3 accounts select "Any" and start Find a Partner...');
  s1.emit('practice:find_partner', { preferredGender: 'Any' });
  await wait(100);
  s2.emit('practice:find_partner', { preferredGender: 'Any' });
  await wait(100);
  s3.emit('practice:find_partner', { preferredGender: 'Any' });

  // Give matching engine time to pair
  await wait(600);

  console.log(`- Account 1 matched events: ${events1.length}`);
  console.log(`- Account 2 matched events: ${events2.length}`);
  console.log(`- Account 3 matched events: ${events3.length}`);

  if (events1.length === 1 && events2.length === 1 && events3.length === 0) {
    console.log('✓ PASS: Exactly 2 users (Account 1 and Account 2) matched. Account 3 remains searching!\n');
  } else {
    console.error('✗ FAIL: Expected Account 1 & 2 to match and Account 3 to stay searching.', {
      e1: events1,
      e2: events2,
      e3: events3,
    });
    process.exit(1);
  }

  const match1 = events1[0].data;
  const match2 = events2[0].data;
  console.log(`Match Session ID for Account 1: ${match1.sessionId || match1.matchId} (role: ${match1.role})`);
  console.log(`Match Session ID for Account 2: ${match2.sessionId || match2.matchId} (role: ${match2.role})`);

  if ((match1.sessionId || match1.matchId) === (match2.sessionId || match2.matchId)) {
    console.log('✓ PASS: Both matched clients received the exact same session ID.\n');
  } else {
    console.error('✗ FAIL: Session IDs do not match!');
    process.exit(1);
  }

  // Identify caller and receiver
  const callerSocket = match1.role === 'caller' ? s1 : s2;
  const callerUser = match1.role === 'caller' ? u1 : u2;
  const receiverSocket = match1.role === 'caller' ? s2 : s1;
  const receiverUser = match1.role === 'caller' ? u2 : u1;
  const matchId = match1.matchId;

  console.log(`Step 4: Simulating Call Setup: ${callerUser.name} (Caller) -> ${receiverUser.name} (Receiver)...`);

  let incomingCallData = null;
  receiverSocket.on('call:incoming', (data) => {
    incomingCallData = data;
  });

  // Caller invites
  const inviteRes = await new Promise((res) => {
    callerSocket.timeout(5000).emit('call:invite', {
      to: receiverUser.id || receiverUser._id,
      type: 'audio',
      isPracticeCall: true,
      matchId,
    }, (err, response) => {
      res(err ? { error: err.message } : response);
    });
  });

  console.log('Caller invite response:', inviteRes);
  if (!inviteRes.callId) {
    console.error('✗ FAIL: call:invite failed', inviteRes);
    process.exit(1);
  }
  const callId = inviteRes.callId;

  await wait(200);
  if (!incomingCallData) {
    console.error('✗ FAIL: Receiver did not receive call:incoming');
    process.exit(1);
  }
  console.log('Receiver received call:incoming with callId:', incomingCallData.callId, 'isPractice:', incomingCallData.isPracticeCall);

  // Receiver auto-accepts
  let callAcceptedData = null;
  callerSocket.on('call:accepted', (data) => {
    callAcceptedData = data;
  });

  const acceptRes = await new Promise((res) => {
    receiverSocket.timeout(5000).emit('call:accept', { callId }, (err, response) => {
      res(err ? { error: err.message } : response);
    });
  });
  console.log('Receiver accept response:', acceptRes);

  await wait(200);
  if (!callAcceptedData || callAcceptedData.callId !== callId) {
    console.error('✗ FAIL: Caller did not receive call:accepted');
    process.exit(1);
  }
  console.log('Caller received call:accepted for callId:', callAcceptedData.callId);

  // Exchange WebRTC signals
  callerSocket.emit('call:signal', { callId, kind: 'offer', signal: { type: 'offer', sdp: 'fake-sdp-offer' } });
  receiverSocket.emit('call:signal', { callId, kind: 'answer', signal: { type: 'answer', sdp: 'fake-sdp-answer' } });

  // Caller notifies call:connected
  callerSocket.emit('call:connected', { callId });
  await wait(200);

  console.log('✓ PASS: Two-way call setup complete! Users are In Call.\n');

  console.log('Step 5: Verifying Account 3 cannot match while call is active...');
  // Account 3 tries to find partner again
  let acc3MatchWhileInCall = null;
  s3.emit('practice:find_partner', { preferredGender: 'Any' }, (ack) => {
    acc3MatchWhileInCall = ack;
  });
  await wait(400);

  if (events3.length === 0) {
    console.log('✓ PASS: Account 3 remains in queue, safely isolated from active participants.\n');
  } else {
    console.error('✗ FAIL: Account 3 matched someone who was in call!');
    process.exit(1);
  }

  console.log('Step 6: Caller ends the call (call:end)...');
  const endRes = await new Promise((res) => {
    callerSocket.timeout(5000).emit('call:end', { callId }, (err, response) => {
      res(err ? { error: err.message } : response);
    });
  });
  console.log('Call ended response:', endRes);
  await wait(300);

  console.log('Step 7: Caller taps Find a Partner again -> should pair with waiting Account 3...');
  await new Promise((res) => {
    callerSocket.timeout(5000).emit('practice:find_partner', { preferredGender: 'Any' }, (err, r) => {
      res(err ? { error: err.message } : r);
    });
  });

  await wait(600);

  console.log(`- Account 1 total matches: ${events1.length}`);
  console.log(`- Account 2 total matches: ${events2.length}`);
  console.log(`- Account 3 total matches: ${events3.length}`);

  if (events3.length === 1 && (events1.length === 2 || events2.length === 2)) {
    console.log('\n✓ PASS: Account 3 immediately matched with the released participant!');
    const matchWith3 = events3[0].data;
    console.log(`Account 3 matched with: ${matchWith3.partner?.displayName || matchWith3.partner?.name} (Session: ${matchWith3.sessionId || matchWith3.matchId})`);
  } else {
    console.error('✗ FAIL: Waiting user Account 3 was not matched properly!', {
      e1: events1,
      e2: events2,
      e3: events3,
    });
    process.exit(1);
  }

  await wait(300);
  const partner2Socket = events1.length === 2 ? s1 : s2;
  const caller2Socket = events3[0].data.role === 'caller' ? s3 : partner2Socket;
  const receiver2Socket = caller2Socket === s3 ? partner2Socket : s3;
  const receiver2User = receiver2Socket === s3 ? u3 : (receiver2Socket === s1 ? u1 : u2);
  const match2Id = events3[0].data.matchId;

  const declineInviteRes = await new Promise((res) => {
    caller2Socket.timeout(5000).emit('call:invite', {
      to: receiver2User.id || receiver2User._id,
      type: 'audio',
      isPracticeCall: true,
      matchId: match2Id,
    }, (err, response) => res(err ? { error: err.message } : response));
  });
  if (!declineInviteRes.callId) {
    console.error('✗ FAIL: Second practice invite failed', declineInviteRes);
    process.exit(1);
  }
  const rejectRes = await new Promise((res) => {
    receiver2Socket.timeout(5000).emit('call:reject', { callId: declineInviteRes.callId }, (err, response) =>
      res(err ? { error: err.message } : response)
    );
  });
  if (!rejectRes.ok) {
    console.error('✗ FAIL: call:reject failed', rejectRes);
    process.exit(1);
  }
  console.log('✓ PASS: Receiver decline cleared practice call & active match cleanly.');

  await new Promise((res) => {
    s3.emit('presence:set_online', { online: false }, res);
  });
  await wait(150);
  const reSearchAfterOffline = await new Promise((res) => {
    s1.emit('practice:find_partner', {}, res);
  });
  if (reSearchAfterOffline.matched) {
    console.error('✗ FAIL: Offline user should not match!', reSearchAfterOffline);
    process.exit(1);
  }
  await new Promise((res) => s1.emit('practice:cancel', {}, res));
  await new Promise((res) => s3.emit('presence:set_online', { online: true }, res));
  console.log('✓ PASS: Offline toggle prevented stale presence matching.');

  const freeReqIncoming = new Promise((res) => {
    const onReq = (p) => {
      if (String(p?.from?.id) === String(u1.id || u1._id)) {
        s2.off('friend:request', onReq);
        res(p);
      }
    };
    s2.on('friend:request', onReq);
  });

  const postCallFriendRes = await fetch(`${BACKEND_URL}/api/friends/request`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${user1Data.token}` },
    body: JSON.stringify({
      targetUserId: u2.id || u2._id,
      targetName: u2.name,
      isPracticeCall: true,
    }),
  }).then((r) => r.json());
  if (!postCallFriendRes.ok) {
    console.error('✗ FAIL: Post-practice friend request failed', postCallFriendRes);
    process.exit(1);
  }
  const deliveredReq = await Promise.race([freeReqIncoming, wait(3000).then(() => null)]);
  if (!deliveredReq?.requestId) {
    console.error('✗ FAIL: Recipient did not receive real-time friend:request');
    process.exit(1);
  }

  const acceptFriendRes = await fetch(`${BACKEND_URL}/api/friends/accept`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${user2Data.token}` },
    body: JSON.stringify({ requestId: deliveredReq.requestId, friendUserId: u1.id || u1._id }),
  }).then((r) => r.json());
  if (!acceptFriendRes.ok) {
    console.error('✗ FAIL: Accepting friend request failed', acceptFriendRes);
    process.exit(1);
  }

  const freeFriendChat = await fetch(`${BACKEND_URL}/api/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${user1Data.token}` },
    body: JSON.stringify({ to: u2.id || u2._id, text: 'Should be locked' }),
  });
  if (freeFriendChat.status !== 403) {
    console.error('✗ FAIL: Unsubscribed accepted friend should be blocked from initiating chat', freeFriendChat.status);
    process.exit(1);
  }

  const adminLoginRes = await fetch(`${BACKEND_URL}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: process.env.ADMIN_USERNAME || 'aparaitech',
      password: process.env.ADMIN_PASSWORD || '12345678',
    }),
  }).then((r) => r.json());
  if (!adminLoginRes.token) {
    console.error('✗ FAIL: Admin login failed', adminLoginRes);
    process.exit(1);
  }

  await fetch(`${BACKEND_URL}/api/admin/subscriptions/grant`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminLoginRes.token}` },
    body: JSON.stringify({ userId: u1.id || u1._id, planId: '3months', durationDays: 90, amount: 699 }),
  });
  const paidFriendChat = await fetch(`${BACKEND_URL}/api/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${user1Data.token}` },
    body: JSON.stringify({ to: u2.id || u2._id, text: 'Subscribed chat unlocked!' }),
  });
  if (paidFriendChat.status !== 201) {
    console.error('✗ FAIL: Subscribed accepted friend chat failed', paidFriendChat.status);
    process.exit(1);
  }
  const directVoiceInvite = await new Promise((res) => {
    s1.timeout(5000).emit('call:invite', { to: u2.id || u2._id, type: 'audio' }, (err, r) => res(err ? { error: err.message } : r));
  });
  if (!directVoiceInvite.callId) {
    console.error('✗ FAIL: Subscribed accepted friend voice call failed', directVoiceInvite);
    process.exit(1);
  }
  await new Promise((res) => s1.emit('call:end', { callId: directVoiceInvite.callId }, res));

  const directVideoInvite = await new Promise((res) => {
    s1.timeout(5000).emit('call:invite', { to: u2.id || u2._id, type: 'video' }, (err, r) => res(err ? { error: err.message } : r));
  });
  if (!directVideoInvite.callId) {
    console.error('✗ FAIL: Pro accepted friend video call failed', directVideoInvite);
    process.exit(1);
  }
  await new Promise((res) => s1.emit('call:end', { callId: directVideoInvite.callId }, res));
  console.log('✓ PASS: Post-call friend request -> Accept -> Subscription-gated Chat/Voice/Video verified!');

  // Cleanup synthetic test accounts & sockets
  s1.disconnect();
  s2.disconnect();
  s3.disconnect();
  await Promise.all([u1, u2, u3].map((usr) =>
    fetch(`${BACKEND_URL}/api/admin/users/${usr.id || usr._id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminLoginRes.token}` },
    }).catch(() => {})
  ));

  console.log('\n======================================================');
  console.log('ALL VERIFICATION CHECKS PASSED SUCCESSFULLY!');
  console.log('======================================================');
  process.exit(0);
})().catch((err) => {
  console.error('Test error:', err);
  process.exit(1);
});
