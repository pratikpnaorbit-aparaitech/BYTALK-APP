import crypto from 'node:crypto';

const DEFAULT_STUN_URLS = [
  'stun:stun.l.google.com:19302',
  'stun:stun1.l.google.com:19302',
  'stun:stun2.l.google.com:19302',
  'stun:stun3.l.google.com:19302',
  'stun:stun4.l.google.com:19302',
  'stun:openrelay.metered.ca:80',
];

const PUBLIC_TURN_SERVERS = [
  {
    urls: 'turn:openrelay.metered.ca:80',
    username: 'openrelayproject',
    credential: 'openrelayproject',
  },
  {
    urls: 'turn:openrelay.metered.ca:443',
    username: 'openrelayproject',
    credential: 'openrelayproject',
  },
  {
    urls: 'turn:openrelay.metered.ca:443?transport=tcp',
    username: 'openrelayproject',
    credential: 'openrelayproject',
  },
];

export function createIceServers({ stunUrls, turnUrls, turnSharedSecret, userId, now = Date.now() }) {
  const configuredStunUrls = (stunUrls || '').split(',').map((url) => url.trim()).filter(Boolean);
  const iceServers = (configuredStunUrls.length ? configuredStunUrls : DEFAULT_STUN_URLS)
    .map((urls) => ({ urls }));

  iceServers.push(...PUBLIC_TURN_SERVERS);

  const configuredTurnUrls = (turnUrls || '').split(',').map((url) => url.trim()).filter(Boolean);
  if (configuredTurnUrls.length && turnSharedSecret) {
    const expiresAt = Math.floor(now / 1000) + 15 * 60;
    const username = `${expiresAt}:${userId}`;
    const credential = crypto.createHmac('sha1', turnSharedSecret).update(username).digest('base64');
    iceServers.push({ urls: configuredTurnUrls, username, credential });
  }

  return iceServers;
}
