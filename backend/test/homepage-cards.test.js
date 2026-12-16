import { test } from 'node:test';
import assert from 'node:assert';

const BASE_URL = 'http://localhost:4000';

test('Homepage Cards: GET /api/homepage-cards returns seeded published cards', async () => {
  const res = await fetch(`${BASE_URL}/api/homepage-cards`);
  assert.strictEqual(res.status, 200);
  const data = await res.json();
  assert.ok(data.ok, 'Expected ok: true');
  assert.ok(Array.isArray(data.cards), 'Expected cards array');
  assert.ok(data.cards.length >= 10, 'Expected at least 10 seeded cards');

  // Verify cards are sorted by order ascending
  for (let i = 1; i < data.cards.length; i++) {
    assert.ok(
      (data.cards[i].order || 0) >= (data.cards[i - 1].order || 0),
      `Expected order to be sorted: ${data.cards[i].order} >= ${data.cards[i - 1].order}`
    );
  }

  // Verify properties of seeded cards
  const talkCard = data.cards.find((c) => c.id === 'talk_anything');
  assert.ok(talkCard, 'Expected talk_anything card');
  assert.strictEqual(talkCard.title, 'Talk about anything');
  assert.strictEqual(talkCard.level, 'Easy');
  assert.strictEqual(talkCard.bars, 1);
  assert.strictEqual(talkCard.isPremium, false);

  const interviewCard = data.cards.find((c) => c.id === 'self_introduction');
  assert.ok(interviewCard, 'Expected self_introduction card');
  assert.strictEqual(interviewCard.category, 'Interview');
  assert.strictEqual(interviewCard.isPremium, true);
});

test('Homepage Cards: Admin CRUD, Reordering, Visibility and Audit Logging', async () => {
  const uniqueId = 'test_card_' + Date.now();
  const adminLogin = await fetch(`${BASE_URL}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: process.env.ADMIN_USERNAME || 'aparaitech',
      password: process.env.ADMIN_PASSWORD || '12345678',
    }),
  }).then((r) => r.json());
  assert.ok(adminLogin.token, 'Expected admin login token');
  const adminHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${adminLogin.token}`,
  };

  // 1. Validation check: Missing title should fail
  const failRes = await fetch(`${BASE_URL}/api/admin/homepage-cards`, {
    method: 'POST',
    headers: adminHeaders,
    body: JSON.stringify({ id: uniqueId }),
  });
  assert.strictEqual(failRes.status, 400, 'Expected 400 for missing title');

  // 2. Create new homepage card
  const createRes = await fetch(`${BASE_URL}/api/admin/homepage-cards`, {
    method: 'POST',
    headers: adminHeaders,
    body: JSON.stringify({
      id: uniqueId,
      title: 'Food & Cooking Adventures',
      subtitle: 'Discuss favorite recipes, restaurants and international cuisines',
      level: 'Medium',
      bars: 2,
      category: 'General',
      icon: 'restaurant',
      graphic: 'food_cooking',
      color: '#F59E0B',
      bgColor: '#FEF3C7',
      starterPrompt: 'What is your favorite dish to cook or eat?',
      isPremium: true,
      order: 99,
      published: true,
    }),
  });
  assert.strictEqual(createRes.status, 201);
  const createdData = await createRes.json();
  assert.ok(createdData.ok);
  assert.strictEqual(createdData.card.title, 'Food & Cooking Adventures');
  assert.strictEqual(createdData.card.isPremium, true);

  // 3. Verify it appears in public list
  const publicRes = await fetch(`${BASE_URL}/api/homepage-cards`);
  const publicData = await publicRes.json();
  const foundInPublic = publicData.cards.find((c) => c.id === uniqueId);
  assert.ok(foundInPublic, 'New card should appear in public endpoint');

  // 4. Update the card
  const updateRes = await fetch(`${BASE_URL}/api/admin/homepage-cards/${uniqueId}`, {
    method: 'PUT',
    headers: adminHeaders,
    body: JSON.stringify({
      title: 'Global Food & Cooking Culture',
      bars: 3,
      level: 'Hard',
    }),
  });
  assert.strictEqual(updateRes.status, 200);
  const updatedData = await updateRes.json();
  assert.strictEqual(updatedData.card.title, 'Global Food & Cooking Culture');
  assert.strictEqual(updatedData.card.bars, 3);
  assert.strictEqual(updatedData.card.level, 'Hard');

  // 5. Toggle visibility to Hidden
  const hideRes = await fetch(`${BASE_URL}/api/admin/homepage-cards/${uniqueId}/publish`, {
    method: 'PATCH',
    headers: adminHeaders,
    body: JSON.stringify({ published: false }),
  });
  assert.strictEqual(hideRes.status, 200);
  const hideData = await hideRes.json();
  assert.strictEqual(hideData.published, false);

  // Verify hidden card is NOT in public endpoint
  const publicAfterHide = await fetch(`${BASE_URL}/api/homepage-cards`).then((r) => r.json());
  const hiddenInPublic = publicAfterHide.cards.find((c) => c.id === uniqueId);
  assert.strictEqual(hiddenInPublic, undefined, 'Hidden card must not be returned to learners');

  // But still visible to Admin
  const adminCards = await fetch(`${BASE_URL}/api/admin/homepage-cards`, {
    headers: { Authorization: `Bearer ${adminLogin.token}` },
  }).then((r) => r.json());
  const hiddenInAdmin = adminCards.cards.find((c) => c.id === uniqueId);
  assert.ok(hiddenInAdmin, 'Hidden card must remain visible to admin');
  assert.strictEqual(hiddenInAdmin.published, false);

  // 6. Re-publish the card
  const publishRes = await fetch(`${BASE_URL}/api/admin/homepage-cards/${uniqueId}/publish`, {
    method: 'PATCH',
    headers: adminHeaders,
  });
  const publishData = await publishRes.json();
  assert.strictEqual(publishData.published, true);

  // 6b. Toggle Lock / Unlock (Require PRO access)
  const lockRes = await fetch(`${BASE_URL}/api/admin/homepage-cards/${uniqueId}/lock`, {
    method: 'PATCH',
    headers: adminHeaders,
    body: JSON.stringify({ isLocked: true }),
  });
  assert.strictEqual(lockRes.status, 200);
  const lockData = await lockRes.json();
  assert.strictEqual(lockData.isLocked, true);

  // Verify access endpoint requires PRO for locked card
  const accessRes = await fetch(`${BASE_URL}/api/homepage-cards/${uniqueId}/access`);
  assert.strictEqual(accessRes.status, 403, 'Unauthenticated / unsubscribed user must be blocked from locked card');

  // Unlock the card
  const unlockRes = await fetch(`${BASE_URL}/api/admin/homepage-cards/${uniqueId}/lock`, {
    method: 'PATCH',
    headers: adminHeaders,
    body: JSON.stringify({ isLocked: false }),
  });
  assert.strictEqual(unlockRes.status, 200);
  const unlockData = await unlockRes.json();
  assert.strictEqual(unlockData.isLocked, false);

  // Verify access endpoint allows unlocked card
  const accessUnlockedRes = await fetch(`${BASE_URL}/api/homepage-cards/${uniqueId}/access`);
  assert.strictEqual(accessUnlockedRes.status, 200, 'Unlocked card must open for all learners');

  // 7. Reorder card
  const reorderRes = await fetch(`${BASE_URL}/api/admin/homepage-cards/reorder`, {
    method: 'POST',
    headers: adminHeaders,
    body: JSON.stringify({ id: uniqueId, direction: 'up' }),
  });
  assert.strictEqual(reorderRes.status, 200);

  // 8. Delete the card
  const deleteRes = await fetch(`${BASE_URL}/api/admin/homepage-cards/${uniqueId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${adminLogin.token}` },
  });
  assert.strictEqual(deleteRes.status, 200);
  const deleteData = await deleteRes.json();
  assert.ok(deleteData.ok);

  // Verify card is deleted
  const adminAfterDelete = await fetch(`${BASE_URL}/api/admin/homepage-cards`, {
    headers: { Authorization: `Bearer ${adminLogin.token}` },
  }).then((r) => r.json());
  const stillExists = adminAfterDelete.cards.find((c) => c.id === uniqueId);
  assert.strictEqual(stillExists, undefined, 'Card should be deleted from DB');

  // Verify audit log has recorded the actions
  const auditRes = await fetch(`${BASE_URL}/api/admin/audit`, {
    headers: { Authorization: `Bearer ${adminLogin.token}` },
  }).then((r) => r.json());
  assert.ok(Array.isArray(auditRes.auditLogs));
  const cardAudits = auditRes.auditLogs.filter((a) => a.target && a.target.includes(uniqueId));
  assert.ok(cardAudits.length >= 2, 'Expected audit logs for card creation/deletion');
});
