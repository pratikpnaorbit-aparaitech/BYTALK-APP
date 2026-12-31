import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canUseAudio,
  canUseVideo,
  canStartSubscribedCall,
  canStartAudioMatch,
  entitlementPayload,
  activeSubscription,
  getFreeTrialSecondsRemaining,
  dayKey,
  getConnectedSecondsOnUtcDay,
} from '../src/subscriptions.js';

const today = new Date().toISOString().slice(0, 10);

test('Basic, Plus and Pro subscriptions can use audio calling; Free cannot when trial exhausted', () => {
  const activeBasic = {
    subscriptionPlan: 'basic',
    subscriptionStatus: 'active',
    subscriptionExpiresAt: new Date(Date.now() + 86400000),
    voiceMinutesUsed: 0,
    videoCallsUsed: 0,
  };
  const activePlus = { ...activeBasic, subscriptionPlan: 'plus' };
  const activePro = { ...activeBasic, subscriptionPlan: 'pro' };
  const exhaustedFreeUser = { subscriptionPlan: 'free', subscriptionStatus: 'inactive', freeVoiceDay: today, voiceSecondsUsed: 600 };
  const activeFreeUser = { subscriptionPlan: 'free', subscriptionStatus: 'inactive', freeVoiceDay: today, voiceSecondsUsed: 0 };
  const expiredBasic = { ...activeBasic, subscriptionExpiresAt: new Date(Date.now() - 1), freeVoiceDay: today, voiceSecondsUsed: 600 };

  // Audio calling checks
  assert.equal(canUseAudio(activeBasic), true, 'Basic plan should allow audio calls');
  assert.equal(canUseAudio(activePlus), true, 'Plus plan should allow audio calls');
  assert.equal(canUseAudio(activePro), true, 'Pro plan should allow audio calls');
  assert.equal(canUseAudio(activeFreeUser), true, 'Active free user with remaining daily trial can call');
  assert.equal(canUseAudio(exhaustedFreeUser), false, 'Free user with exhausted trial cannot make audio calls');
  assert.equal(canUseAudio(expiredBasic), false, 'Expired basic plan with exhausted trial cannot make audio calls');

  // Video calling checks (Basic is audio-only, Plus/Pro can use video)
  assert.equal(canUseVideo(activeBasic), false, 'Basic plan is audio-only, cannot use video');
  assert.equal(canUseVideo(activePlus), true, 'Plus plan can use video');
  assert.equal(canUseVideo(activePro), true, 'Pro plan can use video');
  assert.equal(canUseVideo(exhaustedFreeUser), false, 'Free user cannot use video');
});

test('only active Plus and Pro subscriptions can use video', () => {
  const activePlus = {
    subscriptionPlan: 'plus',
    subscriptionStatus: 'active',
    subscriptionExpiresAt: new Date(Date.now() + 86400000),
    videoCallsUsed: 0,
  };
  const activePro = { ...activePlus, subscriptionPlan: 'pro' };
  const expiredPlus = { ...activePlus, subscriptionExpiresAt: new Date(Date.now() - 1) };
  const cancelledPaidThrough = { ...activePlus, subscriptionStatus: 'cancelled' };
  const pendingPlus = { ...activePlus, subscriptionStatus: 'pending' };

  assert.equal(canUseVideo(activePlus), true);
  assert.equal(canUseVideo(activePro), true);
  assert.equal(canUseVideo(cancelledPaidThrough), true);
  assert.equal(canUseVideo(expiredPlus), false);
  assert.equal(canUseVideo(pendingPlus), false);
  assert.equal(canUseVideo({ subscriptionPlan: 'free', subscriptionStatus: 'inactive' }), false);
  assert.equal(entitlementPayload({ subscriptionPlan: 'free' }).plan.id, 'free');
});

test('calls require both participants to have an active subscription', () => {
  const activeSubscriber = {
    subscriptionPlan: 'basic',
    subscriptionStatus: 'active',
    subscriptionExpiresAt: new Date(Date.now() + 86400000),
  };
  const expiredSubscriber = {
    ...activeSubscriber,
    subscriptionExpiresAt: new Date(Date.now() - 1),
  };

  assert.equal(canStartSubscribedCall(activeSubscriber, activeSubscriber), true);
  assert.equal(canStartSubscribedCall(activeSubscriber, { subscriptionPlan: 'free' }), false);
  assert.equal(canStartSubscribedCall({ subscriptionPlan: 'free' }, activeSubscriber), false);
  assert.equal(canStartSubscribedCall(activeSubscriber, expiredSubscriber), false);
});

test('audio matching accepts available free-trial users and excludes exhausted trials', () => {
  const activeFreeUser = {
    subscriptionPlan: 'free',
    subscriptionStatus: 'inactive',
    freeVoiceDay: today,
    voiceSecondsUsed: 0,
  };
  const exhaustedFreeUser = {
    ...activeFreeUser,
    voiceSecondsUsed: 600,
  };
  const activeSubscriber = {
    subscriptionPlan: 'basic',
    subscriptionStatus: 'active',
    subscriptionExpiresAt: new Date(Date.now() + 86400000),
  };

  assert.equal(canStartAudioMatch(activeFreeUser, activeFreeUser), true);
  assert.equal(canStartAudioMatch(activeSubscriber, activeFreeUser), true);
  assert.equal(canStartAudioMatch(activeFreeUser, exhaustedFreeUser), false);
  assert.equal(canStartAudioMatch(exhaustedFreeUser, activeSubscriber), false);
});

test('entitlementPayload accurately reflects admin PRO grant and expiry', () => {
  const expiresAt = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000);
  const adminGrantedUser = {
    subscriptionPlan: 'pro',
    subscriptionStatus: 'active',
    subscriptionExpiresAt: expiresAt,
    subscriptionProvider: 'admin_grant',
    subscriptionDuration: '3 Months',
    usageMonth: '2026-11',
    voiceMinutesUsed: 15,
    videoCallsUsed: 2,
  };

  const payload = entitlementPayload(adminGrantedUser);
  assert.equal(payload.plan.id, 'pro');
  assert.equal(payload.status, 'active');
  assert.equal(payload.provider, 'admin_grant');
  assert.equal(payload.duration, '3 Months');
  assert.equal(canUseAudio(adminGrantedUser), true);
  assert.equal(canUseVideo(adminGrantedUser), true);
});

test('entitlementPayload reverts to free when revoked or expired', () => {
  const revokedUser = {
    subscriptionPlan: 'free',
    subscriptionStatus: 'inactive',
    subscriptionExpiresAt: null,
    freeVoiceDay: today,
    voiceSecondsUsed: 600,
  };

  const payload = entitlementPayload(revokedUser);
  assert.equal(payload.plan.id, 'free');
  assert.equal(payload.status, 'inactive');
  assert.equal(canUseAudio(revokedUser), false);
  assert.equal(canUseVideo(revokedUser), false);
});

test('entitlementPayload recovers a missing duration from entitlement ID or purchase dates', () => {
  const fromEntitlement = entitlementPayload({
    subscriptionPlan: 'pro',
    subscriptionStatus: 'active',
    subscriptionExpiresAt: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
    subscriptionEntitlementId: 'bytalk_pro_3months',
  });
  const fromDates = entitlementPayload({
    subscriptionPlan: 'pro',
    subscriptionStatus: 'active',
    subscriptionStartedAt: new Date('2026-01-01T00:00:00.000Z'),
    subscriptionExpiresAt: new Date('2026-04-01T00:00:00.000Z'),
  });

  assert.equal(fromEntitlement.duration, '3 Months');
  assert.equal(fromDates.duration, '3 Months');
});

test('free voice usage remains exhausted until the next UTC day', () => {
  const reachedAt = new Date('2026-11-25T10:00:00.000Z');
  const user = {
    subscriptionPlan: 'free',
    subscriptionStatus: 'inactive',
    freeVoiceDay: dayKey(reachedAt),
    freeVoiceLimitReachedAt: reachedAt,
    voiceSecondsUsed: 600,
  };
  const sameDay = new Date('2026-11-25T23:59:59.000Z');

  assert.equal(getFreeTrialSecondsRemaining(user, sameDay), 0);
  assert.equal(user.voiceSecondsUsed, 600);
  assert.equal(entitlementPayload(user, sameDay).freeTrial.resetAt, '2026-11-26T00:00:00.000Z');
});

test('free voice usage resets at UTC midnight after reaching the limit', () => {
  const reachedAt = new Date('2026-11-25T23:00:00.000Z');
  const resetAt = new Date('2026-11-26T00:00:00.000Z');
  const user = {
    subscriptionPlan: 'free',
    subscriptionStatus: 'inactive',
    freeVoiceDay: dayKey(reachedAt),
    freeVoiceLimitReachedAt: reachedAt,
    voiceSecondsUsed: 600,
  };

  assert.equal(getFreeTrialSecondsRemaining(user, resetAt), 600);
  assert.equal(user.voiceSecondsUsed, 0);
  assert.equal(user.freeVoiceLimitReachedAt, null);
});

test('connected call duration is counted only in the UTC day it overlaps', () => {
  assert.equal(
    getConnectedSecondsOnUtcDay('2026-11-25T23:59:50.000Z', '2026-11-26T00:00:15.000Z', '2026-11-25'),
    10
  );
  assert.equal(
    getConnectedSecondsOnUtcDay('2026-11-25T23:59:50.000Z', '2026-11-26T00:00:15.000Z'),
    15
  );
  assert.equal(
    getConnectedSecondsOnUtcDay('2026-11-26T00:00:00.000Z', '2026-11-26T00:00:15.000Z'),
    15
  );
});

test('partially used free voice resets on a new UTC day before the limit is reached', () => {
  const previousDay = new Date('2026-11-24T23:59:59.000Z');
  const newDay = new Date('2026-11-25T00:00:00.000Z');
  const user = {
    subscriptionPlan: 'free',
    subscriptionStatus: 'inactive',
    freeVoiceDay: dayKey(previousDay),
    voiceSecondsUsed: 300,
  };

  assert.equal(getFreeTrialSecondsRemaining(user, newDay), 600);
  assert.equal(user.freeVoiceDay, dayKey(newDay));
});
