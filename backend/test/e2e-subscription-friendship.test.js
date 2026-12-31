import test from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import { io } from '../../mobile/node_modules/socket.io-client/build/esm/index.js';

const API = 'http://localhost:4000';
const JWT_SECRET = 'ed40a7be3fda2fcd06d5079b8b2cff99cc911b04e504f9812d1b72cd0c485ebd';
const RAZORPAY_SECRET = 's2Uz1AXF7qFwCf0M7cC3pPSl';

// User IDs in DB:
// Account A (Paid user): 6ae9911b7c9278ebe14bc577 (pratik)
// Account B (Free user): 6ae9eae0964cf8d3052a1adf (pratik demo)

const tokenA = jwt.sign({ userId: '6ae9911b7c9278ebe14bc577', email: 'pratikumeshpawar@gmail.com' }, JWT_SECRET);
const tokenB = jwt.sign({ userId: '6ae9eae0964cf8d3052a1adf', email: 'pratikumeshpawar2121@gmail.com' }, JWT_SECRET);
const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'aparaitech';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '12345678';

let cachedAdminToken = null;
async function getAdminToken() {
  if (cachedAdminToken) return cachedAdminToken;
  const res = await fetch(`${API}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: ADMIN_USERNAME, password: ADMIN_PASSWORD }),
  });
  const data = await res.json();
  assert.equal(res.status, 200, 'Admin login must succeed');
  assert.ok(data.token, 'Admin token must be returned');
  cachedAdminToken = data.token;
  return cachedAdminToken;
}

test('E2E: Check GET /api/friends returns valid friends and pending requests structure', async () => {
  const token = jwt.sign({ userId: '6aea2c88d7c95a2b09eb25b5', email: 'akanshaatole0202@gmail.com' }, JWT_SECRET);
  const res = await fetch(`${API}/api/friends`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.ok(Array.isArray(data.friends), 'friends should be an array');
  assert.ok(Array.isArray(data.pendingRequests), 'pendingRequests should be an array');
  assert.ok(Array.isArray(data.sentRequests), 'sentRequests should be an array');
});

test('E2E: Razorpay Create Order & Payment Link endpoint responds properly', async () => {
  const res = await fetch(`${API}/api/subscription/razorpay/create-order`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenA}`,
    },
    body: JSON.stringify({
      planId: '1month',
      duration: '1 Month Basic',
      returnUrl: 'https://bytalk-app.onrender.com',
    }),
  });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.ok(data.ok, 'create-order should return ok: true');
  assert.ok(data.paymentLink || data.orderId, 'should return a payment link or order ID');
  assert.ok(data.amount > 0, 'amount should be greater than 0');
});

test('E2E: Razorpay Callback handles success, web redirect, and failed/cancelled status cleanly', async () => {
  // 1. Success callback
  const resSuccess = await fetch(
    `${API}/api/subscription/razorpay/callback?userId=6ae9911b7c9278ebe14bc577&planId=1month&duration=1%20Month%20Basic&razorpay_payment_id=pay_test12345&razorpay_payment_link_status=paid&returnUrl=https%3A%2F%2Fbytalk-app.onrender.com`
  );
  assert.equal(resSuccess.status, 200);
  const htmlSuccess = await resSuccess.text();
  assert.ok(htmlSuccess.includes('Payment Successful!'), 'Should render Payment Successful');
  assert.ok(htmlSuccess.includes('returnToApp'), 'Should include returnToApp script');
  assert.ok(htmlSuccess.includes('var isPaymentFailedOrCancelled = false'), 'Should pass cancellation state to returnToApp');
  assert.ok(htmlSuccess.includes('var paymentId = "pay_test12345"'), 'Should pass payment id to returnToApp');
  assert.ok(htmlSuccess.includes('payment-success=true'), 'Should include payment-success flag');
  assert.ok(!htmlSuccess.includes('href="bytalk://'), 'Must not have broken href="bytalk://" link');

  // 2. Cancelled callback
  const resCancelled = await fetch(
    `${API}/api/subscription/razorpay/callback?userId=6ae9911b7c9278ebe14bc577&planId=1month&duration=1%20Month%20Basic&razorpay_payment_link_status=cancelled&returnUrl=https%3A%2F%2Fbytalk-app.onrender.com`
  );
  assert.equal(resCancelled.status, 200);
  const htmlCancelled = await resCancelled.text();
  assert.ok(htmlCancelled.includes('Payment Cancelled or Pending'), 'Should render Payment Cancelled');
  assert.ok(htmlCancelled.includes('payment-cancelled=true'), 'Should include payment-cancelled flag');
});

test('E2E: Admin Panel static dashboard is served at /admin with assets', async () => {
  const res = await fetch(`${API}/admin`);
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.ok(html.includes('BYTALK Admin'), 'Should serve BYTALK Admin title');
  assert.ok(html.includes('/admin/assets/'), 'Should reference /admin/assets/');
});

test('E2E: Admin Login (aparaitech) & API endpoints work (users, delete user, subscriptions, plans, grant, revoke, audit)', async () => {
  const unauthRes = await fetch(`${API}/api/admin/users`);
  assert.equal(unauthRes.status, 401, 'Unauthenticated admin users request must return 401');

  const wrongLoginRes = await fetch(`${API}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: ADMIN_USERNAME, password: 'wrongpassword' }),
  });
  assert.equal(wrongLoginRes.status, 401, 'Wrong admin password must return 401');

  const adminToken = await getAdminToken();
  const authHeader = { Authorization: `Bearer ${adminToken}` };

  const usersRes = await fetch(`${API}/api/admin/users`, { headers: authHeader });
  assert.equal(usersRes.status, 200);
  const users = await usersRes.json();
  assert.ok(Array.isArray(users), 'Admin users should return array');

  const subRes = await fetch(`${API}/api/admin/subscriptions`, { headers: authHeader });
  assert.equal(subRes.status, 200);
  const subData = await subRes.json();
  assert.ok(Array.isArray(subData.subscriptions), 'Subscriptions should return array');

  const plansRes = await fetch(`${API}/api/admin/plans`, { headers: authHeader });
  assert.equal(plansRes.status, 200);
  const plansData = await plansRes.json();
  assert.ok(Array.isArray(plansData.plans), 'Plans should return array');

  const auditRes = await fetch(`${API}/api/admin/audit`, { headers: authHeader });
  assert.equal(auditRes.status, 200);
  const auditData = await auditRes.json();
  assert.ok(Array.isArray(auditData.auditLogs), 'Audit logs should return array');

  // Test User Deletion option
  const tempReg = await fetch(`${API}/api/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Temp Delete Target',
      email: `delete_target_${Date.now()}@bytalk.test`,
      password: 'Password123!',
    }),
  }).then((r) => r.json());
  assert.ok(tempReg.token && tempReg.user?.id, 'Temp user registered for deletion test');

  const unauthDel = await fetch(`${API}/api/admin/users/${tempReg.user.id}`, { method: 'DELETE' });
  assert.equal(unauthDel.status, 401, 'Unauthenticated user delete must return 401');

  const delRes = await fetch(`${API}/api/admin/users/${tempReg.user.id}`, {
    method: 'DELETE',
    headers: authHeader,
  });
  assert.equal(delRes.status, 200, 'Admin user deletion must succeed');
  const delData = await delRes.json();
  assert.equal(delData.ok, true);
  assert.equal(delData.deletedUserId, tempReg.user.id);

  const usersAfterDel = await fetch(`${API}/api/admin/users`, { headers: authHeader }).then((r) => r.json());
  assert.equal(usersAfterDel.some((u) => u.id === tempReg.user.id), false, 'Deleted user must not appear in users list');

  const deletedUserMe = await fetch(`${API}/api/auth/me`, {
    headers: { Authorization: `Bearer ${tempReg.token}` },
  });
  assert.equal(deletedUserMe.status, 401, 'Deleted user token must no longer authenticate');

  const auditAfterDel = await fetch(`${API}/api/admin/audit`, { headers: authHeader }).then((r) => r.json());
  assert.ok(auditAfterDel.auditLogs.some((a) => a.eventType === 'USER_DELETED'), 'Audit log should include USER_DELETED');
});

test('E2E: Friend Request Permissions: Unsubscribed Account B cannot send requests; Paid Account A can send, Account B can accept', async () => {
  const adminToken = await getAdminToken();
  const adminHeaders = { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` };
  // 1. Ensure Account B is free/unsubscribed
  await fetch(`${API}/api/admin/subscriptions/revoke`, {
    method: 'POST',
    headers: adminHeaders,
    body: JSON.stringify({ userId: '6ae9eae0964cf8d3052a1adf' }),
  });

  // 2. Ensure Account A has active paid subscription
  await fetch(`${API}/api/admin/subscriptions/grant`, {
    method: 'POST',
    headers: adminHeaders,
    body: JSON.stringify({ userId: '6ae9911b7c9278ebe14bc577', planId: '3months', durationDays: 90, amount: 699 }),
  });

  // 3. Unsubscribed Account B attempts to send friend request -> Expect HTTP 403 subscription_required
  const freeSendRes = await fetch(`${API}/api/friends/request`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenB}`,
    },
    body: JSON.stringify({
      targetUserId: '6ae9911b7c9278ebe14bc577',
      targetName: 'pratik',
    }),
  });
  assert.equal(freeSendRes.status, 403, 'Free user must be rejected with HTTP 403');
  const freeSendData = await freeSendRes.json();
  assert.equal(freeSendData.code, 'subscription_required', 'Must return code subscription_required');

  // 4. Paid Account A sends friend request to Account B -> Expect HTTP 200
  const paidSendRes = await fetch(`${API}/api/friends/request`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenA}`,
    },
    body: JSON.stringify({
      targetUserId: '6ae9eae0964cf8d3052a1adf',
      targetName: 'pratik demo',
    }),
  });
  assert.equal(paidSendRes.status, 200, 'Paid user request must be accepted with HTTP 200');
  const paidSendData = await paidSendRes.json();
  assert.ok(paidSendData.ok);

  // 5. Account B (free) accepts friend request from Account A -> Succeeds
  const acceptRes = await fetch(`${API}/api/friends/accept`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenB}`,
    },
    body: JSON.stringify({
      requestId: paidSendData.requestId,
      friendUserId: '6ae9911b7c9278ebe14bc577',
    }),
  });
  assert.equal(acceptRes.status, 200, 'Free user must be allowed to accept incoming friend request');
  const acceptData = await acceptRes.json();
  assert.ok(acceptData.ok);

  // 6. Verify both users are friends
  const friendsA = await (await fetch(`${API}/api/friends`, { headers: { Authorization: `Bearer ${tokenA}` } })).json();
  const friendsB = await (await fetch(`${API}/api/friends`, { headers: { Authorization: `Bearer ${tokenB}` } })).json();
  assert.ok(friendsA.friends.some((f) => f.id === '6ae9eae0964cf8d3052a1adf' || f.name === 'pratik demo'), 'A sees B as friend');
  assert.ok(friendsB.friends.some((f) => f.id === '6ae9911b7c9278ebe14bc577' || f.name === 'pratik'), 'B sees A as friend');
});

test('E2E: Private Chat Permissions: Accepted friends require active subscription on initiator; non-friends blocked', async () => {
  const adminToken = await getAdminToken();
  const adminHeaders = { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` };
  await fetch(`${API}/api/admin/subscriptions/grant`, {
    method: 'POST',
    headers: adminHeaders,
    body: JSON.stringify({ userId: '6ae9911b7c9278ebe14bc577', planId: '3months', durationDays: 90, amount: 699 }),
  });
  await fetch(`${API}/api/admin/subscriptions/revoke`, {
    method: 'POST',
    headers: adminHeaders,
    body: JSON.stringify({ userId: '6ae9eae0964cf8d3052a1adf' }),
  });

  const nonFriendReg = await fetch(`${API}/api/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'NonFriend Tester',
      email: `nonfriend_${Date.now()}@bytalk.com`,
      password: 'Password123!',
    }),
  }).then((r) => r.json());
  assert.ok(nonFriendReg.token && nonFriendReg.user?.id, 'Fresh non-friend registered');

  const freeChatRes = await fetch(`${API}/api/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenB}` },
    body: JSON.stringify({ to: '6ae9911b7c9278ebe14bc577', text: 'Hello from unsubscribed friend' }),
  });
  assert.equal(freeChatRes.status, 403, 'Unsubscribed friend must be blocked from initiating private chat');
  const freeChatData = await freeChatRes.json();
  assert.equal(freeChatData.code, 'subscription_required');

  const paidFriendChatRes = await fetch(`${API}/api/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
    body: JSON.stringify({ to: '6ae9eae0964cf8d3052a1adf', text: 'Hello from subscribed friend' }),
  });
  assert.equal(paidFriendChatRes.status, 201, 'Subscribed user can initiate private chat with accepted friend');

  const nonFriendChatRes = await fetch(`${API}/api/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
    body: JSON.stringify({ to: nonFriendReg.user.id, text: 'Hello stranger' }),
  });
  assert.equal(nonFriendChatRes.status, 403, 'Paid user cannot message non-friend without accepted friendship');
  const nonFriendChatData = await nonFriendChatRes.json();
  assert.equal(nonFriendChatData.code, 'friends_only');

  await fetch(`${API}/api/admin/users/${nonFriendReg.user.id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${adminToken}` },
  });
});

test('E2E: Calling Permissions over Socket.IO: Free Account B cannot initiate call; Paid Account A can call, Free Account B can answer', async () => {
  const adminToken = await getAdminToken();
  const adminHeaders = { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` };
  // Ensure Account A is Paid and Account B is Free
  await fetch(`${API}/api/admin/subscriptions/grant`, {
    method: 'POST',
    headers: adminHeaders,
    body: JSON.stringify({ userId: '6ae9911b7c9278ebe14bc577', planId: '3months', durationDays: 90, amount: 699 }),
  });
  await fetch(`${API}/api/admin/subscriptions/revoke`, {
    method: 'POST',
    headers: adminHeaders,
    body: JSON.stringify({ userId: '6ae9eae0964cf8d3052a1adf' }),
  });

  // Connect WebSockets for both accounts
  const socketA = io(API, { auth: { token: tokenA }, transports: ['websocket'] });
  const socketB = io(API, { auth: { token: tokenB }, transports: ['websocket'] });

  await Promise.all([
    new Promise((resolve) => socketA.on('connect', resolve)),
    new Promise((resolve) => socketB.on('connect', resolve)),
  ]);

  try {
    // 1. Account B (Free) attempts to initiate call to Account A
    const bCallResult = await new Promise((resolve) => {
      socketB.emit('call:invite', { to: '6ae9911b7c9278ebe14bc577', type: 'audio' }, resolve);
    });
    assert.equal(bCallResult.code, 'subscription_required', 'Free user call initiation must be rejected with subscription_required');

    // 2. Account A (Paid) initiates call to Account B (Free)
    const incomingCallPromise = new Promise((resolve) => {
      socketB.once('call:incoming', (call) => resolve(call));
    });

    const aCallResult = await new Promise((resolve) => {
      socketA.emit('call:invite', { to: '6ae9eae0964cf8d3052a1adf', type: 'audio' }, resolve);
    });
    assert.ok(aCallResult.callId, 'Paid user call initiation must succeed with a valid callId');

    // 3. Account B receives incoming call
    const incomingCall = await incomingCallPromise;
    assert.equal(incomingCall.callId, aCallResult.callId, 'Account B must receive incoming call with matching callId');

    // 4. Account B (Free) answers the call via call:accept
    const aAcceptedPromise = new Promise((resolve) => {
      socketA.once('call:accepted', (payload) => resolve(payload));
    });

    const bAcceptResult = await new Promise((resolve) => {
      socketB.emit('call:accept', { callId: aCallResult.callId }, resolve);
    });
    assert.ok(bAcceptResult.ok, 'Account B can accept incoming call without a subscription');

    // 5. Account A receives call:accepted
    const acceptedPayload = await aAcceptedPromise;
    assert.equal(acceptedPayload.callId, aCallResult.callId);
    assert.equal(acceptedPayload.status, 'connecting');

    // Clean up call
    socketA.emit('call:end', { callId: aCallResult.callId });
  } finally {
    socketA.disconnect();
    socketB.disconnect();
  }
});

test('E2E: Razorpay Webhook signature verification, plan activation, deduplication, and failed payment handling', async () => {
  const eventId = `test_wh_event_${Date.now()}`;
  const paymentId = `pay_wh_${Date.now()}`;

  const webhookPayload = {
    entity: 'event',
    account_id: 'acc_test123',
    event: 'payment.captured',
    event_id: eventId,
    contains: ['payment'],
    payload: {
      payment: {
        entity: {
          id: paymentId,
          order_id: `order_${Date.now()}`,
          amount: 69900,
          currency: 'INR',
          status: 'captured',
          notes: {
            userId: '6ae9eae0964cf8d3052a1adf',
            planId: '3months',
            duration: '3 Months Pro',
          },
        },
      },
    },
  };

  const bodyStr = JSON.stringify(webhookPayload);
  const signature = crypto.createHmac('sha256', RAZORPAY_SECRET).update(bodyStr).digest('hex');

  // 1. Send genuine webhook
  const whRes1 = await fetch(`${API}/api/webhooks/razorpay`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-razorpay-signature': signature,
    },
    body: bodyStr,
  });
  assert.equal(whRes1.status, 200);
  const whData1 = await whRes1.json();
  assert.equal(whData1.ok, true);
  assert.equal(whData1.processed, true);

  // 2. Verify Account B is now PRO
  const statusRes = await fetch(`${API}/api/subscription/status`, {
    headers: { Authorization: `Bearer ${tokenB}` },
  });
  const statusData = await statusRes.json();
  assert.equal(statusData.plan.id, 'pro');
  assert.equal(statusData.isPaidSubscriber, true);

  // 3. Repeat webhook test: Send the exact same webhook again -> must be deduplicated
  const whRes2 = await fetch(`${API}/api/webhooks/razorpay`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-razorpay-signature': signature,
    },
    body: bodyStr,
  });
  assert.equal(whRes2.status, 200);
  const whData2 = await whRes2.json();
  assert.equal(whData2.ok, true);
  assert.equal(whData2.duplicate, true, 'Repeat webhook must be deduplicated without error or double-extending');

  // 4. Test payment.failed webhook
  const failedEventId = `test_failed_${Date.now()}`;
  const failedPayload = {
    entity: 'event',
    event: 'payment.failed',
    event_id: failedEventId,
    payload: {
      payment: {
        entity: {
          id: `pay_fail_${Date.now()}`,
          amount: 19900,
          notes: {
            userId: '6ae9eae0964cf8d3052a1adf',
            planId: 'basic',
          },
        },
      },
    },
  };
  const failedBodyStr = JSON.stringify(failedPayload);
  const failedSignature = crypto.createHmac('sha256', RAZORPAY_SECRET).update(failedBodyStr).digest('hex');

  const whFailedRes = await fetch(`${API}/api/webhooks/razorpay`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-razorpay-signature': failedSignature,
    },
    body: failedBodyStr,
  });
  assert.equal(whFailedRes.status, 200);
  const whFailedData = await whFailedRes.json();
  assert.equal(whFailedData.recorded, 'failed', 'Payment failure must be recorded');
});

test('E2E: Subscription Expiry enforces restriction on sending friend requests and initiating calls', async () => {
  const adminToken = await getAdminToken();
  const adminHeaders = { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` };
  // 1. Manually expire Account A's subscription (grant with -1 days)
  await fetch(`${API}/api/admin/subscriptions/grant`, {
    method: 'POST',
    headers: adminHeaders,
    body: JSON.stringify({ userId: '6ae9911b7c9278ebe14bc577', planId: '3months', durationDays: -1, amount: 699 }),
  });

  // Verify status is expired
  const statusRes = await fetch(`${API}/api/subscription/status`, {
    headers: { Authorization: `Bearer ${tokenA}` },
  });
  const statusData = await statusRes.json();
  assert.equal(statusData.status, 'expired');
  assert.equal(statusData.isPaidSubscriber, false);

  // 2. Expired user tries to send friend request -> Expect HTTP 403 subscription_required
  const reqRes = await fetch(`${API}/api/friends/request`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenA}`,
    },
    body: JSON.stringify({
      targetUserId: '6aea2c88d7c95a2b09eb25b5', // akansha
      targetName: 'akansha',
    }),
  });
  assert.equal(reqRes.status, 403);
  const reqData = await reqRes.json();
  assert.equal(reqData.code, 'subscription_required', 'Expired user must be blocked with subscription_required');

  // 3. Expired user tries to initiate call over WebSocket -> Blocked
  const socket = io(API, { auth: { token: tokenA }, transports: ['websocket'] });
  await new Promise((resolve) => socket.on('connect', resolve));
  try {
    const callResult = await new Promise((resolve) => {
      socket.emit('call:invite', { to: '6ae9eae0964cf8d3052a1adf', type: 'audio' }, resolve);
    });
    assert.equal(callResult.code, 'subscription_required', 'Expired subscription cannot initiate call');
  } finally {
    socket.disconnect();
  }
});

test('E2E: Admin Dashboard accurately shows Active, Pending, Failed, and Expired subscription statuses', async () => {
  const adminToken = await getAdminToken();
  const subRes = await fetch(`${API}/api/admin/subscriptions`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(subRes.status, 200);
  const data = await subRes.json();
  assert.ok(Array.isArray(data.subscriptions));

  // Must have required fields: userName, userEmail, plan, provider, purchaseId, amount, startedAt, status
  for (const sub of data.subscriptions) {
    assert.ok(sub.userName !== undefined, 'sub.userName must exist');
    assert.ok(sub.plan !== undefined, 'sub.plan must exist');
    assert.ok(sub.amount !== undefined, 'sub.amount must exist');
    assert.ok(sub.purchaseId !== undefined, 'sub.purchaseId must exist');
    assert.ok(sub.startedAt !== undefined, 'sub.startedAt must exist');
    assert.ok(['active', 'expired', 'failed', 'pending'].includes(sub.status), `sub.status (${sub.status}) must be one of active, expired, failed, pending`);
  }

  // Confirm we have at least one active, expired, or failed
  const statuses = data.subscriptions.map((s) => s.status);
  assert.ok(statuses.includes('expired') || statuses.includes('active'), 'Admin dashboard includes active or expired records');
});

test('E2E: Video Calling Permissions: Basic plan blocked with video_plan_required, Pro plan succeeds', async () => {
  const adminToken = await getAdminToken();
  const adminHeaders = { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` };
  // Grant Basic plan to Account A
  await fetch(`${API}/api/admin/subscriptions/grant`, {
    method: 'POST',
    headers: adminHeaders,
    body: JSON.stringify({ userId: '6ae9911b7c9278ebe14bc577', planId: 'basic', durationDays: 30, amount: 199 }),
  });

  const socketA = io(API, { auth: { token: tokenA }, transports: ['websocket'] });
  const socketB = io(API, { auth: { token: tokenB }, transports: ['websocket'] });

  await Promise.all([
    new Promise((resolve) => socketA.on('connect', resolve)),
    new Promise((resolve) => socketB.on('connect', resolve)),
  ]);

  try {
    // Basic subscriber attempts video call -> Blocked with video_plan_required
    const basicVideoResult = await new Promise((resolve) => {
      socketA.emit('call:invite', { to: '6ae9eae0964cf8d3052a1adf', type: 'video' }, resolve);
    });
    assert.equal(basicVideoResult.code, 'video_plan_required', 'Basic subscriber cannot initiate video call');

    // Upgrade Account A to Pro plan
    await fetch(`${API}/api/admin/subscriptions/grant`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({ userId: '6ae9911b7c9278ebe14bc577', planId: '3months', durationDays: 90, amount: 699 }),
    });

    // Pro subscriber attempts video call -> Succeeds
    const proVideoResult = await new Promise((resolve) => {
      socketA.emit('call:invite', { to: '6ae9eae0964cf8d3052a1adf', type: 'video' }, resolve);
    });
    assert.ok(proVideoResult.callId, 'Pro subscriber video call succeeds with valid callId');

    // Clean up call
    socketA.emit('call:end', { callId: proVideoResult.callId });
  } finally {
    socketA.disconnect();
    socketB.disconnect();
  }
});
