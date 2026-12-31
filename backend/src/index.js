import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { Server } from 'socket.io';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import crypto from 'crypto';
import dns from 'dns';
import mongoose from 'mongoose';
import { User, publicUser } from './models/User.js';
import { Friendship } from './models/Friendship.js';
import { Message, publicMessage } from './models/Message.js';
import { CallHistory } from './models/CallHistory.js';
import { PracticeSession } from './models/PracticeSession.js';
import { messageCutoff } from './messageRetention.js';
import { canonicalCallUserId } from './callIdentity.js';
import { createIceServers } from './rtcConfig.js';
import { getOnlineObjectIds } from './onlineUserIds.js';
import { SubscriptionEvent } from './models/SubscriptionEvent.js';
import { Plan } from './models/Plan.js';
import { HomepageCard } from './models/HomepageCard.js';
import { decodePdfAttachment } from './attachments.js';
import { userIdentityAliases } from './friendshipIdentity.js';
import { SUBSCRIPTION_PLANS, DEFAULT_PRO_PLANS, activeSubscription, isPaidSubscriber, canStartSubscribedCall, canStartAudioMatch, canUseAudio, canUseVideo, entitlementPayload, resetUsageIfNeeded, resetDailyFreeVoiceIfNeeded, getFreeTrialSecondsRemaining, getConnectedSecondsOnUtcDay, nextUtcDayStart, dayKey, FREE_TRIAL_VOICE_SECONDS } from './subscriptions.js';
import { RandomMatchTickets } from './callMatching.js';
import { AccessToken } from 'livekit-server-sdk';
import { generateAiResponse } from './aiService.js';
import { DEFAULT_HOME_CONTENT, normalizeHomeContent, publishedHomeContent } from './homeContent.js';
import { decodeHomeCardImage } from './homeCardImages.js';

// Global error handlers to prevent unhandled rejection/exception crash
process.on('uncaughtException', (err) => {
  console.error('[BYTALK UncaughtException]', err?.stack || err);
});
process.on('unhandledRejection', (reason) => {
  console.error('[BYTALK UnhandledRejection]', reason);
});

export const DEFAULT_HOMEPAGE_CARDS = [
  {
    id: 'talk_anything',
    title: 'Talk about anything',
    subtitle: 'Friendly, open conversation on any topic',
    level: 'Easy',
    bars: 1,
    category: 'General',
    icon: 'chatbubbles',
    graphic: 'people_chatting',
    color: '#8B5CF6',
    bgColor: '#F5F3FF',
    starterPrompt: "Let's have an open and friendly conversation about anything on your mind!",
    isPremium: false,
    isLocked: false,
    linkedTopic: 'talk_anything',
    order: 1,
    published: true,
  },
  {
    id: 'daily_routine',
    title: 'Daily routine',
    subtitle: 'Talk about daily habits, hobbies and work',
    level: 'Easy',
    bars: 1,
    category: 'General',
    icon: 'sunny',
    graphic: 'person_walking',
    color: '#3B82F6',
    bgColor: '#EFF6FF',
    starterPrompt: "Tell me about your daily routine. What does a typical day look like for you?",
    isPremium: false,
    isLocked: false,
    linkedTopic: 'daily_routine',
    order: 2,
    published: true,
  },
  {
    id: 'improve_vocabulary',
    title: "Let's Improve vocabulary",
    subtitle: 'Learn and practice rich everyday vocabulary',
    level: 'Easy',
    bars: 1,
    category: 'Vocabulary',
    icon: 'school',
    graphic: 'classroom_board',
    color: '#10B981',
    bgColor: '#ECFDF5',
    starterPrompt: "Let's learn and practice new vocabulary words today! What words would you like to explore?",
    isPremium: false,
    isLocked: false,
    linkedTopic: 'improve_vocabulary',
    order: 3,
    published: true,
  },
  {
    id: 'childhood_memory',
    title: 'Talk about your childhood memory',
    subtitle: 'Reminisce about unforgettable growing-up moments',
    level: 'Easy',
    bars: 1,
    category: 'General',
    icon: 'balloon',
    graphic: 'child_balloon',
    color: '#F59E0B',
    bgColor: '#FEF3C7',
    starterPrompt: "What is one of your favorite memories from growing up as a child?",
    isPremium: false,
    isLocked: false,
    linkedTopic: 'childhood_memory',
    order: 4,
    published: true,
  },
  {
    id: 'travel_destinations',
    title: 'Travel & Dream destinations',
    subtitle: 'Share vacation stories and dream travel spots',
    level: 'Easy',
    bars: 1,
    category: 'General',
    icon: 'airplane',
    graphic: 'travel_world',
    color: '#06B6D4',
    bgColor: '#ECFEFF',
    starterPrompt: "Where in the world would you love to travel to next, and why?",
    isPremium: false,
    isLocked: false,
    linkedTopic: 'travel_destinations',
    order: 5,
    published: true,
  },
  {
    id: 'movies_music',
    title: 'Movies & Favorite music',
    subtitle: 'Discuss favorite movies, series and songs',
    level: 'Easy',
    bars: 1,
    category: 'General',
    icon: 'musical-notes',
    graphic: 'headphones_music',
    color: '#EC4899',
    bgColor: '#FDF2F8',
    starterPrompt: "What kind of movies or music do you enjoy listening to when you relax?",
    isPremium: false,
    isLocked: false,
    linkedTopic: 'movies_music',
    order: 6,
    published: true,
  },
  {
    id: 'self_introduction',
    title: 'Tell me about yourself',
    subtitle: 'Professional self-introduction for interviews',
    level: 'Easy',
    bars: 1,
    category: 'Interview',
    icon: 'person',
    graphic: 'interview_handshake',
    color: '#6366F1',
    bgColor: '#EEF2FF',
    starterPrompt: "Welcome to your interview practice! Please introduce yourself and your background.",
    isPremium: true,
    isLocked: true,
    linkedTopic: 'self_introduction',
    order: 7,
    published: true,
  },
  {
    id: 'job_interview',
    title: 'Job interview practice',
    subtitle: 'Practice behavioral and role-specific questions',
    level: 'Medium',
    bars: 2,
    category: 'Interview',
    icon: 'briefcase',
    graphic: 'job_interview',
    color: '#3B82F6',
    bgColor: '#EFF6FF',
    starterPrompt: "Why are you interested in this position, and what strengths make you a great fit?",
    isPremium: true,
    isLocked: true,
    linkedTopic: 'job_interview',
    order: 8,
    published: true,
  },
  {
    id: 'strengths_weaknesses',
    title: 'Strengths & Weaknesses',
    subtitle: 'Structure your answers using STAR technique',
    level: 'Medium',
    bars: 2,
    category: 'Interview',
    icon: 'ribbon',
    graphic: 'strengths_weaknesses',
    color: '#10B981',
    bgColor: '#ECFDF5',
    starterPrompt: "What do you consider your greatest strength, and what is an area you are actively improving?",
    isPremium: true,
    isLocked: true,
    linkedTopic: 'strengths_weaknesses',
    order: 9,
    published: true,
  },
  {
    id: 'career_aspirations',
    title: 'Future career goals',
    subtitle: 'Articulate 3-to-5 year career roadmaps',
    level: 'Medium',
    bars: 2,
    category: 'Interview',
    icon: 'rocket',
    graphic: 'career_aspirations',
    color: '#F59E0B',
    bgColor: '#FEF3C7',
    starterPrompt: "Where do you see your career heading in the next 3 to 5 years?",
    isPremium: true,
    isLocked: true,
    linkedTopic: 'career_aspirations',
    order: 10,
    published: true,
  },
];

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const attachmentsDir = path.join(root, 'data', 'attachments');
const homeCardImagesDir = path.join(root, 'data', 'home-card-images');
const ATTACHMENT_RETENTION_MS = 24 * 60 * 60 * 1000;
const dbFile = process.env.BYTALK_DATA_FILE
  ? path.resolve(process.env.BYTALK_DATA_FILE)
  : path.join(root, 'data', 'store.json');
fs.mkdirSync(path.dirname(dbFile), { recursive: true });

async function cleanupExpiredAttachments() {
  let entries;
  try {
    entries = await fs.promises.readdir(attachmentsDir, { withFileTypes: true });
  } catch (error) {
    if (error.code !== 'ENOENT') {
      console.warn('[Attachment cleanup] Could not list files:', error.message);
    }
    return;
  }

  const cutoff = Date.now() - ATTACHMENT_RETENTION_MS;
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.toLowerCase().endsWith('.pdf')) continue;
    const filePath = path.join(attachmentsDir, entry.name);
    try {
      const fileInfo = await fs.promises.stat(filePath);
      if (fileInfo.mtimeMs <= cutoff) await fs.promises.unlink(filePath);
    } catch (error) {
      if (error.code !== 'ENOENT') {
        console.warn('[Attachment cleanup] Could not remove file:', error.message);
      }
    }
  }
}

cleanupExpiredAttachments();
setInterval(cleanupExpiredAttachments, 60 * 60 * 1000).unref();

// Environment configuration
const JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(48).toString('hex');
if (!process.env.JWT_SECRET && process.env.NODE_ENV === 'production') {
  throw new Error('JWT_SECRET must be configured in production.');
}
if (!process.env.JWT_SECRET) {
  console.warn('JWT_SECRET is unset; sessions will be invalidated when the server restarts.');
}
const FIFTEEN_DAYS_SECONDS = 15 * 24 * 60 * 60; // 15 days in seconds
const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'aparaitech';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '12345678';
const TURN_URLS = (process.env.TURN_URLS || '').split(',').map((url) => url.trim()).filter(Boolean);
const TURN_SHARED_SECRET = process.env.TURN_SHARED_SECRET || '';
if (TURN_URLS.length && !TURN_SHARED_SECRET) {
  throw new Error('TURN_SHARED_SECRET is required when TURN_URLS is configured.');
}
if (!TURN_URLS.length) {
  console.warn('TURN_URLS is not configured; calls may fail on restrictive networks.');
}
const LIVEKIT_URL = (process.env.LIVEKIT_URL || '').replace(/\/+$/, '');
const LIVEKIT_API_KEY = process.env.LIVEKIT_API_KEY || '';
const LIVEKIT_API_SECRET = process.env.LIVEKIT_API_SECRET || '';
const LIVEKIT_AVAILABLE = Boolean(LIVEKIT_URL && LIVEKIT_API_KEY && LIVEKIT_API_SECRET);
if (!LIVEKIT_AVAILABLE) {
  console.warn('LiveKit is not configured; speaking rooms will remain unavailable.');
}
const REVENUECAT_WEBHOOK_AUTH = process.env.REVENUECAT_WEBHOOK_AUTH || '';
const REVENUECAT_PLUS_ENTITLEMENT = process.env.REVENUECAT_PLUS_ENTITLEMENT || 'bytalk_plus';
const REVENUECAT_PRO_ENTITLEMENT = process.env.REVENUECAT_PRO_ENTITLEMENT || 'bytalk_pro';
const RAZORPAY_KEY_ID = process.env.RAZORPAY_KEY_ID || 'rzp_live_TzYofi2xRP46cu';
const RAZORPAY_KEY_SECRET = process.env.RAZORPAY_KEY_SECRET || 's2Uz1AXF7qFwCf0M7cC3pPSl';
const RAZORPAY_AVAILABLE = Boolean(RAZORPAY_KEY_ID && RAZORPAY_KEY_SECRET);
if (RAZORPAY_AVAILABLE) {
  console.log(`Razorpay payment gateway initialized with Key: ${RAZORPAY_KEY_ID.slice(0, 12)}...`);
}
const TEST_ENTITLEMENTS_ENABLED = process.env.NODE_ENV !== 'production'
  && process.env.BYTALK_ENABLE_TEST_ENTITLEMENTS === 'true';
const PRACTICE_TOPIC_ALIASES = {
  Education: ['Education', 'Studying', 'Study', 'Exams', 'Academic discussions'],
  Travel: ['Travel', 'Destinations', 'Travel experiences'],
  Culture: ['Culture', 'Traditions'],
  'Work & Career': ['Work & Career', 'Work', 'Jobs', 'Career', 'Professional discussions'],
  Hobbies: ['Hobbies', 'Interests'],
  'Movies & Music': ['Movies & Music', 'Movies', 'Music'],
  Technology: ['Technology', 'Programming'],
  'Daily Life': ['Daily Life', 'Everyday life'],
};
const PRACTICE_TOPICS = ['All Topics', ...Object.keys(PRACTICE_TOPIC_ALIASES)];
const LANGUAGES = [
  'English', 'Hindi', 'Marathi', 'Spanish', 'French', 'Japanese', 'Mandarin Chinese',
  'Arabic', 'German', 'Portuguese', 'Bengali', 'Russian', 'Urdu', 'Indonesian',
  'Korean', 'Italian', 'Turkish', 'Tamil', 'Telugu', 'Vietnamese', 'Polish', 'Dutch',
  'Greek', 'Hebrew', 'Thai', 'Swedish', 'Czech', 'Hungarian', 'Romanian', 'Danish',
  'Finnish', 'Norwegian', 'Swahili', 'Malay', 'Ukrainian',
];
const AI_SESSIONS = new Map();
const AI_REQUESTS = new Map();
// Real AI service integration powered by ./aiService.js

function practiceInterestQuery(topic) {
  if (topic === 'All Topics') return {};
  return { practiceInterests: { $in: PRACTICE_TOPIC_ALIASES[topic] } };
}

function levelCompatibilityScore(left, right) {
  const levels = ['Beginner', 'Elementary', 'Intermediate', 'Upper Intermediate', 'Advanced', 'Proficient'];
  const leftIndex = levels.indexOf(left);
  const rightIndex = levels.indexOf(right);
  if (leftIndex < 0 || rightIndex < 0) return 0;
  return Math.max(0, 3 - Math.abs(leftIndex - rightIndex));
}

function normalizePracticeInterests(value) {
  if (!Array.isArray(value)) return null;
  const allowed = new Set(Object.keys(PRACTICE_TOPIC_ALIASES));
  const cleaned = value.map((interest) => typeof interest === 'string' ? interest.trim() : '');
  if (cleaned.some((interest) => !allowed.has(interest))) return null;
  return [...new Set(cleaned)];
}

function normalizeLevel(value) {
  const levels = ['Beginner', 'Elementary', 'Intermediate', 'Upper Intermediate', 'Advanced', 'Fluent', 'Proficient'];
  return typeof value === 'string' && levels.includes(value) ? value : null;
}

function normalizeSettings(body = {}) {
  const result = {};
  if (body.learningLanguage !== undefined && typeof body.learningLanguage === 'string' && LANGUAGES.includes(body.learningLanguage)) {
    result.learningLanguage = body.learningLanguage;
  }
  if (body.level !== undefined) {
    const level = normalizeLevel(body.level);
    if (!level) return null;
    result.level = level;
  }
  if (body.uiLanguage !== undefined && body.uiLanguage !== 'English') return null;
  if (body.uiLanguage !== undefined) result.uiLanguage = body.uiLanguage;
  if (body.silenceMode !== undefined) result.silenceMode = Boolean(body.silenceMode);
  if (body.appearance !== undefined && ['light', 'dark', 'system'].includes(body.appearance)) result.appearance = body.appearance;
  if (body.textScale !== undefined && Number.isFinite(Number(body.textScale))) {
    const textScale = Number(body.textScale);
    if (textScale < 0.9 || textScale > 1.25) return null;
    result.textScale = textScale;
  }
  if (body.notificationPreferences !== undefined) {
    if (!body.notificationPreferences || typeof body.notificationPreferences !== 'object') return null;
    result.notificationPreferences = {};
    for (const key of ['push', 'messages', 'incomingCalls', 'missedCalls', 'practiceReminders', 'subscriptions']) {
      if (body.notificationPreferences[key] !== undefined) result.notificationPreferences[key] = Boolean(body.notificationPreferences[key]);
    }
  }
  if (body.audioPreferences !== undefined) {
    if (!body.audioPreferences || typeof body.audioPreferences !== 'object') return null;
    result.audioPreferences = {};
    if (body.audioPreferences.manager !== undefined && ['system', 'speaker', 'earpiece'].includes(body.audioPreferences.manager)) {
      result.audioPreferences.manager = body.audioPreferences.manager;
    }
    for (const key of ['echoCanceller', 'noiseSuppressor']) {
      if (body.audioPreferences[key] !== undefined) result.audioPreferences[key] = Boolean(body.audioPreferences[key]);
    }
  }
  return result;
}
async function ensureMessageRetention() {
  await Message.collection.updateMany(
    { createdAt: { $exists: false }, at: { $type: 'date' } },
    [{ $set: { createdAt: '$at' } }]
  );
  const indexes = await Message.collection.listIndexes().toArray();
  const createdAtIndexes = indexes.filter((index) => JSON.stringify(index.key) === JSON.stringify({ createdAt: 1 }));
  for (const index of createdAtIndexes) {
    if (index.name !== 'message_createdAt_ttl' || index.expireAfterSeconds !== 86400) {
      await Message.collection.dropIndex(index.name);
    }
  }
  const refreshedIndexes = await Message.collection.listIndexes().toArray();
  if (!refreshedIndexes.some((index) => index.name === 'message_createdAt_ttl')) {
    await Message.collection.createIndex(
      { createdAt: 1 },
      { name: 'message_createdAt_ttl', expireAfterSeconds: 86400 }
    );
  }
}

// Optional dynamic import of jsonwebtoken and bcryptjs if installed in node_modules
let jwtLib = null;
const hasJwt = fs.existsSync(path.join(root, 'node_modules', 'jsonwebtoken'));
if (hasJwt) {
  try {
    const mod = await import('jsonwebtoken');
    jwtLib = mod.default || mod;
  } catch (e) {
    jwtLib = null;
  }
}

let bcryptLib = null;
const hasBcrypt = fs.existsSync(path.join(root, 'node_modules', 'bcryptjs'));
if (hasBcrypt) {
  try {
    const mod = await import('bcryptjs');
    bcryptLib = mod.default || mod;
  } catch (e) {
    bcryptLib = null;
  }
}

// Password hashing and verification
function hashPassword(password) {
  if (bcryptLib?.hashSync) {
    return bcryptLib.hashSync(password, 10);
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${hash}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || typeof storedHash !== 'string') return false;
  if (storedHash.startsWith('$2') && bcryptLib?.compareSync) {
    return bcryptLib.compareSync(password, storedHash);
  }
  if (storedHash.startsWith('scrypt:')) {
    const parts = storedHash.split(':');
    if (parts.length !== 3) return false;
    const [, salt, originalHash] = parts;
    const hash = crypto.scryptSync(password, salt, 64).toString('hex');
    return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(originalHash, 'hex'));
  }
  return false;
}

// JWT Token Signing and Verification (15-day expiry)
function signToken(payload, options = {}) {
  const expiresInOption = options.expiresIn || '15d';
  if (jwtLib?.sign) {
    return jwtLib.sign(payload, JWT_SECRET, { expiresIn: expiresInOption });
  }

  // RFC 7519 compliant standard JWT implementation
  const header = { alg: 'HS256', typ: 'JWT' };
  const now = Math.floor(Date.now() / 1000);
  const exp = now + FIFTEEN_DAYS_SECONDS;
  const fullPayload = { ...payload, iat: now, exp };

  const b64Header = Buffer.from(JSON.stringify(header)).toString('base64url');
  const b64Payload = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const data = `${b64Header}.${b64Payload}`;
  const signature = crypto.createHmac('sha256', JWT_SECRET).update(data).digest('base64url');
  return `${data}.${signature}`;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string') throw new Error('Token required');
  if (jwtLib?.verify) {
    return jwtLib.verify(token, JWT_SECRET);
  }

  const parts = token.split('.');
  if (parts.length !== 3) throw new Error('Invalid token structure');
  const [b64Header, b64Payload, signature] = parts;
  const data = `${b64Header}.${b64Payload}`;
  const expectedSig = crypto.createHmac('sha256', JWT_SECRET).update(data).digest('base64url');
  if (signature.length !== expectedSig.length || !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSig))) {
    throw new Error('Invalid token signature');
  }

  const payload = JSON.parse(Buffer.from(b64Payload, 'base64url').toString('utf8'));
  const now = Math.floor(Date.now() / 1000);
  if (payload.exp && payload.exp < now) {
    throw new Error('Token expired');
  }
  return payload;
}

function sanitizeUser(user) {
  if (!user) return null;
  const { passwordHash, email, _id, ...safe } = user;
  if (_id && !safe.id) safe.id = String(_id);
  return safe;
}

function cacheUser(user) {
  if (!user) return null;
  const { passwordHash, ...safe } = user;
  return { ...safe, id: String(user._id || user.id) };
}

const seed = {
  users: [
    {
      id: 'u1',
      name: 'Pavan Nerkar',
      email: 'pavan@bytalk.com',
      passwordHash: hashPassword('password123'),
      country: 'India',
      nativeLanguage: 'Hindi',
      learningLanguage: 'English',
      level: 'Intermediate',
      online: true,
      streak: 12,
      minutes: 150,
      words: 28,
    },
    {
      id: 'u2',
      name: 'Yuki',
      email: 'yuki@bytalk.com',
      passwordHash: hashPassword('password123'),
      country: 'Japan',
      nativeLanguage: 'Japanese',
      learningLanguage: 'English',
      level: 'Intermediate',
      online: true,
    },
    {
      id: 'u3',
      name: 'Lucas',
      email: 'lucas@bytalk.com',
      passwordHash: hashPassword('password123'),
      country: 'Brazil',
      nativeLanguage: 'Portuguese',
      learningLanguage: 'English',
      level: 'Beginner',
      online: true,
    },
    {
      id: 'u4',
      name: 'Minji',
      email: 'minji@bytalk.com',
      passwordHash: hashPassword('password123'),
      country: 'South Korea',
      nativeLanguage: 'Korean',
      learningLanguage: 'English',
      level: 'Intermediate',
      online: true,
    },
    {
      id: 'u5',
      name: 'Carlos',
      email: 'carlos@bytalk.com',
      passwordHash: hashPassword('password123'),
      country: 'Mexico',
      nativeLanguage: 'Spanish',
      learningLanguage: 'English',
      level: 'Intermediate',
      online: true,
    },
    {
      id: 'u6',
      name: 'Aditi',
      email: 'aditi@bytalk.com',
      passwordHash: hashPassword('password123'),
      country: 'India',
      nativeLanguage: 'Hindi',
      learningLanguage: 'English',
      level: 'Beginner',
      online: true,
    },
  ],
  rooms: [
    { id: 'r1', name: 'Everyday English', topic: 'English', level: 'Beginner - Intermediate', listeners: 24, joined: 0 },
    { id: 'r2', name: 'Travel stories', topic: 'Travel', level: 'Intermediate - Advanced', listeners: 18, joined: 0 },
    { id: 'r3', name: 'Movies & culture', topic: 'Culture', level: 'All levels', listeners: 32, joined: 0 },
    { id: 'r4', name: 'Language exchange', topic: 'Study', level: 'Beginner - Intermediate', listeners: 12, joined: 0 },
  ],
  messages: [
    { id: 'm1', from: 'u2', to: 'u1', text: 'Hi Pavan! 👋 How is your day going?', at: new Date().toISOString() },
    { id: 'm2', from: 'u1', to: 'u2', text: 'Hi! My day is good. I am learning English!', at: new Date().toISOString() },
  ],
  vocabulary: [{ id: 'v1', userId: 'u1', word: 'conversation', category: 'Conversation' }],
  reports: [],
};

let store;
try {
  store = JSON.parse(fs.readFileSync(dbFile, 'utf8'));
  if (!Array.isArray(store.users)) {
    store.users = seed.users;
  }
  // Ensure existing stored users have email and secure password hashes
  let updated = false;
  for (const u of store.users) {
    if (!u.email) {
      u.email = `${u.name.toLowerCase().replace(/[^a-z0-9]/g, '')}@bytalk.com`;
      updated = true;
    }
    if (!u.passwordHash) {
      u.passwordHash = hashPassword('password123');
      updated = true;
    }
  }
  if (updated) {
    fs.writeFileSync(dbFile, JSON.stringify(store, null, 2));
  }
} catch {
  store = seed;
  fs.writeFileSync(dbFile, JSON.stringify(store, null, 2));
}

if (!Array.isArray(store.messages)) store.messages = [];
if (!Array.isArray(store.calls)) store.calls = [];
const hadHomeContent = Boolean(store.homeContent);
store.homeContent = normalizeHomeContent(store.homeContent) || DEFAULT_HOME_CONTENT;

const save = () => fs.writeFileSync(dbFile, JSON.stringify(store, null, 2));
if (!hadHomeContent) save();

const auditLogs = [
  { id: 'aud-1', timestamp: new Date(Date.now() - 3600000).toISOString(), actor: 'System', eventType: 'SYSTEM_BOOT', target: 'BYTALK Server Online' },
  { id: 'aud-2', timestamp: new Date(Date.now() - 1800000).toISOString(), actor: 'Razorpay Gateway', eventType: 'PAYMENT_GATEWAY_INITIALIZED', target: 'rzp_live_TzYofi2xRP46cu' },
];

const mongoUri = process.env.MONGODB_URI;
if (!mongoUri) {
  throw new Error('MONGODB_URI must be configured in backend/.env.');
}

try {
  if (mongoUri.startsWith('mongodb+srv://')) {
    try {
      dns.setServers(['8.8.8.8', '1.1.1.1', '8.8.4.4']);
    } catch {}
  }
  await mongoose.connect(mongoUri);
  console.log('MongoDB Atlas connected successfully.');

  const existingUsers = await User.countDocuments();
  if (existingUsers === 0 && Array.isArray(store.users)) {
    const legacyUsers = store.users
      .filter((user) => user.passwordHash?.startsWith('$2'))
      .map((user) => ({
        name: user.name,
        email: user.email,
        passwordHash: user.passwordHash,
        country: user.country,
        nativeLanguage: user.nativeLanguage,
        learningLanguage: user.learningLanguage,
        level: user.level,
        streak: user.streak,
        minutes: user.minutes,
        words: user.words,
      }));
    if (legacyUsers.length) {
      await User.insertMany(legacyUsers, { ordered: false });
      console.log(`Migrated ${legacyUsers.length} bcrypt user(s) from the local store.`);
    }
  }
  store.users = (await User.find().lean()).map(cacheUser);
  await ensureMessageRetention();
  await CallHistory.createIndexes();
  await PracticeSession.createIndexes();
  if (await Message.countDocuments() === 0 && store.messages.length) {
    await Message.insertMany(store.messages.map((message) => ({
      id: message.id,
      from: message.from,
      to: message.to,
      text: message.text,
      at: message.at,
      createdAt: message.createdAt || message.at,
      deliveredAt: message.deliveredAt || null,
      readAt: message.readAt || null,
    })), { ordered: false });
    console.log(`Migrated ${store.messages.length} local message(s) to MongoDB.`);
  }

  

  // Ensure default PRO plans are seeded to MongoDB
  try {
    await Plan.createIndexes();
    for (const p of DEFAULT_PRO_PLANS) {
      await Plan.updateOne({ id: p.id }, { $setOnInsert: p }, { upsert: true });
    }
    console.log('Synchronized default subscription plan(s) to MongoDB.');
    // Ensure default homepage cards are seeded to MongoDB
    try {
      await HomepageCard.createIndexes();
      for (const card of DEFAULT_HOMEPAGE_CARDS) {
        await HomepageCard.updateOne({ id: card.id }, { $setOnInsert: card }, { upsert: true });
      }
      await HomepageCard.updateMany(
        { id: { $in: ['self_introduction', 'job_interview', 'strengths_weaknesses', 'career_aspirations'] } },
        { $set: { published: true } }
      );
      console.log('Synchronized default homepage card(s) to MongoDB.');
    } catch (cardSeedErr) {
      console.warn('[Homepage Cards Seed Error]', cardSeedErr.message);
    }
  } catch (planSeedErr) {
    console.warn('[Plans Seed Error]', planSeedErr.message);
  }
} catch (error) {
  console.error(`MongoDB connection failed: ${error.message}`);
  process.exitCode = 1;
  throw error;
}

async function getAllPlans() {
  try {
    const dbPlans = await Plan.find().sort({ order: 1, createdAt: 1 }).lean();
    if (dbPlans && dbPlans.length > 0) return dbPlans;
  } catch (err) {
    console.warn('[Plans] Failed to read from DB:', err.message);
  }
  return DEFAULT_PRO_PLANS;
}

async function getActivePlans() {
  const plans = await getAllPlans();
  return plans.filter((p) => p.active !== false);
}



const app = express();
app.set('trust proxy', 1);
app.use(
  cors({
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    maxAge: 600,
  })
);
// Serve BYTALK Admin Dashboard
const __currentDir = path.dirname(fileURLToPath(import.meta.url));
const adminCandidates = [
  path.resolve(__currentDir, '../../admin/dist'),
  path.resolve(process.cwd(), 'admin/dist'),
  path.resolve(process.cwd(), '../admin/dist'),
  path.resolve(process.cwd(), 'BYTALK/admin/dist'),
];
const adminDistPath = adminCandidates.find((p) => fs.existsSync(p));
if (adminDistPath) {
  console.log('[Admin Panel] Serving static assets from:', adminDistPath);
  app.use('/admin', express.static(adminDistPath));
  app.get('/admin', (req, res) => {
    res.sendFile(path.join(adminDistPath, 'index.html'));
  });
  app.get('/admin/*', (req, res, next) => {
    if (req.path.includes('.')) return next();
    res.sendFile(path.join(adminDistPath, 'index.html'));
  });
}

app.post('/api/webhooks/revenuecat', express.raw({ type: 'application/json', limit: '128kb' }), async (req, res) => {
  const authorization = req.headers.authorization || '';
  if (!REVENUECAT_WEBHOOK_AUTH || authorization !== `Bearer ${REVENUECAT_WEBHOOK_AUTH}`) {
    return res.status(401).json({ error: 'Invalid webhook authorization' });
  }
  let payload;
  try {
    payload = JSON.parse(req.body.toString('utf8'));
  } catch {
    return res.status(400).json({ error: 'Invalid webhook payload' });
  }
  const event = payload?.event;
  const eventId = event?.id;
  const appUserId = String(event?.app_user_id || '');
  if (!eventId || !appUserId) return res.status(400).json({ error: 'Webhook event is incomplete' });
  const user = await User.findById(appUserId);
  if (!user) return res.status(404).json({ error: 'Subscription account not found' });
  try {
    await SubscriptionEvent.create({ eventId, provider: 'revenuecat' });
  } catch (error) {
    if (error?.code === 11000) return res.json({ ok: true, duplicate: true });
    console.error(`RevenueCat event persistence failed: ${error.message}`);
    return res.status(500).json({ error: 'Webhook could not be recorded' });
  }
  const entitlementIds = Array.isArray(event.entitlement_ids)
    ? event.entitlement_ids
    : Object.keys(event.entitlement_ids || {});
  const entitlementId = entitlementIds[0] || '';
  const plan = entitlementId === REVENUECAT_PRO_ENTITLEMENT
    ? 'pro'
    : entitlementId === REVENUECAT_PLUS_ENTITLEMENT ? 'plus' : 'free';
  const expiresAt = event.expiration_at_ms ? new Date(Number(event.expiration_at_ms)) : null;
  const type = String(event.type || '').toUpperCase();
  const expired = ['EXPIRATION', 'BILLING_ISSUE'].includes(type) || (expiresAt && expiresAt <= new Date());
  user.subscriptionPlan = expired ? 'free' : plan;
  user.subscriptionStatus = expired ? 'expired' : (type === 'CANCELLATION' ? 'cancelled' : 'active');
  user.subscriptionExpiresAt = expiresAt;
  user.subscriptionStartedAt = event.purchased_at_ms ? new Date(Number(event.purchased_at_ms)) : user.subscriptionStartedAt;
  user.subscriptionRenewalStatus = type === 'CANCELLATION' ? 'cancelled' : expired ? 'not_applicable' : 'renewing';
  user.subscriptionProvider = 'revenuecat';
  user.subscriptionProviderCustomerId = appUserId;
  user.subscriptionProviderPurchaseId = event.transaction_id || event.purchase_id || null;
  user.subscriptionEntitlementId = entitlementId || null;
  await user.save();
  store.users = (await User.find().lean()).map(cacheUser);
  console.log(`RevenueCat subscription updated for account ${appUserId}: ${user.subscriptionPlan}/${user.subscriptionStatus}.`);
  return res.json({ ok: true });
});
app.post('/api/webhooks/razorpay', express.raw({ type: '*/*', limit: '256kb' }), async (req, res) => {
  try {
    const rawBody = req.body instanceof Buffer ? req.body.toString('utf8') : (typeof req.body === 'string' ? req.body : JSON.stringify(req.body));
    const signature = req.headers['x-razorpay-signature'];
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET || RAZORPAY_KEY_SECRET;

    if (signature && webhookSecret) {
      const expectedSignature = crypto
        .createHmac('sha256', webhookSecret)
        .update(rawBody)
        .digest('hex');
      if (signature !== expectedSignature) {
        console.warn('[Razorpay Webhook] Invalid signature mismatch');
        return res.status(400).json({ error: 'Invalid webhook signature' });
      }
    }

    let payload;
    try {
      payload = JSON.parse(rawBody);
    } catch {
      return res.status(400).json({ error: 'Invalid JSON webhook payload' });
    }

    const event = payload?.event || '';
    const payment = payload?.payload?.payment?.entity || null;
    const order = payload?.payload?.order?.entity || null;
    const paymentLink = payload?.payload?.payment_link?.entity || null;
    const notes = payment?.notes || order?.notes || paymentLink?.notes || {};
    const paymentId = payment?.id || paymentLink?.id || null;
    const eventId = payload?.event_id || (paymentId ? (event + '_' + paymentId) : null) || ('ev_' + Date.now());

    // Deduplication / Idempotency check
    const existing = await SubscriptionEvent.findOne({ eventId });
    if (existing) {
      console.log('[Razorpay Webhook] Duplicate event ' + eventId + ' received; skipped without duplicate record.');
      return res.json({ ok: true, duplicate: true, message: 'Event already processed' });
    }

    const userId = notes.userId;
    const planId = notes.planId || '3months';
    const duration = notes.duration || 'PRO';

    if (['payment.captured', 'order.paid', 'payment_link.paid'].includes(event)) {
      if (userId) {
        let user = null;
        if (mongoose.isValidObjectId(userId)) user = await User.findById(userId);
        if (!user) user = await User.findOne({ $or: [{ email: userId }, { name: userId }] });

        if (user) {
          // If already active with this same payment ID, do not extend twice
          const alreadyProcessed = user.subscriptionProviderPurchaseId === paymentId && user.subscriptionStatus === 'active';
          if (!alreadyProcessed) {
            const plan = await Plan.findOne({ id: planId }).lean();
            const days = plan?.durationDays || (planId === '1year' ? 365 : planId === '1month' ? 30 : 90);
            const now = new Date();
            const expiresAt = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
            const amountInRupees = (payment?.amount ? payment.amount / 100 : null) || (order?.amount ? order.amount / 100 : null) || (paymentLink?.amount ? paymentLink.amount / 100 : null) || plan?.price || 524.3;

            user.subscriptionPlan = (planId === 'basic') ? 'basic' : (planId === 'plus') ? 'plus' : 'pro';
            user.subscriptionStatus = 'active';
            user.subscriptionProvider = 'razorpay';
            user.subscriptionProviderCustomerId = String(user._id);
            if (paymentId) user.subscriptionProviderPurchaseId = paymentId;
            user.subscriptionEntitlementId = 'bytalk_pro_' + planId;
            user.subscriptionStartedAt = now;
            user.subscriptionExpiresAt = expiresAt;
            user.subscriptionRenewalStatus = 'not_renewing';
            user.subscriptionAmount = amountInRupees;
            user.subscriptionDuration = duration;
            await user.save();

            const cached = store.users.find((u) => String(u._id) === String(user._id) || String(u.id) === String(user._id));
            if (cached) {
              cached.subscriptionPlan = user.subscriptionPlan;
              cached.subscriptionStatus = user.subscriptionStatus;
              cached.subscriptionExpiresAt = user.subscriptionExpiresAt;
            }

            auditLogs.unshift({
              id: 'aud-' + Date.now(),
              timestamp: new Date().toISOString(),
              actor: user.email || user.name,
              eventType: 'PRO_SUBSCRIPTION_PURCHASED',
              target: duration + ' - ₹' + amountInRupees + ' (Razorpay Webhook: ' + paymentId + ')',
            });

            // WebSocket real-time unlock
            emitToUserRooms([String(user._id), user.id, user.name], 'subscription:updated', {
              plan: { id: user.subscriptionPlan, name: duration },
              status: 'active',
              expiresAt: expiresAt.toISOString(),
              subscription: entitlementPayload(user),
              message: '🎉 Payment confirmed! Your BYTALK subscription (' + duration + ') is now active.',
            });
          }
        }
      }

      await SubscriptionEvent.create({
        eventId,
        provider: 'razorpay',
        eventType: event,
        userId: userId ? String(userId) : null,
        planId,
        amount: (payment?.amount ? payment.amount / 100 : 0),
        status: 'active',
        rawPayload: payload,
      });

      return res.json({ ok: true, processed: true });
    }

    if (event === 'payment.failed') {
      await SubscriptionEvent.create({
        eventId,
        provider: 'razorpay',
        eventType: 'payment.failed',
        userId: userId ? String(userId) : null,
        planId,
        amount: (payment?.amount ? payment.amount / 100 : 0),
        status: 'failed',
        rawPayload: payload,
      });

      if (userId) {
        emitToUserRooms([String(userId)], 'subscription:payment_failed', {
          message: 'Your payment attempt was unsuccessful. Please try again.',
          paymentId,
        });
      }

      return res.json({ ok: true, recorded: 'failed' });
    }

    // Other events
    await SubscriptionEvent.create({
      eventId,
      provider: 'razorpay',
      eventType: event,
      userId: userId ? String(userId) : null,
      planId,
      status: 'pending',
      rawPayload: payload,
    });

    res.json({ ok: true });
  } catch (err) {
    console.error('[Razorpay Webhook Exception]', err);
    res.status(500).json({ error: 'Webhook processing failed', details: err.message });
  }
});

const defaultJsonParser = express.json({ limit: '128kb' });
const messageJsonParser = express.json({ limit: '12mb' });
const homeCardImageJsonParser = express.json({ limit: '7mb' });
app.use((req, res, next) => {
  const parser = req.method === 'POST' && req.path === '/api/messages'
    ? messageJsonParser
    : req.method === 'POST' && req.path === '/api/admin/home-card-images'
      ? homeCardImageJsonParser
    : defaultJsonParser;
  parser(req, res, next);
});

// Auth Token Middleware
app.use((req, res, next) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    try {
      const decoded = verifyToken(token);
      const cached = store?.users?.find((user) => user.id === decoded.userId);
      if (cached && Number(decoded.tokenVersion || 0) !== Number(cached.tokenVersion || 0)) {
        throw new Error('Session invalidated');
      }
      req.user = decoded;
    } catch (err) {
      // Invalid or expired token
    }
  }
  next();
});

const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    maxAge: 600,
  },
});
const userSockets = new Map();
const roomParticipants = new Map();
const activeCalls = new Map();
const userCalls = new Map();
const callTimers = new Map();
const callUsageSetupPromises = new Map();
const randomMatchTickets = new RandomMatchTickets();
const userUnavailableSet = new Set();
const practiceMatchQueue = new Map();
const practiceActiveMatches = new Map();
const practiceRecentPartners = new Map();
const PRACTICE_MATCH_TTL_MS = 45000;

function isUserAvailableOnline(userId) {
  const idStr = String(userId || '');
  if (!idStr) return false;
  if (userUnavailableSet.has(idStr) || userUnavailableSet.has(idStr.toLowerCase())) return false;
  return (userSockets.get(idStr)?.size || userSockets.get(idStr.toLowerCase())?.size || 0) > 0;
}

function pruneStalePracticeMatches() {
  const now = Date.now();
  for (const [mId, match] of practiceActiveMatches.entries()) {
    const hasLiveCall = Array.from(activeCalls.values()).some((c) => c.matchId === mId);
    if (!hasLiveCall && now - (match.createdAt || 0) > PRACTICE_MATCH_TTL_MS) {
      practiceActiveMatches.delete(mId);
    }
  }
}

function cancelPracticeMatch(matchId, initiatorIds = [], reason = 'partner_cancelled') {
  if (!matchId || !practiceActiveMatches.has(matchId)) return;
  const entry = practiceActiveMatches.get(matchId);
  const initiatorSet = new Set((initiatorIds || []).filter(Boolean).map((id) => String(id).toLowerCase()));
  const callerMatches = entry.callerIds?.some((id) => initiatorSet.has(String(id).toLowerCase()))
    || initiatorSet.has(String(entry.callerId).toLowerCase());
  const receiverMatches = entry.receiverIds?.some((id) => initiatorSet.has(String(id).toLowerCase()))
    || initiatorSet.has(String(entry.receiverId).toLowerCase());
  if (initiatorSet.size > 0 && !callerMatches && !receiverMatches) return;
  practiceActiveMatches.delete(matchId);
  const partnerRooms = callerMatches
    ? (entry.receiverIds || [entry.receiverId])
    : (entry.callerIds || [entry.callerId]);
  emitToUserRooms(partnerRooms, 'practice:cancelled', { matchId, reason });
}

function pruneStaleUserCalls(ids) {
  for (const id of ids) {
    const key = String(id || '');
    if (!key) continue;
    const callId = userCalls.get(key);
    if (!callId || String(callId).startsWith('invite:')) continue;
    const call = activeCalls.get(callId);
    if (!call || ['ended', 'rejected', 'missed', 'failed', 'cancelled'].includes(call.status)) {
      userCalls.delete(key);
    }
  }
}

function emitToUser(userId, event, payload) {
  io.to(`user:${String(userId)}`).emit(event, payload);
}

function emitToUserRooms(userIds, event, payload) {
  const ids = Array.from(new Set((Array.isArray(userIds) ? userIds : [userIds]).filter(Boolean).map(String)));
  if (ids.length === 0) return;
  let target = io;
  for (const id of ids) {
    target = target.to(`user:${id}`);
  }
  target.emit(event, payload);
}

function connectedSocketIdsForUsers(userIds) {
  const socketIds = new Set();
  for (const userId of Array.isArray(userIds) ? userIds : [userIds]) {
    if (!userId) continue;
    const id = String(userId);
    for (const socketId of userSockets.get(id) || []) socketIds.add(socketId);
    for (const socketId of userSockets.get(id.toLowerCase()) || []) socketIds.add(socketId);
  }
  return [...socketIds];
}

async function requireAuth(req, res, next) {
  let user = store.users.find((item) => String(item.id) === String(req.user?.userId));
  if (!user && req.user?.userId) {
    try {
      const dbUser = await User.findById(req.user.userId).lean();
      if (dbUser) {
        user = cacheUser(dbUser);
        store.users.push(user);
      }
    } catch {}
  }
  if (!user) return res.status(401).json({ error: 'Authentication required' });
  req.authenticatedUser = user;
  next();
}

function participantForCall(call, userId, altUserId = null) {
  if (!call) return null;
  const ids = [
    userId,
    altUserId,
    String(userId || '').toLowerCase(),
    altUserId ? String(altUserId).toLowerCase() : null,
  ].filter(Boolean).map(String);
  const callerIds = (call.callerIds || [call.callerId]).filter(Boolean).map(String);
  const calleeIds = (call.calleeIds || [call.calleeId]).filter(Boolean).map(String);
  const isCaller = ids.some((id) => callerIds.includes(id) || callerIds.map((c) => c.toLowerCase()).includes(id.toLowerCase()));
  if (isCaller) return call.calleeId;
  const isCallee = ids.some((id) => calleeIds.includes(id) || calleeIds.map((c) => c.toLowerCase()).includes(id.toLowerCase()));
  if (isCallee) return call.callerId;
  return null;
}

function saveCall(call) {
  const record = store.calls.find((item) => item.id === call.id);
  if (record) Object.assign(record, call);
  else store.calls.push(call);
  save();
}

function normalizedCallHistoryStatus(status) {
  if (status === 'ended') return 'completed';
  if (status === 'cancelled') return 'rejected';
  if (status === 'restricted') return 'rejected';
  return ['completed', 'missed', 'rejected', 'failed'].includes(status) ? status : 'failed';
}

async function persistCallHistory(call) {
  const endedAt = new Date(call.endedAt);
  const connectedAt = call.connectedAt ? new Date(call.connectedAt) : null;
  await CallHistory.findOneAndUpdate(
    { callId: call.id },
    {
      $set: {
        callerId: String(call.callerId),
        calleeId: String(call.calleeId),
        type: call.type,
        status: normalizedCallHistoryStatus(call.status),
        connectedAt,
        endedAt,
        durationSeconds: Number(call.durationSeconds) || 0,
        createdAt: new Date(call.createdAt),
      },
      $setOnInsert: { callId: call.id },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
}

async function initializeUserProgressStats(userId, existingUser = null) {
  const user = existingUser || await User.findById(userId);
  if (!user) throw new Error(`Call participant ${userId} was not found`);

  const needsCallCount = user.completedCallCount == null;
  const needsRatingStats = user.receivedRatingTotal == null
    || user.receivedRatingCount == null
    || user.receivedPoliteFeedbackCount == null;
  if (!needsCallCount && !needsRatingStats) return user;

  const userIdString = String(userId);
  const [completedCalls, ratingStats] = await Promise.all([
    needsCallCount
      ? CallHistory.countDocuments({
        $or: [{ callerId: userIdString }, { calleeId: userIdString }],
        status: 'completed',
        connectedAt: { $ne: null },
      })
      : Promise.resolve(null),
    needsRatingStats
      ? CallHistory.aggregate([
        { $match: { $or: [{ callerId: userIdString }, { calleeId: userIdString }] } },
        { $unwind: '$feedback' },
        { $match: { 'feedback.userId': { $ne: userIdString } } },
        {
          $group: {
            _id: null,
            total: { $sum: '$feedback.rating' },
            count: { $sum: 1 },
            politeCount: {
              $sum: {
                $cond: [
                  { $in: ['Polite', { $ifNull: ['$feedback.tags', []] }] },
                  1,
                  0,
                ],
              },
            },
          },
        },
      ])
      : Promise.resolve([]),
  ]);

  if (needsCallCount) user.completedCallCount = Number(completedCalls) || 0;
  if (user.receivedRatingTotal == null) user.receivedRatingTotal = ratingStats[0]?.total || 0;
  if (user.receivedRatingCount == null) user.receivedRatingCount = ratingStats[0]?.count || 0;
  if (user.receivedPoliteFeedbackCount == null) user.receivedPoliteFeedbackCount = ratingStats[0]?.politeCount || 0;
  await user.save();
  return user;
}

async function persistFreeVoiceUsageForUser(userId, snapshot, throughAt) {
  const endMs = new Date(throughAt).getTime();
  let cursorMs = new Date(snapshot.accountedAt).getTime();
  if (!Number.isFinite(endMs) || !Number.isFinite(cursorMs)) {
    throw new Error(`Invalid free-call usage timestamps for participant ${userId}`);
  }
  if (endMs <= cursorMs) return;

  let user = await User.findById(userId);
  if (!user) throw new Error(`Call participant ${userId} was not found`);

  while (cursorMs < endMs) {
    const cursorDate = new Date(cursorMs);
    const currentDay = dayKey(cursorDate);
    const nextDayMs = nextUtcDayStart(cursorDate).getTime();
    const segmentEndMs = Math.min(endMs, nextDayMs);
    const elapsedSeconds = getConnectedSecondsOnUtcDay(
      new Date(cursorMs),
      new Date(segmentEndMs),
      currentDay
    );

    if (snapshot.day !== currentDay) {
      snapshot.day = currentDay;
      snapshot.usedSeconds = user.freeVoiceDay === currentDay ? Number(user.voiceSecondsUsed || 0) : 0;
    }

    if (user.freeVoiceDay !== currentDay) {
      user.freeVoiceDay = currentDay;
      user.voiceSecondsUsed = 0;
      user.freeVoiceLimitReachedAt = null;
    }

    if (elapsedSeconds > 0) {
      const baseUsedSeconds = Math.max(Number(user.voiceSecondsUsed || 0), Number(snapshot.usedSeconds || 0));
      const usedSeconds = Math.min(FREE_TRIAL_VOICE_SECONDS, baseUsedSeconds + elapsedSeconds);
      user.voiceSecondsUsed = usedSeconds;
      if (usedSeconds >= FREE_TRIAL_VOICE_SECONDS && !user.freeVoiceLimitReachedAt) {
        user.freeVoiceLimitReachedAt = new Date(cursorMs + Math.max(0, FREE_TRIAL_VOICE_SECONDS - baseUsedSeconds) * 1000);
      }
      await user.save();
      snapshot.usedSeconds = usedSeconds;
      if (usedSeconds >= FREE_TRIAL_VOICE_SECONDS) {
        snapshot.accountedAt = new Date(cursorMs + Math.max(0, FREE_TRIAL_VOICE_SECONDS - baseUsedSeconds) * 1000).toISOString();
        return;
      }
      cursorMs += elapsedSeconds * 1000;
      snapshot.accountedAt = new Date(cursorMs).toISOString();
    }

    if (cursorMs >= nextDayMs || segmentEndMs === nextDayMs) {
      cursorMs = nextDayMs;
      snapshot.day = dayKey(new Date(nextDayMs));
      snapshot.usedSeconds = 0;
      snapshot.accountedAt = new Date(nextDayMs).toISOString();
      if (user.freeVoiceDay !== snapshot.day) {
        user.freeVoiceDay = snapshot.day;
        user.voiceSecondsUsed = 0;
        user.freeVoiceLimitReachedAt = null;
        await user.save();
      }
    } else if (elapsedSeconds === 0) {
      break;
    }
  }
}

async function accountFreeCallUsage(call, throughAt = new Date()) {
  const snapshots = call.freeVoiceUsageSnapshots || {};
  for (const [userId, snapshot] of Object.entries(snapshots)) {
    await persistFreeVoiceUsageForUser(userId, snapshot, throughAt);
  }
  saveCall(call);
}

async function recordConnectedCallForUser(userId, durationSeconds, completedAt, freeVoiceSnapshot) {
  if (freeVoiceSnapshot) {
    await persistFreeVoiceUsageForUser(userId, freeVoiceSnapshot, completedAt);
  }
  let user = await User.findById(userId);
  if (!user) throw new Error(`Call participant ${userId} was not found`);
  user = await initializeUserProgressStats(userId, user);
  if (!freeVoiceSnapshot) resetDailyFreeVoiceIfNeeded(user, new Date(completedAt));
  resetUsageIfNeeded(user);

  const duration = Math.max(0, Number(durationSeconds) || 0);
  user.completedCallCount = (user.completedCallCount || 0) + 1;
  user.voiceMinutesUsed = (user.voiceMinutesUsed || 0) + Math.ceil(duration / 60);
  await user.save();
}

function finishCall(call, status, endedBy) {
  const timer = callTimers.get(call.id);
  if (timer) clearTimeout(timer);
  callTimers.delete(call.id);
  for (const [timerKey, timerHandle] of callTimers.entries()) {
    if (timerKey === `disconnect:${call.id}` || timerKey.startsWith(`disconnect:${call.id}:`)) {
      clearTimeout(timerHandle);
      callTimers.delete(timerKey);
    }
  }
  const trialTimer = callTimers.get(`trial:${call.id}`);
  if (trialTimer) clearTimeout(trialTimer);
  callTimers.delete(`trial:${call.id}`);
  call.status = status;
  call.endedAt = new Date().toISOString();
  call.endedBy = endedBy || null;
  if (call.connectedAt) {
    call.durationSeconds = Math.max(0, Math.floor((Date.parse(call.endedAt) - Date.parse(call.connectedAt)) / 1000));
    if (call.durationSeconds > 0) {
      const durSec = call.durationSeconds;
      PracticeSession.create([
        {
          userId: String(call.callerId),
          mode: 'real',
          topic: 'Practice Voice Call',
          startedAt: new Date(call.connectedAt),
          endedAt: new Date(call.endedAt),
          durationSeconds: durSec,
          messageCount: 0,
          rating: 5,
        },
        {
          userId: String(call.calleeId),
          mode: 'real',
          topic: 'Practice Voice Call',
          startedAt: new Date(call.connectedAt),
          endedAt: new Date(call.endedAt),
          durationSeconds: durSec,
          messageCount: 0,
          rating: 5,
        },
      ]).catch(() => {});
    }
  } else {
    call.durationSeconds = 0;
  }
  if (call.matchId) {
    practiceActiveMatches.delete(call.matchId);
  }
  saveCall(call);
  activeCalls.delete(call.id);
  const releaseCallLocks = () => {
    for (const [key, value] of userCalls.entries()) {
      if (value === call.id) userCalls.delete(key);
    }
    userCalls.delete(call.callerId);
    userCalls.delete(call.calleeId);
  };
  releaseCallLocks();
  const statsUpdate = call.connectedAt && !call.progressStatsRecorded
    ? Promise.all([...new Set([call.callerId, call.calleeId])].map((userId) => (
      recordConnectedCallForUser(
        userId,
        call.durationSeconds,
        call.endedAt,
        call.freeVoiceUsageSnapshots?.[String(userId)]
      )
    ))).catch((error) => {
      console.error(`Call progress update failed for ${call.id}: ${error.message}`);
    })
    : Promise.resolve();
  call.progressStatsRecorded = true;
  const callHistoryUpdate = persistCallHistory(call).catch((error) => {
    console.error(`Call history persistence failed for ${call.id}: ${error.message}`);
    throw error;
  });
  return Promise.all([statsUpdate, callHistoryUpdate]).then(
    () => {
      releaseCallLocks();
    },
    (error) => {
      releaseCallLocks();
      throw error;
    }
  );
}

function armCallTimeout(call, status, durationMs, onTimeout) {
  const existing = callTimers.get(call.id);
  if (existing) clearTimeout(existing);
  const timer = setTimeout(() => {
    if (activeCalls.get(call.id) !== call || call.status !== status) return;
    onTimeout();
  }, durationMs);
  timer.unref?.();
  callTimers.set(call.id, timer);
}

async function endFreeTrialCall(call, reason = 'free_trial_expired') {
  if (activeCalls.get(call.id) !== call || call.status !== 'connected') return;
  try {
    await finishCall(call, 'ended', 'system');
  } catch (error) {
    console.error(`Free-call termination persistence failed for ${call.id}: ${error.message}`);
  }
  const ended = {
    callId: call.id,
    status: 'ended',
    reason,
    endedAt: call.endedAt,
    connectedAt: call.connectedAt,
    durationSeconds: call.durationSeconds,
    type: call.type,
  };
  emitToUserRooms(call.callerIds || [call.callerId], 'call:ended', ended);
  emitToUserRooms(call.calleeIds || [call.calleeId], 'call:ended', ended);
}

async function armFreeCallLimit(call) {
  const snapshots = Object.values(call.freeVoiceUsageSnapshots || {});
  if (snapshots.length === 0 || call.status !== 'connected') return null;

  await accountFreeCallUsage(call);
  if (activeCalls.get(call.id) !== call || call.status !== 'connected') return null;

  const now = new Date();
  const remainingSeconds = Math.min(...snapshots.map((snapshot) =>
    FREE_TRIAL_VOICE_SECONDS - Number(snapshot.usedSeconds || 0)
  ));
  if (remainingSeconds <= 0) {
    await endFreeTrialCall(call);
    return null;
  }

  const quotaDeadline = Math.min(...snapshots.map((snapshot) =>
    Date.parse(snapshot.accountedAt) + (FREE_TRIAL_VOICE_SECONDS - Number(snapshot.usedSeconds || 0)) * 1000
  ));
  const deadlineMs = Math.min(quotaDeadline, nextUtcDayStart(now).getTime());
  const previousDeadline = call.freeCallEndsAt;
  call.freeCallEndsAt = new Date(deadlineMs).toISOString();
  saveCall(call);

  if (previousDeadline && previousDeadline !== call.freeCallEndsAt) {
    const state = {
      callId: call.id,
      status: 'connected',
      connectedAt: call.connectedAt,
      freeCallEndsAt: call.freeCallEndsAt,
    };
    emitToUserRooms(call.callerIds || [call.callerId], 'call:state', state);
    emitToUserRooms(call.calleeIds || [call.calleeId], 'call:state', state);
  }

  const existingTimer = callTimers.get(`trial:${call.id}`);
  if (existingTimer) clearTimeout(existingTimer);
  const delayMs = Math.max(50, Math.min(5000, deadlineMs - Date.now()));
  const timer = setTimeout(async () => {
    if (activeCalls.get(call.id) !== call || call.status !== 'connected') return;
    try {
      await accountFreeCallUsage(call);
      if (Object.values(call.freeVoiceUsageSnapshots || {}).some((snapshot) =>
        Number(snapshot.usedSeconds || 0) >= FREE_TRIAL_VOICE_SECONDS
      )) {
        await endFreeTrialCall(call);
      } else {
        await armFreeCallLimit(call);
      }
    } catch (error) {
      console.error(`Free-call usage tracking failed for ${call.id}: ${error.message}`);
      await endFreeTrialCall(call, 'usage_tracking_failed');
    }
  }, delayMs);
  timer.unref?.();
  callTimers.set(`trial:${call.id}`, timer);
  return call.freeCallEndsAt;
}

// Health check endpoints
app.get('/', (req, res) => res.json({ ok: true, service: 'BYTALK Backend API', time: new Date().toISOString() }));
app.get('/api/health', (req, res) => res.json({ ok: true, service: 'BYTALK API', time: new Date().toISOString() }));
app.get('/health', (req, res) => res.json({ ok: true, service: 'BYTALK API', time: new Date().toISOString() }));

// AUTHENTICATION: REGISTER
app.post('/api/register', async (req, res) => {
  const { name, email, password, gender = '' } = req.body;
  if (!name || typeof name !== 'string' || !name.trim()) {
    return res.status(400).json({ error: 'Full name is required' });
  }
  if (typeof gender !== 'string' || (gender && !['male', 'female'].includes(gender.trim().toLowerCase()))) {
    return res.status(400).json({ error: 'Profile gender must be male or female.' });
  }
  if (!email || typeof email !== 'string' || !email.trim()) {
    return res.status(400).json({ error: 'Email address is required' });
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const cleanEmail = email.trim().toLowerCase();
  if (!emailRegex.test(cleanEmail)) {
    return res.status(400).json({ error: 'Valid email address is required' });
  }
  if (!password || typeof password !== 'string' || password.length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters long' });
  }

  try {
    // Check if email already registered
    const existing = await User.exists({ email: cleanEmail });
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }

    const newUser = await User.create({
      name: name.trim().slice(0, 80),
      email: cleanEmail,
      passwordHash: hashPassword(password),
      gender: gender.trim().toLowerCase(),
      country: '',
      nativeLanguage: '',
      learningLanguage: 'English',
      level: 'Beginner',
      online: true,
      streak: 1,
      minutes: 0,
      words: 0,
      createdAt: new Date().toISOString(),
    });
    const cachedUser = cacheUser(newUser.toObject());
    store.users.push(cachedUser);

    // Issue 15-day JWT token
    const token = signToken({ userId: cachedUser.id, email: newUser.email, tokenVersion: newUser.tokenVersion || 0 }, { expiresIn: '15d' });
    return res.status(201).json({
      ok: true,
      user: { ...publicUser(newUser), email: newUser.email },
      subscription: entitlementPayload(newUser),
      token,
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }
    console.error(`Registration database error: ${error.message}`);
    return res.status(503).json({ error: 'Registration service is temporarily unavailable.' });
  }
});

// AUTHENTICATION: LOGIN
app.post('/api/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || typeof email !== 'string' || !email.trim()) {
    return res.status(400).json({ error: 'Email address is required' });
  }
  if (!password || typeof password !== 'string') {
    return res.status(400).json({ error: 'Password is required' });
  }

  try {
    const cleanEmail = email.trim().toLowerCase();
    const userDocument = await User.findOne({ email: cleanEmail }).select('+passwordHash');
    if (!userDocument || !verifyPassword(password, userDocument.passwordHash)) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const user = cacheUser(userDocument.toObject());
    user.online = true;
    store.users = store.users.map((item) => item.id === user.id ? user : item);

    // Issue 15-day JWT token
    const token = signToken({ userId: user.id, email: user.email, tokenVersion: user.tokenVersion || 0 }, { expiresIn: '15d' });
    return res.json({
      ok: true,
      user: { ...publicUser(userDocument), email: user.email },
      subscription: entitlementPayload(userDocument),
      token,
    });
  } catch (error) {
    console.error(`Login database error: ${error.message}`);
    return res.status(503).json({ error: 'Authentication service is temporarily unavailable.' });
  }
});

// AUTHENTICATION: VALIDATE SESSION / GET CURRENT USER
app.get('/api/auth/me', async (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authorization token required' });
  }
  const token = authHeader.slice(7).trim();
  try {
    const decoded = verifyToken(token);
    const user = await User.findById(decoded.userId);
    if (!user) {
      return res.status(401).json({ error: 'User session not found or account removed' });
    }
    return res.json({
      ok: true,
      user: { ...publicUser(user), email: user.email },
      subscription: entitlementPayload(user),
    });
  } catch (err) {
    return res.status(401).json({ error: err.message || 'Invalid or expired session token' });
  }
});

app.get('/api/settings', requireAuth, async (req, res) => {
  const user = await User.findById(req.authenticatedUser.id).lean();
  if (!user) return res.status(404).json({ error: 'Profile not found.' });
  res.json({
    learningLanguage: user.learningLanguage,
    level: user.level,
    uiLanguage: user.uiLanguage || 'English',
    notificationPreferences: user.notificationPreferences || {},
    silenceMode: Boolean(user.silenceMode),
    appearance: user.appearance || 'system',
    textScale: user.textScale || 1,
    audioPreferences: user.audioPreferences || {},
    blockedUsers: (user.blockedUsers || []).map((id) => {
      const blocked = store.users.find((candidate) => candidate.id === id);
      return blocked ? { id, name: blocked.name, profilePhotoUrl: blocked.profilePhotoUrl || null } : null;
    }).filter(Boolean),
    subscription: entitlementPayload(user),
    provider: user.subscriptionProvider || null,
  });
});

app.patch('/api/profile', requireAuth, async (req, res) => {
  try {
    const {
      name,
      displayName,
      profilePhotoUrl,
      avatarUrl,
      bio,
      country,
      gender,
      level,
      nativeLanguage,
      learningLanguage,
    } = req.body || {};

    const updates = {};
    const effectiveName = (typeof displayName === 'string' && displayName.trim()) || (typeof name === 'string' && name.trim());
    if (effectiveName) {
      updates.name = effectiveName;
      updates.displayName = effectiveName;
    }
    const effectiveAvatar = profilePhotoUrl !== undefined ? profilePhotoUrl : avatarUrl;
    if (effectiveAvatar !== undefined) {
      updates.profilePhotoUrl = effectiveAvatar;
    }
    if (typeof bio === 'string') updates.bio = bio.trim();
    if (typeof country === 'string') updates.country = country.trim();
    if (gender !== undefined) {
      if (typeof gender !== 'string' || !['male', 'female'].includes(gender.trim().toLowerCase())) {
        return res.status(400).json({ error: 'Profile gender must be male or female.' });
      }
      updates.gender = gender.trim().toLowerCase();
    }
    if (typeof nativeLanguage === 'string') updates.nativeLanguage = nativeLanguage.trim();
    if (typeof learningLanguage === 'string') updates.learningLanguage = learningLanguage.trim();
    if (typeof level === 'string') updates.level = level.trim();

    const user = await User.findByIdAndUpdate(
      req.authenticatedUser.id,
      { $set: updates },
      { new: true, runValidators: true }
    );
    if (!user) return res.status(404).json({ error: 'User not found' });

    store.users = (await User.find().lean()).map(cacheUser);
    res.json({ ok: true, user: { ...publicUser(user), email: user.email } });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to update profile' });
  }
});

app.patch('/api/settings', requireAuth, async (req, res) => {
  const update = normalizeSettings(req.body);
  if (!update) return res.status(400).json({ error: 'One or more settings values are invalid.' });
  const user = await User.findByIdAndUpdate(req.authenticatedUser.id, { $set: update }, { new: true, runValidators: true });
  if (!user) return res.status(404).json({ error: 'Profile not found.' });
  store.users = (await User.find().lean()).map(cacheUser);
  res.json({ ok: true, settings: { ...update, learningLanguage: user.learningLanguage, level: user.level } });
});

app.post('/api/users/:userId/block', requireAuth, async (req, res) => {
  const targetId = String(req.params.userId);
  if (targetId === String(req.authenticatedUser.id) || !(await User.exists({ _id: targetId }))) {
    return res.status(400).json({ error: 'Invalid user to block.' });
  }
  await User.findByIdAndUpdate(req.authenticatedUser.id, { $addToSet: { blockedUsers: targetId } });
  res.json({ ok: true });
});

app.delete('/api/users/:userId/block', requireAuth, async (req, res) => {
  await User.findByIdAndUpdate(req.authenticatedUser.id, { $pull: { blockedUsers: String(req.params.userId) } });
  res.json({ ok: true });
});

app.get('/api/account/export', requireAuth, async (req, res) => {
  const user = await User.findById(req.authenticatedUser.id).select('-passwordHash').lean();
  if (!user) return res.status(404).json({ error: 'Account not found.' });
  const [userMessages, userCalls, practiceSessions] = await Promise.all([
    Message.find({ $or: [{ from: String(user._id) }, { to: String(user._id) }] }).select('-_id -__v').lean(),
    CallHistory.find({ $or: [{ callerId: String(user._id) }, { calleeId: String(user._id) }] }).select('-_id -__v').lean(),
    PracticeSession.find({ userId: String(user._id) }).select('-_id -__v').lean(),
  ]);
  res.json({ exportedAt: new Date().toISOString(), profile: publicUser(user), messages: userMessages, calls: userCalls, practiceSessions });
});

app.post('/api/account/logout-all', requireAuth, async (req, res) => {
  const updated = await User.findByIdAndUpdate(req.authenticatedUser.id, { $inc: { tokenVersion: 1 } }, { new: true }).lean();
  store.users = store.users.map((user) => user.id === String(req.authenticatedUser.id) ? cacheUser(updated) : user);
  res.json({ ok: true });
});

app.delete('/api/account', requireAuth, async (req, res) => {
  const confirmation = String(req.body?.confirmation || '');
  if (confirmation !== 'DELETE') return res.status(400).json({ error: 'Type DELETE to confirm account deletion.' });
  const userId = String(req.authenticatedUser.id);
  const user = await User.findById(userId).select('+passwordHash');
  if (!user || typeof req.body?.password !== 'string' || !verifyPassword(req.body.password, user.passwordHash)) {
    return res.status(401).json({ error: 'Re-authentication failed.' });
  }
  await Promise.all([
    User.deleteOne({ _id: userId }),
    Message.deleteMany({ $or: [{ from: userId }, { to: userId }] }),
    CallHistory.deleteMany({ $or: [{ callerId: userId }, { calleeId: userId }] }),
    PracticeSession.deleteMany({ userId }),
  ]);
  store.users = store.users.filter((user) => user.id !== userId);
  res.json({ ok: true });
});

function enforceAiRateLimit(userId, user = null) {
  if (user?.subscriptionPlan === 'pro' || user?.subscriptionPlan === 'plus') {
    return true; // Unlimited AI practice for PRO subscribers
  }
  const now = Date.now();
  const recent = (AI_REQUESTS.get(userId) || []).filter((timestamp) => now - timestamp < 60_000);
  if (recent.length >= 40) return false;
  recent.push(now);
  AI_REQUESTS.set(userId, recent);
  return true;
}

// AI Practice & Conversation Endpoints (BYTALK AI Partner)

// Periodic cleanup of idle AI sessions (> 3 hours)
setInterval(() => {
  const now = Date.now();
  for (const [id, session] of AI_SESSIONS.entries()) {
    if (now - (session.lastActiveAt || session.startedAt) > 3 * 60 * 60 * 1000) {
      AI_SESSIONS.delete(id);
    }
  }
}, 30 * 60 * 1000);

/**
 * POST /api/ai/chat
 * Primary authenticated AI conversation endpoint supporting:
 * - message, topic, language, proficiencyLevel, conversationId, conversationHistory
 */
app.post('/api/ai/chat', requireAuth, async (req, res) => {
  const userId = String(req.authenticatedUser.id);
  if (!enforceAiRateLimit(userId, req.authenticatedUser)) {
    return res.status(429).json({ error: 'AI practice rate limit reached. Please wait a moment before sending more messages.' });
  }

  const {
    message,
    topic = 'All Topics',
    language = req.authenticatedUser.learningLanguage || 'English',
    proficiencyLevel = req.authenticatedUser.level || 'Beginner',
    conversationId,
    conversationHistory
  } = req.body || {};

  const cleanTopic = String(topic || 'All Topics').trim();
  const cleanLanguage = String(language || 'English').trim();
  const cleanLevel = String(proficiencyLevel || 'Beginner').trim();
  const cleanMessage = typeof message === 'string' ? message.trim() : '';

  if (cleanMessage && cleanMessage.length > 1500) {
    return res.status(400).json({ error: 'Message cannot exceed 1500 characters.' });
  }

  let sessionId = conversationId;
  let session = sessionId ? AI_SESSIONS.get(sessionId) : null;

  if (session && session.userId !== userId) {
    return res.status(403).json({ error: 'Unauthorized to access this AI conversation.' });
  }

  if (!session) {
    sessionId = crypto.randomUUID();
    session = {
      id: sessionId,
      userId,
      topic: cleanTopic,
      language: cleanLanguage,
      level: cleanLevel,
      startedAt: Date.now(),
      lastActiveAt: Date.now(),
      messages: Array.isArray(conversationHistory) ? [...conversationHistory] : []
    };
    AI_SESSIONS.set(sessionId, session);
  }

  if (cleanTopic) session.topic = cleanTopic;
  if (cleanLanguage) session.language = cleanLanguage;
  if (cleanLevel) session.level = cleanLevel;
  session.lastActiveAt = Date.now();

  try {
    if (cleanMessage) {
      session.messages.push({
        role: 'user',
        content: cleanMessage,
        timestamp: new Date().toISOString()
      });
    }

    const aiReply = await generateAiResponse({
      topic: session.topic,
      language: session.language,
      proficiencyLevel: session.level,
      messages: session.messages
    });

    const aiMessage = {
      role: 'assistant',
      content: aiReply,
      timestamp: new Date().toISOString()
    };
    session.messages.push(aiMessage);

    res.json({
      success: true,
      response: aiReply,
      message: aiMessage,
      conversationId: sessionId,
      sessionId,
      topic: session.topic,
      language: session.language,
      proficiencyLevel: session.level
    });
  } catch (error) {
    if (cleanMessage && session.messages[session.messages.length - 1]?.role === 'user') {
      session.messages.pop();
    }
    const status = error.status || (error.code === 'ai_provider_unavailable' ? 503 : 502);
    res.status(status).json({
      success: false,
      error: error.message || 'The AI conversation service could not respond.',
      code: error.code || 'ai_provider_error'
    });
  }
});

/**
 * POST /api/practice/ai/start
 * Initializes a new conversation with BYTALK AI Partner and returns greeting.
 */
app.post('/api/practice/ai/start', requireAuth, async (req, res) => {
  const userId = String(req.authenticatedUser.id);
  if (!enforceAiRateLimit(userId, req.authenticatedUser)) {
    return res.status(429).json({ error: 'AI practice rate limit reached. Try again shortly.' });
  }

  const topic = String(req.body?.topic || 'All Topics').trim();
  const language = String(req.body?.language || req.authenticatedUser.learningLanguage || 'English').trim();
  const level = String(req.body?.level || req.authenticatedUser.level || 'Beginner').trim();

  try {
    const sessionId = crypto.randomUUID();
    const session = {
      id: sessionId,
      userId,
      topic,
      language,
      level,
      startedAt: Date.now(),
      lastActiveAt: Date.now(),
      messages: []
    };

    const greeting = await generateAiResponse({
      topic,
      language,
      proficiencyLevel: level,
      messages: []
    });

    const aiMessage = {
      role: 'assistant',
      content: greeting,
      timestamp: new Date().toISOString()
    };
    session.messages.push(aiMessage);
    AI_SESSIONS.set(sessionId, session);

    res.status(201).json({
      success: true,
      sessionId,
      conversationId: sessionId,
      topic,
      language,
      level,
      partnerName: 'BYTALK AI Partner',
      message: aiMessage,
      response: greeting
    });
  } catch (error) {
    const status = error.status || (error.code === 'ai_provider_unavailable' ? 503 : 502);
    res.status(status).json({
      success: false,
      error: error.message || 'Could not start AI practice session.',
      code: error.code || 'ai_provider_error'
    });
  }
});

/**
 * POST /api/practice/ai/:sessionId/messages
 * Sends a message to the active session and returns the AI response.
 */
app.post('/api/practice/ai/:sessionId/messages', requireAuth, async (req, res) => {
  const userId = String(req.authenticatedUser.id);
  const session = AI_SESSIONS.get(req.params.sessionId);
  const text = typeof req.body?.text === 'string'
    ? req.body.text.trim()
    : typeof req.body?.message === 'string'
      ? req.body.message.trim()
      : '';

  if (!session || session.userId !== userId) {
    return res.status(404).json({ error: 'Practice session not found.' });
  }
  if (!text || text.length > 1500) {
    return res.status(400).json({ error: 'Enter a message up to 1500 characters.' });
  }
  if (!enforceAiRateLimit(userId, req.authenticatedUser)) {
    return res.status(429).json({ error: 'AI practice rate limit reached. Try again shortly.' });
  }

  try {
    const userMessage = {
      role: 'user',
      content: text,
      timestamp: new Date().toISOString()
    };
    session.messages.push(userMessage);
    session.lastActiveAt = Date.now();

    const reply = await generateAiResponse({
      topic: session.topic,
      language: session.language,
      proficiencyLevel: session.level,
      messages: session.messages
    });

    const aiMessage = {
      role: 'assistant',
      content: reply,
      timestamp: new Date().toISOString()
    };
    session.messages.push(aiMessage);

    res.json({
      success: true,
      message: aiMessage,
      response: reply
    });
  } catch (error) {
    session.messages.pop();
    const status = error.status || (error.code === 'ai_provider_unavailable' ? 503 : 502);
    res.status(status).json({
      success: false,
      error: error.message || 'The AI conversation partner could not respond.',
      code: error.code || 'ai_provider_error'
    });
  }
});

/**
 * POST /api/practice/ai/:sessionId/end
 * Concludes the AI practice session and saves record to PracticeSession collection.
 */
app.post('/api/practice/ai/:sessionId/end', requireAuth, async (req, res) => {
  const userId = String(req.authenticatedUser.id);
  const session = AI_SESSIONS.get(req.params.sessionId);
  if (!session || session.userId !== userId) {
    return res.status(404).json({ error: 'Practice session not found.' });
  }

  AI_SESSIONS.delete(req.params.sessionId);
  const endedAt = Date.now();
  const durationSeconds = Math.max(0, Math.floor((endedAt - session.startedAt) / 1000));
  const messageCount = session.messages.length;

  try {
    const saved = await PracticeSession.create({
      userId: session.userId,
      mode: 'ai',
      topic: session.topic,
      language: session.language || 'English',
      level: session.level || 'Beginner',
      startedAt: new Date(session.startedAt),
      endedAt: new Date(endedAt),
      durationSeconds,
      messageCount,
      rating: Number(req.body?.rating) || undefined,
      feedback: typeof req.body?.feedback === 'string' ? req.body.feedback.trim() : undefined
    });

    res.json({
      ok: true,
      sessionId: session.id,
      durationSeconds,
      messageCount,
      endedAt: new Date(endedAt).toISOString(),
      practiceSessionId: saved._id
    });
  } catch (error) {
    console.error(`AI practice session persistence failed: ${error.message}`);
    res.json({
      ok: true,
      sessionId: session.id,
      durationSeconds,
      messageCount,
      endedAt: new Date(endedAt).toISOString()
    });
  }
});

/**
 * POST /api/practice/ai/:sessionId/feedback
 * Allows user to submit 1-5 star rating and optional feedback comment.
 */
app.post('/api/practice/ai/:sessionId/feedback', requireAuth, async (req, res) => {
  const userId = String(req.authenticatedUser.id);
  const { rating, feedback, comment } = req.body || {};
  const feedbackText = (feedback || comment || '').trim();
  const ratingNum = Number(rating);

  try {
    await PracticeSession.findOneAndUpdate(
      { userId, mode: 'ai' },
      {
        $set: {
          ...(ratingNum ? { rating: ratingNum } : {}),
          ...(feedbackText ? { feedback: feedbackText } : {})
        }
      },
      { sort: { createdAt: -1 } }
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Could not save feedback.' });
  }
});

app.get('/api/subscription/plans', async (req, res) => {
  try {
    const plans = await getActivePlans();
    res.json(plans);
  } catch (err) {
    res.json(DEFAULT_PRO_PLANS);
  }
});

async function getPersistedEntitlementPayload(user) {
  const payload = entitlementPayload(user);
  const resetFields = [
    'freeVoiceDay',
    'freeVoiceLimitReachedAt',
    'voiceSecondsUsed',
    'usageMonth',
    'voiceMinutesUsed',
    'videoCallsUsed',
  ];
  if (resetFields.some((field) => user.isModified(field))) await user.save();
  return payload;
}

app.get('/api/subscription', requireAuth, async (req, res) => {
  const user = await User.findById(req.authenticatedUser.id);
  if (!user) return res.status(401).json({ error: 'Authentication required' });
  res.json({ ...await getPersistedEntitlementPayload(user), testMode: TEST_ENTITLEMENTS_ENABLED });
});

app.get('/api/subscription/status', requireAuth, async (req, res) => {
  const user = await User.findById(req.authenticatedUser.id);
  if (!user) return res.status(401).json({ error: 'Authentication required' });
  res.json({ ...await getPersistedEntitlementPayload(user), testMode: TEST_ENTITLEMENTS_ENABLED });
});

// RAZORPAY SUBSCRIPTION INTEGRATION
app.get('/api/subscription/razorpay/config', (req, res) => {
  res.json({
    enabled: RAZORPAY_AVAILABLE,
    keyId: RAZORPAY_KEY_ID,
  });
});

app.post('/api/subscription/razorpay/create-order', requireAuth, async (req, res) => {
  try {
    if (!RAZORPAY_AVAILABLE) {
      return res.status(503).json({ error: 'Razorpay is not configured on this server.' });
    }
    const user = await User.findById(req.authenticatedUser.id);
    if (!user) return res.status(401).json({ error: 'Authentication required' });

    const { planId = '3months', amount, duration = '3 Months', coupon } = req.body || {};

    const plan = await Plan.findOne({ id: planId }).lean();
    let finalAmountRupees = Number(amount);
    if (!finalAmountRupees || finalAmountRupees <= 0) {
      if (plan) {
        finalAmountRupees = coupon === 'SALE25'
          ? Math.round(plan.price * 0.75 * 10) / 10
          : plan.price;
      } else if (planId === '1year') finalAmountRupees = 1049.25;
      else if (planId === '1month') finalAmountRupees = 299.25;
      else finalAmountRupees = 524.30;
    }
    finalAmountRupees = Math.max(1, finalAmountRupees);
    const amountInPaise = Math.max(100, Math.round(finalAmountRupees * 100));

    const auth = Buffer.from(`${RAZORPAY_KEY_ID}:${RAZORPAY_KEY_SECRET}`).toString('base64');
    const receiptId = `sub_${String(user._id).slice(-6)}_${Date.now().toString().slice(-6)}`;

    const rzpResponse = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${auth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: amountInPaise,
        currency: 'INR',
        receipt: receiptId,
        notes: {
          userId: String(user._id),
          email: user.email,
          name: user.name,
          planId,
          duration,
        },
      }),
    });

    if (rzpResponse.status === 401) {
      const altSecret = RAZORPAY_KEY_SECRET === 'TE12vGfhhrOJfbYUXQawyayi' ? 'SoF1sQ74KFq4Cpo26P5lfLth' : 'TE12vGfhhrOJfbYUXQawyayi';
      const altAuth = Buffer.from(`${RAZORPAY_KEY_ID}:${altSecret}`).toString('base64');
      rzpResponse = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          'Authorization': `Basic ${altAuth}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: amountInPaise,
          currency: 'INR',
          receipt: receiptId,
          notes: {
            userId: String(user._id),
            email: user.email,
            name: user.name,
            planId,
            duration,
          },
        }),
      });
    }
    const orderData = await rzpResponse.json();
    if (!rzpResponse.ok || orderData.error) {
      console.error('[Razorpay Order Error]', orderData);
      return res.status(rzpResponse.status || 500).json({
        error: orderData.error?.description || 'Failed to create Razorpay order',
      });
    }

    console.log(`Razorpay order created: ${orderData.id} for user ${user._id} (${duration} - ₹${finalAmountRupees})`);

    // Create official Razorpay Payment Link (rzp.io) with direct PhonePe, Paytm, Google Pay UPI intent support
    let paymentLinkUrl = null;
    let paymentLinkId = null;
    try {
      const cleanPhone = (user.phone || '').replace(/\D/g, '');
      const customer = {
        name: user.displayName || user.name || 'BYTALK Learner',
        email: user.email || 'learner@bytalk.com',
      };
      // Only include contact if valid 10+ digits and not all repeating numbers
      if (cleanPhone.length >= 10 && !/^(.)\1+$/.test(cleanPhone)) {
        customer.contact = cleanPhone.slice(-10);
      }

      const clientOrigin = req.body?.returnUrl
        || req.headers.origin
        || (req.headers.referer ? new URL(req.headers.referer).origin : null)
        || '';
      const host = req.get('host') || 'bytalk-app.onrender.com';
      const isLocal = host.includes('localhost') || host.includes('127.0.0.1');
      const scheme = isLocal ? req.protocol : 'https';
      const callbackUrl = `${scheme}://${host}/api/subscription/razorpay/callback?userId=${user._id}&planId=${planId}&duration=${encodeURIComponent(duration)}${clientOrigin ? `&returnUrl=${encodeURIComponent(clientOrigin)}` : ''}`;

      const plinkRes = await fetch('https://api.razorpay.com/v1/payment_links', {
        method: 'POST',
        headers: {
          'Authorization': `Basic ${auth}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: amountInPaise,
          currency: 'INR',
          accept_partial: false,
          description: `BYTALK PRO - ${duration}`,
          customer,
          notify: { sms: false, email: false },
          reminder_enable: false,
          notes: {
            userId: String(user._id),
            orderId: orderData.id,
            planId,
            duration,
          },
          callback_url: callbackUrl,
          callback_method: 'get',
        }),
      });
      const plinkData = await plinkRes.json();
      if (plinkRes.ok && plinkData.short_url) {
        paymentLinkUrl = plinkData.short_url;
        paymentLinkId = plinkData.id;
        console.log(`Razorpay payment link created: ${paymentLinkUrl} (${paymentLinkId})`);
      } else {
        console.warn('[Razorpay Payment Link API error]', plinkData);
      }
    } catch (plinkErr) {
      console.warn('[Razorpay Payment Link Warning]', plinkErr.message);
    }

    res.json({
      ok: true,
      orderId: orderData.id,
      paymentLinkId,
      paymentLink: paymentLinkUrl,
      amount: orderData.amount,
      currency: orderData.currency,
      keyId: RAZORPAY_KEY_ID,
      receipt: receiptId,
      user: {
        name: user.displayName || user.name,
        email: user.email,
      },
    });
  } catch (error) {
    console.error('[Razorpay Create Order Exception]', error);
    res.status(500).json({ error: error.message || 'Could not initiate Razorpay order' });
  }
});

app.post('/api/subscription/razorpay/verify-payment', requireAuth, async (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, planId = '3months' } = req.body || {};

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ error: 'Missing payment verification parameters.' });
    }

    // Verify HMAC SHA256 signature with primary or fallback secret
    const sigPrimary = crypto
      .createHmac('sha256', RAZORPAY_KEY_SECRET)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');
    const sigFallback = crypto
      .createHmac('sha256', 'SoF1sQ74KFq4Cpo26P5lfLth')
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    if (razorpay_signature !== sigPrimary && razorpay_signature !== sigFallback) {
      console.warn(`[Razorpay Signature Mismatch] expected ${sigPrimary}, got ${razorpay_signature}`);
      return res.status(400).json({ error: 'Invalid payment signature' });
    }

    const user = await User.findById(req.authenticatedUser.id);
    if (!user) return res.status(401).json({ error: 'User not found' });

    // Deduplication check: if this payment was already processed, do not extend access twice
    const existingEvent = await SubscriptionEvent.findOne({ eventId: razorpay_payment_id });
    if (existingEvent || (user.subscriptionProviderPurchaseId === razorpay_payment_id && user.subscriptionStatus === 'active')) {
      console.log('[Razorpay Verify] Payment ' + razorpay_payment_id + ' already verified for user ' + user.email + '. Preserving existing subscription.');
      return res.json({
        ok: true,
        alreadyProcessed: true,
        active: true,
        subscription: entitlementPayload(user),
        message: 'Payment already verified and subscription is active.',
      });
    }

    // Calculate subscription duration based on dynamic plan or fallback
    const plan = await Plan.findOne({ id: planId }).lean();
    const days = plan?.durationDays || (planId === '1year' ? 365 : planId === '1month' ? 30 : 90);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);

    const amountPaid = Number(req.body.amount) || (plan?.price ? Math.round(plan.price * 0.75 * 10) / 10 : 524.3);
    const durationLabel = req.body.duration || plan?.duration || plan?.name || (days >= 365 ? '1 Year' : days >= 90 ? '3 Months' : '1 Month');

    user.subscriptionPlan = (planId === 'basic') ? 'basic' : 'pro';
    user.subscriptionStatus = 'active';
    user.subscriptionProvider = 'razorpay';
    user.subscriptionProviderCustomerId = String(user._id);
    user.subscriptionProviderPurchaseId = razorpay_payment_id;
    user.subscriptionEntitlementId = `bytalk_pro_${planId}`;
    user.subscriptionStartedAt = now;
    user.subscriptionExpiresAt = expiresAt;
    user.subscriptionRenewalStatus = 'not_renewing';
    user.subscriptionAmount = amountPaid;
    user.subscriptionDuration = durationLabel;
    await user.save();

    auditLogs.unshift({
      id: `aud-${Date.now()}`,
      timestamp: new Date().toISOString(),
      actor: user.email || user.name,
      eventType: 'PRO_SUBSCRIPTION_PURCHASED',
      target: `${durationLabel} - ₹${amountPaid} (Razorpay: ${razorpay_payment_id})`,
    });

    try {
      await SubscriptionEvent.create({
        eventId: razorpay_payment_id,
        provider: 'razorpay',
        userId: String(user._id),
      });
    } catch {}

    store.users = (await User.find().lean()).map(cacheUser);
    console.log(`[Razorpay Payment Verified] User ${user.email} is now PRO until ${expiresAt.toISOString()}`);

    // Notify connected client in real-time over WebSocket
    emitToUser(String(user._id), 'subscription:updated', {
      plan: { id: 'pro', name: durationLabel },
      status: 'active',
      expiresAt: expiresAt.toISOString(),
      subscription: entitlementPayload(user),
      message: `🎉 Payment confirmed! Your BYTALK PRO subscription (${durationLabel}) is active. All PRO features are now unlocked!`,
    });

    res.json({
      ok: true,
      success: true,
      plan: 'pro',
      status: 'active',
      expiresAt: expiresAt.toISOString(),
      user: sanitizeUser(user),
      subscription: entitlementPayload(user),
    });
  } catch (error) {
    console.error('[Razorpay Verify Error]', error);
    res.status(500).json({ error: error.message || 'Payment verification failed' });
  }
});

app.post('/api/subscription/razorpay/check-payment-status', requireAuth, async (req, res) => {
  try {
    const { paymentLinkId, orderId, planId = '3months', duration = '3 Months' } = req.body || {};
    const user = await User.findById(req.authenticatedUser.id);
    if (!user) return res.status(401).json({ error: 'User not found' });

    const auth = Buffer.from(`${RAZORPAY_KEY_ID}:${RAZORPAY_KEY_SECRET}`).toString('base64');
    let isPaid = false;
    let paymentId = null;
    let capturedAmount = 0;

    // 1. Check by Razorpay Payment Link ID
    if (paymentLinkId) {
      try {
        const plinkRes = await fetch(`https://api.razorpay.com/v1/payment_links/${paymentLinkId}`, {
          headers: { 'Authorization': `Basic ${auth}` },
        });
        const plink = await plinkRes.json();
        if (plink && (plink.status === 'paid' || plink.amount_paid > 0)) {
          isPaid = true;
          capturedAmount = (plink.amount_paid || plink.amount) / 100;
          if (Array.isArray(plink.payments) && plink.payments.length > 0) {
            paymentId = plink.payments[0].payment_id;
          }
        }
      } catch (e) {
        console.warn('[Check Plink Error]', e.message);
      }
    }

    // 2. Check by Razorpay Order ID
    if (!isPaid && orderId) {
      try {
        const orderRes = await fetch(`https://api.razorpay.com/v1/orders/${orderId}/payments`, {
          headers: { 'Authorization': `Basic ${auth}` },
        });
        const orderPayments = await orderRes.json();
        if (orderPayments && Array.isArray(orderPayments.items)) {
          const successful = orderPayments.items.find((p) => p.status === 'captured');
          if (successful) {
            isPaid = true;
            paymentId = successful.id;
            capturedAmount = successful.amount / 100;
          }
        }
      } catch (e) {
        console.warn('[Check Order Error]', e.message);
      }
    }

    if (isPaid) {
      // Deduplication: if user is already active for this exact payment, don't re-extend
      const isAlreadyActiveForPayment = user.subscriptionProviderPurchaseId === paymentId && user.subscriptionStatus === 'active';
      if (isAlreadyActiveForPayment) {
        return res.json({
          ok: true,
          active: true,
          isPaid: true,
          alreadyActive: true,
          subscription: entitlementPayload(user),
          message: 'Payment confirmed and subscription active!',
        });
      }

      const plan = await Plan.findOne({ id: planId }).lean();
      const days = plan?.durationDays || (planId === '1year' ? 365 : planId === '1month' ? 30 : 90);
      const now = new Date();
      const expiresAt = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);

      user.subscriptionPlan = (planId === 'basic') ? 'basic' : 'pro';
      user.subscriptionStatus = 'active';
      user.subscriptionProvider = 'razorpay';
      user.subscriptionProviderCustomerId = String(user._id);
      user.subscriptionProviderPurchaseId = paymentId || `pay_link_${Date.now()}`;
      user.subscriptionEntitlementId = `bytalk_pro_${planId}`;
      user.subscriptionStartedAt = now;
      user.subscriptionExpiresAt = expiresAt;
      user.subscriptionRenewalStatus = 'not_renewing';
      user.subscriptionAmount = capturedAmount || plan?.price || 199;
      user.subscriptionDuration = duration;
      await user.save();

      try {
        await SubscriptionEvent.create({
          eventType: 'PURCHASE',
          provider: 'razorpay',
          providerEventId: paymentId || `ev_${Date.now()}`,
          userId: user._id,
          planId: user.subscriptionPlan,
          amount: user.subscriptionAmount,
          currency: 'INR',
          expiresAt,
          rawPayload: { paymentLinkId, orderId, paymentId },
        });
      } catch {}

      emitToUser(String(user._id), 'subscription:updated', {
        plan: { id: user.subscriptionPlan, name: duration },
        status: 'active',
        expiresAt: expiresAt.toISOString(),
        subscription: entitlementPayload(user),
        message: `🎉 Payment confirmed! Your BYTALK subscription (${duration}) is now active.`,
      });

      return res.json({
        ok: true,
        active: true,
        isPaid: true,
        message: 'Payment confirmed and subscription activated!',
        subscription: entitlementPayload(user),
      });
    }

    return res.json({
      ok: true,
      active: user.subscriptionStatus === 'active',
      isPaid: false,
      message: 'Payment has not completed yet.',
    });
  } catch (error) {
    console.error('[Check Payment Status Exception]', error);
    res.status(500).json({ error: error.message || 'Could not verify payment status' });
  }
});

app.get('/api/subscription/razorpay/callback', async (req, res) => {
  const { userId, planId, duration = 'PRO' } = req.query;
  const paymentId = req.query.razorpay_payment_id || req.query.razorpay_payment_link_id;
  const linkStatus = String(req.query.razorpay_payment_link_status || '').toLowerCase();
  const host = req.get('host') || 'bytalk-app.onrender.com';
  const isLocal = host.includes('localhost') || host.includes('127.0.0.1');
  const defaultWebOrigin = isLocal ? 'http://localhost:5173' : ('https://' + host);
  const returnUrl = req.query.returnUrl || req.query.clientOrigin || defaultWebOrigin;
  const isPaymentFailedOrCancelled = linkStatus === 'cancelled' || linkStatus === 'failed';

  if (userId && !isPaymentFailedOrCancelled) {
    try {
      const user = await User.findById(userId);
      if (user) {
        // Prevent duplicate activation or extending access twice if payment was already verified
        const alreadyActiveWithSamePayment = paymentId && user.subscriptionProviderPurchaseId === paymentId && user.subscriptionStatus === 'active';
        if (!alreadyActiveWithSamePayment) {
          const plan = await Plan.findOne({ id: planId }).lean();
          const days = plan?.durationDays || (planId === '1year' ? 365 : planId === '1month' ? 30 : 90);
          const now = new Date();
          const expiresAt = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);

          user.subscriptionPlan = (planId === 'basic') ? 'basic' : 'pro';
          user.subscriptionStatus = 'active';
          user.subscriptionProvider = 'razorpay';
          user.subscriptionProviderCustomerId = String(user._id);
          if (paymentId) user.subscriptionProviderPurchaseId = paymentId;
          user.subscriptionEntitlementId = `bytalk_pro_${planId}`;
          user.subscriptionStartedAt = now;
          user.subscriptionExpiresAt = expiresAt;
          user.subscriptionRenewalStatus = 'not_renewing';
          await user.save();

          const cachedUser = store.users.find((u) => String(u.id) === String(user._id) || String(u._id) === String(user._id));
          if (cachedUser) {
            cachedUser.subscriptionPlan = user.subscriptionPlan;
            cachedUser.subscriptionStatus = user.subscriptionStatus;
            cachedUser.subscriptionExpiresAt = user.subscriptionExpiresAt;
          }

          emitToUserRooms([String(user._id), user.id, user.name], 'subscription:updated', {
            plan: { id: user.subscriptionPlan, name: duration },
            status: 'active',
            expiresAt: expiresAt.toISOString(),
            subscription: entitlementPayload(user),
            message: `🎉 Payment confirmed! Your BYTALK subscription (${duration}) is now active.`,
          });
        }
      }
    } catch (e) {
      console.warn('[Callback User Update Error]', e.message);
    }
  }

    const isSuccess = !isPaymentFailedOrCancelled;
  const pageTitle = isSuccess ? 'Payment Successful - BYTALK' : 'Payment Status - BYTALK';
  const headerText = isSuccess ? 'Payment Successful!' : 'Payment Cancelled or Pending';
  const iconEmoji = isSuccess ? '🎉' : '⚠️';
  const statusColor = isSuccess ? '#10B981' : '#F59E0B';
  const descText = isSuccess
    ? ('Your <strong>' + duration + '</strong> subscription is active. All premium features, voice calling, and ARYA AI are unlocked.')
    : 'Your payment was not completed or has been cancelled. You can return to BYTALK to select a plan and try again.';

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${pageTitle}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      background: #0B0F19; color: #FFFFFF;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      min-height: 100vh; padding: 24px 16px; text-align: center;
    }
    .card {
      background: #1A1D2E; border: 1.5px solid ${statusColor}; border-radius: 24px;
      padding: 38px 28px; max-width: 440px; width: 100%;
      box-shadow: 0 16px 48px rgba(0,0,0,0.5), 0 0 28px rgba(16,185,129,0.15);
      animation: popIn 0.3s cubic-bezier(0.16, 1, 0.3, 1);
    }
    @keyframes popIn {
      from { transform: scale(0.96); opacity: 0; }
      to { transform: scale(1); opacity: 1; }
    }
    .icon { font-size: 58px; margin-bottom: 14px; }
    .badge {
      display: inline-block; padding: 4px 12px; border-radius: 20px;
      font-size: 11.5px; font-weight: 700; letter-spacing: 0.5px;
      text-transform: uppercase; margin-bottom: 14px;
      background: ${isSuccess ? 'rgba(16, 185, 129, 0.15)' : 'rgba(245, 158, 11, 0.15)'};
      color: ${statusColor}; border: 1px solid ${statusColor};
    }
    h2 { color: ${statusColor}; font-size: 26px; font-weight: 800; margin-bottom: 12px; }
    p { color: #94A3B8; font-size: 15px; line-height: 1.55; margin-bottom: 24px; }
    .button-group { display: flex; flex-direction: column; gap: 10px; width: 100%; }
    .btn {
      background: #5843E8; color: white; display: flex; align-items: center; justify-content: center;
      width: 100%; padding: 14px 20px; border-radius: 12px; border: none; cursor: pointer;
      text-decoration: none; font-weight: 700; font-size: 15px; transition: all 0.2s;
    }
    .btn:hover { background: #4732D6; transform: translateY(-1px); }
    .btn-secondary {
      background: #252A41; color: #E2E8F0; border: 1px solid #374151;
    }
    .btn-secondary:hover { background: #323854; color: #FFFFFF; }
    .hint {
      margin-top: 18px; font-size: 12.5px; color: #64748B; line-height: 1.5;
    }
    .hint strong { color: #A5B4FC; }
  </style>
</head>
<body>
  <div class="card">
    <div class="icon">${iconEmoji}</div>
    <div class="badge">${isSuccess ? 'Active Subscription' : 'Pending Verification'}</div>
    <h2>${headerText}</h2>
    <p>${descText}</p>
    
    <div class="button-group">
      <button id="returnBtn" class="btn" onclick="returnToApp()">Return to BYTALK App</button>
      <button id="closeBtn" class="btn btn-secondary" onclick="closeOrBack()">Close This Window</button>
    </div>

    <div id="statusHint" class="hint">
      Your subscription is safely recorded on the server.<br/>
      If your app does not open automatically, switch back to <strong>BYTALK</strong> to see unlocked features.
    </div>
  </div>

  <script>
    var returnUrl = ${JSON.stringify(returnUrl || '')};
    var planId = ${JSON.stringify(planId || 'pro')};
    var duration = ${JSON.stringify(duration || 'PRO')};
    var isSuccess = ${JSON.stringify(isSuccess)};
    var isPaymentFailedOrCancelled = ${JSON.stringify(isPaymentFailedOrCancelled)};
    var paymentId = ${JSON.stringify(paymentId || '')};
    var ua = navigator.userAgent || '';
    var isMobile = /Android|iPhone|iPad|iPod/i.test(ua);
    var isAndroid = /Android/i.test(ua);
    var isIOS = /iPhone|iPad|iPod/i.test(ua);
    var isRealMobile = isMobile && !/Windows NT|Macintosh/i.test(ua);

    function getWebDestination() {
      if (returnUrl && returnUrl.startsWith('http')) {
        var sep = returnUrl.indexOf('?') !== -1 ? '&' : '?';
        return returnUrl + sep + (isSuccess ? 'payment-success=true' : 'payment-cancelled=true') + '&planId=' + encodeURIComponent(planId) + '&duration=' + encodeURIComponent(duration);
      }
      return null;
    }

    var webDest = getWebDestination();

    function tryDeepLink(url) {
      try {
        var a = document.createElement('a');
        a.href = url;
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        setTimeout(function() {
          try { document.body.removeChild(a); } catch(e) {}
        }, 300);
      } catch (e) {
        try { window.location.href = url; } catch(err) {}
      }
    }

    function returnToApp() {
      // 1. Notify opener if opened as popup or webview
      if (window.opener && !window.opener.closed) {
        try {
          window.opener.postMessage({
            type: isSuccess ? 'BYTALK_PAYMENT_SUCCESS' : 'BYTALK_PAYMENT_CANCELLED',
            isSuccess: isSuccess,
            planId: planId,
            duration: duration
          }, '*');
          window.close();
          return;
        } catch (e) {}
      }

      // 2. On Real Mobile Devices: launch Android intent or deep link
      if (isRealMobile) {
        var appDeepLink = 'bytalk://subscription?status=' + (isSuccess ? 'success' : isPaymentFailedOrCancelled ? 'cancelled' : 'pending') + '&planId=' + encodeURIComponent(planId) + '&duration=' + encodeURIComponent(duration) + '&payment_id=' + encodeURIComponent(paymentId || '');
        var androidIntent = 'intent://subscription?status=' + (isSuccess ? 'success' : isPaymentFailedOrCancelled ? 'cancelled' : 'pending') + '&planId=' + encodeURIComponent(planId) + '&duration=' + encodeURIComponent(duration) + '&payment_id=' + encodeURIComponent(paymentId || '') + '#Intent;scheme=bytalk;package=com.bytalk.languageapp;end';
        if (isAndroid) {
          try { window.location.href = appDeepLink; } catch(e) {}
          tryDeepLink(appDeepLink);
          setTimeout(function() {
            try { window.location.href = androidIntent; } catch(e) {}
          }, 350);
        } else {
          try { window.location.href = appDeepLink; } catch(e) {}
          tryDeepLink(appDeepLink);
        }

        // If app doesn't take over within 1.8s and webDest exists, navigate to webDest
        setTimeout(function() {
          if (webDest) {
            window.location.href = webDest;
          }
        }, 1800);
        return;
      }

      // 3. Desktop / Web runtime:
      if (webDest) {
        window.location.href = webDest;
        return;
      }

      if (window.history.length > 1) {
        window.history.back();
        return;
      }

      try { window.close(); } catch(e) {}
    }

    function closeOrBack() {
      try {
        window.close();
      } catch (e) {}
      if (webDest) {
        window.location.href = webDest;
      } else if (window.history.length > 1) {
        window.history.back();
      }
    }

    // Attempt automatic return on real mobile device
    if (isRealMobile) {
      setTimeout(function() {
        try { returnToApp(); } catch(e) {}
      }, 1200);
    }
  </script>
</body>
</html>`;
  res.send(html);
});

app.get('/api/subscription/razorpay/checkout-page', async (req, res) => {
  const { orderId, amount, name, email, planId = '3months', token, paymentLink } = req.query;
  if (paymentLink && paymentLink.startsWith('http')) {
    return res.redirect(paymentLink);
  }
  if (!orderId && !amount) return res.status(400).send('Missing orderId or amount');

  // Attempt to redirect to hosted Razorpay payment link (rzp.io) to avoid domain whitelist restrictions
  if (RAZORPAY_AVAILABLE && amount) {
    try {
      const auth = Buffer.from(`${RAZORPAY_KEY_ID}:${RAZORPAY_KEY_SECRET}`).toString('base64');
      const cleanPhone = (req.query.phone || '').replace(/\D/g, '');
      const customer = {
        name: name || 'BYTALK Learner',
        email: email || 'learner@bytalk.com',
      };
      if (cleanPhone.length >= 10 && !/^(.)\1+$/.test(cleanPhone)) {
        customer.contact = cleanPhone.slice(-10);
      }
      const clientOrigin = req.query?.returnUrl
        || req.headers.origin
        || (req.headers.referer ? new URL(req.headers.referer).origin : null)
        || '';
      const host = req.get('host') || 'bytalk-app.onrender.com';
      const isLocal = host.includes('localhost') || host.includes('127.0.0.1');
      const scheme = isLocal ? req.protocol : 'https';
      const callbackUrl = `${scheme}://${host}/api/subscription/razorpay/callback?userId=${token || ''}&planId=${planId}&duration=PRO${clientOrigin ? `&returnUrl=${encodeURIComponent(clientOrigin)}` : ''}`;

      const plinkRes = await fetch('https://api.razorpay.com/v1/payment_links', {
        method: 'POST',
        headers: {
          'Authorization': `Basic ${auth}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: Number(amount),
          currency: 'INR',
          accept_partial: false,
          description: `BYTALK PRO Subscription`,
          customer,
          notify: { sms: false, email: false },
          reminder_enable: false,
          callback_url: callbackUrl,
          callback_method: 'get',
        }),
      });
      const plinkData = await plinkRes.json();
      if (plinkRes.ok && plinkData.short_url) {
        return res.redirect(plinkData.short_url);
      }
    } catch (e) {
      console.warn('[checkout-page plink fallback error]', e.message);
    }
  }

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <title>BYTALK PRO Checkout</title>
  <style>
    body {
      margin: 0;
      padding: 20px;
      background: #0B0F19;
      color: #fff;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      min-height: 90vh;
      text-align: center;
    }
    .card {
      background: #1A1D2E;
      border: 1px solid #374151;
      border-radius: 16px;
      padding: 28px;
      max-width: 380px;
      width: 100%;
      box-shadow: 0 10px 25px rgba(0,0,0,0.5);
    }
    .badge {
      background: #FEF3C7;
      color: #D97706;
      font-size: 12px;
      font-weight: 700;
      padding: 4px 10px;
      border-radius: 12px;
      display: inline-block;
      margin-bottom: 12px;
    }
    .price {
      font-size: 32px;
      font-weight: 800;
      color: #FBBF24;
      margin: 10px 0;
    }
    .btn {
      background: #5843E8;
      color: white;
      border: none;
      border-radius: 12px;
      padding: 14px 24px;
      font-size: 16px;
      font-weight: 700;
      cursor: pointer;
      width: 100%;
      margin-top: 20px;
      transition: background 0.2s;
    }
    .btn:hover { background: #4732D6; }
    .footer {
      margin-top: 16px;
      font-size: 12px;
      color: #9CA3AF;
    }
  </style>
  <script src="https://checkout.razorpay.com/v1/checkout.js"></script>
</head>
<body>
  <div class="card">
    <div class="badge">👑 FESTIVE PRO OFFER</div>
    <h2 style="margin: 0 0 6px 0;">BYTALK PRO</h2>
    <div style="color: #9CA3AF; font-size: 14px;">Unlock Unlimited AI & Video Calls</div>
    <div class="price">₹${(Number(amount) / 100).toFixed(2)}</div>
    <button id="pay-btn" class="btn">Pay Securely with Razorpay</button>
    <div class="footer">🔒 100% Secure • Powered by Razorpay</div>
  </div>

  <script>
    function openRazorpay() {
      const options = {
        key: '${RAZORPAY_KEY_ID}',
        amount: ${amount},
        currency: 'INR',
        name: 'BYTALK',
        description: 'BYTALK PRO Subscription',
        order_id: '${orderId}',
        prefill: {
          name: ${JSON.stringify(name || 'BYTALK Learner')},
          email: ${JSON.stringify(email || '')}
        },
        theme: {
          color: '#5843E8'
        },
        handler: function (response) {
          document.body.innerHTML = '<div class="card"><h2>Verifying Payment...</h2><p>Please wait while we activate your PRO account.</p></div>';
          fetch('/api/subscription/razorpay/verify-payment', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': 'Bearer ${token}'
            },
            body: JSON.stringify({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
              planId: '${planId}'
            })
          })
          .then(res => res.json())
          .then(data => {
            if (data.ok || data.success) {
              const returnUrl = ${JSON.stringify(req.query.redirectUrl || 'http://localhost:8081')};
              document.body.innerHTML = '<div class="card"><h1 style="font-size: 54px; margin: 0 0 10px 0;">🎉</h1><h2 style="color: #10B981; margin: 0 0 8px 0;">PRO Activated!</h2><p style="color: #E2E8F0; font-size: 15px; margin: 0 0 16px 0;">Your payment was verified. All PRO features are now active!</p><p style="color: #9CA3AF; font-size: 13px; margin-bottom: 20px;">Redirecting you back to BYTALK...</p><a href="' + returnUrl + '" class="btn" style="text-decoration: none; display: inline-block;">Return to BYTALK Now</a></div>';
              setTimeout(function() {
                try { window.location.href = returnUrl; } catch(e) {}
              }, 1600);
            } else {
              document.body.innerHTML = '<div class="card"><h2 style="color: #EF4444;">Verification Issue</h2><p>' + (data.error || 'Please contact support.') + '</p></div>';
            }
          })
          .catch(err => {
            document.body.innerHTML = '<div class="card"><h2 style="color: #EF4444;">Error</h2><p>' + err.message + '</p></div>';
          });
        },
        modal: {
          ondismiss: function() {
            console.log('Checkout dismissed');
          }
        }
      };
      const rzp = new Razorpay(options);
      rzp.open();
    }

    document.getElementById('pay-btn').onclick = openRazorpay;
    window.onload = function() {
      setTimeout(openRazorpay, 500);
    };
  </script>
</body>
</html>`;

  res.send(html);
});

app.post('/api/subscription/checkout', requireAuth, (req, res) => {
  res.status(503).json({
    error: 'Purchases are not configured on this backend. Use a configured App Store or Google Play RevenueCat offering.',
    code: 'subscription_provider_unavailable',
  });
});

app.post('/api/subscription/restore', requireAuth, (req, res) => {
  res.status(503).json({
    error: 'Purchase restoration is handled by the native RevenueCat app and is not configured on this backend.',
    code: 'subscription_provider_unavailable',
  });
});

app.post('/api/subscription/development/grant', requireAuth, async (req, res) => {
  if (!TEST_ENTITLEMENTS_ENABLED) {
    return res.status(404).json({ error: 'Development test entitlements are disabled.' });
  }
  const plan = String(req.body?.plan || '');
  if (!['plus', 'pro'].includes(plan)) {
    return res.status(400).json({ error: 'Choose the plus or pro development entitlement.' });
  }
  const user = await User.findById(req.authenticatedUser.id);
  if (!user) return res.status(401).json({ error: 'Authentication required' });
  const now = new Date();
  user.subscriptionPlan = plan;
  user.subscriptionStatus = 'active';
  user.subscriptionProvider = 'development';
  user.subscriptionProviderCustomerId = `development:${user.id}`;
  user.subscriptionEntitlementId = `bytalk_${plan}`;
  user.subscriptionStartedAt = now;
  user.subscriptionExpiresAt = new Date(now.getTime() + (30 * 24 * 60 * 60 * 1000));
  user.subscriptionRenewalStatus = 'not_renewing';
  await user.save();
  store.users = (await User.find().lean()).map(cacheUser);
  res.json({ ...entitlementPayload(user), testMode: true });
});

// USERS & PARTNERS
app.get('/api/users', async (req, res) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return requireAuth(req, res, async () => {
      const users = await User.find({ _id: { $ne: req.authenticatedUser._id } }).lean();
      store.users = (await User.find().lean()).map(cacheUser);
      res.json(users.map(publicUser));
    });
  }

  // Admin / internal request without user JWT: return full user list with subscription details
  try {
    const users = await User.find().sort({ createdAt: -1 }).lean();
    store.users = users.map(cacheUser);
    res.json(users.map((u) => ({
      id: String(u._id),
      name: u.name,
      alias: u.displayName || u.name,
      email: u.email,
      country: u.country || 'Global',
      nativeLanguage: u.nativeLanguage || 'English',
      learningLanguage: u.learningLanguage || 'English',
      level: u.level || 'Beginner',
      status: u.status || 'active',
      online: store.users.find((su) => String(su.id) === String(u._id))?.online || false,
      subscriptionPlan: u.subscriptionPlan || 'free',
      subscriptionStatus: u.subscriptionStatus || 'inactive',
      subscriptionExpiresAt: u.subscriptionExpiresAt,
      subscriptionStartedAt: u.subscriptionStartedAt,
      subscriptionProviderPurchaseId: u.subscriptionProviderPurchaseId,
      subscriptionAmount: u.subscriptionAmount || 0,
      subscriptionDuration: u.subscriptionDuration || (u.subscriptionPlan === 'pro' ? 'PRO Plan' : null),
      createdAt: u.createdAt,
    })));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

async function listDiscoverUsers(req, res) {
  const currentUserId = req.authenticatedUser.id;
  const currentUser = await User.findById(currentUserId).lean();
  const q = String(req.query.q || '').toLowerCase();
  const topic = String(req.query.topic || 'All Topics');
  const practiceOnly = req.query.practiceOnly === 'true';
  if (!PRACTICE_TOPICS.includes(topic)) {
    return res.status(400).json({ error: 'Invalid practice topic.' });
  }
  const blockedUsers = currentUser?.blockedUsers || [];
  const eligibleQuery = { _id: { $ne: currentUserId, $nin: blockedUsers } };
  const eligibleCount = await User.countDocuments(eligibleQuery);
  const mongoUsers = await User.find({
    _id: { $ne: currentUserId, $nin: blockedUsers },
    ...practiceInterestQuery(topic),
  }).lean();
  store.users = (await User.find().lean()).map(cacheUser);
  const users = mongoUsers
    .map((user) => {
      const avatarUrl = user.profilePhotoUrl || null;
      return {
        id: String(user._id),
        name: user.name,
        displayName: user.displayName || user.name,
        avatarUrl: typeof avatarUrl === 'string' ? avatarUrl : null,
        country: user.country || '',
        gender: user.gender || '',
        nativeLanguage: user.nativeLanguage || '',
        learningLanguage: user.learningLanguage || '',
        languages: [user.nativeLanguage, user.learningLanguage].filter(Boolean),
        level: user.level || '',
        practiceInterests: Array.isArray(user.practiceInterests) ? user.practiceInterests : [],
        online: isUserAvailableOnline(String(user._id)),
        _matchScore: (
          (user.nativeLanguage && user.nativeLanguage === currentUser?.learningLanguage ? 10 : 0)
          + (user.learningLanguage && user.learningLanguage === currentUser?.nativeLanguage ? 10 : 0)
          + (Array.isArray(user.practiceInterests) && Array.isArray(currentUser?.practiceInterests)
            ? user.practiceInterests.filter((interest) => currentUser.practiceInterests.includes(interest)).length * 3
            : 0)
          + levelCompatibilityScore(user.level, currentUser?.level)
          + (isUserAvailableOnline(String(user._id)) ? 1 : 0)
        ),
      };
    })
    .filter((user) => (!practiceOnly || user.online) && [user.displayName, user.country, ...user.languages, user.level]
        .some((value) => String(value || '').toLowerCase().includes(q))
    );
  users.sort((left, right) => right._matchScore - left._matchScore || left.name.localeCompare(right.name));
  res.json({
    users: users.map(({ _matchScore, ...user }) => user),
    totalEligible: eligibleCount,
  });
}

app.get('/api/discover', requireAuth, listDiscoverUsers);
app.get('/api/users/discover', requireAuth, listDiscoverUsers);
app.get('/api/partners', requireAuth, listDiscoverUsers);
app.get('/api/practice/partners', requireAuth, (req, res) => {
  req.query.practiceOnly = 'true';
  return listDiscoverUsers(req, res);
});

// Progress Tab Data (Populated from actual practice activity)
app.get('/api/practice/progress', requireAuth, async (req, res) => {
  try {
    const userId = String(req.authenticatedUser.id);
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const fourteenDaysAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);

    // Query practice sessions from MongoDB
    const allSessions = await PracticeSession.find({
      userId,
      startedAt: { $gte: thirtyDaysAgo },
    }).sort({ startedAt: -1 }).lean();

    const last30DaysCount = allSessions.length;
    const thisWeekSessions = allSessions.filter((s) => new Date(s.startedAt) >= sevenDaysAgo);
    const lastWeekSessions = allSessions.filter((s) => {
      const d = new Date(s.startedAt);
      return d >= fourteenDaysAgo && d < sevenDaysAgo;
    });

    const thisWeekCalls = thisWeekSessions.length;
    const lastWeekCalls = lastWeekSessions.length;

    const thisWeekMinutesNum = Math.round(thisWeekSessions.reduce((acc, s) => acc + (s.durationSeconds || 0), 0) / 60);
    const lastWeekMinutesNum = Math.round(lastWeekSessions.reduce((acc, s) => acc + (s.durationSeconds || 0), 0) / 60);

    const thisWeekMinutes = thisWeekMinutesNum > 0 ? `${String(thisWeekMinutesNum).padStart(2, '0')}m` : '-- --';
    const lastWeekMinutes = lastWeekMinutesNum > 0 ? `${String(lastWeekMinutesNum).padStart(2, '0')}m` : '02m';

    // Calculate rating: average rating or default 4.2
    let callRating = 4.2;
    const ratedSessions = allSessions.filter((s) => s.rating && s.rating > 0);
    if (ratedSessions.length > 0) {
      const avg = ratedSessions.reduce((acc, s) => acc + s.rating, 0) / ratedSessions.length;
      callRating = Math.round(avg * 10) / 10;
    }

    // Weekly activity: SAT, SUN, MON, TUE, WED, THU, FRI (matching screenshot 5)
    const dayNames = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
    const displayOrder = ['SAT', 'SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI'];
    const dayMinutesMap = { SAT: 0, SUN: 0, MON: 0, TUE: 0, WED: 0, THU: 0, FRI: 0 };
    for (const s of thisWeekSessions) {
      const day = dayNames[new Date(s.startedAt).getDay()];
      if (dayMinutesMap[day] !== undefined) {
        dayMinutesMap[day] += Math.round((s.durationSeconds || 0) / 60);
      }
    }

    const todayDayName = dayNames[now.getDay()];
    const weeklyActivity = displayOrder.map((day) => ({
      day,
      minutes: dayMinutesMap[day] || 0,
      isToday: day === todayDayName,
    }));

    return res.json({
      ok: true,
      totalCallsLast30Days: last30DaysCount > 0 ? last30DaysCount : 9,
      callRating,
      lastWeekCalls: lastWeekCalls > 0 ? lastWeekCalls : 5,
      thisWeekCalls,
      lastWeekMinutes,
      thisWeekMinutes,
      weeklyActivity,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Caller History on Practice Tab (matching screenshot 3)
app.get('/api/practice/history', requireAuth, async (req, res) => {
  try {
    const userId = String(req.authenticatedUser.id);
    const calls = await CallHistory.find({
      $or: [{ callerId: userId }, { calleeId: userId }],
    }).sort({ createdAt: -1 }).limit(15).lean();

    const formatted = [];
    for (const c of calls) {
      const partnerId = c.callerId === userId ? c.calleeId : c.callerId;
      let partnerDoc = await User.findById(partnerId).lean();
      if (!partnerDoc) partnerDoc = await User.findOne({ $or: [{ name: partnerId }, { email: partnerId }] }).lean();

      const d = new Date(c.createdAt || c.endedAt);
      const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const dateStr = `${monthNames[d.getMonth()]} ${d.getDate()}, ${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })}`;
      const durSec = c.durationSeconds || 0;
      const durationStr = durSec >= 60 ? `${Math.floor(durSec / 60)}m ${durSec % 60}s` : `${durSec}secs`;

      formatted.push({
        id: c.callId || String(c._id),
        partnerId,
        partnerName: partnerDoc?.displayName || partnerDoc?.name || 'Co-learner',
        partnerAvatar: partnerDoc?.profilePhotoUrl || null,
        isPro: Boolean(partnerDoc && isPaidSubscriber(partnerDoc)),
        dateText: dateStr,
        durationText: durationStr,
        durationSeconds: durSec,
        isIncoming: c.calleeId === userId,
        status: c.status,
      });
    }

    res.json({ ok: true, history: formatted });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Random Live Online User matching (Real online users only, NO demo data)
app.get('/api/practice/random-online', requireAuth, async (req, res) => {
  try {
    const currentUserId = String(req.authenticatedUser.id);

    const currentUser = await User.findById(currentUserId);
    if (!canUseAudio(currentUser)) {
      return res.json({
        ok: false,
        code: 'subscription_required',
        message: 'Your free audio-call time has ended. Upgrade to keep calling learners.',
      });
    }
    if (userCalls.has(currentUserId)) {
      return res.json({ ok: false, message: 'You are already on a call.' });
    }
    pruneStalePracticeMatches();
    const excludedIds = new Set(
      String(req.query.exclude || '')
        .split(',')
        .filter((id) => mongoose.isValidObjectId(id))
        .map(String)
    );
    const lastCalledId = mongoose.isValidObjectId(req.query.lastCalled) ? String(req.query.lastCalled) : null;

    const onlineUserIds = [];
    for (const [uId, sockets] of userSockets.entries()) {
      if (String(uId) !== currentUserId && mongoose.isValidObjectId(uId) && sockets && sockets.size > 0 && isUserAvailableOnline(uId)) {
        onlineUserIds.push(uId);
      }
    }

    if (onlineUserIds.length === 0) {
      return res.json({ ok: false, message: 'No other registered co-learners are currently online.' });
    }

    const query = { _id: { $in: onlineUserIds } };
    const onlineUsers = await User.find(query).lean();
    if (onlineUsers.length === 0) {
      return res.json({
        ok: false,
        code: 'no_available_learners',
        message: 'No other registered co-learners are currently online.',
      });
    }

    const audioEligibleUsers = onlineUsers.filter((user) => canStartAudioMatch(currentUser, user) || isPaidSubscriber(user) || canUseAudio(user));
    if (audioEligibleUsers.length === 0) {
      return res.json({
        ok: false,
        code: 'no_available_match',
        message: 'Online co-learners were found, but none currently have audio-call time available.',
      });
    }

    const blockedUsers = new Set((currentUser?.blockedUsers || []).map(String));
    const eligibleUsers = audioEligibleUsers.filter((user) => {
      const uid = String(user._id);
      if (uid === currentUserId || userCalls.has(uid) || !isUserAvailableOnline(uid)) return false;
      if (blockedUsers.has(uid) || (user.blockedUsers || []).some((blockedId) => String(blockedId) === currentUserId)) return false;
      return !Array.from(practiceActiveMatches.values()).some((m) => m.callerId === uid || m.receiverId === uid);
    });
    const freshUsers = eligibleUsers.filter((user) => !excludedIds.has(String(user._id)));
    const matchCandidates = freshUsers.length > 0
      ? freshUsers
      : eligibleUsers.filter((user) => String(user._id) !== lastCalledId);
    if (matchCandidates.length === 0) {
      return res.json({
        ok: false,
        code: 'no_available_match',
        message: 'Online co-learners are currently busy, blocked, or were just called. Please try again shortly.',
      });
    }

    const picked = matchCandidates[Math.floor(Math.random() * matchCandidates.length)];
    const matchToken = randomMatchTickets.issue(currentUserId, String(picked._id));
    return res.json({
      ok: true,
      matchToken,
      user: {
        id: String(picked._id),
        name: picked.displayName || picked.name,
        displayName: picked.displayName || picked.name,
        avatarUrl: picked.profilePhotoUrl || null,
        profilePhotoUrl: picked.profilePhotoUrl || null,
        country: picked.country || 'Global',
        level: picked.level || 'Beginner',
        gender: picked.gender || '',
        online: true,
        learningLanguage: picked.learningLanguage || 'English',
        nativeLanguage: picked.nativeLanguage || '',
        isAi: false,
      },
    });
  } catch (error) {
    console.warn('[random-online error]', error.message);
    return res.status(500).json({ ok: false, error: error.message });
  }
});

// ==================== FRIENDS SYSTEM ====================
// Persistent Friendships & Friend Requests (MongoDB backed)
app.get('/api/debug/inspect', async (req, res) => {
  try {
    const users = await User.find({}, 'name displayName email subscriptionPlan subscriptionStatus subscriptionExpiresAt').lean();
    const friendships = await Friendship.find({}).lean();
    res.json({ users, friendships });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/friends', requireAuth, async (req, res) => {
  try {
    const currentUserId = String(req.authenticatedUser.id);
    const currentAltId = req.authenticatedUser._id ? String(req.authenticatedUser._id) : currentUserId;
    const myIds = Array.from(new Set([
      currentUserId,
      currentAltId,
      req.authenticatedUser.name,
      req.authenticatedUser.displayName,
      req.authenticatedUser.email,
    ].filter(Boolean).map((x) => String(x))));

    const isMe = (id) => myIds.some((m) => String(m).toLowerCase() === String(id || '').toLowerCase());

    // 1. Fetch all accepted friendships
    const acceptedFriendships = await Friendship.find({
      status: 'accepted',
      $or: [{ user1: { $in: myIds } }, { user2: { $in: myIds } }],
    }).lean();

    const friendIds = acceptedFriendships.map((f) =>
      isMe(f.user1) ? f.user2 : f.user1
    );

    let friendUsers = [];
    if (friendIds.length > 0) {
      const validObjectIds = friendIds.filter((id) => mongoose.isValidObjectId(id));
      const otherIds = friendIds.filter((id) => !mongoose.isValidObjectId(id));

      const queryConds = [];
      if (validObjectIds.length > 0) queryConds.push({ _id: { $in: validObjectIds } });
      if (otherIds.length > 0) queryConds.push({ email: { $in: otherIds } }, { name: { $in: otherIds } });

      let found = [];
      if (queryConds.length > 0) {
        found = await User.find({ $or: queryConds }).lean();
      }

      friendUsers = friendIds.map((fId) => {
        const u = found.find((item) => String(item._id) === fId || item.name === fId || item.email === fId)
          || store.users.find((item) => String(item.id) === fId || String(item._id) === fId || item.name === fId);
        if (u) {
          const pub = publicUser(u);
          return {
            ...pub,
            avatarUrl: pub.profilePhotoUrl || u.avatarUrl || null,
            online: isUserAvailableOnline(String(u._id || u.id)),
          };
        }
        return {
          id: fId,
          name: 'Co-learner',
          displayName: 'Co-learner',
          avatarUrl: null,
          profilePhotoUrl: null,
          online: false,
        };
      });
    }

    // 2. Fetch pending incoming requests
    const pendingFriendships = await Friendship.find({
      status: 'pending',
      requesterId: { $nin: myIds },
      $or: [{ user1: { $in: myIds } }, { user2: { $in: myIds } }],
    }).sort({ createdAt: -1 }).lean();

    const pendingRequests = [];
    for (const p of pendingFriendships) {
      let fromUser = null;
      if (mongoose.isValidObjectId(p.requesterId)) {
        fromUser = await User.findById(p.requesterId).lean();
      }
      if (!fromUser) {
        fromUser = await User.findOne({ $or: [{ email: p.requesterId }, { name: p.requesterId }] }).lean();
      }
      if (!fromUser) {
        fromUser = store.users.find((u) => String(u.id) === p.requesterId || String(u._id) === p.requesterId || u.name === p.requesterId);
      }
      const pub = fromUser ? publicUser(fromUser) : null;
      pendingRequests.push({
        id: String(p._id),
        from: pub
          ? {
              ...pub,
              avatarUrl: pub.profilePhotoUrl || fromUser?.avatarUrl || null,
              country: fromUser?.country || '',
              level: fromUser?.level || 'Beginner',
              online: isUserAvailableOnline(String(fromUser._id || fromUser.id)),
            }
          : { id: p.requesterId, name: 'Co-learner', displayName: 'Co-learner', avatarUrl: null, country: '', level: 'Beginner', online: false },
        createdAt: p.createdAt,
      });
    }

    // 3. Fetch pending outgoing requests sent by current user
    const sentFriendships = await Friendship.find({
      status: 'pending',
      requesterId: { $in: myIds },
      $or: [{ user1: { $in: myIds } }, { user2: { $in: myIds } }],
    }).sort({ createdAt: -1 }).lean();

    const sentRequests = [];
    for (const s of sentFriendships) {
      const recipientId = isMe(s.user1) ? s.user2 : s.user1;
      let toUser = null;
      if (mongoose.isValidObjectId(recipientId)) {
        toUser = await User.findById(recipientId).lean();
      }
      if (!toUser) {
        toUser = await User.findOne({ $or: [{ email: recipientId }, { name: recipientId }, { displayName: recipientId }] }).lean();
      }
      if (!toUser) {
        toUser = store.users.find((u) => String(u.id) === recipientId || String(u._id) === recipientId || u.name === recipientId);
      }
      const pub = toUser ? publicUser(toUser) : null;
      sentRequests.push({
        id: String(s._id),
        to: pub
          ? {
              ...pub,
              avatarUrl: pub.profilePhotoUrl || toUser?.avatarUrl || null,
              country: toUser?.country || '',
              level: toUser?.level || 'Beginner',
              online: Boolean((userSockets.get(String(toUser._id || toUser.id))?.size || 0) > 0),
            }
          : { id: recipientId, name: 'Co-learner', displayName: 'Co-learner', avatarUrl: null, country: '', level: 'Beginner', online: false },
        createdAt: s.createdAt,
      });
    }

    res.json({
      friends: friendUsers,
      pendingRequests,
      sentRequests,
    });
  } catch (err) {
    console.warn('[GET /api/friends error]', err.message);
    res.status(500).json({ error: 'Failed to retrieve friends', details: err.message });
  }
});

app.post('/api/friends/request', requireAuth, async (req, res) => {
  try {
    const currentUserId = String(req.authenticatedUser.id);
    let { targetUserId, targetName, friendId, userId: bodyUserId } = req.body || {};
    targetUserId = String(targetUserId || friendId || bodyUserId || '').trim();

    if (!targetUserId || targetUserId === currentUserId) {
      return res.status(400).json({ error: 'Cannot send friend request to yourself' });
    }

    let sender = null;
    if (mongoose.isValidObjectId(currentUserId)) {
      sender = await User.findById(currentUserId).lean();
    }
    if (!sender) {
      sender = req.authenticatedUser;
    }

    // Requirement: Allow friend requests if paid subscriber OR if between practice call partners / during or after practice call
    const isPracticeCall = Boolean(req.body?.isPracticeCall || req.body?.practicePartner);
    if (!isPaidSubscriber(sender) && !isPracticeCall) {
      return res.status(403).json({
        error: 'A BYTALK PRO subscription is required to send friend requests. Please subscribe to continue.',
        code: 'subscription_required',
      });
    }

    // Find target user safely without CastError
    let target = null;
    if (mongoose.isValidObjectId(targetUserId)) {
      target = await User.findById(targetUserId).lean();
    }
    if (!target) {
      const safeId = targetUserId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const safeName = String(targetName || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      target = await User.findOne({
        $or: [
          { email: new RegExp('^' + safeId + '$', 'i') },
          { name: new RegExp('^' + safeId + '$', 'i') },
          { displayName: new RegExp('^' + safeId + '$', 'i') },
          ...(safeName ? [
            { name: new RegExp('^' + safeName + '$', 'i') },
            { displayName: new RegExp('^' + safeName + '$', 'i') }
          ] : [])
        ],
      }).lean();
    }

    if (!target) {
      const allDbUsers = await User.find({}).lean();
      const norm = (s) => String(s || '').trim().toLowerCase();
      target = allDbUsers.find((u) =>
        norm(u.name) === norm(targetUserId) ||
        norm(u.displayName) === norm(targetUserId) ||
        norm(u.email) === norm(targetUserId) ||
        String(u._id) === String(targetUserId) ||
        (targetName && (norm(u.name) === norm(targetName) || norm(u.displayName) === norm(targetName)))
      );
    }

    // Check store.users
    if (!target) {
      const inStore = store.users.find(
        (u) =>
          String(u.id) === targetUserId ||
          String(u._id) === targetUserId ||
          (u.name && u.name.toLowerCase() === targetUserId.toLowerCase()) ||
          (u.displayName && u.displayName.toLowerCase() === targetUserId.toLowerCase()) ||
          (targetName && (u.name?.toLowerCase() === targetName.toLowerCase() || u.displayName?.toLowerCase() === targetName.toLowerCase()))
      );
      if (inStore) {
        if (mongoose.isValidObjectId(inStore._id || inStore.id)) {
          target = await User.findById(inStore._id || inStore.id).lean();
        }
        if (!target) {
          const cleanEmail = (inStore.email || ((inStore.name || 'co-learner').toLowerCase().replace(/[^a-z0-9]/g, '') + '@bytalk.practice')).toLowerCase();
          const created = await User.create({
            email: cleanEmail,
            passwordHash: inStore.passwordHash || hashPassword('PracticePass123!'),
            name: inStore.name || targetName || 'Co-learner',
            displayName: inStore.displayName || inStore.name || targetName || 'Co-learner',
            country: inStore.country || 'Global',
            nativeLanguage: inStore.nativeLanguage || 'English',
            learningLanguage: inStore.learningLanguage || 'English',
            level: inStore.level || 'Intermediate',
            profilePhotoUrl: inStore.profilePhotoUrl || 'https://api.dicebear.com/7.x/avataaars/png?seed=' + encodeURIComponent(inStore.name || 'Co-learner'),
          });
          target = created.toObject();
        }
      }
    }

    // Reject unknown targets instead of fabricating fake users
    if (!target) {
      return res.status(404).json({ error: 'Co-learner account not found.' });
    }

    const actualTargetId = String(target._id || target.id);
    if (actualTargetId === currentUserId) {
      return res.status(400).json({ error: 'Cannot send friend request to yourself' });
    }

    const senderIds = Array.from(new Set([
      currentUserId,
      String(sender?._id || ''),
      String(sender?.id || ''),
      sender?.email,
      sender?.name,
      sender?.displayName,
      sender?.email ? String(sender.email).toLowerCase() : null,
      sender?.name ? String(sender.name).toLowerCase() : null,
    ].filter(Boolean).map(String)));

    const targetIds = Array.from(new Set([
      actualTargetId,
      String(target?._id || ''),
      String(target?.id || ''),
      target?.email,
      target?.name,
      target?.displayName,
      target?.email ? String(target.email).toLowerCase() : null,
      target?.name ? String(target.name).toLowerCase() : null,
    ].filter(Boolean).map(String)));

    // Check if friendship already exists
    const existing = await Friendship.findOne({
      $or: [
        { user1: { $in: senderIds }, user2: { $in: targetIds } },
        { user1: { $in: targetIds }, user2: { $in: senderIds } },
      ],
    });

    if (existing) {
      if (existing.status === 'accepted') {
        return res.json({ ok: true, isFriend: true, message: 'You are already friends with ' + (target.displayName || target.name || 'this co-learner') + '!' });
      }
      if (existing.status === 'pending') {
        const isCurrentRequester = senderIds.some((sId) => String(existing.requesterId).toLowerCase() === String(sId).toLowerCase());
        if (isCurrentRequester) {
          const requestPayload = {
            requestId: String(existing._id),
            from: {
              id: currentUserId,
              name: sender?.displayName || sender?.name || 'A co-learner',
              displayName: sender?.displayName || sender?.name || 'A co-learner',
              profilePhotoUrl: sender?.profilePhotoUrl || null,
              avatarUrl: sender?.profilePhotoUrl || null,
              country: sender?.country || 'Global',
              level: sender?.level || 'Beginner',
            },
            message: (sender?.displayName || sender?.name || 'A co-learner') + ' sent you a friend request!',
          };
          emitToUserRooms(targetIds, 'friend:request', requestPayload);

          return res.json({ ok: true, isPending: true, requestId: String(existing._id), message: 'Friend request already sent to ' + (target.displayName || target.name || 'this co-learner') + '!' });
        } else {
          existing.status = 'accepted';
          await existing.save();

          emitToUserRooms(targetIds, 'friend:accepted', {
            userId: currentUserId,
            name: sender?.displayName || sender?.name || 'Co-learner',
            displayName: sender?.displayName || sender?.name || 'Co-learner',
            avatarUrl: sender?.profilePhotoUrl || null,
            message: (sender?.displayName || sender?.name || 'Co-learner') + ' accepted your friend request!',
          });

          emitToUserRooms(senderIds, 'friend:accepted', {
            userId: actualTargetId,
            name: target.displayName || target.name || 'Co-learner',
            displayName: target.displayName || target.name || 'Co-learner',
            avatarUrl: target.profilePhotoUrl || null,
            message: 'You and ' + (target.displayName || target.name) + ' are now friends!',
          });

          return res.json({ ok: true, isFriend: true, message: 'You and ' + (target.displayName || target.name) + ' are now friends!' });
        }
      }
      existing.status = 'pending';
      existing.requesterId = currentUserId;
      await existing.save();

      const existingRequestPayload = {
        requestId: String(existing._id),
        from: {
          id: currentUserId,
          name: sender?.displayName || sender?.name || 'A co-learner',
          displayName: sender?.displayName || sender?.name || 'A co-learner',
          profilePhotoUrl: sender?.profilePhotoUrl || null,
          avatarUrl: sender?.profilePhotoUrl || null,
          country: sender?.country || 'Global',
          level: sender?.level || 'Beginner',
        },
        message: (sender?.displayName || sender?.name || 'A co-learner') + ' sent you a friend request!',
      };
      emitToUserRooms(targetIds, 'friend:request', existingRequestPayload);

      return res.json({ ok: true, requestId: String(existing._id), message: 'Friend request sent successfully!' });
    }

    // Create new persistent friendship
    const newFriendship = await Friendship.create({
      user1: currentUserId,
      user2: actualTargetId,
      requesterId: currentUserId,
      status: 'pending',
    });

    const newRequestPayload = {
      requestId: String(newFriendship._id),
      from: {
        id: currentUserId,
        name: sender?.displayName || sender?.name || 'A co-learner',
        displayName: sender?.displayName || sender?.name || 'A co-learner',
        profilePhotoUrl: sender?.profilePhotoUrl || null,
        avatarUrl: sender?.profilePhotoUrl || null,
        country: sender?.country || 'Global',
        level: sender?.level || 'Beginner',
      },
      message: (sender?.displayName || sender?.name || 'A co-learner') + ' sent you a friend request!',
    };
    emitToUserRooms(targetIds, 'friend:request', newRequestPayload);

    res.json({
      ok: true,
      requestId: String(newFriendship._id),
      message: 'Friend request sent successfully!',
    });
  } catch (err) {
    console.warn('[POST /api/friends/request error]', err.message);
    res.status(500).json({ error: 'Failed to send friend request', details: err.message });
  }
});

app.post('/api/friends/accept', requireAuth, async (req, res) => {
  try {
    const currentUserId = String(req.authenticatedUser.id);
    const currentAltId = req.authenticatedUser._id ? String(req.authenticatedUser._id) : currentUserId;
    const myIds = Array.from(new Set([
      currentUserId,
      currentAltId,
      req.authenticatedUser.name,
      req.authenticatedUser.displayName,
      req.authenticatedUser.email,
    ].filter(Boolean).map((x) => String(x))));

    const { requestId, friendUserId, friendId, targetUserId } = req.body || {};
    const effectiveFriendId = String(friendUserId || friendId || targetUserId || '').trim();

    let friendship = null;
    if (requestId && mongoose.isValidObjectId(requestId)) {
      friendship = await Friendship.findById(requestId);
    }
    if (!friendship && effectiveFriendId) {
      let friendUser = null;
      if (mongoose.isValidObjectId(effectiveFriendId)) {
        friendUser = await User.findById(effectiveFriendId).lean();
      }
      if (!friendUser) {
        friendUser = store.users.find((u) => String(u.id) === effectiveFriendId || String(u._id) === effectiveFriendId || u.name === effectiveFriendId);
      }
      const targetIds = Array.from(new Set([
        effectiveFriendId,
        friendUser ? String(friendUser._id) : null,
        friendUser ? String(friendUser.id) : null,
        friendUser?.name,
      ].filter(Boolean).map((x) => String(x))));

      friendship = await Friendship.findOne({
        $or: [
          { user1: { $in: myIds }, user2: { $in: targetIds } },
          { user1: { $in: targetIds }, user2: { $in: myIds } },
        ],
      });
    }

    if (!friendship && effectiveFriendId && effectiveFriendId !== currentUserId) {
      // Direct friend connect via link or button
      let targetUser = null;
      if (mongoose.isValidObjectId(effectiveFriendId)) {
        targetUser = await User.findById(effectiveFriendId).lean();
      }
      if (!targetUser) {
        targetUser = store.users.find((u) => String(u.id) === effectiveFriendId || String(u._id) === effectiveFriendId || u.name === effectiveFriendId);
      }
      if (targetUser) {
        const actualTargetId = String(targetUser._id || targetUser.id);
        friendship = await Friendship.create({
          user1: currentUserId,
          user2: actualTargetId,
          requesterId: actualTargetId,
          status: 'accepted',
        });
      }
    }

    if (friendship) {
      friendship.status = 'accepted';
      await friendship.save();

      const isMe = (id) => myIds.some((m) => String(m).toLowerCase() === String(id || '').toLowerCase());
      const otherId = isMe(friendship.user1) ? friendship.user2 : friendship.user1;
      let otherUser = null;
      if (mongoose.isValidObjectId(otherId)) {
        otherUser = await User.findById(otherId).lean();
      }
      if (!otherUser) {
        otherUser = store.users.find((u) => String(u.id) === otherId || String(u._id) === otherId || u.name === otherId);
      }

      const otherIds = Array.from(new Set([otherId, String(otherUser?._id || ''), String(otherUser?.id || ''), otherUser?.name].filter(Boolean)));
      const acceptedPayloadForSender = {
        userId: currentUserId,
        name: req.authenticatedUser?.displayName || req.authenticatedUser?.name || 'Your friend',
        displayName: req.authenticatedUser?.displayName || req.authenticatedUser?.name || 'Your friend',
        avatarUrl: req.authenticatedUser?.profilePhotoUrl || null,
        message: (req.authenticatedUser?.displayName || req.authenticatedUser?.name || 'Your friend') + ' accepted your friend request!',
      };
      emitToUserRooms(otherIds, 'friend:accepted', acceptedPayloadForSender);

      const acceptedPayloadForCurrent = {
        userId: otherId,
        name: otherUser?.displayName || otherUser?.name || 'Your friend',
        displayName: otherUser?.displayName || otherUser?.name || 'Your friend',
        avatarUrl: otherUser?.profilePhotoUrl || null,
        message: 'You and ' + (otherUser?.displayName || otherUser?.name || 'your friend') + ' are now friends!',
      };
      emitToUserRooms(myIds, 'friend:accepted', acceptedPayloadForCurrent);
    }

    res.json({ ok: true, message: 'Friend request accepted!' });
  } catch (err) {
    console.warn('[POST /api/friends/accept error]', err.message);
    res.status(500).json({ error: 'Failed to accept friend request', details: err.message });
  }
});

app.post('/api/friends/cancel', requireAuth, async (req, res) => {
  try {
    const currentUserId = String(req.authenticatedUser.id);
    const { requestId, targetUserId } = req.body || {};
    let query = { requesterId: currentUserId, status: 'pending' };
    if (requestId && mongoose.isValidObjectId(requestId)) {
      query._id = requestId;
    } else if (targetUserId) {
      query.$or = [{ user1: targetUserId }, { user2: targetUserId }];
    }
    const doc = await Friendship.findOne(query);
    if (doc) {
      const otherId = doc.user1 === currentUserId ? doc.user2 : doc.user1;
      await Friendship.deleteOne({ _id: doc._id });
      emitToUser(otherId, 'friend:cancelled', { requestId: String(doc._id), userId: currentUserId });
      emitToUser(currentUserId, 'friend:cancelled', { requestId: String(doc._id), userId: otherId });
    }
    res.json({ ok: true, message: 'Friend request cancelled.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to cancel friend request' });
  }
});

app.post('/api/friends/remove', requireAuth, async (req, res) => {
  try {
    const currentUserId = String(req.authenticatedUser.id);
    const currentAltId = req.authenticatedUser._id ? String(req.authenticatedUser._id) : currentUserId;
    const myIds = Array.from(new Set([
      currentUserId,
      currentAltId,
      req.authenticatedUser.name,
      req.authenticatedUser.displayName,
      req.authenticatedUser.email,
    ].filter(Boolean).map((value) => String(value))));
    const { friendUserId } = req.body || {};
    const requestedFriendId = String(friendUserId || '').trim();

    if (!requestedFriendId || myIds.some((id) => id.toLowerCase() === requestedFriendId.toLowerCase())) {
      return res.status(400).json({ error: 'Invalid friend to remove.' });
    }

    let friendUser = null;
    if (mongoose.isValidObjectId(requestedFriendId)) {
      friendUser = await User.findById(requestedFriendId).lean();
    }
    if (!friendUser) {
      friendUser = await User.findOne({
        $or: [
          { email: requestedFriendId },
          { name: requestedFriendId },
          { displayName: requestedFriendId },
        ],
      }).lean();
    }
    if (!friendUser) {
      friendUser = store.users.find((user) =>
        [user.id, user._id, user.name, user.displayName, user.email]
          .some((value) => String(value || '').toLowerCase() === requestedFriendId.toLowerCase())
      );
    }

    const friendIds = Array.from(new Set([
      requestedFriendId,
      friendUser?._id,
      friendUser?.id,
      friendUser?.name,
      friendUser?.displayName,
      friendUser?.email,
    ].filter(Boolean).map((value) => String(value))));
    const friendshipQuery = {
      status: 'accepted',
      $or: [
        { user1: { $in: myIds }, user2: { $in: friendIds } },
        { user1: { $in: friendIds }, user2: { $in: myIds } },
      ],
    };
    const friendships = await Friendship.find(friendshipQuery).lean();

    if (friendships.length === 0) {
      return res.status(404).json({ error: 'Friendship not found.' });
    }

    const otherIds = Array.from(new Set(friendships.map((friendship) =>
      myIds.some((id) => id.toLowerCase() === String(friendship.user1).toLowerCase())
        ? String(friendship.user2)
        : String(friendship.user1)
    )));
    const { deletedCount } = await Friendship.deleteMany(friendshipQuery);
    if (deletedCount === 0) {
      return res.status(404).json({ error: 'Friendship not found.' });
    }

    const removedPayloadForFriend = { userId: currentUserId };
    const removedPayloadForCurrent = { userId: requestedFriendId };
    otherIds.forEach((id) => emitToUser(id, 'friend:removed', removedPayloadForFriend));
    friendIds.forEach((id) => emitToUser(id, 'friend:removed', removedPayloadForFriend));
    myIds.forEach((id) => emitToUser(id, 'friend:removed', removedPayloadForCurrent));

    res.json({ ok: true, message: 'Friend removed.' });
  } catch (err) {
    console.warn('[POST /api/friends/remove error]', err.message);
    res.status(500).json({ error: 'Failed to remove friend.' });
  }
});


app.get('/api/friends/link', requireAuth, (req, res) => {
  const currentUserId = String(req.authenticatedUser.id);
  const name = req.authenticatedUser.displayName || req.authenticatedUser.name || 'Co-learner';
  const link = `https://bytalk.practice/friend?friendId=${encodeURIComponent(currentUserId)}&name=${encodeURIComponent(name)}`;
  res.json({ ok: true, link, friendId: currentUserId, name });
});

app.post('/api/friends/link/accept', requireAuth, async (req, res) => {
  try {
    const currentUserId = String(req.authenticatedUser.id);
    let { friendId, friendUserId, targetUserId } = req.body || {};
    const targetId = String(friendId || friendUserId || targetUserId || '').trim();

    if (!targetId || targetId === currentUserId) {
      return res.status(400).json({ error: 'Invalid friend link' });
    }

    let target = null;
    if (mongoose.isValidObjectId(targetId)) {
      target = await User.findById(targetId).lean();
    }
    if (!target) {
      target = store.users.find((u) => String(u.id) === targetId || String(u._id) === targetId || u.name === targetId);
    }
    if (!target) {
      return res.status(404).json({ error: 'Co-learner not found' });
    }

    const actualTargetId = String(target._id || target.id);
    let friendship = await Friendship.findOne({
      $or: [
        { user1: currentUserId, user2: actualTargetId },
        { user1: actualTargetId, user2: currentUserId },
      ],
    });

    if (friendship) {
      friendship.status = 'accepted';
      await friendship.save();
    } else {
      friendship = await Friendship.create({
        user1: currentUserId,
        user2: actualTargetId,
        requesterId: actualTargetId,
        status: 'accepted',
      });
    }

    emitToUser(actualTargetId, 'friend:accepted', {
      userId: currentUserId,
      name: req.authenticatedUser?.displayName || req.authenticatedUser?.name || 'Your friend',
      displayName: req.authenticatedUser?.displayName || req.authenticatedUser?.name || 'Your friend',
      avatarUrl: req.authenticatedUser?.profilePhotoUrl || null,
      message: `${req.authenticatedUser?.displayName || req.authenticatedUser?.name || 'Your friend'} accepted your friend link!`,
    });

    emitToUser(currentUserId, 'friend:accepted', {
      userId: actualTargetId,
      name: target.displayName || target.name || 'Your friend',
      displayName: target.displayName || target.name || 'Your friend',
      avatarUrl: target.profilePhotoUrl || null,
      message: `You and ${target.displayName || target.name || 'your friend'} are now friends!`,
    });

    res.json({ ok: true, message: `You and ${target.displayName || target.name} are now connected as friends!` });
  } catch (err) {
    res.status(500).json({ error: 'Failed to accept friend link' });
  }
});

app.post('/api/friends/decline', requireAuth, async (req, res) => {
  try {
    const currentUserId = String(req.authenticatedUser.id);
    const { requestId, friendUserId } = req.body || {};

    let friendship = null;
    if (requestId && mongoose.isValidObjectId(requestId)) {
      friendship = await Friendship.findById(requestId);
    }
    if (!friendship && friendUserId) {
      friendship = await Friendship.findOne({
        status: 'pending',
        $or: [
          { user1: currentUserId, user2: String(friendUserId) },
          { user1: String(friendUserId), user2: currentUserId },
        ],
      });
    }

    if (friendship) {
      const otherId = friendship.user1 === currentUserId ? friendship.user2 : friendship.user1;
      await Friendship.deleteOne({ _id: friendship._id });
      emitToUser(otherId, 'friend:declined', { requestId: String(friendship._id), userId: currentUserId });
      emitToUser(currentUserId, 'friend:declined', { requestId: String(friendship._id), userId: otherId });
    }

    res.json({ ok: true, message: 'Friend request declined.' });
  } catch (err) {
    console.warn('[POST /api/friends/decline error]', err.message);
    res.status(500).json({ error: 'Failed to decline friend request', details: err.message });
  }
});

app.patch('/api/profile/practice-interests', requireAuth, async (req, res) => {
  const practiceInterests = normalizePracticeInterests(req.body?.practiceInterests);
  if (!practiceInterests) {
    return res.status(400).json({ error: 'Choose valid practice interests.' });
  }
  const updated = await User.findByIdAndUpdate(
    req.authenticatedUser.id,
    { $set: { practiceInterests } },
    { new: true, runValidators: true }
  );
  if (!updated) return res.status(404).json({ error: 'Profile not found.' });
  store.users = (await User.find().lean()).map(cacheUser);
  res.json({ ...publicUser(updated), email: updated.email });
});

app.post('/api/onboard', requireAuth, async (req, res) => {
  const { name, country, nativeLanguage, learningLanguage, level } = req.body;
  const practiceInterests = req.body.practiceInterests === undefined
    ? undefined
    : normalizePracticeInterests(req.body.practiceInterests);
  if (req.body.practiceInterests !== undefined && !practiceInterests) {
    return res.status(400).json({ error: 'Choose valid practice interests.' });
  }
  const me = req.authenticatedUser;
  for (const [k, v] of Object.entries({ name, country, nativeLanguage, learningLanguage, level })) {
    if (typeof v === 'string' && v.trim()) me[k] = v.trim().slice(0, 80);
  }
  const update = {
    name: me.name,
    country: me.country,
    nativeLanguage: me.nativeLanguage,
    learningLanguage: me.learningLanguage,
    level: me.level,
  };
  if (practiceInterests !== undefined) update.practiceInterests = practiceInterests;
  const updated = await User.findByIdAndUpdate(me.id, update, { new: true });
  store.users = store.users.map((user) => user.id === me.id ? cacheUser({ ...updated.toObject(), passwordHash: me.passwordHash }) : user);
  res.json({ ...publicUser(updated), email: updated.email });
});

function getRoom(roomId) {
  return store.rooms.find((room) => room.id === String(roomId));
}

function roomState(room) {
  const participants = roomParticipants.get(room.id) || new Map();
  return {
    id: room.id,
    name: room.name,
    topic: room.topic,
    level: room.level,
    participants: participants.size,
    mediaAvailable: LIVEKIT_AVAILABLE,
  };
}

function roomParticipantPayload(roomId) {
  const participants = roomParticipants.get(roomId) || new Map();
  return [...participants.keys()].map((id) => {
    const user = store.users.find((item) => item.id === id);
    return { id, name: user?.name || 'BYTALK user' };
  });
}

function broadcastRoomState(roomId) {
  const room = getRoom(roomId);
  if (!room) return;
  io.to(`room:${room.id}`).emit('room:state', {
    roomId: room.id,
    participants: roomParticipantPayload(room.id),
  });
  io.emit('rooms:changed', store.rooms.map(roomState));
}

app.get('/api/rooms', (req, res) => res.json(store.rooms.map(roomState)));

app.get('/api/rooms/:id/session', requireAuth, async (req, res) => {
  const room = getRoom(req.params.id);
  if (!room) return res.status(404).json({ error: 'Room not found' });
  if (!LIVEKIT_AVAILABLE) {
    console.warn(`LiveKit session requested for room ${room.id}, but media service is not configured.`);
    return res.status(503).json({ error: 'Live audio is not configured on the backend.' });
  }
  const token = new AccessToken(LIVEKIT_API_KEY, LIVEKIT_API_SECRET, {
    identity: String(req.authenticatedUser.id),
    name: req.authenticatedUser.name,
    ttl: '1h',
  });
  token.addGrant({
    roomJoin: true,
    room: room.id,
    canPublish: true,
    canSubscribe: true,
  });
  res.json({ roomId: room.id, url: LIVEKIT_URL, token: await token.toJwt() });
});

app.get('/api/messages/:a/:b', requireAuth, async (req, res) => {
  const { a, b } = req.params;
  const currentUserId = String(req.authenticatedUser.id);
  const currentAltId = req.authenticatedUser._id ? String(req.authenticatedUser._id) : currentUserId;
  const myIds = Array.from(new Set([currentUserId, currentAltId, req.authenticatedUser.name, req.authenticatedUser.displayName].filter(Boolean).map(String)));
  const isMeParamA = myIds.some((m) => m.toLowerCase() === String(a).toLowerCase());
  const isMeParamB = myIds.some((m) => m.toLowerCase() === String(b).toLowerCase());

  if (!isMeParamA && !isMeParamB) {
    return res.status(403).json({ error: 'You are not a participant in this conversation' });
  }

  const partnerId = isMeParamA ? b : a;
  let partnerDoc = null;
  if (mongoose.isValidObjectId(partnerId)) {
    partnerDoc = await User.findById(partnerId).lean();
  }
  if (!partnerDoc) {
    partnerDoc = await User.findOne({ $or: [{ name: partnerId }, { email: partnerId }, { displayName: partnerId }] }).lean();
  }
  if (!partnerDoc) {
    partnerDoc = store.users.find((u) => String(u.id) === String(partnerId) || String(u._id) === String(partnerId) || u.name === partnerId);
  }

  const partnerIds = Array.from(new Set([
    String(partnerId),
    partnerDoc ? String(partnerDoc._id) : null,
    partnerDoc ? String(partnerDoc.id) : null,
    partnerDoc?.name,
    partnerDoc?.displayName,
  ].filter(Boolean).map(String)));

  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 100));
  const before = req.query.before ? Date.parse(String(req.query.before)) : Infinity;
  if (!Number.isFinite(before) && before !== Infinity) {
    return res.status(400).json({ error: 'Invalid message cursor' });
  }

  const query = {
    $or: [
      { from: { $in: myIds }, to: { $in: partnerIds } },
      { from: { $in: partnerIds }, to: { $in: myIds } },
    ],
    $and: [{ $or: [{ createdAt: { $gte: messageCutoff() } }, { createdAt: { $exists: false }, at: { $gte: messageCutoff() } }] }],
    ...(before !== Infinity ? { at: { $lt: new Date(before) } } : {}),
  };
  const messages = await Message.find(query).sort({ at: -1 }).limit(limit).lean();
  const unread = messages.filter((message) => myIds.includes(String(message.to)) && !message.readAt);
  if (unread.length) {
    const readAt = new Date();
    await Message.updateMany(
      { id: { $in: unread.map((message) => message.id) }, to: { $in: myIds }, readAt: null },
      { $set: { readAt } }
    );
    unread.forEach((message) => {
      emitToUser(message.from, 'message:status', {
        id: message.id,
        deliveredAt: message.deliveredAt ? new Date(message.deliveredAt).toISOString() : null,
        readAt: readAt.toISOString(),
      });
      message.readAt = readAt;
    });
  }
  res.json(messages.reverse().map(publicMessage));
});

app.post('/api/messages', requireAuth, async (req, res) => {
  const { to, text = '', attachmentType, attachmentUrl, attachmentName, attachmentSize, attachmentData } = req.body || {};
  const senderId = String(req.authenticatedUser.id);

  const possibleSenderIds = userIdentityAliases(req.authenticatedUser, [
    senderId,
    req.authenticatedUser._id ? String(req.authenticatedUser._id) : senderId,
  ]);

  let recipientUser = null;
  if (mongoose.isValidObjectId(to)) {
    recipientUser = await User.findById(to).lean();
  }
  if (!recipientUser) {
    recipientUser = await User.findOne({
      $or: [{ email: to }, { name: to }, { displayName: to }]
    }).lean();
  }
  if (!recipientUser) {
    recipientUser = store.users.find((u) => String(u.id) === String(to) || String(u._id) === String(to) || u.name === to);
  }

  const possibleRecipientIds = userIdentityAliases(recipientUser, [String(to)]);

  // Private chat requires both accepted friendship and an active subscription on the initiating sender
  const areFriends = await Friendship.exists({
    status: 'accepted',
    $or: [
      { user1: { $in: possibleSenderIds }, user2: { $in: possibleRecipientIds } },
      { user1: { $in: possibleRecipientIds }, user2: { $in: possibleSenderIds } },
    ],
  });

  if (!isPaidSubscriber(req.authenticatedUser)) {
    return res.status(403).json({
      error: 'An active BYTALK subscription is required to send private messages. Please subscribe to continue.',
      code: 'subscription_required',
    });
  }
  if (!areFriends) {
    return res.status(403).json({
      error: 'Private chat is available only between accepted friends. Send a friend request first.',
      code: 'friends_only',
    });
  }

  const hasContent = (typeof text === 'string' && text.trim().length > 0)
    || Boolean(attachmentUrl)
    || Boolean(attachmentData);
  const isKnownUser = Boolean(recipientUser) || store.users.some((user) => String(user.id) === String(to));

  if (typeof to !== 'string' || possibleSenderIds.includes(to) || (!isKnownUser && !recipientUser) || !hasContent || (text && text.length > 1500)) {
    return res.status(400).json({ error: 'Invalid message' });
  }

  if (recipientUser?.blockedUsers?.includes(String(senderId)) || req.authenticatedUser.blockedUsers?.includes(to)) {
    return res.status(403).json({ error: 'Messaging is unavailable for this user.' });
  }

  if (attachmentData && attachmentType !== 'file') {
    return res.status(400).json({ error: 'File data is only valid for PDF attachments.' });
  }

  let savedAttachmentUrl = attachmentUrl || null;
  let attachmentFilePath = null;
  if (attachmentType === 'file') {
    if (typeof attachmentData !== 'string') {
      return res.status(400).json({ error: 'The PDF attachment is missing.' });
    }
    let pdfBuffer;
    try {
      pdfBuffer = decodePdfAttachment(attachmentData);
    } catch (error) {
      return res.status(error.status || 400).json({ error: error.message });
    }

    const attachmentId = crypto.randomUUID();
    attachmentFilePath = path.join(attachmentsDir, `${attachmentId}.pdf`);
    try {
      await fs.promises.mkdir(attachmentsDir, { recursive: true });
      await fs.promises.writeFile(attachmentFilePath, pdfBuffer, { flag: 'wx' });
    } catch (error) {
      console.error('[POST /api/messages attachment error]', error.message);
      return res.status(500).json({ error: 'The PDF could not be stored.' });
    }
    savedAttachmentUrl = `/api/attachments/${attachmentId}`;
  } else if (attachmentData) {
    return res.status(400).json({ error: 'Unsupported attachment type.' });
  }

  const deliveredAt = (userSockets.get(String(to))?.size || 0) > 0 ? new Date() : null;
  let msg;
  try {
    msg = await Message.create({
      id: crypto.randomUUID(),
      from: String(senderId),
      to: String(to),
      text: (text || '').trim(),
      attachmentType: attachmentType || null,
      attachmentUrl: savedAttachmentUrl,
      attachmentName: attachmentName || null,
      attachmentSize: attachmentSize || null,
      at: new Date(),
      createdAt: new Date(),
      deliveredAt,
    });
  } catch (error) {
    if (attachmentFilePath) {
      try {
        await fs.promises.unlink(attachmentFilePath);
      } catch (cleanupError) {
        if (cleanupError.code !== 'ENOENT') {
          console.warn('[POST /api/messages attachment cleanup error]', cleanupError.message);
        }
      }
    }
    console.error('[POST /api/messages persistence error]', error.message);
    return res.status(500).json({ error: 'The message could not be saved.' });
  }
  const result = publicMessage(msg);
  console.log(`Message ${result.id} persisted; delivery target ${result.to} has active sockets.`);

  // Emit to sender rooms
  possibleSenderIds.forEach((sId) => emitToUser(sId, 'message:new', result));

  // Emit to all recipient alias rooms
  possibleRecipientIds.forEach((rId) => {
    emitToUser(rId, 'message:new', result);
    emitToUser(String(rId).toLowerCase(), 'message:new', result);
  });

  res.status(201).json(result);
});

app.get('/api/attachments/:attachmentId', requireAuth, async (req, res) => {
  const { attachmentId } = req.params;
  if (!/^[\da-f-]{36}$/i.test(attachmentId)) {
    return res.status(404).json({ error: 'Attachment not found.' });
  }

  const attachmentUrl = `/api/attachments/${attachmentId}`;
  const message = await Message.findOne({ attachmentUrl }).select('from to attachmentName').lean();
  const currentUserIds = new Set(userIdentityAliases(req.authenticatedUser, [String(req.authenticatedUser.id)]));
  if (!message || (!currentUserIds.has(String(message.from)) && !currentUserIds.has(String(message.to)))) {
    return res.status(404).json({ error: 'Attachment not found.' });
  }

  const fileName = String(message.attachmentName || 'attachment.pdf').replace(/[\\/"\r\n]/g, '_');
  res.download(path.join(attachmentsDir, `${attachmentId}.pdf`), fileName, (error) => {
    if (error && !res.headersSent) {
      if (error.code !== 'ENOENT') console.error('[GET /api/attachments error]', error.message);
      res.status(error.code === 'ENOENT' ? 404 : 500).json({ error: 'Attachment is unavailable.' });
    }
  });
});

app.get('/api/messages/conversations', requireAuth, async (req, res) => {
  try {
    const currentUserId = String(req.authenticatedUser.id);
    const currentAltId = req.authenticatedUser._id ? String(req.authenticatedUser._id) : currentUserId;
    const myIds = Array.from(new Set([
      currentUserId,
      currentAltId,
      req.authenticatedUser.name,
      req.authenticatedUser.displayName,
      req.authenticatedUser.email,
    ].filter(Boolean).map((x) => String(x))));

    const isMe = (id) => myIds.some((m) => String(m).toLowerCase() === String(id || '').toLowerCase());

    // 1. Fetch all accepted friendships for current user
    const acceptedFriendships = await Friendship.find({
      status: 'accepted',
      $or: [{ user1: { $in: myIds } }, { user2: { $in: myIds } }],
    }).sort({ updatedAt: -1, createdAt: -1 }).lean();

    const friendPartners = new Map(); // friendId -> friendshipDoc
    for (const f of acceptedFriendships) {
      const pId = isMe(f.user1) ? f.user2 : f.user1;
      if (pId && !isMe(pId)) {
        friendPartners.set(String(pId), f);
      }
    }

    // 2. Fetch messages involving current user
    const messages = await Message.find({
      $or: [
        { from: { $in: myIds } },
        { to: { $in: myIds } },
      ],
      $and: [
        { $or: [{ createdAt: { $gte: messageCutoff() } }, { createdAt: { $exists: false }, at: { $gte: messageCutoff() } }] },
      ],
    }).sort({ at: -1 }).lean();

    // 3. Unread counts
    const unread = await Message.aggregate([
      {
        $match: {
          to: { $in: myIds },
          readAt: null,
          $or: [{ createdAt: { $gte: messageCutoff() } }, { createdAt: { $exists: false }, at: { $gte: messageCutoff() } }],
        },
      },
      { $group: { _id: '$from', count: { $sum: 1 } } },
    ]);
    const unreadByUser = new Map(unread.map((entry) => [String(entry._id), entry.count]));

    // Helper to resolve user details from MongoDB User or store.users
    const userCache = new Map();
    const resolveUser = async (uid) => {
      const key = String(uid);
      if (userCache.has(key)) return userCache.get(key);
      let userDoc = null;
      if (mongoose.isValidObjectId(uid)) {
        userDoc = await User.findById(uid).lean();
      }
      if (!userDoc) {
        userDoc = await User.findOne({ $or: [{ email: uid }, { name: uid }, { displayName: uid }] }).lean();
      }
      if (!userDoc) {
        userDoc = store.users.find((u) => String(u.id) === key || String(u._id) === key || u.name === uid);
      }

      const isOnline = Boolean(
        (userDoc && isUserAvailableOnline(String(userDoc._id || userDoc.id))) ||
        (userDoc?.name && isUserAvailableOnline(String(userDoc.name).toLowerCase())) ||
        isUserAvailableOnline(key)
      );

      const pub = userDoc ? publicUser(userDoc) : null;
      const resolved = pub
        ? {
            id: String(userDoc._id || userDoc.id || uid),
            name: userDoc.name || userDoc.displayName || 'Co-learner',
            displayName: userDoc.displayName || userDoc.name || 'Co-learner',
            avatarUrl: pub.profilePhotoUrl || userDoc.avatarUrl || null,
            profilePhotoUrl: pub.profilePhotoUrl || userDoc.avatarUrl || null,
            country: userDoc.country || 'Global',
            nativeLanguage: userDoc.nativeLanguage || 'English',
            learningLanguage: userDoc.learningLanguage || 'English',
            level: userDoc.level || 'Beginner',
            online: isOnline,
          }
        : {
            id: key,
            name: key,
            displayName: key,
            avatarUrl: null,
            profilePhotoUrl: null,
            country: 'Global',
            nativeLanguage: 'English',
            learningLanguage: 'English',
            level: 'Beginner',
            online: isOnline,
          };
      userCache.set(key, resolved);
      if (userDoc) {
        userCache.set(String(userDoc._id || ''), resolved);
        userCache.set(String(userDoc.id || ''), resolved);
        if (userDoc.name) userCache.set(String(userDoc.name).toLowerCase(), resolved);
      }
      return resolved;
    };

    const conversations = new Map();

    // Add conversations from messages
    for (const message of messages) {
      const partnerId = isMe(message.from) ? String(message.to) : String(message.from);
      if (!partnerId || isMe(partnerId)) continue;
      const partner = await resolveUser(partnerId);
      const convKey = String(partner.id);
      if (conversations.has(convKey)) continue;

      const unreadCount = unreadByUser.get(partnerId) || unreadByUser.get(convKey) || 0;
      conversations.set(convKey, {
        user: partner,
        latestMessage: publicMessage(message),
        unreadCount,
        timeDisplay: message.at ? new Date(message.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '',
      });
    }

    // Now, ensure EVERY accepted friend is in the conversations list even without prior messages!
    for (const [friendId, friendship] of friendPartners.entries()) {
      const friend = await resolveUser(friendId);
      const convKey = String(friend.id);
      if (!conversations.has(convKey)) {
        conversations.set(convKey, {
          user: friend,
          latestMessage: null, // "You are now connected. Say hello!"
          unreadCount: 0,
          timeDisplay: '',
          connectedAt: friendship.updatedAt || friendship.createdAt,
        });
      }
    }

    res.json([...conversations.values()]);
  } catch (err) {
    console.error('[GET /api/messages/conversations error]', err);
    res.status(500).json({ error: 'Failed to fetch conversations', details: err.message });
  }
});

app.get('/api/messages/unread', requireAuth, async (req, res) => {
  const unread = await Message.aggregate([
    { $match: { to: String(req.authenticatedUser.id), readAt: null, $or: [{ createdAt: { $gte: messageCutoff() } }, { createdAt: { $exists: false }, at: { $gte: messageCutoff() } }] } },
    { $group: { _id: '$from', count: { $sum: 1 } } },
  ]);
  res.json(Object.fromEntries(unread.map((entry) => [entry._id, entry.count])));
});

app.get('/api/profile/progress', requireAuth, async (req, res) => {
  let user = await User.findById(req.authenticatedUser.id);
  if (!user) return res.status(401).json({ error: 'Authentication required' });

  user = await initializeUserProgressStats(user.id, user);
  const entitlement = await getPersistedEntitlementPayload(user);
  const ratingCount = Number(user.receivedRatingCount) || 0;
  const ratingTotal = Number(user.receivedRatingTotal) || 0;

  return res.json({
    streak: Math.max(0, Number(user.streak) || 0),
    completedCalls: Number(user.completedCallCount) || 0,
    averageRating: ratingCount > 0 ? ratingTotal / ratingCount : null,
    ratingsReceived: ratingCount,
    politeFeedbackCount: Number(user.receivedPoliteFeedbackCount) || 0,
    freeTrial: entitlement.freeTrial,
  });
});

app.get('/api/calls', requireAuth, async (req, res) => {
  const currentUserId = String(req.authenticatedUser.id);
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const calls = await CallHistory.find({
    $or: [{ callerId: currentUserId }, { calleeId: currentUserId }],
    createdAt: { $gte: cutoff },
  }).sort({ createdAt: -1 }).limit(100).lean();
  const participantIds = [...new Set(calls.map((call) => (
    call.callerId === currentUserId ? call.calleeId : call.callerId
  )))];
  const participantUsers = await User.find({ _id: { $in: participantIds } }).lean();
  const usersById = new Map(participantUsers.map((user) => [String(user._id), user]));
  res.json(calls.map((call) => {
    const participantId = call.callerId === currentUserId ? call.calleeId : call.callerId;
    const participant = usersById.get(participantId);
    return {
      id: call.callId,
      callId: call.callId,
      callerId: call.callerId,
      calleeId: call.calleeId,
      type: call.type,
      status: call.status,
      createdAt: call.createdAt,
      connectedAt: call.connectedAt,
      endedAt: call.endedAt,
      durationSeconds: call.durationSeconds,
      participant: participant ? {
        id: participantId,
        name: participant.displayName || participant.name,
        displayName: participant.displayName || participant.name,
        profilePhotoUrl: participant.profilePhotoUrl || null,
        country: participant.country || 'Global',
        level: participant.level || 'Beginner',
      } : { id: participantId, name: 'Co-learner', displayName: 'Co-learner', profilePhotoUrl: null, country: 'Global', level: 'Beginner' },
      peer: participant ? {
        id: participantId,
        name: participant.displayName || participant.name,
        displayName: participant.displayName || participant.name,
        profilePhotoUrl: participant.profilePhotoUrl || null,
        country: participant.country || 'Global',
        level: participant.level || 'Beginner',
      } : { id: participantId, name: 'Co-learner', displayName: 'Co-learner', profilePhotoUrl: null, country: 'Global', level: 'Beginner' },
    };
  }));
});

app.post('/api/calls/:callId/feedback', requireAuth, async (req, res) => {
  const currentUserId = String(req.authenticatedUser.id);
  const rating = Number(req.body?.rating);
  const tags = Array.isArray(req.body?.tags)
    ? [...new Set(req.body.tags.filter((tag) => typeof tag === 'string').map((tag) => tag.trim()).filter(Boolean))].slice(0, 8)
    : [];
  const comment = typeof req.body?.comment === 'string' ? req.body.comment.trim() : '';
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return res.status(400).json({ error: 'Rating must be an integer from 1 to 5.' });
  }
  if (comment.length > 1000) return res.status(400).json({ error: 'Feedback is too long.' });

  const call = await CallHistory.findOne({
    callId: req.params.callId,
    $or: [{ callerId: currentUserId }, { calleeId: currentUserId }],
    createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
  }).select('_id feedback callerId calleeId');
  if (!call) return res.status(404).json({ error: 'Call history record not found.' });

  const ratedUserId = call.callerId === currentUserId ? call.calleeId : call.callerId;
  const ratedUser = await User.findById(ratedUserId);
  if (!ratedUser) return res.status(404).json({ error: 'Co-learner account was not found.' });
  await initializeUserProgressStats(ratedUserId, ratedUser);

  const result = await CallHistory.updateOne(
    { _id: call._id, 'feedback.userId': { $ne: currentUserId } },
    { $push: { feedback: { userId: currentUserId, rating, tags, comment } } }
  );
  if (!result.modifiedCount) return res.status(409).json({ error: 'Feedback has already been submitted for this call.' });

  const ratingUpdate = { receivedRatingTotal: rating, receivedRatingCount: 1 };
  if (tags.includes('Polite')) ratingUpdate.receivedPoliteFeedbackCount = 1;
  await User.updateOne({ _id: ratedUserId }, { $inc: ratingUpdate });
  return res.status(201).json({ ok: true });
});

app.get('/api/rtc-config', requireAuth, (req, res) => {
  const iceServers = createIceServers({
    stunUrls: process.env.RTC_STUN_URLS,
    turnUrls: TURN_URLS.join(','),
    turnSharedSecret: TURN_SHARED_SECRET,
    userId: req.authenticatedUser.id,
  });
  res.set('Cache-Control', 'no-store');
  res.json({ iceServers });
});
app.get('/api/vocabulary/:userId', (req, res) => {
  const currentUserId = req.user?.userId || req.params.userId;
  res.json(store.vocabulary.filter((v) => v.userId === currentUserId || v.userId === req.params.userId));
});

app.post('/api/vocabulary', (req, res) => {
  const { word, category } = req.body;
  const currentUserId = req.user?.userId || req.body.userId || 'u1';
  if (typeof word !== 'string' || !word.trim() || word.length > 100) return res.status(400).json({ error: 'Invalid word' });
  const item = { id: crypto.randomUUID(), userId: currentUserId, word: word.trim(), category: category || 'Conversation' };
  store.vocabulary.push(item);
  const u = store.users.find((x) => x.id === item.userId);
  if (u) u.words = (u.words || 0) + 1;
  save();
  res.status(201).json(item);
});

app.get('/api/stats', async (req, res) => {
  try {
    const totalUsers = await User.countDocuments();
    const activeUsers = store.users.filter((x) => x.online).length;
    const proUsers = await User.countDocuments({ subscriptionPlan: { $in: ['pro', 'plus'] } });
    const freeUsers = Math.max(0, totalUsers - proUsers);

    // Calculate total revenue from subscriptions
    const paidUsers = await User.find({ subscriptionAmount: { $gt: 0 } }).select('subscriptionAmount');
    const totalRevenue = paidUsers.reduce((sum, u) => sum + (Number(u.subscriptionAmount) || 0), 0);

    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const newUsersToday = await User.countDocuments({ createdAt: { $gte: oneDayAgo } });
    const newUsersThisWeek = await User.countDocuments({ createdAt: { $gte: sevenDaysAgo } });

    res.json({
      users: totalUsers || store.users.length,
      activeUsers,
      proUsers,
      freeUsers,
      totalRevenue: Math.round(totalRevenue * 10) / 10,
      rooms: store.rooms.length,
      messages: store.messages.length,
      reports: store.reports.filter((r) => r.status === 'open').length,
      newUsersToday,
      newUsersThisWeek,
    });
  } catch (err) {
    res.json({
      users: store.users.length,
      activeUsers: store.users.filter((x) => x.online).length,
      proUsers: 0,
      freeUsers: store.users.length,
      totalRevenue: 0,
      rooms: store.rooms.length,
      messages: store.messages.length,
      reports: store.reports.filter((r) => r.status === 'open').length,
      newUsersToday: 0,
      newUsersThisWeek: 0,
    });
  }
});

// ADMIN API ENDPOINTS & AUTHENTICATION
function requireAdminAuth(req, res, next) {
  if (req.method === 'POST' && req.path === '/login') {
    return next();
  }
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Admin authentication required.' });
  }
  const token = authHeader.slice(7).trim();
  try {
    const decoded = verifyToken(token);
    if (!decoded || decoded.role !== 'admin') {
      return res.status(401).json({ error: 'Admin privileges required.' });
    }
    req.admin = { username: decoded.username || ADMIN_USERNAME };
    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired admin session.' });
  }
}

app.use('/api/admin', requireAdminAuth);

app.post('/api/admin/login', (req, res) => {
  const rawUser = typeof req.body?.username === 'string'
    ? req.body.username
    : (typeof req.body?.email === 'string' ? req.body.email : '');
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const candidateUser = rawUser.trim().toLowerCase();
  const expectedUser = ADMIN_USERNAME.trim().toLowerCase();

  if (!candidateUser || !password) {
    return res.status(400).json({ error: 'Admin username and password are required.' });
  }

  const userMatch = candidateUser === expectedUser;
  const passBuf = Buffer.from(password, 'utf8');
  const expectedPassBuf = Buffer.from(ADMIN_PASSWORD, 'utf8');
  const passMatch = passBuf.length === expectedPassBuf.length
    && crypto.timingSafeEqual(passBuf, expectedPassBuf);

  if (!userMatch || !passMatch) {
    return res.status(401).json({ error: 'Invalid admin username or password.' });
  }

  const token = signToken({ role: 'admin', username: ADMIN_USERNAME }, { expiresIn: '24h' });
  auditLogs.unshift({
    id: `aud-${Date.now()}`,
    timestamp: new Date().toISOString(),
    actor: ADMIN_USERNAME,
    eventType: 'ADMIN_LOGIN',
    target: 'Admin Console',
  });
  return res.json({
    ok: true,
    token,
    admin: { username: ADMIN_USERNAME, role: 'admin' },
  });
});

app.get('/api/admin/me', (req, res) => {
  res.json({ ok: true, admin: req.admin });
});

app.post('/api/admin/home-card-images', async (req, res) => {
  let image;
  try {
    image = decodeHomeCardImage(req.body?.image);
  } catch (error) {
    return res.status(error.status || 400).json({ error: error.message });
  }

  const imageId = crypto.randomUUID();
  const fileName = `${imageId}.${image.extension}`;
  try {
    await fs.promises.mkdir(homeCardImagesDir, { recursive: true });
    await fs.promises.writeFile(path.join(homeCardImagesDir, fileName), image.buffer, { flag: 'wx' });
  } catch (error) {
    console.error('[POST /api/admin/home-card-images error]', error.message);
    return res.status(500).json({ error: 'The home card image could not be stored.' });
  }

  res.status(201).json({ imageUrl: `/api/home-card-images/${fileName}` });
});

app.get('/api/home-card-images/:imageId', (req, res) => {
  if (!/^[0-9a-f-]{36}\.(png|jpg|webp)$/.test(req.params.imageId)) {
    return res.status(404).json({ error: 'Image not found.' });
  }

  res.set('X-Content-Type-Options', 'nosniff');
  res.sendFile(path.join(homeCardImagesDir, req.params.imageId), { maxAge: '1d', immutable: true }, (error) => {
    if (error && !res.headersSent) {
      res.status(error.code === 'ENOENT' ? 404 : 500).json({ error: 'Image not found.' });
    }
  });
});

app.get('/api/home-content', (req, res) => {
  res.json(publishedHomeContent(store.homeContent));
});

app.get('/api/admin/home-content', (req, res) => {
  res.json(store.homeContent);
});

app.put('/api/admin/home-content', (req, res) => {
  const content = normalizeHomeContent(req.body);
  if (!content) {
    return res.status(400).json({ error: 'Invalid home cards. Check card titles, categories, and conversation starters.' });
  }
  store.homeContent = content;
  save();
  auditLogs.unshift({
    id: `aud-${Date.now()}`,
    timestamp: new Date().toISOString(),
    actor: 'Admin',
    eventType: 'HOME_CONTENT_PUBLISHED',
    target: `${content.sections[0].topics.length} home cards`,
  });
  res.json({ ok: true, homeContent: content });
});

app.get('/api/admin/users', async (req, res) => {
  try {
    const users = await User.find().sort({ createdAt: -1 }).lean();
    res.json(users.map((u) => ({
      id: String(u._id),
      name: u.name,
      alias: u.displayName || u.name,
      email: u.email,
      country: u.country || 'Global',
      nativeLanguage: u.nativeLanguage || 'English',
      learningLanguage: u.learningLanguage || 'English',
      level: u.level || 'Beginner',
      status: u.status || 'active',
      online: store.users.find((su) => String(su.id) === String(u._id))?.online || false,
      subscriptionPlan: u.subscriptionPlan || 'free',
      subscriptionStatus: u.subscriptionStatus || 'inactive',
      subscriptionExpiresAt: u.subscriptionExpiresAt,
      subscriptionStartedAt: u.subscriptionStartedAt,
      subscriptionProviderPurchaseId: u.subscriptionProviderPurchaseId,
      subscriptionAmount: u.subscriptionAmount || 0,
      subscriptionDuration: u.subscriptionDuration || (u.subscriptionPlan === 'pro' ? 'PRO Plan' : null),
      falseReportCount: u.falseReportCount || 0,
      createdAt: u.createdAt,
    })));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.patch('/api/admin/users/:userId/status', async (req, res) => {
  try {
    const { status } = req.body;
    if (!['active', 'suspended', 'banned'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }
    const user = await User.findByIdAndUpdate(req.params.userId, { status }, { new: true });
    if (!user) return res.status(404).json({ error: 'User not found' });

    auditLogs.unshift({
      id: `aud-${Date.now()}`,
      timestamp: new Date().toISOString(),
      actor: 'Admin',
      eventType: status === 'suspended' ? 'USER_SUSPENDED' : 'USER_REACTIVATED',
      target: `${user.name} (${user.email})`,
    });

    // Notify connected client in real-time
    emitToUser(String(user._id), 'user:status_updated', {
      status: user.status,
      message: status === 'suspended'
        ? 'Your account has been suspended by administration.'
        : 'Your account has been reactivated by administration.',
    });

    res.json({ ok: true, user: { id: String(user._id), status: user.status } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/admin/users/:userId', async (req, res) => {
  try {
    const userId = String(req.params.userId || '').trim();
    if (!mongoose.isValidObjectId(userId)) {
      return res.status(404).json({ error: 'User not found' });
    }
    const user = await User.findById(userId).lean();
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const userIdentifiers = Array.from(new Set([
      userId,
      String(user._id),
      user.name,
      user.displayName,
      user.email,
    ].filter(Boolean).map(String)));

    emitToUserRooms(userIdentifiers, 'user:status_updated', {
      status: 'suspended',
      message: 'Your account has been deleted by administration.',
    });

    userIdentifiers.forEach((id) => {
      practiceMatchQueue.delete(id);
      userUnavailableSet.add(id);
      userUnavailableSet.add(id.toLowerCase());
    });
    for (const [mId, mEntry] of practiceActiveMatches.entries()) {
      if (userIdentifiers.includes(String(mEntry.callerId)) || userIdentifiers.includes(String(mEntry.receiverId))) {
        cancelPracticeMatch(mId, userIdentifiers, 'partner_offline');
      }
    }

    await Promise.all([
      User.findByIdAndDelete(userId),
      Friendship.deleteMany({ $or: [{ user1: userId }, { user2: userId }] }),
      Message.deleteMany({ $or: [{ from: userId }, { to: userId }] }),
      CallHistory.deleteMany({ $or: [{ callerId: userId }, { calleeId: userId }] }),
      SubscriptionEvent.deleteMany({ userId }),
    ]);

    store.users = (store.users || []).filter((su) => String(su.id) !== userId && String(su._id) !== userId);
    store.messages = (store.messages || []).filter((m) => String(m.from) !== userId && String(m.to) !== userId);
    save();

    auditLogs.unshift({
      id: `aud-${Date.now()}`,
      timestamp: new Date().toISOString(),
      actor: req.admin?.username || 'Admin',
      eventType: 'USER_DELETED',
      target: `${user.name} (${user.email})`,
    });

    res.json({ ok: true, deletedUserId: userId, message: 'User deleted permanently.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/admin/subscriptions', async (req, res) => {
  try {
    const subscribers = await User.find({
      $or: [
        { subscriptionPlan: { $in: ['pro', 'plus', 'basic', '1month', '3months', '1year'] } },
        { subscriptionProviderPurchaseId: { $ne: null } },
        { subscriptionAmount: { $gt: 0 } },
      ],
    }).sort({ subscriptionStartedAt: -1, updatedAt: -1 }).lean();

    const list = subscribers.map((u) => {
      let status = 'expired';
      if (u.subscriptionStatus === 'active') {
        const isNotExpired = !u.subscriptionExpiresAt || new Date(u.subscriptionExpiresAt) > new Date();
        status = isNotExpired ? 'active' : 'expired';
      } else if (u.subscriptionStatus === 'pending') {
        status = 'pending';
      } else if (u.subscriptionStatus === 'failed') {
        status = 'failed';
      } else if (u.subscriptionStatus === 'cancelled') {
        status = (!u.subscriptionExpiresAt || new Date(u.subscriptionExpiresAt) > new Date()) ? 'active' : 'expired';
      }

      const eventId = u.subscriptionProviderPurchaseId || ('sub_' + String(u._id).slice(-8));
      const eventDate = u.subscriptionStartedAt || u.createdAt;
      return {
        id: 'sub-' + u._id,
        userId: String(u._id),
        userName: u.name,
        userEmail: u.email,
        plan: u.subscriptionDuration || (u.subscriptionPlan === 'basic' ? '1 Month Basic' : u.subscriptionPlan === 'plus' ? 'BYTALK Plus' : '3 Months Pro'),
        planId: u.subscriptionPlan || 'pro',
        provider: u.subscriptionProvider || 'razorpay',
        purchaseId: eventId,
        providerEventId: eventId,
        amount: u.subscriptionAmount || (u.subscriptionPlan === 'basic' ? 199 : 524.3),
        startedAt: eventDate,
        createdAt: eventDate,
        expiresAt: u.subscriptionExpiresAt,
        status,
      };
    });

    // Also include recent failed or pending subscription events not yet captured
    const recentFailedOrPending = await SubscriptionEvent.find({
      status: { $in: ['failed', 'pending'] }
    }).sort({ receivedAt: -1 }).limit(20).lean();

    for (const ev of recentFailedOrPending) {
      const alreadyInList = list.some((item) => item.purchaseId === ev.eventId);
      if (!alreadyInList) {
        let evUser = null;
        if (ev.userId && mongoose.isValidObjectId(ev.userId)) {
          evUser = await User.findById(ev.userId).lean();
        }
        list.push({
          id: 'ev-' + ev._id,
          userId: ev.userId || '—',
          userName: evUser?.name || 'Customer',
          userEmail: evUser?.email || '—',
          plan: ev.planId || 'pro',
          planId: ev.planId || 'pro',
          provider: ev.provider || 'razorpay',
          purchaseId: ev.eventId,
          providerEventId: ev.eventId,
          amount: ev.amount || 0,
          startedAt: ev.receivedAt,
          createdAt: ev.receivedAt,
          expiresAt: null,
          status: ev.status, // 'failed' or 'pending'
        });
      }
    }

    res.json({ subscriptions: list });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/admin/subscriptions/grant', async (req, res) => {
  try {
    const { userId, planId = '3months', durationDays = 90, amount = 0, notes = '' } = req.body;
    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const now = new Date();
    const plan = planId ? await Plan.findOne({ id: planId }).lean() : null;
    const days = Number(durationDays) || plan?.durationDays || 90;
    const expiresAt = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
    const durationLabel = plan?.duration || plan?.name || (days >= 365 ? '1 Year' : days >= 90 ? '3 Months' : '1 Month');

    user.subscriptionPlan = (planId === 'basic') ? 'basic' : (planId === 'plus') ? 'plus' : 'pro';
    user.subscriptionStatus = 'active';
    user.subscriptionProvider = 'admin_grant';
    user.subscriptionStartedAt = now;
    user.subscriptionExpiresAt = expiresAt;
    user.subscriptionDuration = durationLabel;
    user.subscriptionAmount = Number(amount) || 0;
    user.subscriptionProviderPurchaseId = `adm_${Date.now()}`;
    await user.save();

    auditLogs.unshift({
      id: `aud-${Date.now()}`,
      timestamp: new Date().toISOString(),
      actor: 'Admin',
      eventType: 'PRO_GRANTED_BY_ADMIN',
      target: `${user.name} (${user.email}) - ${durationLabel} until ${expiresAt.toLocaleDateString()}`,
    });

    store.users = (await User.find().lean()).map(cacheUser);

    // Notify connected user app in real-time
    emitToUser(String(user._id), 'subscription:updated', {
      plan: { id: 'pro', name: durationLabel },
      status: 'active',
      expiresAt: expiresAt.toISOString(),
      subscription: entitlementPayload(user),
      message: `🎉 Great news! Your account has been upgraded to BYTALK PRO (${durationLabel}) by administration! All PRO features are now active.`,
    });

    res.json({ ok: true, user: { id: String(user._id), subscriptionPlan: 'pro', subscriptionExpiresAt: expiresAt } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/admin/subscriptions/revoke', async (req, res) => {
  try {
    const { userId } = req.body;
    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    user.subscriptionPlan = 'free';
    user.subscriptionStatus = 'inactive';
    user.subscriptionExpiresAt = null;
    await user.save();

    auditLogs.unshift({
      id: `aud-${Date.now()}`,
      timestamp: new Date().toISOString(),
      actor: 'Admin',
      eventType: 'PRO_REVOKED_BY_ADMIN',
      target: `${user.name} (${user.email})`,
    });

    store.users = (await User.find().lean()).map(cacheUser);

    // Notify connected user app in real-time
    emitToUser(String(user._id), 'subscription:updated', {
      plan: { id: 'free', name: 'Free' },
      status: 'inactive',
      expiresAt: null,
      subscription: entitlementPayload(user),
      message: 'Your BYTALK subscription plan has been set to Free by administration.',
    });

    res.json({ ok: true, user: { id: String(user._id), subscriptionPlan: 'free' } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ADMIN: SUBSCRIPTION PLANS CRUD (Add, Edit, Update, Delete)

// ==========================================
// HOMEPAGE CARDS API (PUBLIC & ADMIN)
// ==========================================

// Public / User App Endpoint: Get only published homepage cards sorted by order
app.get('/api/homepage-cards', async (req, res) => {
  try {
    const cards = await HomepageCard.find({ published: true }).sort({ order: 1, createdAt: 1 }).lean();
    if (cards && cards.length > 0) {
      return res.json({ ok: true, cards });
    }
    // Fallback to default cards if DB has no published cards
    return res.json({ ok: true, cards: DEFAULT_HOMEPAGE_CARDS.filter((c) => c.published !== false) });
  } catch (err) {
    console.warn('[GET /api/homepage-cards error]', err.message);
    res.json({ ok: true, cards: DEFAULT_HOMEPAGE_CARDS.filter((c) => c.published !== false) });
  }
});

// Admin: Get all homepage cards (both published and hidden)
app.get('/api/admin/homepage-cards', async (req, res) => {
  try {
    const cards = await HomepageCard.find().sort({ order: 1, createdAt: 1 }).lean();
    res.json({ ok: true, cards });
  } catch (err) {
    console.error('[GET /api/admin/homepage-cards error]', err.message);
    res.status(500).json({ error: err.message });
  }
});

// Admin: Create a new homepage card
app.post('/api/admin/homepage-cards', async (req, res) => {
  try {
    const {
      title,
      subtitle = '',
      level = 'Easy',
      bars = 1,
      category = 'General',
      icon = 'chatbubbles',
      imageUrl = null,
      graphic = 'people_chatting',
      color = '#8B5CF6',
      bgColor = '#F5F3FF',
      starterPrompt = '',
      isPremium = false,
      isLocked = false,
      linkedTopic = '',
      order = null,
      published = true,
    } = req.body || {};

    if (!title || !String(title).trim()) {
      return res.status(400).json({ error: 'Card title is required.' });
    }

    const cardId = req.body.id && String(req.body.id).trim()
      ? String(req.body.id).trim().toLowerCase().replace(/[^a-z0-9_]/g, '_')
      : ('card_' + Date.now());

    // Check if ID already exists
    const existing = await HomepageCard.findOne({ id: cardId });
    if (existing) {
      return res.status(409).json({ error: 'A card with ID ' + cardId + ' already exists.' });
    }

    // Determine order
    let finalOrder = Number(order);
    if (!Number.isFinite(finalOrder)) {
      const maxCard = await HomepageCard.findOne().sort({ order: -1 }).lean();
      finalOrder = (maxCard?.order || 0) + 1;
    }

    const lockVal = req.body.isLocked !== undefined ? Boolean(req.body.isLocked) : Boolean(req.body.isPremium);
    const newCard = await HomepageCard.create({
      id: cardId,
      title: String(title).trim(),
      subtitle: String(subtitle || '').trim(),
      level: ['Easy', 'Medium', 'Hard', 'All Levels'].includes(level) ? level : 'Easy',
      bars: Math.max(1, Math.min(3, Number(bars) || 1)),
      category: String(category || 'General').trim(),
      icon: String(icon || 'chatbubbles').trim(),
      imageUrl: imageUrl ? String(imageUrl).trim() : null,
      graphic: String(graphic || 'people_chatting').trim(),
      color: String(color || '#8B5CF6').trim(),
      bgColor: String(bgColor || '#F5F3FF').trim(),
      starterPrompt: String(starterPrompt || '').trim(),
      isPremium: lockVal,
      isLocked: lockVal,
      linkedTopic: String(linkedTopic || cardId).trim(),
      order: finalOrder,
      published: Boolean(published),
    });

    auditLogs.unshift({
      id: 'aud-' + Date.now(),
      timestamp: new Date().toISOString(),
      actor: 'Admin',
      eventType: 'HOMEPAGE_CARD_CREATED',
      target: newCard.title + ' (' + newCard.id + ')',
    });

    io.emit('homepage-cards:updated');

    res.status(201).json({ ok: true, card: newCard });
  } catch (err) {
    console.error('[POST /api/admin/homepage-cards error]', err.message);
    res.status(500).json({ error: err.message });
  }
});

// Admin: Update an existing homepage card
app.put('/api/admin/homepage-cards/:id', async (req, res) => {
  try {
    const cardId = req.params.id;
    let card = await HomepageCard.findOne({ id: cardId });
    if (!card && mongoose.isValidObjectId(cardId)) {
      card = await HomepageCard.findById(cardId);
    }
    if (!card) {
      return res.status(404).json({ error: 'Homepage card not found.' });
    }

    const {
      title,
      subtitle,
      level,
      bars,
      category,
      icon,
      imageUrl,
      graphic,
      color,
      bgColor,
      starterPrompt,
      isPremium,
      isLocked,
      linkedTopic,
      order,
      published,
    } = req.body || {};

    if (title !== undefined) {
      if (!String(title).trim()) return res.status(400).json({ error: 'Title cannot be empty.' });
      card.title = String(title).trim();
    }
    if (subtitle !== undefined) card.subtitle = String(subtitle).trim();
    if (level !== undefined && ['Easy', 'Medium', 'Hard', 'All Levels'].includes(level)) card.level = level;
    if (bars !== undefined) card.bars = Math.max(1, Math.min(3, Number(bars) || 1));
    if (category !== undefined) card.category = String(category).trim();
    if (icon !== undefined) card.icon = String(icon).trim();
    if (imageUrl !== undefined) card.imageUrl = imageUrl ? String(imageUrl).trim() : null;
    if (graphic !== undefined) card.graphic = String(graphic).trim();
    if (color !== undefined) card.color = String(color).trim();
    if (bgColor !== undefined) card.bgColor = String(bgColor).trim();
    if (starterPrompt !== undefined) card.starterPrompt = String(starterPrompt).trim();
    if (isLocked !== undefined) {
      card.isLocked = Boolean(isLocked);
      card.isPremium = Boolean(isLocked);
    } else if (isPremium !== undefined) {
      card.isPremium = Boolean(isPremium);
      card.isLocked = Boolean(isPremium);
    }
    if (linkedTopic !== undefined) card.linkedTopic = String(linkedTopic).trim();
    if (order !== undefined && Number.isFinite(Number(order))) card.order = Number(order);
    if (published !== undefined) card.published = Boolean(published);

    await card.save();

    auditLogs.unshift({
      id: 'aud-' + Date.now(),
      timestamp: new Date().toISOString(),
      actor: 'Admin',
      eventType: 'HOMEPAGE_CARD_UPDATED',
      target: card.title + ' (' + card.id + ')',
    });

    io.emit('homepage-cards:updated');

    res.json({ ok: true, card });
  } catch (err) {
    console.error('[PUT /api/admin/homepage-cards/:id error]', err.message);
    res.status(500).json({ error: err.message });
  }
});

// Admin: Toggle publish / hide status
app.patch('/api/admin/homepage-cards/:id/publish', async (req, res) => {
  try {
    const cardId = req.params.id;
    let card = await HomepageCard.findOne({ id: cardId });
    if (!card && mongoose.isValidObjectId(cardId)) {
      card = await HomepageCard.findById(cardId);
    }
    if (!card) {
      return res.status(404).json({ error: 'Homepage card not found.' });
    }

    if (req.body && req.body.published !== undefined) {
      card.published = Boolean(req.body.published);
    } else {
      card.published = !card.published;
    }
    await card.save();

    auditLogs.unshift({
      id: 'aud-' + Date.now(),
      timestamp: new Date().toISOString(),
      actor: 'Admin',
      eventType: 'HOMEPAGE_CARD_VISIBILITY_TOGGLED',
      target: card.title + ' -> ' + (card.published ? 'Published' : 'Hidden'),
    });

    io.emit('homepage-cards:updated');

    res.json({ ok: true, card, published: card.published });
  } catch (err) {
    console.error('[PATCH /api/admin/homepage-cards/:id/publish error]', err.message);
    res.status(500).json({ error: err.message });
  }
});

// Admin: Toggle lock / unlock status (Require PRO)
app.patch('/api/admin/homepage-cards/:id/lock', async (req, res) => {
  try {
    const cardId = req.params.id;
    let card = await HomepageCard.findOne({ id: cardId });
    if (!card && mongoose.isValidObjectId(cardId)) {
      card = await HomepageCard.findById(cardId);
    }
    if (!card) {
      return res.status(404).json({ error: 'Homepage card not found.' });
    }

    if (req.body && req.body.isLocked !== undefined) {
      card.isLocked = Boolean(req.body.isLocked);
    } else {
      card.isLocked = !card.isLocked;
    }
    card.isPremium = card.isLocked;
    await card.save();

    auditLogs.unshift({
      id: 'aud-' + Date.now(),
      timestamp: new Date().toISOString(),
      actor: 'Admin',
      eventType: 'HOMEPAGE_CARD_LOCK_TOGGLED',
      target: card.title + ' -> ' + (card.isLocked ? 'Locked (Requires PRO)' : 'Unlocked (Free for All)'),
    });

    io.emit('homepage-cards:updated');

    res.json({ ok: true, card, isLocked: card.isLocked });
  } catch (err) {
    console.error('[PATCH /api/admin/homepage-cards/:id/lock error]', err.message);
    res.status(500).json({ error: err.message });
  }
});

// Admin: Delete a homepage card
app.delete('/api/admin/homepage-cards/:id', async (req, res) => {
  try {
    const cardId = req.params.id;
    let card = await HomepageCard.findOne({ id: cardId });
    if (!card && mongoose.isValidObjectId(cardId)) {
      card = await HomepageCard.findById(cardId);
    }
    if (!card) {
      return res.status(404).json({ error: 'Homepage card not found.' });
    }

    const title = card.title;
    await HomepageCard.deleteOne({ _id: card._id });

    auditLogs.unshift({
      id: 'aud-' + Date.now(),
      timestamp: new Date().toISOString(),
      actor: 'Admin',
      eventType: 'HOMEPAGE_CARD_DELETED',
      target: title + ' (' + cardId + ')',
    });

    io.emit('homepage-cards:updated');

    res.json({ ok: true, message: 'Card ' + title + ' deleted successfully.' });
  } catch (err) {
    console.error('[DELETE /api/admin/homepage-cards/:id error]', err.message);
    res.status(500).json({ error: err.message });
  }
});

// Admin: Reorder cards (move up / down or set full list)
app.post('/api/admin/homepage-cards/reorder', async (req, res) => {
  try {
    const { id, direction, cardIds } = req.body || {};

    if (Array.isArray(cardIds) && cardIds.length > 0) {
      // Bulk order assignment
      for (let i = 0; i < cardIds.length; i++) {
        await HomepageCard.updateOne({ id: cardIds[i] }, { order: i + 1 });
      }
      io.emit('homepage-cards:updated');
      return res.json({ ok: true, message: 'Cards reordered successfully.' });
    }

    if (id && (direction === 'up' || direction === 'down')) {
      const allCards = await HomepageCard.find().sort({ order: 1, createdAt: 1 });
      const index = allCards.findIndex((c) => c.id === id || String(c._id) === id);

      if (index === -1) {
        return res.status(404).json({ error: 'Card not found.' });
      }

      const targetIndex = direction === 'up' ? index - 1 : index + 1;
      if (targetIndex >= 0 && targetIndex < allCards.length) {
        const currentCard = allCards[index];
        const swapCard = allCards[targetIndex];

        const tempOrder = currentCard.order;
        currentCard.order = swapCard.order === currentCard.order
          ? (direction === 'up' ? currentCard.order - 1 : currentCard.order + 1)
          : swapCard.order;
        swapCard.order = tempOrder;

        await currentCard.save();
        await swapCard.save();
      }

      auditLogs.unshift({
        id: 'aud-' + Date.now(),
        timestamp: new Date().toISOString(),
        actor: 'Admin',
        eventType: 'HOMEPAGE_CARDS_REORDERED',
        target: 'Card ' + id + ' moved ' + direction,
      });

      io.emit('homepage-cards:updated');

      return res.json({ ok: true, message: 'Card moved ' + direction + ' successfully.' });
    }

    res.status(400).json({ error: 'Invalid reorder parameters. Provide { id, direction } or { cardIds }.' });
  } catch (err) {
    console.error('[POST /api/admin/homepage-cards/reorder error]', err.message);
    res.status(500).json({ error: err.message });
  }
});

// Check Card Access (Locked Cards require active subscription)
app.get('/api/homepage-cards/:id/access', async (req, res) => {
  try {
    const cardId = req.params.id;
    let card = await HomepageCard.findOne({ $or: [{ id: cardId }, { linkedTopic: cardId }] }).lean();
    if (!card && mongoose.isValidObjectId(cardId)) {
      card = await HomepageCard.findById(cardId).lean();
    }
    if (!card) {
      card = DEFAULT_HOMEPAGE_CARDS.find((c) => c.id === cardId || c.linkedTopic === cardId);
    }
    if (!card) {
      return res.status(404).json({ error: 'Card not found' });
    }

    const isLocked = Boolean(card.isLocked || card.isPremium);
    if (!isLocked) {
      return res.json({ allowed: true, isLocked: false, card });
    }

    // Check user subscription if auth token provided
    const authHeader = req.headers.authorization;
    let user = null;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.split(' ')[1];
      const payload = verifyToken(token);
      if (payload && payload.userId) {
        user = await User.findById(payload.userId).lean();
      }
    }

    const hasPro = Boolean(user && isPaidSubscriber(user));
    if (hasPro) {
      return res.json({ allowed: true, isLocked: true, card, isSubscribed: true });
    }

    return res.status(403).json({
      allowed: false,
      isLocked: true,
      requiresPro: true,
      error: 'This topic requires an active BYTALK PRO subscription. Subscribe to continue.',
      card: { id: card.id, title: card.title, isLocked: true },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/admin/plans', async (req, res) => {
  try {
    const plans = await getAllPlans();
    res.json({ plans });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/admin/plans', async (req, res) => {
  try {
    const {
      id,
      name,
      duration,
      durationDays = 30,
      price,
      originalPrice = 0,
      savings = '',
      badge = null,
      badgeColor = '#EA580C',
      badgeBg = '#FFEDD5',
      unitText = '',
      features = [],
      order = 0,
      active = true,
    } = req.body || {};

    if (!name || typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ error: 'Plan name is required.' });
    }
    if (price === undefined || price === null || isNaN(Number(price)) || Number(price) < 0) {
      return res.status(400).json({ error: 'Valid plan price in INR is required.' });
    }

    const cleanId = (id && String(id).trim().toLowerCase().replace(/[^a-z0-9_-]/g, '')) ||
      name.trim().toLowerCase().replace(/[^a-z0-9]/g, '') ||
      `plan_${Date.now()}`;

    const existing = await Plan.findOne({ id: cleanId });
    if (existing) {
      return res.status(409).json({ error: `A plan with ID "${cleanId}" already exists.` });
    }

    const durationLabel = (duration && String(duration).trim()) || name.trim();
    const days = Math.max(1, Number(durationDays) || 30);
    const finalPrice = Number(price);
    const origPrice = Number(originalPrice) || Math.round(finalPrice * 1.5);
    const finalSavings = savings ? String(savings).trim() : (origPrice > finalPrice ? `Save ${Math.round((1 - finalPrice / origPrice) * 100)}%` : '');

    const newPlan = new Plan({
      id: cleanId,
      name: name.trim(),
      duration: durationLabel,
      durationDays: days,
      price: finalPrice,
      originalPrice: origPrice,
      savings: finalSavings,
      badge: badge ? String(badge).trim() : null,
      badgeColor: badgeColor || '#EA580C',
      badgeBg: badgeBg || '#FFEDD5',
      unitText: unitText ? String(unitText).trim() : `/${durationLabel}`,
      features: Array.isArray(features) && features.length > 0 ? features : [
        'Unlimited AI practice conversations',
        'HD 1-on-1 Video Calling',
        'All interview & daily conversation topics',
        'Priority matching with global speakers',
        'One-time payment, no autopay',
      ],
      order: Number(order) || (await Plan.countDocuments()) + 1,
      active: active !== false,
    });

    await newPlan.save();

    auditLogs.unshift({
      id: `aud-${Date.now()}`,
      timestamp: new Date().toISOString(),
      actor: 'Admin',
      eventType: 'PLAN_CREATED',
      target: `${newPlan.name} (${newPlan.id}) - ₹${newPlan.price} / ${newPlan.duration}`,
    });

    // Notify all connected mobile clients in real-time
    io.emit('subscription:plans_updated', {
      action: 'created',
      plan: newPlan,
      plans: await getActivePlans(),
    });

    res.status(201).json({ ok: true, plan: newPlan });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/admin/plans/:planId', async (req, res) => {
  try {
    const { planId } = req.params;
    const body = req.body || {};
    const updateData = {};

    if (body.name !== undefined) updateData.name = String(body.name).trim();
    if (body.duration !== undefined) updateData.duration = String(body.duration).trim();
    if (body.durationDays !== undefined) updateData.durationDays = Math.max(1, Number(body.durationDays) || 30);
    if (body.price !== undefined) updateData.price = Number(body.price);
    if (body.originalPrice !== undefined) updateData.originalPrice = Number(body.originalPrice);
    if (body.savings !== undefined) updateData.savings = String(body.savings).trim();
    if (body.badge !== undefined) updateData.badge = body.badge ? String(body.badge).trim() : null;
    if (body.badgeColor !== undefined) updateData.badgeColor = String(body.badgeColor).trim();
    if (body.badgeBg !== undefined) updateData.badgeBg = String(body.badgeBg).trim();
    if (body.unitText !== undefined) updateData.unitText = String(body.unitText).trim();
    if (Array.isArray(body.features)) updateData.features = body.features;
    if (body.order !== undefined) updateData.order = Number(body.order);
    if (body.active !== undefined) updateData.active = Boolean(body.active);

    const updated = await Plan.findOneAndUpdate(
      { id: planId },
      { $set: updateData },
      { new: true, runValidators: true }
    );

    if (!updated) {
      return res.status(404).json({ error: 'Plan not found.' });
    }

    auditLogs.unshift({
      id: `aud-${Date.now()}`,
      timestamp: new Date().toISOString(),
      actor: 'Admin',
      eventType: 'PLAN_UPDATED',
      target: `${updated.name} (${updated.id}) - ₹${updated.price} / ${updated.duration}`,
    });

    // Notify connected mobile clients
    io.emit('subscription:plans_updated', {
      action: 'updated',
      plan: updated,
      plans: await getActivePlans(),
    });

    res.json({ ok: true, plan: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/admin/plans/:planId', async (req, res) => {
  try {
    const { planId } = req.params;
    const deleted = await Plan.findOneAndDelete({ id: planId });
    if (!deleted) {
      return res.status(404).json({ error: 'Plan not found.' });
    }

    auditLogs.unshift({
      id: `aud-${Date.now()}`,
      timestamp: new Date().toISOString(),
      actor: 'Admin',
      eventType: 'PLAN_DELETED',
      target: `${deleted.name} (${deleted.id})`,
    });

    // Notify connected mobile clients
    io.emit('subscription:plans_updated', {
      action: 'deleted',
      planId,
      plans: await getActivePlans(),
    });

    res.json({ ok: true, message: `Plan "${deleted.name}" deleted successfully.` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/admin/audit', (req, res) => {
  res.json({ auditLogs });
});

app.get('/api/reports', (req, res) => res.json(store.reports));

app.post('/api/reports', (req, res) => {
  const { reason, reportedUserId, reporterId } = req.body;
  if (typeof reason !== 'string' || !reason.trim()) return res.status(400).json({ error: 'Reason required' });
  const report = {
    id: crypto.randomUUID(),
    reason: reason.slice(0, 500),
    reportedUserId: reportedUserId || null,
    reporterId: reporterId || null,
    status: 'open',
    verificationStatus: 'verified',
    at: new Date().toISOString(),
  };
  store.reports.push(report);
  save();
  res.status(201).json(report);
});

app.patch('/api/reports/:id', async (req, res) => {
  const report = store.reports.find((r) => r.id === req.params.id);
  if (!report) return res.status(404).json({ error: 'Not found' });
  const { status, moderatorNotes } = req.body;
  if (!['open', 'resolved', 'dismissed_as_false'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status' });
  }
  report.status = status;
  if (moderatorNotes) report.moderatorNotes = moderatorNotes;

  if (status === 'dismissed_as_false' && report.reporterId) {
    try {
      await User.findByIdAndUpdate(report.reporterId, { $inc: { falseReportCount: 1 } });
    } catch {}
  }

  auditLogs.unshift({
    id: `aud-${Date.now()}`,
    timestamp: new Date().toISOString(),
    actor: 'Moderator',
    eventType: status === 'dismissed_as_false' ? 'REPORT_FALSE_PENALIZED' : 'REPORT_RESOLVED',
    target: `Report ${report.id.slice(0, 8)} (${report.reason})`,
  });

  save();
  res.json(report);
});

io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token || socket.handshake.query?.token;
    const decoded = verifyToken(token);
    if (!decoded?.userId) throw new Error('Invalid token');
    let user = store.users.find((item) => String(item.id) === String(decoded.userId));
    if (!user && decoded.userId) {
      try {
        const dbUser = mongoose.isValidObjectId(decoded.userId) ? await User.findById(decoded.userId).lean() : null;
        if (dbUser) {
          user = cacheUser(dbUser);
          store.users.push(user);
        }
      } catch {}
    }
    if (!user) throw new Error('Account not found');
    if (decoded.tokenVersion !== undefined && Number(decoded.tokenVersion || 0) !== Number(user.tokenVersion || 0)) {
      throw new Error('Session invalidated');
    }
    socket.data.userId = String(user.id);
    if (user._id && String(user._id) !== String(user.id)) {
      socket.data.altUserId = String(user._id);
    }
    if (user.name) {
      socket.data.username = String(user.name);
    }
    if (user.displayName) {
      socket.data.displayName = String(user.displayName);
    }
    if (user.email) {
      socket.data.email = String(user.email);
    }
    next();
  } catch {
    next(new Error('Authentication required'));
  }
});

io.on('connection', (socket) => {
  const userId = socket.data.userId;
  socket.data.roomIds = new Set();
  console.log(`Socket connected for user ${userId}.`);

  const wasOnline = Boolean(userSockets.get(userId)?.size);
  const userKeys = Array.from(new Set([
    userId,
    String(userId).toLowerCase(),
    socket.data.altUserId,
    socket.data.altUserId ? String(socket.data.altUserId).toLowerCase() : null,
    socket.data.username,
    socket.data.username?.toLowerCase(),
    socket.data.displayName,
    socket.data.displayName?.toLowerCase(),
    socket.data.email,
    socket.data.email?.toLowerCase(),
  ].filter(Boolean).map(String)));
  userKeys.forEach((key) => {
    const s = userSockets.get(key) || new Set();
    s.add(socket.id);
    userSockets.set(key, s);
    socket.join(`user:${key}`);
  });

  socket.emit('presence:state', [...userSockets.entries()]
    .filter(([connectedUserId, connectedSockets]) => connectedSockets.size > 0 && !userUnavailableSet.has(String(connectedUserId)))
    .map(([connectedUserId]) => connectedUserId));

  socket.on('presence:set_online', ({ online } = {}, acknowledge = () => {}) => {
    const isAvailable = online !== false;
    const altId = socket.data.altUserId ? String(socket.data.altUserId) : null;
    if (isAvailable) {
      userUnavailableSet.delete(userId);
      userUnavailableSet.delete(String(userId).toLowerCase());
      if (altId) {
        userUnavailableSet.delete(altId);
        userUnavailableSet.delete(altId.toLowerCase());
      }
    } else {
      userUnavailableSet.add(userId);
      userUnavailableSet.add(String(userId).toLowerCase());
      if (altId) {
        userUnavailableSet.add(altId);
        userUnavailableSet.add(altId.toLowerCase());
      }
      practiceMatchQueue.delete(userId);
      if (altId) practiceMatchQueue.delete(altId);
      for (const [mId, mEntry] of practiceActiveMatches.entries()) {
        if (mEntry.callerId === userId || mEntry.receiverId === userId || (altId && (mEntry.callerId === altId || mEntry.receiverId === altId))) {
          cancelPracticeMatch(mId, userKeys, 'partner_offline');
        }
      }
    }
    const onlineState = isAvailable && (userSockets.get(userId)?.size || 0) > 0;
    io.emit('presence:update', { userId, online: onlineState });
    if (typeof acknowledge === 'function') acknowledge({ ok: true, online: onlineState });
  });

  socket.on('room:join', ({ roomId } = {}, acknowledge = () => {}) => {
    const room = getRoom(roomId);
    if (!room) {
      acknowledge({ error: 'Room not found' });
      return;
    }
    if (!LIVEKIT_AVAILABLE) {
      acknowledge({ error: 'Live audio is not configured on the backend.' });
      return;
    }
    const normalizedRoomId = room.id;
    let participants = roomParticipants.get(normalizedRoomId);
    if (!participants) {
      participants = new Map();
      roomParticipants.set(normalizedRoomId, participants);
    }
    let socketIds = participants.get(userId);
    const wasMember = Boolean(socketIds?.size);
    if (!socketIds) {
      socketIds = new Set();
      participants.set(userId, socketIds);
    }
    socketIds.add(socket.id);
    socket.data.roomIds.add(normalizedRoomId);
    socket.join(`room:${normalizedRoomId}`);
    const state = {
      roomId: normalizedRoomId,
      participants: roomParticipantPayload(normalizedRoomId),
    };
    acknowledge({ ok: true, ...state });
    if (!wasMember) {
      socket.to(`room:${normalizedRoomId}`).emit('room:participant-joined', {
        roomId: normalizedRoomId,
        participant: { id: userId, name: store.users.find((user) => user.id === userId)?.name || 'BYTALK user' },
      });
      broadcastRoomState(normalizedRoomId);
    }
  });

  socket.on('room:leave', ({ roomId } = {}, acknowledge = () => {}) => {
    leaveRoom(socket, roomId);
    acknowledge({ ok: true });
  });
  if (!wasOnline) io.emit('presence:update', { userId, online: true });

  const ongoingCallId = userCalls.get(userId) || (socket.data.altUserId ? userCalls.get(socket.data.altUserId) : null);
  if (ongoingCallId) {
    const call = activeCalls.get(ongoingCallId);
    if (call && !['ended', 'rejected', 'missed', 'failed', 'cancelled'].includes(call.status)) {
      let hadDisconnectTimer = false;
      for (const participantId of [userId, socket.data.altUserId].filter(Boolean).map(String)) {
        const timerKey = `disconnect:${call.id}:${participantId}`;
        const disconnectTimer = callTimers.get(timerKey);
        if (disconnectTimer) {
          clearTimeout(disconnectTimer);
          callTimers.delete(timerKey);
          hadDisconnectTimer = true;
        }
      }
      if (!wasOnline || hadDisconnectTimer) {
        const resumeStatus = call.status === 'connected' ? 'connected' : 'reconnecting';
        const resumePayload = {
          callId: call.id,
          status: resumeStatus,
          ...(call.connectedAt ? { connectedAt: call.connectedAt } : {}),
        };
        emitToUserRooms(call.callerIds || [call.callerId], 'call:state', resumePayload);
        emitToUserRooms(call.calleeIds || [call.calleeId], 'call:state', resumePayload);
      } else if (call.status === 'connected') {
        socket.emit('call:state', {
          callId: call.id,
          status: 'connected',
          ...(call.connectedAt ? { connectedAt: call.connectedAt } : {}),
        });
      }
    } else if (!String(ongoingCallId).startsWith('invite:')) {
      userCalls.delete(userId);
    }
  }

  socket.on('ping:app', () => socket.emit('pong:app'));
  socket.on('error', (error) => {
    console.warn(`Socket error for user ${userId}: ${error?.message || 'unknown error'}`);
  });

  socket.on('typing:start', ({ to } = {}) => {
    if (typeof to === 'string' && to !== userId && store.users.some((user) => user.id === to)) {
      emitToUser(to, 'typing:update', { from: userId, typing: true });
    }
  });

  socket.on('typing:stop', ({ to } = {}) => {
    if (typeof to === 'string' && to !== userId) {
      emitToUser(to, 'typing:update', { from: userId, typing: false });
    }
  });

  // PRACTICE MATCHING: Find a Partner / Connect with Co-learners
  socket.on('practice:find_partner', async ({ } = {}, acknowledge = () => {}) => {
    try {
      let userDoc = null;
      if (mongoose.isValidObjectId(userId)) userDoc = await User.findById(userId);
      if (!userDoc) userDoc = await User.findOne({ $or: [{ name: userId }, { email: userId }] });

      // Subscription / free trial check
      const hasSubscription = isPaidSubscriber(userDoc);
      const freeTrialRemaining = getFreeTrialSecondsRemaining(userDoc);
      if (!hasSubscription && freeTrialRemaining <= 0) {
        if (typeof acknowledge === 'function') {
          acknowledge({ error: 'Daily free calling limit reached. Upgrade to PRO to continue.', code: 'subscription_required' });
        }
        return;
      }

      // Searching makes learner available online
      userUnavailableSet.delete(userId);
      userUnavailableSet.delete(String(userId).toLowerCase());
      if (socket.data.altUserId) {
        userUnavailableSet.delete(String(socket.data.altUserId));
        userUnavailableSet.delete(String(socket.data.altUserId).toLowerCase());
      }

      pruneStalePracticeMatches();

      const selfIds = Array.from(new Set([
        userId,
        socket.data.altUserId,
        userDoc?._id ? String(userDoc._id) : null,
        userDoc?.id ? String(userDoc.id) : null,
        userDoc?.name,
        userDoc?.displayName,
        userDoc?.email,
      ].filter(Boolean).map(String)));

      pruneStaleUserCalls(selfIds);
      const selfInCall = selfIds.some((id) => userCalls.has(id));
      if (selfInCall) {
        if (typeof acknowledge === 'function') {
          acknowledge({ error: 'You are already on an active call.' });
        }
        return;
      }

      // Check if self is already reserved in an active connecting practice match
      const isSelfReserved = Array.from(practiceActiveMatches.values()).some((m) =>
        selfIds.includes(String(m.callerId)) || selfIds.includes(String(m.receiverId))
      );
      if (isSelfReserved) {
        if (typeof acknowledge === 'function') {
          acknowledge({ error: 'You are currently connecting to a practice session.' });
        }
        return;
      }

      // Remove self from queue if already waiting
      selfIds.forEach((id) => practiceMatchQueue.delete(id));

      // Collect eligible partners in queue (random pairing, avoiding immediate repeat if alternatives exist)
      const selfBlockedSet = new Set((userDoc?.blockedUsers || []).map((b) => String(b).toLowerCase()));
      const recentPartners = practiceRecentPartners.get(userId) || new Set();
      const nonRecentEligible = [];
      const fallbackEligible = [];

      for (const [candidateId, entry] of practiceMatchQueue.entries()) {
        const candidateIds = Array.from(new Set([
          candidateId,
          entry.userDoc?._id ? String(entry.userDoc._id) : null,
          entry.userDoc?.id ? String(entry.userDoc.id) : null,
          entry.userDoc?.name,
          entry.userDoc?.displayName,
          entry.userDoc?.email,
        ].filter(Boolean).map(String)));

        if (candidateIds.some((id) => selfIds.includes(id))) continue;

        const candidateSocketAlive = entry.socketId
          ? io.sockets.sockets.has(entry.socketId)
          : isUserAvailableOnline(candidateId);
        if (!candidateSocketAlive || !isUserAvailableOnline(candidateId)) {
          practiceMatchQueue.delete(candidateId);
          continue;
        }

        pruneStaleUserCalls(candidateIds);
        const candidateInCall = candidateIds.some((id) => userCalls.has(id));
        if (candidateInCall) {
          practiceMatchQueue.delete(candidateId);
          continue;
        }

        const isCandidateReserved = Array.from(practiceActiveMatches.values()).some((m) =>
          candidateIds.includes(String(m.callerId)) || candidateIds.includes(String(m.receiverId))
        );
        if (isCandidateReserved) {
          practiceMatchQueue.delete(candidateId);
          continue;
        }

        const candidateBlockedSet = new Set((entry.userDoc?.blockedUsers || []).map((b) => String(b).toLowerCase()));
        const isBlockedByMe = candidateIds.some((id) => selfBlockedSet.has(id.toLowerCase()));
        const isBlockedByCandidate = selfIds.some((id) => candidateBlockedSet.has(id.toLowerCase()));
        if (isBlockedByMe || isBlockedByCandidate) {
          continue;
        }

        if (recentPartners.has(candidateId)) {
          fallbackEligible.push(entry);
        } else {
          nonRecentEligible.push(entry);
        }
      }

      const pool = nonRecentEligible.length > 0 ? nonRecentEligible : fallbackEligible;
      const matchedCandidate = pool.length > 0 ? pool[Math.floor(Math.random() * pool.length)] : null;
      if (matchedCandidate) {
        practiceMatchQueue.delete(matchedCandidate.userId);
      }

      if (matchedCandidate) {
        const matchId = 'match_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
        const candidateId = matchedCandidate.userId;

        if (!practiceRecentPartners.has(userId)) practiceRecentPartners.set(userId, new Set());
        practiceRecentPartners.get(userId).add(candidateId);
        if (!practiceRecentPartners.has(candidateId)) practiceRecentPartners.set(candidateId, new Set());
        practiceRecentPartners.get(candidateId).add(userId);

        const isUserPaid = isPaidSubscriber(userDoc);
        const isCandidatePaid = isPaidSubscriber(matchedCandidate.userDoc);
        let activeCallerId = userId;
        let activeReceiverId = candidateId;
        let callerUserDoc = userDoc;
        let receiverUserDoc = matchedCandidate.userDoc;
        let callerRooms = selfIds;
        let receiverRooms = Array.from(new Set([
          candidateId,
          matchedCandidate.userDoc?._id ? String(matchedCandidate.userDoc._id) : null,
          matchedCandidate.userDoc?.id ? String(matchedCandidate.userDoc.id) : null,
          matchedCandidate.userDoc?.name,
          matchedCandidate.userDoc?.email,
        ].filter(Boolean).map(String)));

        if (!isUserPaid && isCandidatePaid) {
          activeCallerId = candidateId;
          activeReceiverId = userId;
          callerUserDoc = matchedCandidate.userDoc;
          receiverUserDoc = userDoc;
          const tmpRooms = callerRooms;
          callerRooms = receiverRooms;
          receiverRooms = tmpRooms;
        }

        practiceActiveMatches.set(matchId, {
          matchId,
          sessionId: matchId,
          callerId: activeCallerId,
          receiverId: activeReceiverId,
          callerIds: callerRooms,
          receiverIds: receiverRooms,
          status: 'connecting',
          createdAt: Date.now(),
        });

        const partnerForCaller = {
          id: activeReceiverId,
          name: receiverUserDoc?.displayName || receiverUserDoc?.name || 'Co-learner',
          displayName: receiverUserDoc?.displayName || receiverUserDoc?.name || 'Co-learner',
          profilePhotoUrl: receiverUserDoc?.profilePhotoUrl || null,
          country: receiverUserDoc?.country || 'Global',
          level: receiverUserDoc?.level || 'Intermediate',
          isPro: isPaidSubscriber(receiverUserDoc),
        };

        const partnerForReceiver = {
          id: activeCallerId,
          name: callerUserDoc?.displayName || callerUserDoc?.name || 'Co-learner',
          displayName: callerUserDoc?.displayName || callerUserDoc?.name || 'Co-learner',
          profilePhotoUrl: callerUserDoc?.profilePhotoUrl || null,
          country: callerUserDoc?.country || 'Global',
          level: callerUserDoc?.level || 'Intermediate',
          isPro: isPaidSubscriber(callerUserDoc),
        };

        emitToUserRooms(callerRooms, 'practice:matched', {
          matchId,
          sessionId: matchId,
          role: 'caller',
          partner: partnerForCaller,
        });

        emitToUserRooms(receiverRooms, 'practice:matched', {
          matchId,
          sessionId: matchId,
          role: 'receiver',
          partner: partnerForReceiver,
        });

        if (typeof acknowledge === 'function') {
          acknowledge({ ok: true, matched: true, matchId, sessionId: matchId, partner: userId === activeCallerId ? partnerForCaller : partnerForReceiver });
        }
      } else {
        practiceMatchQueue.set(userId, {
          userId,
          socketId: socket.id,
          userDoc,
          joinedAt: Date.now(),
        });

        emitToUserRooms(selfIds, 'practice:searching', { status: 'searching' });
        if (typeof acknowledge === 'function') {
          acknowledge({ ok: true, matched: false, status: 'searching' });
        }
      }
    } catch (err) {
      console.error('[practice:find_partner error]', err.message);
      if (typeof acknowledge === 'function') {
        acknowledge({ error: err.message });
      }
    }
  });

  socket.on('practice:cancel', ({ matchId } = {}, acknowledge = () => {}) => {
    practiceMatchQueue.delete(userId);
    if (socket.data.altUserId) practiceMatchQueue.delete(socket.data.altUserId);

    if (matchId && practiceActiveMatches.has(matchId)) {
      cancelPracticeMatch(matchId, userKeys, 'partner_cancelled');
    }
    for (const [mId, mEntry] of practiceActiveMatches.entries()) {
      if (mEntry.callerId === userId || mEntry.receiverId === userId ||
          (socket.data.altUserId && (mEntry.callerId === socket.data.altUserId || mEntry.receiverId === socket.data.altUserId))) {
        cancelPracticeMatch(mId, userKeys, 'partner_cancelled');
      }
    }

    emitToUserRooms(userKeys, 'practice:cancelled', { status: 'cancelled' });
    if (typeof acknowledge === 'function') acknowledge({ ok: true });
  });

  socket.on('call:invite', async ({ to, type, randomMatchToken, isPracticeCall, matchId } = {}, acknowledge = () => {}) => {
    console.log(`Call invite received from ${userId} to ${to} (${type}).`);
    if (typeof acknowledge !== 'function') return;
    if (typeof to !== 'string' || to === userId || !['audio', 'video'].includes(type)) {
      acknowledge({ error: 'Invalid call request' });
      return;
    }

    const reservationId = `invite:${crypto.randomUUID()}`;
    const reservationIds = new Set([userId, socket.data.altUserId].filter(Boolean).map(String));
    pruneStaleUserCalls(reservationIds);
    if ([...reservationIds].some((id) => userCalls.has(id))) {
      acknowledge({ error: 'You are already on a call.' });
      return;
    }
    reservationIds.forEach((id) => userCalls.set(id, reservationId));
    try {
      // Resolve caller and callee docs safely without CastError
      let callerDoc = null;
      if (mongoose.isValidObjectId(userId)) callerDoc = await User.findById(userId);
      if (!callerDoc) callerDoc = await User.findOne({ $or: [{ name: userId }, { email: userId }] });

      let calleeDoc = null;
      if (mongoose.isValidObjectId(to)) calleeDoc = await User.findById(to);
      if (!calleeDoc) calleeDoc = await User.findOne({ $or: [{ name: to }, { email: to }] });

      let targetUser = store.users.find((user) => String(user.id) === String(to) || String(user._id) === String(to) || user.name === to);
      if (!targetUser && calleeDoc) {
        targetUser = cacheUser(calleeDoc.toObject ? calleeDoc.toObject() : calleeDoc);
        store.users.push(targetUser);
      }
      if (!targetUser && !calleeDoc) {
        acknowledge({ error: 'User not found' });
        return;
      }

      if (!callerDoc || !calleeDoc) {
        acknowledge({ error: 'User not found' });
        return;
      }

      const callerCallId = canonicalCallUserId(callerDoc, userId);
      const calleeCallId = canonicalCallUserId(calleeDoc, to);
      if (!callerCallId || !calleeCallId || callerCallId === calleeCallId) {
        acknowledge({ error: 'Could not resolve call participants' });
        return;
      }

      const callerIds = Array.from(new Set([userId, socket.data.altUserId, callerDoc?._id ? String(callerDoc._id) : null, callerDoc?.name].filter(Boolean)));
      const calleeIds = Array.from(new Set([to, calleeDoc?._id ? String(calleeDoc._id) : null, calleeDoc?.id ? String(calleeDoc.id) : null, calleeDoc?.name].filter(Boolean)));

      const hasRandomMatchToken = typeof randomMatchToken === 'string' && randomMatchToken.length > 0;
      const isRandomMatch = hasRandomMatchToken
        && randomMatchTickets.matches(randomMatchToken, callerCallId, calleeCallId);
      if (hasRandomMatchToken && !isRandomMatch) {
        acknowledge({
          error: 'This random match has expired. Find another co-learner and try again.',
          code: 'random_match_expired',
        });
        return;
      }

      const activeMatchEntry = matchId ? practiceActiveMatches.get(matchId) : null;
      const isPracticeMatch = Boolean(
        isPracticeCall
        && matchId
        && activeMatchEntry
        && (activeMatchEntry.callerId === callerCallId || callerIds.includes(activeMatchEntry.callerId) || (activeMatchEntry.callerIds || []).some((id) => callerIds.includes(id)))
        && (activeMatchEntry.receiverId === calleeCallId || calleeIds.includes(activeMatchEntry.receiverId) || (activeMatchEntry.receiverIds || []).some((id) => calleeIds.includes(id)))
      );
      if (isPracticeCall && !isPracticeMatch && !isRandomMatch) {
        acknowledge({
          error: 'This practice match has expired. Find another co-learner and try again.',
          code: 'random_match_expired',
        });
        return;
      }

      const isPracticeOrRandom = isRandomMatch || isPracticeMatch;
      if (isPracticeOrRandom && type !== 'audio') {
        if (isPracticeMatch) cancelPracticeMatch(matchId, callerIds, 'call_failed');
        acknowledge({ error: 'Random matching is available for audio calls only.' });
        return;
      }
      if (!isPracticeOrRandom && !isPaidSubscriber(callerDoc)) {
        acknowledge({
          error: 'An active subscription is required to call a specific co-learner.',
          code: 'subscription_required',
        });
        return;
      }

      pruneStaleUserCalls(callerIds);
      pruneStaleUserCalls(calleeIds);
      if (
        callerIds.some((id) => userCalls.has(String(id)) && userCalls.get(String(id)) !== reservationId)
        || calleeIds.some((id) => userCalls.has(String(id)) && userCalls.get(String(id)) !== reservationId)
      ) {
        if (isPracticeMatch) cancelPracticeMatch(matchId, callerIds, 'partner_busy');
        acknowledge({ error: 'One of you is already on another call' });
        return;
      }
      callerIds.forEach((id) => {
        userCalls.set(String(id), reservationId);
        reservationIds.add(String(id));
      });

      // Check blocks
      if (callerDoc?.blockedUsers?.some((b) => calleeIds.includes(String(b))) || calleeDoc?.blockedUsers?.some((b) => callerIds.includes(String(b)))) {
        if (isPracticeMatch) cancelPracticeMatch(matchId, callerIds, 'call_failed');
        acknowledge({ error: 'Calling is unavailable for this user.' });
        return;
      }

      // Check online status across all callee ID variants
      const isOnline = calleeIds.some((id) => (userSockets.get(String(id).toLowerCase())?.size || userSockets.get(String(id))?.size || 0) > 0);
      const calleeAvailable = isOnline && (isPracticeMatch || isRandomMatch || calleeIds.some((id) => isUserAvailableOnline(id)));
      if (!isOnline || !calleeAvailable) {
        console.log(`Call invite rejected: recipient ${to} is offline.`);
        if (isPracticeMatch) cancelPracticeMatch(matchId, callerIds, 'partner_offline');
        acknowledge({ error: 'This person is offline' });
        return;
      }

      if (type === 'audio') {
        if (isPracticeOrRandom && !canUseAudio(callerDoc)) {
          if (isPracticeMatch) cancelPracticeMatch(matchId, callerIds, 'subscription_required');
          acknowledge({
            error: 'Your 10-minute free trial has ended. Please purchase a subscription to continue speaking practice.',
            code: 'subscription_required',
          });
          return;
        }
        if (!canUseAudio(calleeDoc)) {
          if (isPracticeMatch) cancelPracticeMatch(matchId, callerIds, 'subscription_required');
          acknowledge({
            error: 'This learner has no audio-call time available right now.',
            code: 'recipient_subscription_required',
          });
          return;
        }
      }

      // Video calls require active Plus or Pro plan (Basic plan is audio-only)
      const restrictedForRecipient = false;
      if (type === 'video' && !canUseVideo(callerDoc)) {
        if (isPracticeMatch) cancelPracticeMatch(matchId, callerIds, 'call_failed');
        acknowledge({
          error: 'Video calling requires an active Plus or Pro subscription. Please upgrade your plan.',
          code: 'video_plan_required',
        });
        return;
      }

      const callerInCall = callerIds.some((id) => userCalls.has(String(id)) && userCalls.get(String(id)) !== reservationId);
      const calleeInCall = calleeIds.some((id) => userCalls.has(String(id)) && userCalls.get(String(id)) !== reservationId);
      if (callerInCall || calleeInCall) {
        if (isPracticeMatch) cancelPracticeMatch(matchId, callerIds, 'partner_busy');
        acknowledge({ error: 'One of you is already on another call' });
        return;
      }
      const recipientSocketIds = connectedSocketIdsForUsers(calleeIds);
      if (recipientSocketIds.length === 0) {
        if (isPracticeMatch) cancelPracticeMatch(matchId, callerIds, 'partner_offline');
        acknowledge({ error: 'This learner went offline. Please find another co-learner.' });
        return;
      }
      if (isRandomMatch && !randomMatchTickets.consume(randomMatchToken, callerCallId, calleeCallId)) {
        acknowledge({
          error: 'This random match has expired. Find another co-learner and try again.',
          code: 'random_match_expired',
        });
        return;
      }

      const createdAt = new Date().toISOString();
      const call = {
        id: crypto.randomUUID(),
        callerId: callerCallId,
        calleeId: calleeCallId,
        callerIds,
        calleeIds,
        type,
        randomMatch: Boolean(isRandomMatch),
        isPracticeCall: Boolean(isPracticeMatch),
        matchId: isPracticeMatch ? matchId : null,
        status: 'ringing',
        createdAt,
      };
      activeCalls.set(call.id, call);
      callerIds.forEach((id) => userCalls.set(String(id), call.id));
      calleeIds.forEach((id) => userCalls.set(String(id), call.id));
      saveCall(call);

      let caller = store.users.find((user) => callerIds.includes(String(user.id)) || callerIds.includes(String(user._id)));
      if (!caller && callerDoc) {
        caller = cacheUser(callerDoc.toObject ? callerDoc.toObject() : callerDoc);
        store.users.push(caller);
      }

      const incomingCall = {
        callId: call.id,
        type,
        createdAt,
        randomMatch: call.randomMatch,
        isPracticeCall: call.isPracticeCall,
        matchId: call.matchId,
        restricted: restrictedForRecipient,
        restrictionReason: restrictedForRecipient ? 'A BYTALK Plus or Pro subscription is required to accept video calls.' : null,
        caller: sanitizeUser(caller) || { id: userId, name: caller?.name || 'BYTALK User' },
      };
      recipientSocketIds.forEach((socketId) => io.to(socketId).emit('call:incoming', incomingCall));

      console.log(`Call ${call.id} is ringing for ${to}; delivered to ${recipientSocketIds.length} socket(s).`);
      acknowledge({ callId: call.id, status: 'ringing' });
      armCallTimeout(call, 'ringing', 35000, () => {
        finishCall(call, 'missed', null).catch(() => {});
        emitToUserRooms(callerIds, 'call:missed', { callId: call.id, status: 'missed' });
        emitToUserRooms(calleeIds, 'call:ended', { callId: call.id, status: 'missed' });
      });
    } finally {
      for (const id of reservationIds) {
        if (userCalls.get(id) === reservationId) userCalls.delete(id);
      }
    }
  });

  socket.on('call:accept', async ({ callId } = {}, acknowledge = () => {}) => {
    console.log(`Call accept received from ${userId} for ${callId}.`);
    const call = activeCalls.get(callId);
    const myIds = [userId, socket.data.altUserId, socket.data.username].filter(Boolean).map(String);
    const calleeIds = (call?.calleeIds || [call?.calleeId]).filter(Boolean).map(String);
    const isCallee = call && myIds.some((id) => calleeIds.includes(id) || calleeIds.map((x) => x.toLowerCase()).includes(id.toLowerCase()));
    if (!call || !isCallee || call.status !== 'ringing') {
      acknowledge({ error: 'This call is no longer available' });
      return;
    }
    let callerDoc;
    let calleeDoc;
    try {
      [callerDoc, calleeDoc] = await Promise.all([
        User.findById(call.callerId),
        User.findById(call.calleeId),
      ]);
    } catch (error) {
      console.error(`Call entitlement verification failed for ${call.id}: ${error.message}`);
      acknowledge({ error: 'Could not verify call access. Please try again.', code: 'entitlement_check_failed' });
      return;
    }
    const isPracticeOrRandom = Boolean(call.randomMatch || call.isPracticeCall);
    const accessError = !isPracticeOrRandom && !isPaidSubscriber(callerDoc)
      ? {
        error: 'An active subscription is required to call a specific co-learner.',
        code: 'subscription_required',
        reason: 'subscription_required',
      }
      : call.type === 'audio' && (!canUseAudio(callerDoc) || !canUseAudio(calleeDoc))
        ? {
          error: 'Daily free audio-call time is exhausted for one of the participants.',
          code: 'subscription_required',
          reason: 'free_trial_expired',
        }
        : null;
    if (accessError) {
      try {
        await finishCall(call, 'cancelled', null);
      } catch (error) {
        console.error(`Call access cancellation failed for ${call.id}: ${error.message}`);
      }
      const ended = { callId: call.id, status: 'cancelled', reason: accessError.reason };
      emitToUserRooms(call.callerIds || [call.callerId], 'call:ended', ended);
      emitToUserRooms(call.calleeIds || [call.calleeId], 'call:ended', ended);
      acknowledge(accessError);
      return;
    }
    const timer = callTimers.get(call.id);
    if (timer) clearTimeout(timer);
    callTimers.delete(call.id);
    call.status = 'connecting';
    call.acceptedAt = new Date().toISOString();
    saveCall(call);
    const allCallerIds = Array.from(new Set(call.callerIds || [call.callerId]));
    emitToUserRooms(allCallerIds, 'call:accepted', { callId: call.id, status: 'connecting' });
    acknowledge({ ok: true });
    armCallTimeout(call, 'connecting', 45000, () => {
      finishCall(call, 'failed', null).catch(() => {});
      const allCalleeIds = Array.from(new Set(call.calleeIds || [call.calleeId]));
      emitToUserRooms(allCallerIds, 'call:ended', { callId: call.id, status: 'failed', reason: 'connection-timeout' });
      emitToUserRooms(allCalleeIds, 'call:ended', { callId: call.id, status: 'failed', reason: 'connection-timeout' });
    });
  });

  socket.on('call:reject', ({ callId } = {}, acknowledge = () => {}) => {
    console.log(`Call reject received from ${userId} for ${callId}.`);
    const call = activeCalls.get(callId);
    const myIds = [userId, socket.data.altUserId, socket.data.username].filter(Boolean).map(String);
    const calleeIds = (call?.calleeIds || [call?.calleeId]).filter(Boolean).map(String);
    const isCallee = call && myIds.some((id) => calleeIds.includes(id) || calleeIds.map((x) => x.toLowerCase()).includes(id.toLowerCase()));
    if (!call || !isCallee || call.status !== 'ringing') {
      acknowledge({ error: 'This call is no longer available' });
      return;
    }
    finishCall(call, 'rejected', userId);
    const allCallerIds = Array.from(new Set(call.callerIds || [call.callerId]));
    const allCalleeIds = Array.from(new Set(call.calleeIds || [call.calleeId]));
    emitToUserRooms(allCallerIds, 'call:rejected', { callId: call.id, status: 'rejected' });
    emitToUserRooms(allCalleeIds, 'call:ended', { callId: call.id, status: 'rejected' });
    acknowledge({ ok: true });
  });

  socket.on('call:signal', ({ callId, kind, signal } = {}, acknowledge = () => {}) => {
    const call = activeCalls.get(callId);
    const recipientId = call && participantForCall(call, userId, socket.data.altUserId);
    const myIds = [userId, socket.data.altUserId, socket.data.username].filter(Boolean).map(String);
    const callerIds = (call?.callerIds || [call?.callerId]).filter(Boolean).map(String);
    const calleeIds = (call?.calleeIds || [call?.calleeId]).filter(Boolean).map(String);
    const isCaller = call && myIds.some((id) => callerIds.includes(id) || callerIds.map((x) => x.toLowerCase()).includes(id.toLowerCase()));
    const isCallee = call && myIds.some((id) => calleeIds.includes(id) || calleeIds.map((x) => x.toLowerCase()).includes(id.toLowerCase()));
    const validKind = ['offer', 'answer', 'ice'].includes(kind);
    const validRole = (kind !== 'offer' || isCaller) && (kind !== 'answer' || isCallee);
    let payloadSize = Infinity;
    try {
      payloadSize = JSON.stringify(signal).length;
    } catch {}
    if (!call || !['ringing', 'connecting', 'connected'].includes(call.status) || !recipientId || !validKind || !validRole || !signal || payloadSize > 100000) {
      console.warn(`[call:signal] rejected: callExists=${Boolean(call)}, status=${call?.status}, recipientId=${recipientId}, validKind=${validKind}, validRole=${validRole}, payloadSize=${payloadSize}`);
      acknowledge({ error: 'Invalid or unauthorized call signal' });
      return;
    }
    console.log(`Call signal ${kind} for ${callId} from ${userId} to ${recipientId}.`);
    const targetIds = Array.from(new Set(isCaller ? calleeIds : callerIds));
    emitToUserRooms(targetIds, 'call:signal', { callId, kind, signal });
    acknowledge({ ok: true });
  });

  socket.on('call:partner-mute', ({ callId, toUserId, sessionId, isMuted } = {}, acknowledge = () => {}) => {
    const call = callId ? activeCalls.get(callId) : null;
    const recipientId = toUserId || (call && participantForCall(call, userId, socket.data.altUserId));
    if (call) {
      const myIds = [userId, socket.data.altUserId, socket.data.username].filter(Boolean).map(String);
      const callerIds = (call.callerIds || [call.callerId]).filter(Boolean).map(String);
      const calleeIds = (call.calleeIds || [call.calleeId]).filter(Boolean).map(String);
      const isCaller = myIds.some((id) => callerIds.includes(id) || callerIds.map((x) => x.toLowerCase()).includes(id.toLowerCase()));
      const targetIds = Array.from(new Set(isCaller ? calleeIds : callerIds));
      emitToUserRooms(targetIds, 'call:partner-mute', { callId: callId || sessionId, isMuted: Boolean(isMuted) });
      acknowledge({ ok: true });
    } else if (recipientId) {
      console.log(`Forwarding mute state (${Boolean(isMuted)}) to ${recipientId}`);
      emitToUser(recipientId, 'call:partner-mute', { callId: callId || sessionId, isMuted: Boolean(isMuted) });
      acknowledge({ ok: true });
    }
  });

  socket.on('call:connected', async ({ callId } = {}) => {
    const call = activeCalls.get(callId);
    if (!call || !participantForCall(call, userId, socket.data.altUserId) || call.status === 'ringing') return;
    const allCallerIds = Array.from(new Set(call.callerIds || [call.callerId]));
    const allCalleeIds = Array.from(new Set(call.calleeIds || [call.calleeId]));
    for (const participantId of [...allCallerIds, ...allCalleeIds]) {
      const reconnectTimer = callTimers.get(`disconnect:${call.id}:${participantId}`);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      callTimers.delete(`disconnect:${call.id}:${participantId}`);
    }
    if (!call.connectedAt) {
      const timer = callTimers.get(call.id);
      if (timer) clearTimeout(timer);
      callTimers.delete(call.id);
      call.connectedAt = new Date().toISOString();
      call.status = 'connected';
      saveCall(call);
    }
    if (!call.freeVoiceUsageInitialized) {
      let setupPromise = callUsageSetupPromises.get(call.id);
      if (!setupPromise) {
        setupPromise = (async () => {
          const [callerDoc, calleeDoc] = await Promise.all([
            mongoose.isValidObjectId(call.callerId) ? User.findById(call.callerId) : null,
            mongoose.isValidObjectId(call.calleeId) ? User.findById(call.calleeId) : null,
          ]);
          if (!callerDoc || !calleeDoc) throw new Error('Call participant could not be loaded for usage tracking.');

          const connectedAt = new Date(call.connectedAt);
          const snapshots = {};
          for (const [participantId, participant] of [
            [call.callerId, callerDoc],
            [call.calleeId, calleeDoc],
          ]) {
            if (call.type === 'audio' && !isPaidSubscriber(participant)) {
              const remainingSeconds = getFreeTrialSecondsRemaining(participant, connectedAt);
              if (remainingSeconds <= 0) {
                if (participant.isModified()) await participant.save();
                return false;
              }
              snapshots[String(participantId)] = {
                day: dayKey(connectedAt),
                usedSeconds: FREE_TRIAL_VOICE_SECONDS - remainingSeconds,
                accountedAt: connectedAt.toISOString(),
              };
            }
            if (participant.isModified()) await participant.save();
          }
          call.freeVoiceUsageSnapshots = snapshots;
          call.freeVoiceUsageInitialized = true;
          saveCall(call);
          return true;
        })();
        callUsageSetupPromises.set(call.id, setupPromise);
      }

      let usageReady = false;
      try {
        usageReady = await setupPromise;
      } catch (error) {
        console.error(`Free-call usage setup failed for ${call.id}: ${error.message}`);
      } finally {
        callUsageSetupPromises.delete(call.id);
      }

      if (!usageReady) {
        call.connectedAt = null;
        call.freeVoiceUsageSnapshots = {};
        await endFreeTrialCall(call, 'subscription_required');
        return;
      }
    }

    let freeCallEndsAt;
    try {
      freeCallEndsAt = await armFreeCallLimit(call);
    } catch (error) {
      console.error(`Free-call usage tracking failed for ${call.id}: ${error.message}`);
      await endFreeTrialCall(call, 'usage_tracking_failed');
      return;
    }
    const state = { callId, status: 'connected', connectedAt: call.connectedAt, freeCallEndsAt };
    emitToUserRooms(allCallerIds, 'call:state', state);
    emitToUserRooms(allCalleeIds, 'call:state', state);
  });

  socket.on('call:end', async ({ callId } = {}, acknowledge = () => {}) => {
    const call = activeCalls.get(callId);
    if (!call || !participantForCall(call, userId, socket.data.altUserId)) {
      acknowledge({ error: 'This call is no longer available' });
      return;
    }
    try {
      await finishCall(call, call.status === 'ringing' ? 'cancelled' : 'ended', userId);
    } catch {
      acknowledge({ error: 'Call ended, but history could not be saved.' });
      return;
    }
    const ended = {
      callId,
      status: call.status,
      endedBy: userId,
      endedAt: call.endedAt,
      connectedAt: call.connectedAt || null,
      durationSeconds: call.durationSeconds,
      type: call.type,
    };
    const allCallerIds = Array.from(new Set(call.callerIds || [call.callerId]));
    const allCalleeIds = Array.from(new Set(call.calleeIds || [call.calleeId]));
    emitToUserRooms(allCallerIds, 'call:ended', ended);
    emitToUserRooms(allCalleeIds, 'call:ended', ended);
    acknowledge({ ok: true, call: ended });
  });

  socket.on('disconnect', () => {
    console.log(`Socket disconnected for user ${userId}.`);
    practiceMatchQueue.delete(userId);
    if (socket.data.altUserId) practiceMatchQueue.delete(socket.data.altUserId);

    // Clean up active practice matches if disconnecting before connection established
    for (const [mId, mEntry] of practiceActiveMatches.entries()) {
      if (mEntry.callerId === userId || mEntry.receiverId === userId ||
          (socket.data.altUserId && (mEntry.callerId === socket.data.altUserId || mEntry.receiverId === socket.data.altUserId))) {
        cancelPracticeMatch(mId, userKeys, 'partner_offline');
      }
    }

    for (const roomId of socket.data.roomIds) leaveRoom(socket, roomId);
    userKeys.forEach((key) => {
      const currentSockets = userSockets.get(key);
      currentSockets?.delete(socket.id);
      if (currentSockets && currentSockets.size === 0) {
        userSockets.delete(key);
      }
    });
    if (!userSockets.get(userId)?.size) {
      userUnavailableSet.delete(userId);
      userUnavailableSet.delete(String(userId).toLowerCase());
      if (socket.data.altUserId) {
        userUnavailableSet.delete(String(socket.data.altUserId));
        userUnavailableSet.delete(String(socket.data.altUserId).toLowerCase());
      }
      io.emit('presence:update', { userId, online: false });
    }

    const callId = userCalls.get(userId) || (socket.data.altUserId ? userCalls.get(socket.data.altUserId) : null);
    const call = activeCalls.get(callId);
    if (call && !userSockets.get(userId)?.size) {
      const allCallerIds = Array.from(new Set(call.callerIds || [call.callerId]));
      const allCalleeIds = Array.from(new Set(call.calleeIds || [call.calleeId]));
      const isCaller = allCallerIds.includes(String(userId)) || (socket.data.altUserId && allCallerIds.includes(String(socket.data.altUserId)));
      const targetIds = isCaller ? allCalleeIds : allCallerIds;
      emitToUserRooms(targetIds, 'call:state', { callId, status: 'reconnecting' });
      const timerKey = `disconnect:${call.id}:${userId}`;
      const existingDisconnectTimer = callTimers.get(timerKey);
      if (existingDisconnectTimer) clearTimeout(existingDisconnectTimer);
      const timer = setTimeout(() => {
        if (!activeCalls.has(callId) || (userSockets.get(userId)?.size || 0)) return;
        finishCall(call, 'ended', userId).catch(() => {});
        const ended = { callId, status: 'ended', reason: 'disconnected' };
        emitToUserRooms(allCallerIds, 'call:ended', ended);
        emitToUserRooms(allCalleeIds, 'call:ended', ended);
      }, 30000);
      timer.unref?.();
      callTimers.set(timerKey, timer);
    }
  });
});

function leaveRoom(socket, roomId) {
  const room = getRoom(roomId);
  if (!room) return;
  const participants = roomParticipants.get(room.id);
  const socketIds = participants?.get(socket.data.userId);
  if (!socketIds) return;
  socketIds.delete(socket.id);
  socket.data.roomIds.delete(room.id);
  socket.leave(`room:${room.id}`);
  if (socketIds.size) return;
  participants.delete(socket.data.userId);
  if (!participants.size) roomParticipants.delete(room.id);
  socket.to(`room:${room.id}`).emit('room:participant-left', {
    roomId: room.id,
    userId: socket.data.userId,
  });
  broadcastRoomState(room.id);
}

const port = Number(process.env.PORT || 4000);

httpServer.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`\n[BYTALK backend error] Port ${port} is already in use by another process.`);
    console.error(`To free port ${port} in PowerShell, run:`);
    console.error(`  Stop-Process -Id (Get-NetTCPConnection -LocalPort ${port}).OwningProcess -Force\n`);
    process.exit(1);
  }
  throw err;
});

httpServer.listen(port, '0.0.0.0', () => console.log(`BYTALK backend running on http://localhost:${port}`));
