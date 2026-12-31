export const SUBSCRIPTION_PLANS = {
  free: {
    id: 'free',
    name: 'Free',
    priceInr: 0,
    billingInterval: 'forever',
    limits: { monthlyVoiceMinutes: 0, monthlyVideoCalls: 0 },
    features: ['Profile and partner discovery', 'Text messaging', 'Public speaking rooms'],
  },
  basic: {
    id: 'basic',
    name: 'BYTALK Basic',
    priceInr: 199,
    billingInterval: 'month',
    limits: { monthlyVoiceMinutes: null, monthlyVideoCalls: 0 },
    features: ['Active 1-on-1 normal voice calling', 'Random partner matching', 'Unlimited AI speaking practice', 'Community discovery'],
  },
  plus: {
    id: 'plus',
    name: 'BYTALK Plus',
    priceInr: 299,
    billingInterval: 'month',
    limits: { monthlyVoiceMinutes: null, monthlyVideoCalls: 10 },
    features: ['Everything in Basic', 'HD Video-call practice', 'Advanced language and country filters', 'Standard premium rooms'],
  },
  pro: {
    id: 'pro',
    name: 'BYTALK Pro',
    priceInr: 399,
    billingInterval: 'month',
    limits: { monthlyVoiceMinutes: null, monthlyVideoCalls: null },
    features: ['Everything in Plus', 'Unlimited HD Video calling', 'Premium speaking rooms', 'Priority discovery', 'Advanced learning statistics'],
  },
};

export const DEFAULT_PRO_PLANS = [
  {
    id: 'basic',
    name: 'Basic Calling',
    duration: '1 Month Basic',
    durationDays: 30,
    price: 199,
    originalPrice: 499,
    savings: 'Save 60%',
    badge: 'Basic Calling',
    badgeColor: '#10B981',
    badgeBg: '#ECFDF5',
    unitText: '/Month',
    order: 1,
    active: true,
    features: [
      'Active 1-on-1 normal voice calling',
      'Instant partner audio calls',
      'Live random speaker matching',
      'Unlimited AI conversations',
    ],
  },
  {
    id: '1month',
    name: '1 Month Pro',
    duration: '1 Month',
    durationDays: 30,
    price: 399,
    originalPrice: 500,
    savings: 'Save 20%',
    badge: 'HD Video + Voice',
    badgeColor: '#6B7280',
    badgeBg: '#F3F4F6',
    unitText: '/Month',
    order: 2,
    active: true,
    features: [
      'Unlimited normal voice calls & HD video calls',
      'Unlimited AI conversations',
      'All topics unlocked',
      'One-time payment',
    ],
  },
  {
    id: '3months',
    name: '3 Months Pro',
    duration: '3 Months',
    durationDays: 90,
    price: 699,
    originalPrice: 1500,
    savings: 'Save 53%',
    badge: 'Most Popular',
    badgeColor: '#EA580C',
    badgeBg: '#FFEDD5',
    unitText: '/3 Months',
    order: 3,
    active: true,
    features: [
      'Unlimited normal voice calls & HD video calls',
      'Unlimited AI conversations',
      'All daily & business topics',
      'One-time payment, no autopay',
      'Priority matching',
    ],
  },
  {
    id: '1year',
    name: '1 Year Pro',
    duration: '1 Year',
    durationDays: 365,
    price: 1399,
    originalPrice: 6000,
    savings: 'Save 77%',
    badge: 'Most Valued',
    badgeColor: '#D97706',
    badgeBg: '#FEF3C7',
    unitText: '/Year',
    order: 4,
    active: true,
    features: [
      'Unlimited normal voice calls & HD video calls',
      'Unlimited AI conversations',
      'All interview preparation topics',
      'No autopay, 1-year full access',
      'Priority matching & zero wait time',
    ],
  },
];

export function getPlan(planId) {
  if (planId === 'basic') return SUBSCRIPTION_PLANS.basic;
  if (planId === 'plus') return SUBSCRIPTION_PLANS.plus;
  if (['pro', '1month', '3months', '1year'].includes(planId)) return SUBSCRIPTION_PLANS.pro;
  return SUBSCRIPTION_PLANS[planId] || SUBSCRIPTION_PLANS.free;
}

export function activeSubscription(user) {
  if (!user) {
    return {
      plan: SUBSCRIPTION_PLANS.free,
      status: 'inactive',
      expiresAt: null,
      renewalStatus: 'not_applicable',
      provider: null,
      providerCustomerId: null,
      providerPurchaseId: null,
      startedAt: null,
      entitlementId: null,
    };
  }
  const planId = user.subscriptionPlan || 'free';
  const expiresAt = user.subscriptionExpiresAt ? new Date(user.subscriptionExpiresAt) : null;
  const providerStatus = user.subscriptionStatus || 'inactive';
  const active = planId !== 'free'
    && ['active', 'cancelled'].includes(providerStatus)
    && (!expiresAt || expiresAt > new Date());
  const remainingDays = active
    ? (expiresAt ? Math.max(1, Math.ceil((expiresAt.getTime() - Date.now()) / (1000 * 60 * 60 * 24))) : 30)
    : 0;

  return {
    plan: active ? getPlan(planId) : SUBSCRIPTION_PLANS.free,
    status: active ? (user.subscriptionStatus || 'active') : planId === 'free' ? 'inactive' : 'expired',
    expiresAt: active ? user.subscriptionExpiresAt || null : null,
    remainingDays,
    renewalStatus: user.subscriptionRenewalStatus || 'not_applicable',
    provider: user.subscriptionProvider || null,
    providerCustomerId: user.subscriptionProviderCustomerId || null,
    providerPurchaseId: user.subscriptionProviderPurchaseId || null,
    startedAt: user.subscriptionStartedAt || null,
    entitlementId: user.subscriptionEntitlementId || null,
  };
}

export function monthKey(date = new Date()) {
  const value = new Date(date);
  return `${value.getUTCFullYear()}-${String(value.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function resetUsageIfNeeded(user) {
  if (!user) return;
  const currentMonth = monthKey();
  if (user.usageMonth !== currentMonth) {
    user.usageMonth = currentMonth;
    user.voiceMinutesUsed = 0;
    user.videoCallsUsed = 0;
  }
}

export function dayKey(date = new Date()) {
  const value = new Date(date);
  return `${value.getUTCFullYear()}-${String(value.getUTCMonth() + 1).padStart(2, '0')}-${String(value.getUTCDate()).padStart(2, '0')}`;
}

export const FREE_TRIAL_VOICE_SECONDS = 600;
export const FREE_TRIAL_VOICE_MINUTES = 10;

export function resetDailyFreeVoiceIfNeeded(user, now = new Date()) {
  if (!user) return;

  const currentDay = dayKey(now);
  if (user.freeVoiceDay !== currentDay) {
    user.freeVoiceLimitReachedAt = null;
    user.voiceSecondsUsed = 0;
    user.freeVoiceDay = currentDay;
  } else if (Number(user.voiceSecondsUsed || 0) >= FREE_TRIAL_VOICE_SECONDS && !user.freeVoiceLimitReachedAt) {
    user.freeVoiceLimitReachedAt = new Date(now);
  }
}

export function getConnectedSecondsOnUtcDay(connectedAt, endedAt, day = dayKey(new Date(endedAt))) {
  const start = new Date(connectedAt).getTime();
  const end = new Date(endedAt).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return 0;

  const dayStart = new Date(`${day}T00:00:00.000Z`).getTime();
  if (!Number.isFinite(dayStart)) return 0;
  const dayEnd = dayStart + 24 * 60 * 60 * 1000;
  return Math.max(0, Math.floor((Math.min(end, dayEnd) - Math.max(start, dayStart)) / 1000));
}

export function nextUtcDayStart(now = new Date()) {
  const value = new Date(now);
  return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate() + 1));
}

export function isPaidSubscriber(user) {
  if (!user) return false;
  const subscription = activeSubscription(user);
  return subscription.plan.id !== 'free';
}

export function canStartSubscribedCall(caller, recipient) {
  return isPaidSubscriber(caller) && isPaidSubscriber(recipient);
}

export function canStartAudioMatch(caller, recipient) {
  return canUseAudio(caller) && canUseAudio(recipient);
}

export function getFreeTrialSecondsRemaining(user, now = new Date()) {
  if (!user) return 0;
  if (isPaidSubscriber(user)) return Infinity;
  resetDailyFreeVoiceIfNeeded(user, now);
  const usedSeconds = user.voiceSecondsUsed ?? ((user.voiceMinutesUsed || 0) * 60);
  return Math.max(0, FREE_TRIAL_VOICE_SECONDS - usedSeconds);
}

/**
 * Normal voice/audio calling:
 * - Paid subscribers have unlimited/plan-based calling.
 * - Free users get 10 minutes per UTC calendar day.
 */
export function canUseAudio(user, now = new Date()) {
  if (!user) return false;
  const subscription = activeSubscription(user);
  if (subscription.plan.id !== 'free') {
    resetUsageIfNeeded(user);
    const limit = subscription.plan.limits?.monthlyVoiceMinutes;
    return limit === null || (user.voiceMinutesUsed || 0) < limit;
  }
  const remainingSeconds = getFreeTrialSecondsRemaining(user, now);
  return remainingSeconds > 0;
}

/**
 * Video calling requires an active Plus or Pro subscription (Basic is audio-only).
 */
export function canUseVideo(user) {
  if (!user) return false;
  const subscription = activeSubscription(user);
  if (['free', 'basic'].includes(subscription.plan.id)) return false;
  resetUsageIfNeeded(user);
  const limit = subscription.plan.limits?.monthlyVideoCalls;
  return limit === null || (user.videoCallsUsed || 0) < limit;
}

export function entitlementPayload(user, now = new Date()) {
  const subscription = activeSubscription(user);
  resetUsageIfNeeded(user);
  resetDailyFreeVoiceIfNeeded(user, now);
  const isPaid = subscription.plan.id !== 'free';
  const freeSecondsRemaining = getFreeTrialSecondsRemaining(user, now);
  let duration = user?.subscriptionDuration || null;
  if (!duration && user?.subscriptionEntitlementId) {
    const entitlementId = String(user.subscriptionEntitlementId).toLowerCase();
    if (entitlementId.includes('1year')) duration = '1 Year';
    else if (entitlementId.includes('3months')) duration = '3 Months';
    else if (entitlementId.includes('1month')) duration = '1 Month';
  }
  if (!duration && user?.subscriptionStartedAt && user?.subscriptionExpiresAt) {
    const start = new Date(user.subscriptionStartedAt).getTime();
    const end = new Date(user.subscriptionExpiresAt).getTime();
    const days = Math.round((end - start) / (24 * 60 * 60 * 1000));
    if (days >= 350) duration = '1 Year';
    else if (days >= 80) duration = '3 Months';
    else if (days >= 25) duration = '1 Month';
  }
  return {
    ...subscription,
    duration,
    isPaidSubscriber: isPaid,
    freeTrial: {
      totalSeconds: FREE_TRIAL_VOICE_SECONDS,
      remainingSeconds: isPaid ? null : freeSecondsRemaining,
      remainingMinutes: isPaid ? null : Math.ceil(freeSecondsRemaining / 60),
      isExpired: !isPaid && freeSecondsRemaining <= 0,
      resetAt: !isPaid ? nextUtcDayStart(now).toISOString() : null,
    },
    usage: {
      month: user?.usageMonth || monthKey(),
      voiceMinutesUsed: user?.voiceMinutesUsed || 0,
      videoCallsUsed: user?.videoCallsUsed || 0,
    },
  };
}
