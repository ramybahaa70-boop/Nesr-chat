import 'dotenv/config';
import express from 'express';
import http from 'http';
import crypto from 'crypto';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import {
  EMOJI_PUZZLES,
  HOT_TAKES,
  ICEBREAKERS,
  WYR_PROMPTS,
  getRegion,
} from './src/shared/prompts.ts';
import type {
  AiModerationStats,
  ChangelogEntry,
  ChatMessage,
  ClientEvent,
  DevBanEntry,
  DevRoomSummary,
  DevUserSummary,
  EndedSessionState,
  FriendChatInvite,
  FriendPresenceStatus,
  FriendRequestSummary,
  FriendSummary,
  GameType,
  GameView,
  Gender,
  MatchMode,
  PartnerPreference,
  PlayerInfo,
  PresenceStats,
  RoomSnapshot,
  ServerEvent,
  SiteConfig,
} from './src/shared/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// ─────────────────────────────────────────────────────────────────────────────
// Internal Server Types (Server-Authoritative State)
// ─────────────────────────────────────────────────────────────────────────────

interface ClientSession {
  id: string;
  ws: WebSocket | null;
  nickname: string;
  region: string;
  gender: Gender | null;
  partnerPreference: PartnerPreference;
  interests: string[];
  mode: MatchMode;
  waitingSince: number | null;
  roomId: string | null;
  disconnectTimer: ReturnType<typeof setTimeout> | null;
  messageCountInRoom: number;
}

interface InternalTttGame {
  type: 'ttt';
  board: (0 | 1 | null)[];
  slots: [string, string]; // index 0 = X, index 1 = O
  turn: 0 | 1;
  winner: 0 | 1 | 'draw' | null;
  winningLine: number[] | null;
  scores: Record<string, number>;
}

interface InternalConnect4Game {
  type: 'connect4';
  rows: number;
  cols: number;
  board: (0 | 1 | null)[];
  slots: [string, string];
  turn: 0 | 1;
  winner: 0 | 1 | 'draw' | null;
  winningCells: number[] | null;
  lastMove: number | null;
  scores: Record<string, number>;
}

interface InternalGomokuGame {
  type: 'gomoku';
  size: number;
  board: (0 | 1 | null)[];
  slots: [string, string];
  turn: 0 | 1;
  winner: 0 | 1 | 'draw' | null;
  winningCells: number[] | null;
  lastMove: number | null;
  scores: Record<string, number>;
}

interface InternalRpsGame {
  type: 'rps';
  round: number;
  choices: Record<string, 'rock' | 'paper' | 'scissors' | null>;
  scores: Record<string, number>;
  lastWinnerId: string | 'draw' | null;
  revealed: boolean;
}

interface InternalWyrGame {
  type: 'wyr';
  promptIndex: number;
  votes: Record<string, 'a' | 'b' | null>;
  revealed: boolean;
}

interface InternalHotTakeGame {
  type: 'hottake';
  promptIndex: number;
  votes: Record<string, 'agree' | 'disagree' | null>;
  revealed: boolean;
}

interface InternalTruthLieGame {
  type: 'truthlie';
  phase: 'writing' | 'guessing' | 'revealed';
  authorId: string;
  statements: string[] | null;
  lieIndex: number | null;
  guessIndex: number | null;
  wasCorrect: boolean | null;
  scores: Record<string, number>;
}

interface InternalEmojiGame {
  type: 'emoji';
  phase: 'guessing' | 'revealed';
  clueGiverId: string;
  puzzleIndex: number;
  guesses: { senderId: string; text: string; correct: boolean }[];
  winner: 'guesser' | 'timeout' | null;
  endsAt: number;
  scores: Record<string, number>;
  timeoutTimer: ReturnType<typeof setTimeout> | null;
}

type InternalGame =
  | InternalTttGame
  | InternalConnect4Game
  | InternalGomokuGame
  | InternalRpsGame
  | InternalWyrGame
  | InternalHotTakeGame
  | InternalTruthLieGame
  | InternalEmojiGame;

interface RoomState {
  id: string;
  kind: 'random' | 'private';
  code?: string;
  members: string[]; // 1 or 2 client IDs
  publicKeys: Record<string, JsonWebKey>; // ephemeral E2EE public keys only
  messages: ChatMessage[];
  seenClientMsgIds: Set<string>;
  activeGame: InternalGame | null;
  createdAt: number;
}

interface RematchRecord {
  id: string;
  playerA: string;
  playerB: string;
  requested: Set<string>;
  expiresAt: number;
  timer: ReturnType<typeof setTimeout>;
}

// ─────────────────────────────────────────────────────────────────────────────
// In-Memory State (Zero Permanent Logs — Ephemeral by Design)
// ─────────────────────────────────────────────────────────────────────────────

const clients = new Map<string, ClientSession>();
const rooms = new Map<string, RoomState>();
const roomCodes = new Map<string, string>(); // code -> roomId
const rematches = new Map<string, RematchRecord>();
const blockedPairs = new Set<string>();
const bannedClients = new Map<string, { reason: string; at: number }>();
const reportLogs: { id: string; roomId: string; reporterId: string; targetId: string; reason: string; at: number }[] = [];

// Friends Graph, Requests, Live Chat Invites & Last-Seen Profiles (in-memory)
const friendProfiles = new Map<string, { region: string; gender: Gender | null }>();
const friendships = new Map<string, Map<string, number>>(); // clientId -> Map<friendId, addedAt>
const friendRequests = new Map<string, { id: string; fromId: string; toId: string; at: number }>();
const friendChatInvites = new Map<
  string,
  { id: string; fromId: string; toId: string; expiresAt: number; timer: ReturnType<typeof setTimeout> }
>();
const recentPartnerLinks = new Map<string, number>(); // sortedPairKey -> expiresAt

function recordRecentPartners(aId: string, bId: string): void {
  const key = makePairKey(aId, bId);
  recentPartnerLinks.set(key, Date.now() + 5 * 60 * 1000);
}

function areRecentPartners(aId: string, bId: string): boolean {
  const key = makePairKey(aId, bId);
  const exp = recentPartnerLinks.get(key);
  if (!exp) return false;
  if (Date.now() > exp) {
    recentPartnerLinks.delete(key);
    return false;
  }
  return true;
}

function updateFriendProfile(c: ClientSession): void {
  friendProfiles.set(c.id, { region: c.region, gender: c.gender });
}

function getFriendProfile(id: string): { region: string; gender: Gender | null } {
  const live = clients.get(id);
  if (live) return { region: live.region, gender: live.gender };
  return friendProfiles.get(id) ?? { region: 'GL', gender: null };
}

function getFriendPresence(id: string): FriendPresenceStatus {
  const live = clients.get(id);
  if (!live || !live.ws || live.ws.readyState !== WebSocket.OPEN) return 'offline';
  return live.roomId ? 'in_room' : 'online';
}

function areFriends(aId: string, bId: string): boolean {
  return Boolean(friendships.get(aId)?.has(bId));
}

function addMutualFriendship(aId: string, bId: string): void {
  const now = Date.now();
  let mapA = friendships.get(aId);
  if (!mapA) {
    mapA = new Map();
    friendships.set(aId, mapA);
  }
  let mapB = friendships.get(bId);
  if (!mapB) {
    mapB = new Map();
    friendships.set(bId, mapB);
  }
  mapA.set(bId, now);
  mapB.set(aId, now);
}

function removeMutualFriendship(aId: string, bId: string): void {
  friendships.get(aId)?.delete(bId);
  friendships.get(bId)?.delete(aId);
  for (const [invId, inv] of friendChatInvites.entries()) {
    if ((inv.fromId === aId && inv.toId === bId) || (inv.fromId === bId && inv.toId === aId)) {
      clearTimeout(inv.timer);
      friendChatInvites.delete(invId);
      const from = clients.get(inv.fromId);
      const to = clients.get(inv.toId);
      send(from, { type: 'friend:invite_closed', inviteId: invId, status: 'cancelled' });
      send(to, { type: 'friend:invite_closed', inviteId: invId, status: 'cancelled' });
    }
  }
}

function buildFriendsPayload(clientId: string): {
  friends: FriendSummary[];
  requests: FriendRequestSummary[];
} {
  const friends: FriendSummary[] = [];
  const fMap = friendships.get(clientId);
  if (fMap) {
    for (const [fId, addedAt] of fMap.entries()) {
      const prof = getFriendProfile(fId);
      friends.push({
        id: fId,
        region: prof.region,
        gender: prof.gender,
        status: getFriendPresence(fId),
        addedAt,
      });
    }
    const rank: Record<FriendPresenceStatus, number> = { online: 0, in_room: 1, offline: 2 };
    friends.sort((a, b) => rank[a.status] - rank[b.status] || b.addedAt - a.addedAt);
  }

  const requests: FriendRequestSummary[] = [];
  for (const req of friendRequests.values()) {
    if (req.fromId === clientId || req.toId === clientId) {
      const fromProf = getFriendProfile(req.fromId);
      const toProf = getFriendProfile(req.toId);
      requests.push({
        id: req.id,
        fromId: req.fromId,
        fromRegion: fromProf.region,
        fromGender: fromProf.gender,
        toId: req.toId,
        toRegion: toProf.region,
        toGender: toProf.gender,
        direction: req.toId === clientId ? 'incoming' : 'outgoing',
        at: req.at,
      });
    }
  }
  requests.sort((a, b) => b.at - a.at);
  return { friends, requests };
}

function syncFriendsFor(clientId: string): void {
  const c = clients.get(clientId);
  if (!c || !c.ws || c.ws.readyState !== WebSocket.OPEN) return;
  const payload = buildFriendsPayload(clientId);
  send(c, { type: 'friends:sync', friends: payload.friends, requests: payload.requests });
}

function notifyFriendsOf(clientId: string): void {
  const targets = new Set<string>();
  const fMap = friendships.get(clientId);
  if (fMap) {
    for (const fId of fMap.keys()) targets.add(fId);
  }
  for (const req of friendRequests.values()) {
    if (req.fromId === clientId) targets.add(req.toId);
    if (req.toId === clientId) targets.add(req.fromId);
  }
  for (const tId of targets) {
    syncFriendsFor(tId);
  }
}

const ALL_GAME_TYPES: GameType[] = [
  'ttt',
  'connect4',
  'gomoku',
  'rps',
  'wyr',
  'hottake',
  'truthlie',
  'emoji',
];

// Live Site Config (Users Edition opens directly with all features active; Developer can switch anytime via /dev)
const siteConfig: SiteConfig = {
  publicStatus: 'open',
  brandTaglineAr: 'دردشة عشوائية مجهولة بهويتك الحقيقية — اسم دولتك فقط.',
  brandTaglineEn: 'Anonymous random chat across borders — your country name only.',
  announcementAr: '',
  announcementEn: '',
  comingSoonTitleAr: 'قريباً — تجربة Nesr Chat الجديدة',
  comingSoonTitleEn: 'Coming Soon — The New Nesr Chat',
  comingSoonBodyAr:
    'نعمل الآن على تجهيز نسخة المستخدمين بأعلى جودة وخصوصية. ترقبوا الإطلاق الرسمي قريباً.',
  comingSoonBodyEn:
    'We are crafting the public Users Edition for peak privacy and experience. Official launch coming soon.',
  randomMatchingEnabled: true,
  voiceNotesEnabled: true,
  gamesEnabled: true,
  privateRoomsEnabled: true,
  nearMeEnabled: true,
  privacyShieldEnabled: true,
  privacyShieldMessages: 5,
  aiProtectionEnabled: true,
  aiProtectionMode: 'block',
  friendsEnabled: true,
  maxVoiceSeconds: 60,
  maxMessageLength: 800,
  rematchWindowSeconds: 120,
  enabledGames: [...ALL_GAME_TYPES],
  bannedWords: [],
  version: 'v1.0',
  updatedAt: Date.now(),
};

// Aggregate-only AI protection metrics (zero message text retained)
const aiStats = {
  checks: 0,
  blocked: 0,
  categories: {} as Record<string, number>,
};

interface AiGuardVerdict {
  safe: boolean;
  category: 'safe' | 'harassment' | 'scam' | 'hate' | 'explicit' | 'pii' | 'spam';
  severity: 'low' | 'medium' | 'high';
  reasonAr: string;
  reasonEn: string;
}

function getGeminiClient(): GoogleGenAI | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) return null;
  return new GoogleGenAI({
    apiKey: key,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

async function analyzeMessageWithGemini(text: string): Promise<AiGuardVerdict> {
  const ai = getGeminiClient();
  if (!ai) {
    throw Object.assign(new Error('GEMINI_API_KEY is not configured'), { statusCode: 503 });
  }
  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    store: false,
    generation_config: { thinking_level: 'minimal' },
    system_instruction:
      'You are the safety guardian for Nesr Chat, an anonymous Arabic/English chat platform. Evaluate a single short chat message for harm BEFORE it is encrypted and sent. Flag harassment, threats, sexual exploitation, explicit content, hate speech, scams, phishing, or sharing personal contact details (phone numbers, social handles, emails, links). Normal greetings, friendly Arabic/Egyptian slang, jokes, and game chatter are safe. Respond ONLY with the JSON object matching the schema.',
    input: text,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          safe: { type: 'boolean' },
          category: {
            type: 'string',
            enum: ['safe', 'harassment', 'scam', 'hate', 'explicit', 'pii', 'spam'],
          },
          severity: {
            type: 'string',
            enum: ['low', 'medium', 'high'],
          },
          reasonAr: { type: 'string' },
          reasonEn: { type: 'string' },
        },
        required: ['safe', 'category', 'severity', 'reasonAr', 'reasonEn'],
      },
    },
  });

  const raw = interaction.output_text?.trim();
  if (!raw) {
    throw new Error('Empty response from Gemini safety guard');
  }
  const parsed = JSON.parse(raw) as AiGuardVerdict;
  return {
    safe: Boolean(parsed.safe),
    category: parsed.category ?? (parsed.safe ? 'safe' : 'harassment'),
    severity: parsed.severity ?? (parsed.safe ? 'low' : 'medium'),
    reasonAr: sanitizeText(parsed.reasonAr, 160),
    reasonEn: sanitizeText(parsed.reasonEn, 160),
  };
}

function getAiModerationStats(): AiModerationStats {
  return {
    configured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    checks: aiStats.checks,
    blocked: aiStats.blocked,
    categories: { ...aiStats.categories },
  };
}

const aiGuardRateLimit = new Map<string, { count: number; resetAt: number }>();
function checkAiRateLimit(key: string): boolean {
  const now = Date.now();
  const entry = aiGuardRateLimit.get(key);
  if (!entry || now > entry.resetAt) {
    aiGuardRateLimit.set(key, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= 45) return false;
  entry.count++;
  return true;
}

function sanitizeGender(raw: unknown): Gender | null {
  if (raw === 'male' || raw === 'female') return raw;
  return null;
}

function sanitizePartnerPreference(raw: unknown): PartnerPreference {
  if (raw === 'male' || raw === 'female' || raw === 'any') return raw;
  return 'any';
}

function sanitizeE2eePublicKey(raw: unknown): JsonWebKey | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (obj.kty !== 'EC' || obj.crv !== 'P-256') return null;
  if (typeof obj.x !== 'string' || typeof obj.y !== 'string') return null;
  if (obj.x.length < 20 || obj.x.length > 100 || obj.y.length < 20 || obj.y.length > 100) return null;
  if (!/^[A-Za-z0-9_-]+$/.test(obj.x) || !/^[A-Za-z0-9_-]+$/.test(obj.y)) return null;
  return { kty: 'EC', crv: 'P-256', x: obj.x, y: obj.y };
}

const BASE64_REGEX = /^[A-Za-z0-9+/=]+$/;
function sanitizeCipherPair(iv: unknown, ciphertext: unknown, maxCipherLen: number): { iv: string; ciphertext: string } | null {
  if (typeof iv !== 'string' || typeof ciphertext !== 'string') return null;
  if (iv.length < 12 || iv.length > 40 || !BASE64_REGEX.test(iv)) return null;
  if (ciphertext.length < 8 || ciphertext.length > maxCipherLen || !BASE64_REGEX.test(ciphertext)) return null;
  return { iv, ciphertext };
}

const changelog: ChangelogEntry[] = [
  {
    id: crypto.randomUUID(),
    version: 'v1.0',
    noteAr: 'إطلاق هوية Nesr Chat، هوية مجهولة باسم الدولة فقط، تسجيل صوتي مؤقت، و8 ألعاب مباشرة.',
    noteEn: 'Launched Nesr Chat identity, country-only anonymity, ephemeral voice notes, and 8 live mini-games.',
    at: Date.now(),
  },
];

// Developer Edition Auth (DEV_PASSKEY env overrides; otherwise one-time first-run setup)
let claimedDevPasswordHash: string | null = null;
const devSessions = new Map<string, number>(); // token -> expiresAt
const DEV_SESSION_TTL_MS = 12 * 60 * 60 * 1000;

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPasswordHash(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, hexHash] = parts;
  const expected = Buffer.from(hexHash, 'hex');
  const actual = crypto.scryptSync(password, salt, 64);
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

function verifyEnvPasskey(password: string): boolean {
  const envKey = process.env.DEV_PASSKEY?.trim();
  if (!envKey) return false;
  const a = Buffer.from(password, 'utf8');
  const b = Buffer.from(envKey, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function isDevAuthConfigured(): boolean {
  return Boolean(process.env.DEV_PASSKEY?.trim()) || claimedDevPasswordHash !== null;
}

function issueDevSession(): { token: string; expiresAt: number } {
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = Date.now() + DEV_SESSION_TTL_MS;
  devSessions.set(token, expiresAt);
  return { token, expiresAt };
}

function extractBearerToken(authHeader: string | undefined): string | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  return token.length >= 32 ? token : null;
}

function isValidDevToken(token: string | null): boolean {
  if (!token) return false;
  const exp = devSessions.get(token);
  if (!exp) return false;
  if (Date.now() > exp) {
    devSessions.delete(token);
    return false;
  }
  return true;
}

function broadcastConfig(): void {
  const payload = JSON.stringify({ type: 'config:update', config: siteConfig } satisfies ServerEvent);
  for (const c of clients.values()) {
    if (c.ws && c.ws.readyState === WebSocket.OPEN) {
      c.ws.send(payload);
    }
  }
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function makePairKey(a: string, b: string): string {
  return a < b ? `${a}::${b}` : `${b}::${a}`;
}

function isBlocked(a: string, b: string): boolean {
  return blockedPairs.has(makePairKey(a, b));
}

function generateRoomCode(): string {
  for (let attempt = 0; attempt < 20; attempt++) {
    let code = '';
    const bytes = crypto.randomBytes(8);
    for (let i = 0; i < 8; i++) {
      code += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
    }
    if (!roomCodes.has(code)) return code;
  }
  return crypto.randomBytes(4).toString('hex').toUpperCase();
}

function sanitizeText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

function sanitizeRegion(raw: unknown): string {
  if (typeof raw !== 'string') return 'GL';
  const clean = raw.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 2);
  return clean.length === 2 ? clean : 'GL';
}

// Users remain completely anonymous: their visible identity is always their country name.
function countryDisplayName(regionCode: string): string {
  return getRegion(regionCode).ar;
}

const SAFE_AUDIO_DATA_URL = /^data:audio\/(webm|ogg|mp4|mpeg|wav|x-m4a|aac)(;[a-zA-Z0-9=.,-]+)*;base64,[A-Za-z0-9+/=]+$/;
const MAX_AUDIO_DATA_LENGTH = 1_800_000;

function sanitizeAudioDataUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  if (raw.length < 40 || raw.length > MAX_AUDIO_DATA_LENGTH) return null;
  return SAFE_AUDIO_DATA_URL.test(raw) ? raw : null;
}

function sanitizeInterests(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item === 'string') {
      const clean = item.trim().toLowerCase().slice(0, 16);
      if (clean && !out.includes(clean)) out.push(clean);
    }
    if (out.length >= 3) break;
  }
  return out;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Privacy guard & developer banned-word filter
function filterSensitiveInfo(text: string, senderMsgCount: number): { text: string; filtered: boolean } {
  let filtered = false;
  let result = text;

  if (siteConfig.privacyShieldEnabled && senderMsgCount < siteConfig.privacyShieldMessages) {
    const urlRegex = /(https?:\/\/[^\s]+|www\.[^\s]+|\b[a-zA-Z0-9-]+\.(com|net|org|io|me|gg|app|co|tv|link|ly|xyz)\b[^\s]*)/gi;
    if (urlRegex.test(result)) {
      result = result.replace(urlRegex, '[رابط مخفي]');
      filtered = true;
    }

    const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
    if (emailRegex.test(result)) {
      result = result.replace(emailRegex, '[بريد مخفي]');
      filtered = true;
    }

    const phoneRegex = /(\+?\d[\d\s\-()]{6,}\d)/g;
    if (phoneRegex.test(result)) {
      result = result.replace(phoneRegex, '[رقم مخفي]');
      filtered = true;
    }

    const handleRegex = /(^|\s)@[a-zA-Z0-9_.]{3,}/g;
    if (handleRegex.test(result)) {
      result = result.replace(handleRegex, '$1[حساب مخفي]');
      filtered = true;
    }
  }

  for (const word of siteConfig.bannedWords) {
    if (!word) continue;
    const rx = new RegExp(escapeRegex(word), 'gi');
    if (rx.test(result)) {
      result = result.replace(rx, '***');
      filtered = true;
    }
  }

  return { text: result, filtered };
}

function shortClientId(id: string): string {
  return id.slice(0, 8);
}

function getDevUsers(): DevUserSummary[] {
  const out: DevUserSummary[] = [];
  for (const c of clients.values()) {
    const online = Boolean(c.ws && c.ws.readyState === WebSocket.OPEN);
    out.push({
      id: c.id,
      shortId: shortClientId(c.id),
      region: c.region,
      gender: c.gender,
      partnerPreference: c.partnerPreference,
      mode: c.mode,
      online,
      status: c.roomId ? 'in_room' : c.waitingSince !== null ? 'waiting' : 'online',
      roomId: c.roomId,
      interestsCount: c.interests.length,
      banned: bannedClients.has(c.id),
    });
  }
  return out.sort((a, b) => Number(b.online) - Number(a.online));
}

function getDevRooms(): DevRoomSummary[] {
  const out: DevRoomSummary[] = [];
  for (const r of rooms.values()) {
    out.push({
      id: r.id,
      kind: r.kind,
      code: r.code,
      members: r.members.map((memberId) => ({
        id: memberId,
        shortId: shortClientId(memberId),
        region: clients.get(memberId)?.region ?? 'GL',
        gender: clients.get(memberId)?.gender ?? null,
      })),
      messageCount: r.messages.length,
      activeGame: r.activeGame ? r.activeGame.type : null,
      createdAt: r.createdAt,
    });
  }
  return out.sort((a, b) => b.createdAt - a.createdAt);
}

function getDevBans(): DevBanEntry[] {
  const out: DevBanEntry[] = [];
  for (const [id, info] of bannedClients.entries()) {
    out.push({
      id,
      shortId: shortClientId(id),
      reason: info.reason,
      at: info.at,
    });
  }
  return out.sort((a, b) => b.at - a.at);
}

function sendSystemNoticeToRoom(room: RoomState, text: string): void {
  const msg: ChatMessage = {
    id: crypto.randomUUID(),
    senderId: 'system',
    senderName: 'Nesr Chat',
    text,
    timestamp: Date.now(),
    kind: 'system',
  };
  room.messages.push(msg);
  if (room.messages.length > 100) room.messages.shift();
  for (const memberId of room.members) {
    send(clients.get(memberId), { type: 'chat:message', roomId: room.id, message: msg });
  }
}

function disconnectClientById(clientId: string, reasonAr: string, reasonEn: string): boolean {
  const target = clients.get(clientId);
  if (!target) return false;
  target.waitingSince = null;
  if (target.roomId) {
    endRoom(target.roomId, target.id, 'leave');
  }
  send(target, {
    type: 'room:error',
    code: 'KICKED',
    messageAr: reasonAr,
    messageEn: reasonEn,
  });
  if (target.disconnectTimer) {
    clearTimeout(target.disconnectTimer);
    target.disconnectTimer = null;
  }
  if (target.ws && target.ws.readyState === WebSocket.OPEN) {
    target.ws.close(1008, 'Disconnected by developer');
  }
  target.ws = null;
  clients.delete(clientId);
  broadcastPresence();
  return true;
}

function send(client: ClientSession | undefined, event: ServerEvent): void {
  if (!client || !client.ws || client.ws.readyState !== WebSocket.OPEN) return;
  client.ws.send(JSON.stringify(event));
}

function getStats(): PresenceStats {
  let onlineCount = 0;
  let waitingCount = 0;
  for (const c of clients.values()) {
    if (c.ws && c.ws.readyState === WebSocket.OPEN) {
      onlineCount++;
      if (c.waitingSince !== null && !c.roomId) {
        waitingCount++;
      }
    }
  }
  let activeRooms = 0;
  for (const r of rooms.values()) {
    if (r.members.length === 2) activeRooms++;
  }
  return { onlineCount, activeRooms, waitingCount };
}

function broadcastPresence(): void {
  const payload = JSON.stringify({ type: 'presence:update', stats: getStats() } satisfies ServerEvent);
  for (const c of clients.values()) {
    if (c.ws && c.ws.readyState === WebSocket.OPEN) {
      c.ws.send(payload);
    }
  }
}

function toPlayerInfo(c: ClientSession): PlayerInfo {
  return {
    id: c.id,
    nickname: c.nickname,
    region: c.region,
    gender: c.gender,
    interests: c.interests,
  };
}

function getSharedInterests(a: ClientSession, b: ClientSession): string[] {
  return a.interests.filter((x) => b.interests.includes(x));
}

function getOtherMemberId(room: RoomState, myId: string): string | null {
  return room.members.find((id) => id !== myId) ?? null;
}

function clearGameTimers(game: InternalGame | null): void {
  if (game && game.type === 'emoji' && game.timeoutTimer) {
    clearTimeout(game.timeoutTimer);
    game.timeoutTimer = null;
  }
}

function serializeGameForPlayer(game: InternalGame | null, myId: string, partnerId: string | null): GameView | null {
  if (!game) return null;
  const pId = partnerId ?? '';

  if (game.type === 'ttt') {
    const mySymbol: 0 | 1 = game.slots[0] === myId ? 0 : 1;
    return {
      type: 'ttt',
      board: game.board,
      mySymbol,
      turn: game.turn,
      winner: game.winner,
      winningLine: game.winningLine,
      scores: { me: game.scores[myId] ?? 0, partner: game.scores[pId] ?? 0 },
    };
  }

  if (game.type === 'connect4') {
    const mySlot: 0 | 1 = game.slots[0] === myId ? 0 : 1;
    return {
      type: 'connect4',
      rows: game.rows,
      cols: game.cols,
      board: game.board,
      mySlot,
      turn: game.turn,
      winner: game.winner,
      winningCells: game.winningCells,
      lastMove: game.lastMove,
      scores: { me: game.scores[myId] ?? 0, partner: game.scores[pId] ?? 0 },
    };
  }

  if (game.type === 'gomoku') {
    const mySlot: 0 | 1 = game.slots[0] === myId ? 0 : 1;
    return {
      type: 'gomoku',
      size: game.size,
      board: game.board,
      mySlot,
      turn: game.turn,
      winner: game.winner,
      winningCells: game.winningCells,
      lastMove: game.lastMove,
      scores: { me: game.scores[myId] ?? 0, partner: game.scores[pId] ?? 0 },
    };
  }

  if (game.type === 'rps') {
    const lastWinner: 'me' | 'partner' | 'draw' | null =
      game.lastWinnerId === null ? null : game.lastWinnerId === 'draw' ? 'draw' : game.lastWinnerId === myId ? 'me' : 'partner';
    return {
      type: 'rps',
      round: game.round,
      myChoice: game.choices[myId] ?? null,
      partnerHasChosen: Boolean(game.choices[pId]),
      partnerChoice: game.revealed ? (game.choices[pId] ?? null) : null,
      scores: { me: game.scores[myId] ?? 0, partner: game.scores[pId] ?? 0 },
      lastWinner,
      revealed: game.revealed,
    };
  }

  if (game.type === 'wyr') {
    return {
      type: 'wyr',
      promptIndex: game.promptIndex,
      myVote: game.votes[myId] ?? null,
      partnerHasVoted: Boolean(game.votes[pId]),
      partnerVote: game.revealed ? (game.votes[pId] ?? null) : null,
      revealed: game.revealed,
    };
  }

  if (game.type === 'hottake') {
    return {
      type: 'hottake',
      promptIndex: game.promptIndex,
      myVote: game.votes[myId] ?? null,
      partnerHasVoted: Boolean(game.votes[pId]),
      partnerVote: game.revealed ? (game.votes[pId] ?? null) : null,
      revealed: game.revealed,
    };
  }

  if (game.type === 'truthlie') {
    const isAuthor = game.authorId === myId;
    return {
      type: 'truthlie',
      phase: game.phase,
      isAuthor,
      statements: game.statements,
      myGuess: game.guessIndex,
      lieIndex: isAuthor || game.phase === 'revealed' ? game.lieIndex : null,
      wasCorrect: game.wasCorrect,
      scores: { me: game.scores[myId] ?? 0, partner: game.scores[pId] ?? 0 },
    };
  }

  // emoji
  const puzzle = EMOJI_PUZZLES[game.puzzleIndex] ?? EMOJI_PUZZLES[0];
  const isClueGiver = game.clueGiverId === myId;
  return {
    type: 'emoji',
    phase: game.phase,
    isClueGiver,
    emojis: puzzle.emojis,
    answerIndex: isClueGiver || game.phase === 'revealed' ? game.puzzleIndex : null,
    hintAr: puzzle.hintAr,
    hintEn: puzzle.hintEn,
    guesses: game.guesses,
    winner: game.winner,
    endsAt: game.endsAt,
    scores: { me: game.scores[myId] ?? 0, partner: game.scores[pId] ?? 0 },
    customOptions: EMOJI_PUZZLES.map((_, idx) => idx),
  };
}

function serializeRoomForPlayer(room: RoomState, myId: string): RoomSnapshot | null {
  const me = clients.get(myId);
  if (!me) return null;
  const partnerId = getOtherMemberId(room, myId);
  const partner = partnerId ? clients.get(partnerId) ?? null : null;

  return {
    roomId: room.id,
    kind: room.kind,
    code: room.code,
    me: toPlayerInfo(me),
    partner: partner ? toPlayerInfo(partner) : null,
    partnerPublicKey: partnerId ? room.publicKeys[partnerId] ?? null : null,
    sharedInterests: partner ? getSharedInterests(me, partner) : [],
    messages: room.messages,
    activeGame: serializeGameForPlayer(room.activeGame, myId, partnerId),
    createdAt: room.createdAt,
  };
}

function broadcastGameUpdate(room: RoomState): void {
  for (const memberId of room.members) {
    const client = clients.get(memberId);
    const partnerId = getOtherMemberId(room, memberId);
    send(client, {
      type: 'game:update',
      roomId: room.id,
      game: serializeGameForPlayer(room.activeGame, memberId, partnerId),
    });
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Game Logic Helpers
// ─────────────────────────────────────────────────────────────────────────────

function checkTttWinner(board: (0 | 1 | null)[]): { winner: 0 | 1 | 'draw' | null; line: number[] | null } {
  const lines = [
    [0, 1, 2],
    [3, 4, 5],
    [6, 7, 8],
    [0, 3, 6],
    [1, 4, 7],
    [2, 5, 8],
    [0, 4, 8],
    [2, 4, 6],
  ];
  for (const line of lines) {
    const [a, b, c] = line;
    if (board[a] !== null && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a], line };
    }
  }
  if (board.every((cell) => cell !== null)) {
    return { winner: 'draw', line: null };
  }
  return { winner: null, line: null };
}

function checkConnect4Winner(
  board: (0 | 1 | null)[],
  rows: number,
  cols: number,
): { winner: 0 | 1 | 'draw' | null; cells: number[] | null } {
  const dirs = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const val = board[r * cols + c];
      if (val === null) continue;
      for (const [dr, dc] of dirs) {
        const cells: number[] = [r * cols + c];
        for (let k = 1; k < 4; k++) {
          const nr = r + dr * k;
          const nc = c + dc * k;
          if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) break;
          if (board[nr * cols + nc] !== val) break;
          cells.push(nr * cols + nc);
        }
        if (cells.length === 4) {
          return { winner: val, cells };
        }
      }
    }
  }
  if (board.every((cell) => cell !== null)) {
    return { winner: 'draw', cells: null };
  }
  return { winner: null, cells: null };
}

function checkGomokuWinner(
  board: (0 | 1 | null)[],
  size: number,
  lastIdx: number,
): { winner: 0 | 1 | 'draw' | null; cells: number[] | null } {
  const val = board[lastIdx];
  if (val === null) return { winner: null, cells: null };
  const r0 = Math.floor(lastIdx / size);
  const c0 = lastIdx % size;
  const dirs = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];

  for (const [dr, dc] of dirs) {
    const cells: number[] = [lastIdx];
    for (const sign of [-1, 1]) {
      for (let k = 1; k < 5; k++) {
        const nr = r0 + dr * k * sign;
        const nc = c0 + dc * k * sign;
        if (nr < 0 || nr >= size || nc < 0 || nc >= size) break;
        if (board[nr * size + nc] !== val) break;
        cells.push(nr * size + nc);
      }
    }
    if (cells.length >= 5) {
      return { winner: val, cells };
    }
  }

  if (board.every((cell) => cell !== null)) {
    return { winner: 'draw', cells: null };
  }
  return { winner: null, cells: null };
}

function normalizeArabicGuess(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[\u064B-\u065F]/g, '')
    .replace(/[^a-z0-9\u0600-\u06FF\s]/g, '')
    .replace(/\s+/g, ' ');
}

function startGameInRoom(room: RoomState, gameType: GameType, starterId: string, payload?: Record<string, unknown>): void {
  if (room.members.length < 2) return;
  const [p0, p1] = room.members;
  const prev = room.activeGame;
  const preserveScores = (type: GameType): Record<string, number> => {
    if (prev && prev.type === type && 'scores' in prev) {
      return { ...prev.scores };
    }
    return { [p0]: 0, [p1]: 0 };
  };

  clearGameTimers(prev);

  if (gameType === 'ttt') {
    const slots: [string, string] =
      prev && prev.type === 'ttt' ? [prev.slots[1], prev.slots[0]] : [p0, p1];
    room.activeGame = {
      type: 'ttt',
      board: Array(9).fill(null),
      slots,
      turn: 0,
      winner: null,
      winningLine: null,
      scores: preserveScores('ttt'),
    };
  } else if (gameType === 'connect4') {
    const slots: [string, string] =
      prev && prev.type === 'connect4' ? [prev.slots[1], prev.slots[0]] : [p0, p1];
    room.activeGame = {
      type: 'connect4',
      rows: 6,
      cols: 7,
      board: Array(42).fill(null),
      slots,
      turn: 0,
      winner: null,
      winningCells: null,
      lastMove: null,
      scores: preserveScores('connect4'),
    };
  } else if (gameType === 'gomoku') {
    const slots: [string, string] =
      prev && prev.type === 'gomoku' ? [prev.slots[1], prev.slots[0]] : [p0, p1];
    room.activeGame = {
      type: 'gomoku',
      size: 11,
      board: Array(121).fill(null),
      slots,
      turn: 0,
      winner: null,
      winningCells: null,
      lastMove: null,
      scores: preserveScores('gomoku'),
    };
  } else if (gameType === 'rps') {
    const nextRound = prev && prev.type === 'rps' ? prev.round + 1 : 1;
    room.activeGame = {
      type: 'rps',
      round: nextRound,
      choices: { [p0]: null, [p1]: null },
      scores: preserveScores('rps'),
      lastWinnerId: null,
      revealed: false,
    };
  } else if (gameType === 'wyr') {
    let idx = Math.floor(Math.random() * WYR_PROMPTS.length);
    if (prev && prev.type === 'wyr' && WYR_PROMPTS.length > 1) {
      idx = (prev.promptIndex + 1) % WYR_PROMPTS.length;
    }
    room.activeGame = {
      type: 'wyr',
      promptIndex: idx,
      votes: { [p0]: null, [p1]: null },
      revealed: false,
    };
  } else if (gameType === 'hottake') {
    let idx = Math.floor(Math.random() * HOT_TAKES.length);
    if (prev && prev.type === 'hottake' && HOT_TAKES.length > 1) {
      idx = (prev.promptIndex + 1) % HOT_TAKES.length;
    }
    room.activeGame = {
      type: 'hottake',
      promptIndex: idx,
      votes: { [p0]: null, [p1]: null },
      revealed: false,
    };
  } else if (gameType === 'truthlie') {
    const authorId =
      prev && prev.type === 'truthlie' ? (prev.authorId === p0 ? p1 : p0) : starterId;
    room.activeGame = {
      type: 'truthlie',
      phase: 'writing',
      authorId,
      statements: null,
      lieIndex: null,
      guessIndex: null,
      wasCorrect: null,
      scores: preserveScores('truthlie'),
    };
  } else if (gameType === 'emoji') {
    const clueGiverId =
      prev && prev.type === 'emoji' ? (prev.clueGiverId === p0 ? p1 : p0) : starterId;
    const requestedIdx = typeof payload?.puzzleIndex === 'number' ? payload.puzzleIndex : -1;
    const puzzleIndex =
      requestedIdx >= 0 && requestedIdx < EMOJI_PUZZLES.length
        ? requestedIdx
        : prev && prev.type === 'emoji'
          ? (prev.puzzleIndex + 1) % EMOJI_PUZZLES.length
          : Math.floor(Math.random() * EMOJI_PUZZLES.length);

    const emojiGame: InternalEmojiGame = {
      type: 'emoji',
      phase: 'guessing',
      clueGiverId,
      puzzleIndex,
      guesses: [],
      winner: null,
      endsAt: Date.now() + 60_000,
      scores: preserveScores('emoji'),
      timeoutTimer: null,
    };
    emojiGame.timeoutTimer = setTimeout(() => {
      if (room.activeGame === emojiGame && emojiGame.phase === 'guessing') {
        emojiGame.phase = 'revealed';
        emojiGame.winner = 'timeout';
        broadcastGameUpdate(room);
      }
    }, 60_000);
    room.activeGame = emojiGame;
  }

  broadcastGameUpdate(room);
}

function handleGameAction(room: RoomState, senderId: string, action: string, payload?: Record<string, unknown>): void {
  const game = room.activeGame;
  if (!game || room.members.length < 2) return;
  const partnerId = getOtherMemberId(room, senderId);
  if (!partnerId) return;

  if (game.type === 'ttt' && action === 'move') {
    if (game.winner !== null) return;
    const mySlot: 0 | 1 = game.slots[0] === senderId ? 0 : 1;
    if (game.turn !== mySlot) return;
    const index = Number(payload?.index);
    if (!Number.isInteger(index) || index < 0 || index > 8) return;
    if (game.board[index] !== null) return;
    game.board[index] = mySlot;
    const { winner, line } = checkTttWinner(game.board);
    if (winner !== null) {
      game.winner = winner;
      game.winningLine = line;
      if (winner === 0 || winner === 1) {
        const winnerId = game.slots[winner];
        game.scores[winnerId] = (game.scores[winnerId] ?? 0) + 1;
      }
    } else {
      game.turn = mySlot === 0 ? 1 : 0;
    }
    broadcastGameUpdate(room);
    return;
  }

  if (game.type === 'connect4' && action === 'drop') {
    if (game.winner !== null) return;
    const mySlot: 0 | 1 = game.slots[0] === senderId ? 0 : 1;
    if (game.turn !== mySlot) return;
    const col = Number(payload?.col);
    if (!Number.isInteger(col) || col < 0 || col >= game.cols) return;
    let targetIdx = -1;
    for (let r = game.rows - 1; r >= 0; r--) {
      const idx = r * game.cols + col;
      if (game.board[idx] === null) {
        targetIdx = idx;
        break;
      }
    }
    if (targetIdx === -1) return;
    game.board[targetIdx] = mySlot;
    game.lastMove = targetIdx;
    const { winner, cells } = checkConnect4Winner(game.board, game.rows, game.cols);
    if (winner !== null) {
      game.winner = winner;
      game.winningCells = cells;
      if (winner === 0 || winner === 1) {
        const winnerId = game.slots[winner];
        game.scores[winnerId] = (game.scores[winnerId] ?? 0) + 1;
      }
    } else {
      game.turn = mySlot === 0 ? 1 : 0;
    }
    broadcastGameUpdate(room);
    return;
  }

  if (game.type === 'gomoku' && action === 'place') {
    if (game.winner !== null) return;
    const mySlot: 0 | 1 = game.slots[0] === senderId ? 0 : 1;
    if (game.turn !== mySlot) return;
    const index = Number(payload?.index);
    if (!Number.isInteger(index) || index < 0 || index >= game.size * game.size) return;
    if (game.board[index] !== null) return;
    game.board[index] = mySlot;
    game.lastMove = index;
    const { winner, cells } = checkGomokuWinner(game.board, game.size, index);
    if (winner !== null) {
      game.winner = winner;
      game.winningCells = cells;
      if (winner === 0 || winner === 1) {
        const winnerId = game.slots[winner];
        game.scores[winnerId] = (game.scores[winnerId] ?? 0) + 1;
      }
    } else {
      game.turn = mySlot === 0 ? 1 : 0;
    }
    broadcastGameUpdate(room);
    return;
  }

  if (game.type === 'rps' && action === 'choose') {
    if (game.revealed) return;
    const choice = payload?.choice;
    if (choice !== 'rock' && choice !== 'paper' && choice !== 'scissors') return;
    game.choices[senderId] = choice;
    const a = game.choices[senderId];
    const b = game.choices[partnerId];
    if (a && b) {
      game.revealed = true;
      if (a === b) {
        game.lastWinnerId = 'draw';
      } else if (
        (a === 'rock' && b === 'scissors') ||
        (a === 'paper' && b === 'rock') ||
        (a === 'scissors' && b === 'paper')
      ) {
        game.lastWinnerId = senderId;
        game.scores[senderId] = (game.scores[senderId] ?? 0) + 1;
      } else {
        game.lastWinnerId = partnerId;
        game.scores[partnerId] = (game.scores[partnerId] ?? 0) + 1;
      }
    }
    broadcastGameUpdate(room);
    return;
  }

  if (game.type === 'wyr' && action === 'vote') {
    if (game.revealed) return;
    const vote = payload?.vote;
    if (vote !== 'a' && vote !== 'b') return;
    game.votes[senderId] = vote;
    if (game.votes[senderId] && game.votes[partnerId]) {
      game.revealed = true;
    }
    broadcastGameUpdate(room);
    return;
  }

  if (game.type === 'hottake' && action === 'vote') {
    if (game.revealed) return;
    const vote = payload?.vote;
    if (vote !== 'agree' && vote !== 'disagree') return;
    game.votes[senderId] = vote;
    if (game.votes[senderId] && game.votes[partnerId]) {
      game.revealed = true;
    }
    broadcastGameUpdate(room);
    return;
  }

  if (game.type === 'truthlie') {
    if (action === 'submit' && game.phase === 'writing' && senderId === game.authorId) {
      const rawStatements = payload?.statements;
      const lieIndex = Number(payload?.lieIndex);
      if (!Array.isArray(rawStatements) || rawStatements.length !== 3) return;
      if (!Number.isInteger(lieIndex) || lieIndex < 0 || lieIndex > 2) return;
      const statements = rawStatements.map((s) => sanitizeText(s, 120));
      if (statements.some((s) => s.length < 2)) return;
      game.statements = statements;
      game.lieIndex = lieIndex;
      game.phase = 'guessing';
      broadcastGameUpdate(room);
      return;
    }
    if (action === 'guess' && game.phase === 'guessing' && senderId !== game.authorId) {
      const idx = Number(payload?.index);
      if (!Number.isInteger(idx) || idx < 0 || idx > 2) return;
      game.guessIndex = idx;
      game.wasCorrect = idx === game.lieIndex;
      game.phase = 'revealed';
      if (game.wasCorrect) {
        game.scores[senderId] = (game.scores[senderId] ?? 0) + 1;
      } else {
        game.scores[game.authorId] = (game.scores[game.authorId] ?? 0) + 1;
      }
      broadcastGameUpdate(room);
      return;
    }
  }

  if (game.type === 'emoji') {
    if (action === 'select_puzzle' && senderId === game.clueGiverId && game.guesses.length === 0) {
      const idx = Number(payload?.puzzleIndex);
      if (!Number.isInteger(idx) || idx < 0 || idx >= EMOJI_PUZZLES.length) return;
      game.puzzleIndex = idx;
      game.endsAt = Date.now() + 60_000;
      if (game.timeoutTimer) clearTimeout(game.timeoutTimer);
      game.timeoutTimer = setTimeout(() => {
        if (room.activeGame === game && game.phase === 'guessing') {
          game.phase = 'revealed';
          game.winner = 'timeout';
          broadcastGameUpdate(room);
        }
      }, 60_000);
      broadcastGameUpdate(room);
      return;
    }
    if (action === 'guess' && game.phase === 'guessing' && senderId !== game.clueGiverId) {
      const guessText = sanitizeText(payload?.text, 60);
      if (!guessText) return;
      const puzzle = EMOJI_PUZZLES[game.puzzleIndex] ?? EMOJI_PUZZLES[0];
      const norm = normalizeArabicGuess(guessText);
      const validTargets = [puzzle.answerAr, puzzle.answerEn, ...puzzle.aliases].map(normalizeArabicGuess);
      const correct = validTargets.some((t) => norm === t || (t.length >= 4 && norm.includes(t)));
      game.guesses.push({ senderId, text: guessText, correct });
      if (correct) {
        game.phase = 'revealed';
        game.winner = 'guesser';
        game.scores[senderId] = (game.scores[senderId] ?? 0) + 1;
        clearGameTimers(game);
      }
      broadcastGameUpdate(room);
      return;
    }
    if (action === 'reveal' && game.phase === 'guessing') {
      game.phase = 'revealed';
      game.winner = 'timeout';
      clearGameTimers(game);
      broadcastGameUpdate(room);
      return;
    }
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Matchmaking & Room Lifecycle
// ─────────────────────────────────────────────────────────────────────────────

function createRoomWithPair(a: ClientSession, b: ClientSession, kind: 'random' | 'private'): RoomState {
  const roomId = crypto.randomUUID();
  const room: RoomState = {
    id: roomId,
    kind,
    members: [a.id, b.id],
    publicKeys: {},
    messages: [],
    seenClientMsgIds: new Set(),
    activeGame: null,
    createdAt: Date.now(),
  };
  rooms.set(roomId, room);

  a.waitingSince = null;
  b.waitingSince = null;
  a.roomId = roomId;
  b.roomId = roomId;
  a.messageCountInRoom = 0;
  b.messageCountInRoom = 0;
  notifyFriendsOf(a.id);
  notifyFriendsOf(b.id);

  return room;
}

function tryMatchmaking(): void {
  const waiting: ClientSession[] = [];
  for (const c of clients.values()) {
    if (c.ws && c.ws.readyState === WebSocket.OPEN && c.waitingSince !== null && !c.roomId) {
      waiting.push(c);
    }
  }
  // Fisher-Yates shuffle so matching is genuinely random every time
  for (let k = waiting.length - 1; k > 0; k--) {
    const r = crypto.randomInt(0, k + 1);
    const tmp = waiting[k];
    waiting[k] = waiting[r];
    waiting[r] = tmp;
  }

  const matched = new Set<string>();

  for (let i = 0; i < waiting.length; i++) {
    const a = waiting[i];
    if (matched.has(a.id)) continue;

    let bestIdx = -1;
    let bestScore = -1;

    for (let j = i + 1; j < waiting.length; j++) {
      const b = waiting[j];
      if (matched.has(b.id)) continue;
      if (isBlocked(a.id, b.id)) continue;

      let score = 1;
      const sameRegion = a.region !== 'GL' && b.region !== 'GL' && a.region === b.region;
      if (sameRegion && (a.mode === 'near' || b.mode === 'near')) {
        score += 100;
      }
      const shared = getSharedInterests(a, b).length;
      score += shared * 10;

      if (score > bestScore) {
        bestScore = score;
        bestIdx = j;
      }
    }

    if (bestIdx !== -1) {
      const b = waiting[bestIdx];
      matched.add(a.id);
      matched.add(b.id);
      const room = createRoomWithPair(a, b, 'random');
      const snapA = serializeRoomForPlayer(room, a.id);
      const snapB = serializeRoomForPlayer(room, b.id);
      if (snapA) send(a, { type: 'room:matched', room: snapA });
      if (snapB) send(b, { type: 'room:matched', room: snapB });
    }
  }
}

function endRoom(
  roomId: string,
  initiatorId: string,
  reason: 'skip' | 'leave' | 'report',
): void {
  const room = rooms.get(roomId);
  if (!room) return;
  clearGameTimers(room.activeGame);
  if (room.code) roomCodes.delete(room.code);
  rooms.delete(roomId);

  const otherId = getOtherMemberId(room, initiatorId);
  const initiator = clients.get(initiatorId);
  const other = otherId ? clients.get(otherId) : undefined;

  if (initiator) {
    initiator.roomId = null;
    initiator.messageCountInRoom = 0;
  }
  if (other) {
    other.roomId = null;
    other.messageCountInRoom = 0;
  }

  let rematchRecord: RematchRecord | null = null;
  const rematchMs = Math.max(30, Math.min(300, siteConfig.rematchWindowSeconds)) * 1000;
  if (reason !== 'report' && initiator && other && !isBlocked(initiator.id, other.id)) {
    const rematchId = crypto.randomUUID();
    const expiresAt = Date.now() + rematchMs;
    const timer = setTimeout(() => {
      rematches.delete(rematchId);
    }, rematchMs);
    rematchRecord = {
      id: rematchId,
      playerA: initiator.id,
      playerB: other.id,
      requested: new Set(),
      expiresAt,
      timer,
    };
    rematches.set(rematchId, rematchRecord);
  }

  if (initiator && other) {
    if (reason !== 'report' && !isBlocked(initiator.id, other.id)) {
      recordRecentPartners(initiator.id, other.id);
    }
    const endedInitiator: EndedSessionState = {
      rematchId: rematchRecord?.id ?? null,
      partnerId: reason === 'report' ? undefined : other.id,
      partnerName: other.nickname,
      partnerRegion: other.region,
      partnerGender: other.gender,
      reason: reason === 'report' ? 'reported' : reason === 'skip' ? 'you_skipped' : 'you_left',
      expiresAt: rematchRecord?.expiresAt ?? Date.now(),
      iRequested: false,
      partnerRequested: false,
    };
    send(initiator, { type: 'room:ended', roomId, ended: endedInitiator });

    const endedOther: EndedSessionState = {
      rematchId: rematchRecord?.id ?? null,
      partnerId: reason === 'report' ? undefined : initiator.id,
      partnerName: initiator.nickname,
      partnerRegion: initiator.region,
      partnerGender: initiator.gender,
      reason: reason === 'skip' ? 'partner_skipped' : 'partner_left',
      expiresAt: rematchRecord?.expiresAt ?? Date.now(),
      iRequested: false,
      partnerRequested: false,
    };
    send(other, { type: 'room:ended', roomId, ended: endedOther });
  }

  if (initiator) notifyFriendsOf(initiator.id);
  if (other) notifyFriendsOf(other.id);
  broadcastPresence();
}

// ─────────────────────────────────────────────────────────────────────────────
// Express + WebSocket Setup
// ─────────────────────────────────────────────────────────────────────────────

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, stats: getStats() });
  });

  app.get('/api/stats', (_req, res) => {
    res.json(getStats());
  });

  app.get('/api/config', (_req, res) => {
    res.json(siteConfig);
  });

  // ── Developer Edition Auth & Control APIs ────────────────────────────────
  const requireDevAuth: express.RequestHandler = (req, res, next) => {
    const token = extractBearerToken(req.headers.authorization);
    if (!isValidDevToken(token)) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    next();
  };

  app.get('/api/dev/status', (req, res) => {
    const token = extractBearerToken(req.headers.authorization);
    res.json({
      configured: isDevAuthConfigured(),
      envControlled: Boolean(process.env.DEV_PASSKEY?.trim()),
      authenticated: isValidDevToken(token),
    });
  });

  app.post('/api/dev/setup', (req, res) => {
    if (isDevAuthConfigured()) {
      res.status(403).json({ error: 'Developer password is already configured' });
      return;
    }
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 6 and 128 characters' });
      return;
    }
    claimedDevPasswordHash = hashPassword(password);
    const session = issueDevSession();
    res.status(201).json(session);
  });

  app.post('/api/dev/login', (req, res) => {
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!password) {
      res.status(400).json({ error: 'Password required' });
      return;
    }
    const envControlled = Boolean(process.env.DEV_PASSKEY?.trim());
    const ok = envControlled
      ? verifyEnvPasskey(password)
      : claimedDevPasswordHash !== null && verifyPasswordHash(password, claimedDevPasswordHash);

    if (!ok) {
      res.status(401).json({ error: 'Invalid password' });
      return;
    }
    const session = issueDevSession();
    res.json(session);
  });

  app.post('/api/dev/logout', (req, res) => {
    const token = extractBearerToken(req.headers.authorization);
    if (token) devSessions.delete(token);
    res.json({ ok: true });
  });

  app.get('/api/dev/overview', requireDevAuth, (_req, res) => {
    res.json({
      config: siteConfig,
      stats: getStats(),
      reports: reportLogs.slice().reverse().map((r) => ({
        id: r.id,
        roomId: r.roomId,
        reason: r.reason,
        at: r.at,
      })),
      blockedPairCount: blockedPairs.size,
      changelog: changelog.slice().reverse(),
      users: getDevUsers(),
      rooms: getDevRooms(),
      bans: getDevBans(),
      aiStats: getAiModerationStats(),
    });
  });

  app.patch('/api/dev/config', requireDevAuth, (req, res) => {
    const body = req.body ?? {};
    if (body.publicStatus === 'coming_soon' || body.publicStatus === 'open' || body.publicStatus === 'maintenance') {
      siteConfig.publicStatus = body.publicStatus;
    }
    if (typeof body.brandTaglineAr === 'string') {
      siteConfig.brandTaglineAr = sanitizeText(body.brandTaglineAr, 160);
    }
    if (typeof body.brandTaglineEn === 'string') {
      siteConfig.brandTaglineEn = sanitizeText(body.brandTaglineEn, 160);
    }
    if (typeof body.announcementAr === 'string') {
      siteConfig.announcementAr = sanitizeText(body.announcementAr, 200);
    }
    if (typeof body.announcementEn === 'string') {
      siteConfig.announcementEn = sanitizeText(body.announcementEn, 200);
    }
    if (typeof body.comingSoonTitleAr === 'string') {
      siteConfig.comingSoonTitleAr = sanitizeText(body.comingSoonTitleAr, 120);
    }
    if (typeof body.comingSoonTitleEn === 'string') {
      siteConfig.comingSoonTitleEn = sanitizeText(body.comingSoonTitleEn, 120);
    }
    if (typeof body.comingSoonBodyAr === 'string') {
      siteConfig.comingSoonBodyAr = sanitizeText(body.comingSoonBodyAr, 300);
    }
    if (typeof body.comingSoonBodyEn === 'string') {
      siteConfig.comingSoonBodyEn = sanitizeText(body.comingSoonBodyEn, 300);
    }
    if (typeof body.randomMatchingEnabled === 'boolean') {
      siteConfig.randomMatchingEnabled = body.randomMatchingEnabled;
    }
    if (typeof body.voiceNotesEnabled === 'boolean') {
      siteConfig.voiceNotesEnabled = body.voiceNotesEnabled;
    }
    if (typeof body.gamesEnabled === 'boolean') {
      siteConfig.gamesEnabled = body.gamesEnabled;
    }
    if (typeof body.privateRoomsEnabled === 'boolean') {
      siteConfig.privateRoomsEnabled = body.privateRoomsEnabled;
    }
    if (typeof body.nearMeEnabled === 'boolean') {
      siteConfig.nearMeEnabled = body.nearMeEnabled;
    }
    if (typeof body.privacyShieldEnabled === 'boolean') {
      siteConfig.privacyShieldEnabled = body.privacyShieldEnabled;
    }
    if (typeof body.aiProtectionEnabled === 'boolean') {
      siteConfig.aiProtectionEnabled = body.aiProtectionEnabled;
    }
    if (body.aiProtectionMode === 'block' || body.aiProtectionMode === 'warn') {
      siteConfig.aiProtectionMode = body.aiProtectionMode;
    }
    if (typeof body.friendsEnabled === 'boolean') {
      siteConfig.friendsEnabled = body.friendsEnabled;
    }
    if (typeof body.privacyShieldMessages === 'number' && Number.isFinite(body.privacyShieldMessages)) {
      siteConfig.privacyShieldMessages = Math.max(0, Math.min(20, Math.round(body.privacyShieldMessages)));
    }
    if (typeof body.maxVoiceSeconds === 'number' && Number.isFinite(body.maxVoiceSeconds)) {
      siteConfig.maxVoiceSeconds = Math.max(10, Math.min(120, Math.round(body.maxVoiceSeconds)));
    }
    if (typeof body.maxMessageLength === 'number' && Number.isFinite(body.maxMessageLength)) {
      siteConfig.maxMessageLength = Math.max(100, Math.min(1200, Math.round(body.maxMessageLength)));
    }
    if (typeof body.rematchWindowSeconds === 'number' && Number.isFinite(body.rematchWindowSeconds)) {
      siteConfig.rematchWindowSeconds = Math.max(30, Math.min(300, Math.round(body.rematchWindowSeconds)));
    }
    if (Array.isArray(body.enabledGames)) {
      const valid = body.enabledGames.filter((g: unknown): g is GameType =>
        typeof g === 'string' && ALL_GAME_TYPES.includes(g as GameType),
      );
      siteConfig.enabledGames = Array.from(new Set(valid));
    }
    if (Array.isArray(body.bannedWords)) {
      const cleaned: string[] = body.bannedWords
        .map((w: unknown) => sanitizeText(w, 40).toLowerCase())
        .filter((w: string) => w.length >= 2);
      siteConfig.bannedWords = Array.from(new Set<string>(cleaned)).slice(0, 100);
    }
    if (typeof body.version === 'string' && body.version.trim()) {
      siteConfig.version = sanitizeText(body.version, 24);
    }
    siteConfig.updatedAt = Date.now();
    broadcastConfig();
    res.json({ config: siteConfig });
  });

  app.post('/api/dev/changelog', requireDevAuth, (req, res) => {
    const version = sanitizeText(req.body?.version, 24);
    const noteAr = sanitizeText(req.body?.noteAr, 240);
    const noteEn = sanitizeText(req.body?.noteEn, 240);
    if (!version || (!noteAr && !noteEn)) {
      res.status(400).json({ error: 'Version and note required' });
      return;
    }
    const entry: ChangelogEntry = {
      id: crypto.randomUUID(),
      version,
      noteAr: noteAr || noteEn,
      noteEn: noteEn || noteAr,
      at: Date.now(),
    };
    changelog.push(entry);
    siteConfig.version = version;
    siteConfig.updatedAt = Date.now();
    broadcastConfig();
    res.status(201).json({ entry, config: siteConfig });
  });

  app.delete('/api/dev/reports', requireDevAuth, (_req, res) => {
    reportLogs.length = 0;
    res.json({ ok: true });
  });

  app.delete('/api/dev/blocks', requireDevAuth, (_req, res) => {
    blockedPairs.clear();
    res.json({ ok: true, blockedPairCount: 0 });
  });

  app.post('/api/dev/users/:id/kick', requireDevAuth, (req, res) => {
    const clientId = sanitizeText(req.params.id, 64);
    const ok = disconnectClientById(
      clientId,
      'تم فصلك من الجلسة بواسطة المطور.',
      'You were disconnected by the developer.',
    );
    if (!ok) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    res.json({ ok: true });
  });

  app.post('/api/dev/bans', requireDevAuth, (req, res) => {
    const clientId = sanitizeText(req.body?.clientId, 64);
    if (!clientId) {
      res.status(400).json({ error: 'clientId required' });
      return;
    }
    const reason = sanitizeText(req.body?.reason, 120) || 'إجراء إداري من المطور';
    bannedClients.set(clientId, { reason, at: Date.now() });
    disconnectClientById(
      clientId,
      `تم حظر هذه الجلسة: ${reason}`,
      `This session has been banned: ${reason}`,
    );
    res.status(201).json({ ok: true, bans: getDevBans() });
  });

  app.delete('/api/dev/bans/:id', requireDevAuth, (req, res) => {
    const clientId = sanitizeText(req.params.id, 64);
    bannedClients.delete(clientId);
    res.json({ ok: true, bans: getDevBans() });
  });

  app.post('/api/dev/rooms/:id/notice', requireDevAuth, (req, res) => {
    const room = rooms.get(sanitizeText(req.params.id, 64));
    if (!room) {
      res.status(404).json({ error: 'Room not found' });
      return;
    }
    const text = sanitizeText(req.body?.text, 240);
    if (!text) {
      res.status(400).json({ error: 'Notice text required' });
      return;
    }
    sendSystemNoticeToRoom(room, text);
    res.json({ ok: true });
  });

  app.delete('/api/dev/rooms/:id', requireDevAuth, (req, res) => {
    const room = rooms.get(sanitizeText(req.params.id, 64));
    if (!room) {
      res.status(404).json({ error: 'Room not found' });
      return;
    }
    const initiatorId = room.members[0];
    if (initiatorId) {
      endRoom(room.id, initiatorId, 'leave');
    } else {
      clearGameTimers(room.activeGame);
      if (room.code) roomCodes.delete(room.code);
      rooms.delete(room.id);
      broadcastPresence();
    }
    res.json({ ok: true });
  });

  app.post('/api/dev/rooms/close-all', requireDevAuth, (_req, res) => {
    let closed = 0;
    for (const room of Array.from(rooms.values())) {
      const initiatorId = room.members[0];
      if (initiatorId) {
        endRoom(room.id, initiatorId, 'leave');
      } else {
        clearGameTimers(room.activeGame);
        if (room.code) roomCodes.delete(room.code);
        rooms.delete(room.id);
      }
      closed++;
    }
    broadcastPresence();
    res.json({ ok: true, closed });
  });

  app.post('/api/dev/queue/clear', requireDevAuth, (_req, res) => {
    let cleared = 0;
    for (const c of clients.values()) {
      if (c.waitingSince !== null) {
        c.waitingSince = null;
        send(c, { type: 'queue:status', waiting: false, mode: c.mode, position: 0 });
        cleared++;
      }
    }
    broadcastPresence();
    res.json({ ok: true, cleared });
  });

  app.post('/api/dev/broadcast', requireDevAuth, (req, res) => {
    const text = sanitizeText(req.body?.text, 240);
    if (!text) {
      res.status(400).json({ error: 'Broadcast text required' });
      return;
    }
    let delivered = 0;
    for (const room of rooms.values()) {
      sendSystemNoticeToRoom(room, text);
      delivered++;
    }
    res.json({ ok: true, delivered });
  });

  // Public stateless pre-send AI Safety Guard (runs BEFORE browser E2EE encrypts; never logs raw text)
  app.post('/api/ai/guard', async (req, res) => {
    if (!siteConfig.aiProtectionEnabled) {
      res.json({ enabled: false, mode: siteConfig.aiProtectionMode, verdict: null });
      return;
    }
    const text = sanitizeText(req.body?.text, siteConfig.maxMessageLength);
    if (!text) {
      res.status(400).json({ error: 'Text required' });
      return;
    }
    const rateKey = sanitizeText(req.ip, 64) || 'global';
    if (!checkAiRateLimit(rateKey)) {
      res.status(429).json({ error: 'Too many checks', code: 'RATE_LIMIT' });
      return;
    }
    try {
      const verdict = await analyzeMessageWithGemini(text);
      aiStats.checks++;
      const shouldBlock =
        !verdict.safe &&
        (verdict.severity === 'high' || verdict.severity === 'medium') &&
        siteConfig.aiProtectionMode === 'block';
      if (!verdict.safe) {
        aiStats.categories[verdict.category] = (aiStats.categories[verdict.category] ?? 0) + 1;
        if (shouldBlock) aiStats.blocked++;
      }
      res.json({
        enabled: true,
        mode: siteConfig.aiProtectionMode,
        blocked: shouldBlock,
        verdict,
      });
    } catch (err) {
      const status = typeof (err as { statusCode?: number })?.statusCode === 'number'
        ? (err as { statusCode: number }).statusCode
        : 502;
      res.status(status).json({
        error: status === 503
          ? 'Gemini AI protection is not configured yet'
          : 'AI safety check temporarily unavailable',
        code: status === 503 ? 'AI_NOT_CONFIGURED' : 'AI_ERROR',
      });
    }
  });

  // Developer-only live AI Safety Tester inside /dev
  app.post('/api/dev/ai-test', requireDevAuth, async (req, res) => {
    const text = sanitizeText(req.body?.text, 1000);
    if (!text) {
      res.status(400).json({ error: 'Text required' });
      return;
    }
    try {
      const verdict = await analyzeMessageWithGemini(text);
      res.json({ verdict, aiStats: getAiModerationStats() });
    } catch (err) {
      const status = typeof (err as { statusCode?: number })?.statusCode === 'number'
        ? (err as { statusCode: number }).statusCode
        : 502;
      res.status(status).json({
        error: status === 503
          ? 'GEMINI_API_KEY is not configured in Settings > Secrets.'
          : 'Failed to reach Gemini safety model.',
      });
    }
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 2 * 1024 * 1024 });

  wss.on('connection', (ws: WebSocket) => {
    let boundClientId: string | null = null;

    ws.on('message', (raw) => {
      let evt: ClientEvent;
      try {
        evt = JSON.parse(String(raw)) as ClientEvent;
      } catch {
        return;
      }

      if (evt.type === 'hello') {
        const clientId = sanitizeText(evt.clientId, 64) || crypto.randomUUID();
        if (bannedClients.has(clientId)) {
          ws.send(JSON.stringify({
            type: 'room:error',
            code: 'BANNED',
            messageAr: 'تم حظر هذه الجلسة بواسطة المطور.',
            messageEn: 'This session has been banned by the developer.',
          } satisfies ServerEvent));
          ws.close(1008, 'Banned');
          return;
        }
        boundClientId = clientId;

        const cleanRegion = sanitizeRegion(evt.region);
        const cleanGender = sanitizeGender(evt.gender);
        const cleanPref = sanitizePartnerPreference(evt.partnerPreference);
        let session = clients.get(clientId);
        if (!session) {
          session = {
            id: clientId,
            ws,
            nickname: countryDisplayName(cleanRegion),
            region: cleanRegion,
            gender: cleanGender,
            partnerPreference: cleanPref,
            interests: sanitizeInterests(evt.interests),
            mode: 'global',
            waitingSince: null,
            roomId: null,
            disconnectTimer: null,
            messageCountInRoom: 0,
          };
          clients.set(clientId, session);
        } else {
          if (session.disconnectTimer) {
            clearTimeout(session.disconnectTimer);
            session.disconnectTimer = null;
          }
          // Close previous socket reference if tab refreshed
          if (session.ws && session.ws !== ws && session.ws.readyState === WebSocket.OPEN) {
            session.ws.close();
          }
          session.ws = ws;
          if (evt.region) {
            session.region = cleanRegion;
            session.nickname = countryDisplayName(cleanRegion);
          }
          if (cleanGender) session.gender = cleanGender;
          if (evt.partnerPreference) session.partnerPreference = cleanPref;
          if (Array.isArray(evt.interests)) session.interests = sanitizeInterests(evt.interests);
        }

        const room = session.roomId ? rooms.get(session.roomId) ?? null : null;
        updateFriendProfile(session);
        send(session, {
          type: 'session:ready',
          clientId: session.id,
          room: room ? serializeRoomForPlayer(room, session.id) : null,
          waiting: session.waitingSince !== null && !room,
          mode: session.mode,
          config: siteConfig,
        });
        syncFriendsFor(session.id);
        notifyFriendsOf(session.id);
        broadcastPresence();
        return;
      }

      if (!boundClientId) return;
      const client = clients.get(boundClientId);
      if (!client) return;

      if (evt.type === 'profile:update') {
        client.region = sanitizeRegion(evt.region);
        client.nickname = countryDisplayName(client.region);
        const g = sanitizeGender(evt.gender);
        if (g) client.gender = g;
        if (evt.partnerPreference) client.partnerPreference = sanitizePartnerPreference(evt.partnerPreference);
        client.interests = sanitizeInterests(evt.interests);
        updateFriendProfile(client);
        notifyFriendsOf(client.id);
        return;
      }

      if (evt.type === 'queue:join') {
        if (!siteConfig.randomMatchingEnabled) {
          send(client, {
            type: 'queue:status',
            waiting: false,
            mode: 'global',
            position: 0,
          });
          send(client, {
            type: 'room:error',
            code: 'DISABLED',
            messageAr: 'الدخول العشوائي متوقف مؤقتاً من قِبل المطور.',
            messageEn: 'Random matching is temporarily paused by the developer.',
          });
          return;
        }
        if (client.roomId) {
          endRoom(client.roomId, client.id, 'skip');
        }
        client.region = sanitizeRegion(evt.region);
        client.nickname = countryDisplayName(client.region);
        const g = sanitizeGender(evt.gender);
        if (g) client.gender = g;
        client.partnerPreference = sanitizePartnerPreference(evt.partnerPreference);
        client.interests = sanitizeInterests(evt.interests);
        client.mode = siteConfig.nearMeEnabled && evt.mode === 'near' ? 'near' : 'global';
        client.waitingSince = Date.now();
        send(client, { type: 'queue:status', waiting: true, mode: client.mode, position: getStats().waitingCount });
        tryMatchmaking();
        broadcastPresence();
        return;
      }

      if (evt.type === 'queue:leave') {
        client.waitingSince = null;
        send(client, { type: 'queue:status', waiting: false, mode: client.mode, position: 0 });
        broadcastPresence();
        return;
      }

      if (evt.type === 'room:create') {
        if (!siteConfig.privateRoomsEnabled) {
          send(client, {
            type: 'room:error',
            code: 'DISABLED',
            messageAr: 'الغرف الخاصة متوقفة مؤقتاً من قِبل المطور.',
            messageEn: 'Private rooms are temporarily disabled by the developer.',
          });
          return;
        }
        if (client.roomId) {
          endRoom(client.roomId, client.id, 'leave');
        }
        client.waitingSince = null;
        client.region = sanitizeRegion(evt.region);
        client.nickname = countryDisplayName(client.region);
        const gCreate = sanitizeGender(evt.gender);
        if (gCreate) client.gender = gCreate;
        client.interests = sanitizeInterests(evt.interests);

        const code = generateRoomCode();
        const roomId = crypto.randomUUID();
        const room: RoomState = {
          id: roomId,
          kind: 'private',
          code,
          members: [client.id],
          publicKeys: {},
          messages: [],
          seenClientMsgIds: new Set(),
          activeGame: null,
          createdAt: Date.now(),
        };
        rooms.set(roomId, room);
        roomCodes.set(code, roomId);
        client.roomId = roomId;
        client.messageCountInRoom = 0;

        const snap = serializeRoomForPlayer(room, client.id);
        if (snap) send(client, { type: 'room:created', room: snap });
        updateFriendProfile(client);
        notifyFriendsOf(client.id);
        broadcastPresence();
        return;
      }

      if (evt.type === 'room:join') {
        const cleanCode = sanitizeText(evt.code, 16).toUpperCase().replace(/[^A-Z0-9]/g, '');
        const targetRoomId = roomCodes.get(cleanCode);
        const room = targetRoomId ? rooms.get(targetRoomId) : undefined;
        if (!room || room.kind !== 'private') {
          send(client, {
            type: 'room:error',
            code: 'NOT_FOUND',
            messageAr: 'لم يتم العثور على الغرفة. تأكد من الرمز وحاول مجدداً.',
            messageEn: 'Room not found. Double-check the code and try again.',
          });
          return;
        }
        if (room.members.includes(client.id)) {
          const snap = serializeRoomForPlayer(room, client.id);
          if (snap) send(client, { type: 'room:matched', room: snap });
          return;
        }
        if (room.members.length >= 2) {
          send(client, {
            type: 'room:error',
            code: 'FULL',
            messageAr: 'هذه الغرفة ممتلئة بالفعل (شخصان كحد أقصى).',
            messageEn: 'This private room is already full (2 people max).',
          });
          return;
        }
        if (client.roomId) {
          endRoom(client.roomId, client.id, 'leave');
        }
        client.waitingSince = null;
        client.region = sanitizeRegion(evt.region);
        client.nickname = countryDisplayName(client.region);
        const gJoin = sanitizeGender(evt.gender);
        if (gJoin) client.gender = gJoin;
        client.interests = sanitizeInterests(evt.interests);

        room.members.push(client.id);
        client.roomId = room.id;
        client.messageCountInRoom = 0;

        const hostId = room.members[0];
        const host = clients.get(hostId);
        const snapJoiner = serializeRoomForPlayer(room, client.id);
        const snapHost = serializeRoomForPlayer(room, hostId);
        if (snapJoiner) send(client, { type: 'room:matched', room: snapJoiner });
        if (snapHost) send(host, { type: 'room:partner_joined', room: snapHost });
        updateFriendProfile(client);
        notifyFriendsOf(client.id);
        notifyFriendsOf(hostId);
        broadcastPresence();
        return;
      }

      if (evt.type === 'e2ee:pubkey') {
        const room = rooms.get(evt.roomId);
        if (!room || !room.members.includes(client.id)) return;
        const cleanKey = sanitizeE2eePublicKey(evt.publicKey);
        if (!cleanKey) return;
        room.publicKeys[client.id] = cleanKey;
        const otherId = getOtherMemberId(room, client.id);
        if (otherId) {
          send(clients.get(otherId), { type: 'e2ee:pubkey', roomId: room.id, publicKey: cleanKey });
        }
        return;
      }

      if (evt.type === 'chat:send') {
        const room = rooms.get(evt.roomId);
        if (!room || !room.members.includes(client.id)) return;
        const cleanMsgId = sanitizeText(evt.clientMsgId, 64);
        if (cleanMsgId && room.seenClientMsgIds.has(cleanMsgId)) return;

        let msg: ChatMessage;
        if (evt.encrypted) {
          const cipher = sanitizeCipherPair(evt.iv, evt.ciphertext, siteConfig.maxMessageLength * 8 + 256);
          if (!cipher) return;
          client.messageCountInRoom++;
          msg = {
            id: crypto.randomUUID(),
            clientMsgId: cleanMsgId || undefined,
            senderId: client.id,
            senderName: client.nickname,
            text: '',
            timestamp: Date.now(),
            kind: 'user',
            encrypted: true,
            iv: cipher.iv,
            ciphertext: cipher.ciphertext,
          };
        } else {
          const rawText = sanitizeText(evt.text, siteConfig.maxMessageLength);
          if (!rawText) return;
          const { text, filtered } = filterSensitiveInfo(rawText, client.messageCountInRoom);
          client.messageCountInRoom++;
          msg = {
            id: crypto.randomUUID(),
            clientMsgId: cleanMsgId || undefined,
            senderId: client.id,
            senderName: client.nickname,
            text,
            timestamp: Date.now(),
            filtered,
            kind: 'user',
          };
        }

        if (cleanMsgId) room.seenClientMsgIds.add(cleanMsgId);
        room.messages.push(msg);
        if (room.messages.length > 100) {
          room.messages.shift();
        }
        for (const memberId of room.members) {
          send(clients.get(memberId), { type: 'chat:message', roomId: room.id, message: msg });
        }
        return;
      }

      if (evt.type === 'chat:send_audio') {
        if (!siteConfig.voiceNotesEnabled) return;
        const room = rooms.get(evt.roomId);
        if (!room || !room.members.includes(client.id)) return;
        const cleanMsgId = sanitizeText(evt.clientMsgId, 64);
        if (cleanMsgId && room.seenClientMsgIds.has(cleanMsgId)) return;
        const duration = Math.max(
          1,
          Math.min(siteConfig.maxVoiceSeconds, Math.round(Number(evt.duration) || 1)),
        );

        let msg: ChatMessage;
        if (evt.encrypted) {
          // Encrypted audio payload (max ~2.4MB base64 ciphertext)
          const cipher = sanitizeCipherPair(evt.iv, evt.ciphertext, 2_600_000);
          if (!cipher) return;
          msg = {
            id: crypto.randomUUID(),
            clientMsgId: cleanMsgId || undefined,
            senderId: client.id,
            senderName: client.nickname,
            text: '',
            timestamp: Date.now(),
            kind: 'audio',
            audioDuration: duration,
            encrypted: true,
            iv: cipher.iv,
            ciphertext: cipher.ciphertext,
          };
        } else {
          const audioData = sanitizeAudioDataUrl(evt.audioData);
          if (!audioData) return;
          msg = {
            id: crypto.randomUUID(),
            clientMsgId: cleanMsgId || undefined,
            senderId: client.id,
            senderName: client.nickname,
            text: '',
            timestamp: Date.now(),
            kind: 'audio',
            audioData,
            audioDuration: duration,
          };
        }

        if (cleanMsgId) room.seenClientMsgIds.add(cleanMsgId);
        room.messages.push(msg);
        if (room.messages.length > 100) {
          room.messages.shift();
        }
        for (const memberId of room.members) {
          send(clients.get(memberId), { type: 'chat:message', roomId: room.id, message: msg });
        }
        return;
      }

      if (evt.type === 'chat:typing') {
        const room = rooms.get(evt.roomId);
        if (!room || !room.members.includes(client.id)) return;
        const otherId = getOtherMemberId(room, client.id);
        if (otherId) {
          send(clients.get(otherId), { type: 'chat:typing', roomId: room.id, isTyping: Boolean(evt.isTyping) });
        }
        return;
      }

      if (evt.type === 'chat:icebreaker') {
        const room = rooms.get(evt.roomId);
        if (!room || !room.members.includes(client.id)) return;
        const idx =
          typeof evt.promptIndex === 'number' && evt.promptIndex >= 0 && evt.promptIndex < ICEBREAKERS.length
            ? evt.promptIndex
            : Math.floor(Math.random() * ICEBREAKERS.length);
        const msg: ChatMessage = {
          id: crypto.randomUUID(),
          senderId: 'system',
          senderName: 'Nesr Chat',
          text: String(idx),
          timestamp: Date.now(),
          kind: 'icebreaker',
        };
        room.messages.push(msg);
        for (const memberId of room.members) {
          send(clients.get(memberId), { type: 'chat:message', roomId: room.id, message: msg });
        }
        return;
      }

      if (evt.type === 'chat:leave') {
        if (!rooms.has(evt.roomId)) return;
        const room = rooms.get(evt.roomId)!;
        if (!room.members.includes(client.id)) return;
        endRoom(room.id, client.id, evt.reason === 'skip' ? 'skip' : 'leave');
        return;
      }

      if (evt.type === 'chat:report') {
        const room = rooms.get(evt.roomId);
        if (!room || !room.members.includes(client.id)) return;
        const otherId = getOtherMemberId(room, client.id);
        if (otherId) {
          blockedPairs.add(makePairKey(client.id, otherId));
          removeMutualFriendship(client.id, otherId);
          for (const [reqId, req] of friendRequests.entries()) {
            if (
              (req.fromId === client.id && req.toId === otherId) ||
              (req.fromId === otherId && req.toId === client.id)
            ) {
              friendRequests.delete(reqId);
            }
          }
          recentPartnerLinks.delete(makePairKey(client.id, otherId));
          syncFriendsFor(client.id);
          syncFriendsFor(otherId);
          reportLogs.push({
            id: crypto.randomUUID(),
            roomId: room.id,
            reporterId: client.id,
            targetId: otherId,
            reason: sanitizeText(evt.reason, 120),
            at: Date.now(),
          });
        }
        endRoom(room.id, client.id, 'report');
        return;
      }

      if (evt.type === 'rematch:request') {
        const rec = rematches.get(evt.rematchId);
        if (!rec || Date.now() > rec.expiresAt) return;
        if (client.id !== rec.playerA && client.id !== rec.playerB) return;
        const otherId = client.id === rec.playerA ? rec.playerB : rec.playerA;
        if (isBlocked(client.id, otherId)) return;
        rec.requested.add(client.id);

        const a = clients.get(rec.playerA);
        const b = clients.get(rec.playerB);

        if (rec.requested.has(rec.playerA) && rec.requested.has(rec.playerB) && a && b) {
          clearTimeout(rec.timer);
          rematches.delete(rec.id);
          if (a.roomId) endRoom(a.roomId, a.id, 'leave');
          if (b.roomId) endRoom(b.roomId, b.id, 'leave');
          const room = createRoomWithPair(a, b, 'random');
          const snapA = serializeRoomForPlayer(room, a.id);
          const snapB = serializeRoomForPlayer(room, b.id);
          if (snapA) send(a, { type: 'room:matched', room: snapA });
          if (snapB) send(b, { type: 'room:matched', room: snapB });
          broadcastPresence();
        } else {
          send(a, {
            type: 'rematch:update',
            rematchId: rec.id,
            iRequested: rec.requested.has(rec.playerA),
            partnerRequested: rec.requested.has(rec.playerB),
          });
          send(b, {
            type: 'rematch:update',
            rematchId: rec.id,
            iRequested: rec.requested.has(rec.playerB),
            partnerRequested: rec.requested.has(rec.playerA),
          });
        }
        return;
      }

      if (evt.type === 'game:start') {
        if (!siteConfig.gamesEnabled || !siteConfig.enabledGames.includes(evt.gameType)) return;
        const room = rooms.get(evt.roomId);
        if (!room || !room.members.includes(client.id)) return;
        startGameInRoom(room, evt.gameType, client.id, evt.payload);
        return;
      }

      if (evt.type === 'game:action') {
        const room = rooms.get(evt.roomId);
        if (!room || !room.members.includes(client.id)) return;
        handleGameAction(room, client.id, evt.action, evt.payload);
        return;
      }

      if (evt.type === 'game:close') {
        const room = rooms.get(evt.roomId);
        if (!room || !room.members.includes(client.id)) return;
        clearGameTimers(room.activeGame);
        room.activeGame = null;
        broadcastGameUpdate(room);
        return;
      }

      // ── Friends System: Mutual Add, Presence, Remove & Private Chat Invites ──
      if (evt.type === 'friend:request') {
        if (!siteConfig.friendsEnabled) {
          send(client, {
            type: 'friend:notice',
            code: 'DISABLED',
            messageAr: 'نظام الأصدقاء متوقف مؤقتاً من قِبل المطور.',
            messageEn: 'Friends system is temporarily disabled by the developer.',
          });
          return;
        }
        let targetId: string | undefined;
        if (evt.roomId) {
          const room = rooms.get(evt.roomId);
          if (!room || !room.members.includes(client.id)) return;
          targetId = getOtherMemberId(room, client.id) ?? undefined;
        } else if (typeof evt.partnerId === 'string') {
          const cleanTarget = evt.partnerId.trim();
          if (areRecentPartners(client.id, cleanTarget)) {
            targetId = cleanTarget;
          }
        }
        if (!targetId || targetId === client.id || isBlocked(client.id, targetId)) return;
        if (areFriends(client.id, targetId)) {
          syncFriendsFor(client.id);
          return;
        }

        // Check if reverse pending request exists — auto-accept!
        let reverseId: string | null = null;
        let alreadySent = false;
        for (const [reqId, req] of friendRequests.entries()) {
          if (req.fromId === targetId && req.toId === client.id) {
            reverseId = reqId;
          } else if (req.fromId === client.id && req.toId === targetId) {
            alreadySent = true;
          }
        }
        if (reverseId) {
          friendRequests.delete(reverseId);
          addMutualFriendship(client.id, targetId);
          syncFriendsFor(client.id);
          syncFriendsFor(targetId);
          send(client, {
            type: 'friend:notice',
            code: 'FRIENDS_ADDED',
            messageAr: 'أصبحتما أصدقاء الآن! يمكنك دعوته لمحادثة خاصة في أي وقت.',
            messageEn: 'You are now friends! You can invite each other to private chat anytime.',
          });
          const target = clients.get(targetId);
          send(target, {
            type: 'friend:notice',
            code: 'FRIENDS_ADDED',
            messageAr: 'تم قبول الصداقة! أصبحتما أصدقاء الآن.',
            messageEn: 'Friend request accepted! You are now friends.',
          });
          return;
        }
        if (alreadySent) {
          syncFriendsFor(client.id);
          return;
        }

        const reqId = crypto.randomUUID();
        friendRequests.set(reqId, {
          id: reqId,
          fromId: client.id,
          toId: targetId,
          at: Date.now(),
        });
        updateFriendProfile(client);
        const target = clients.get(targetId);
        if (target) updateFriendProfile(target);
        syncFriendsFor(client.id);
        syncFriendsFor(targetId);
        send(client, {
          type: 'friend:notice',
          code: 'REQUEST_SENT',
          messageAr: 'تم إرسال طلب الصداقة. في انتظار موافقة الطرف الآخر.',
          messageEn: 'Friend request sent. Waiting for approval.',
        });
        send(target, {
          type: 'friend:notice',
          code: 'REQUEST_RECEIVED',
          messageAr: 'وصلك طلب صداقة جديد!',
          messageEn: 'You received a new friend request!',
        });
        return;
      }

      if (evt.type === 'friend:respond') {
        const req = friendRequests.get(evt.requestId);
        if (!req || req.toId !== client.id) return;
        friendRequests.delete(evt.requestId);
        const sender = clients.get(req.fromId);
        if (evt.accept && !isBlocked(req.fromId, req.toId)) {
          addMutualFriendship(req.fromId, req.toId);
          send(client, {
            type: 'friend:notice',
            code: 'FRIENDS_ADDED',
            messageAr: 'أصبحتما أصدقاء الآن!',
            messageEn: 'You are now friends!',
          });
          send(sender, {
            type: 'friend:notice',
            code: 'FRIENDS_ADDED',
            messageAr: 'قبل الطرف الآخر طلب الصداقة!',
            messageEn: 'Your friend request was accepted!',
          });
        }
        syncFriendsFor(req.fromId);
        syncFriendsFor(req.toId);
        return;
      }

      if (evt.type === 'friend:remove') {
        const targetId = typeof evt.friendId === 'string' ? evt.friendId.trim() : '';
        if (!targetId || !areFriends(client.id, targetId)) return;
        removeMutualFriendship(client.id, targetId);
        syncFriendsFor(client.id);
        syncFriendsFor(targetId);
        return;
      }

      if (evt.type === 'friend:invite') {
        if (!siteConfig.friendsEnabled) {
          send(client, {
            type: 'friend:notice',
            code: 'DISABLED',
            messageAr: 'نظام الأصدقاء متوقف مؤقتاً.',
            messageEn: 'Friends system is temporarily paused.',
          });
          return;
        }
        const targetId = typeof evt.friendId === 'string' ? evt.friendId.trim() : '';
        if (!targetId || !areFriends(client.id, targetId) || isBlocked(client.id, targetId)) return;
        const target = clients.get(targetId);
        if (!target || !target.ws || target.ws.readyState !== WebSocket.OPEN) {
          send(client, {
            type: 'friend:notice',
            code: 'OFFLINE',
            messageAr: 'صديقك غير متصل حالياً.',
            messageEn: 'Your friend is currently offline.',
          });
          return;
        }
        if (target.roomId) {
          send(client, {
            type: 'friend:notice',
            code: 'BUSY',
            messageAr: 'صديقك داخل محادثة أخرى حالياً.',
            messageEn: 'Your friend is currently in another chat.',
          });
          return;
        }

        // Cancel any previous invite between the same sender & target
        for (const [invId, inv] of friendChatInvites.entries()) {
          if (inv.fromId === client.id && inv.toId === targetId) {
            clearTimeout(inv.timer);
            friendChatInvites.delete(invId);
          }
        }

        const inviteId = crypto.randomUUID();
        const expiresAt = Date.now() + 45_000;
        const timer = setTimeout(() => {
          const active = friendChatInvites.get(inviteId);
          if (!active) return;
          friendChatInvites.delete(inviteId);
          send(clients.get(active.fromId), { type: 'friend:invite_closed', inviteId, status: 'expired' });
          send(clients.get(active.toId), { type: 'friend:invite_closed', inviteId, status: 'expired' });
        }, 45_000);
        friendChatInvites.set(inviteId, { id: inviteId, fromId: client.id, toId: targetId, expiresAt, timer });

        const invitePayload: FriendChatInvite = {
          id: inviteId,
          fromId: client.id,
          fromRegion: client.region,
          fromGender: client.gender,
          expiresAt,
        };
        send(target, { type: 'friend:invite_incoming', invite: invitePayload });
        send(client, {
          type: 'friend:notice',
          code: 'INVITE_SENT',
          messageAr: 'تم إرسال طلب المحادثة الخاصة، في انتظار موافقة صديقك.',
          messageEn: 'Private chat invite sent. Waiting for your friend to accept.',
        });
        return;
      }

      if (evt.type === 'friend:invite_respond') {
        const inv = friendChatInvites.get(evt.inviteId);
        if (!inv || inv.toId !== client.id) return;
        clearTimeout(inv.timer);
        friendChatInvites.delete(evt.inviteId);
        const sender = clients.get(inv.fromId);
        if (!evt.accept) {
          send(sender, { type: 'friend:invite_closed', inviteId: inv.id, status: 'declined' });
          send(sender, {
            type: 'friend:notice',
            code: 'INVITE_DECLINED',
            messageAr: 'رفض صديقك طلب المحادثة حالياً.',
            messageEn: 'Your friend declined the chat request for now.',
          });
          return;
        }
        if (!sender || !sender.ws || sender.ws.readyState !== WebSocket.OPEN) {
          send(client, {
            type: 'friend:notice',
            code: 'OFFLINE',
            messageAr: 'صديقك غادر قبل بدء المحادثة.',
            messageEn: 'Your friend went offline before chat could start.',
          });
          return;
        }
        if (!areFriends(sender.id, client.id) || isBlocked(sender.id, client.id)) return;
        if (sender.roomId) endRoom(sender.roomId, sender.id, 'leave');
        if (client.roomId) endRoom(client.roomId, client.id, 'leave');

        const room = createRoomWithPair(sender, client, 'private');
        const snapSender = serializeRoomForPlayer(room, sender.id);
        const snapReceiver = serializeRoomForPlayer(room, client.id);
        if (snapSender) send(sender, { type: 'room:matched', room: snapSender });
        if (snapReceiver) send(client, { type: 'room:matched', room: snapReceiver });
        broadcastPresence();
      }
    });

    ws.on('close', () => {
      if (!boundClientId) return;
      const client = clients.get(boundClientId);
      if (!client || client.ws !== ws) return;

      client.ws = null;
      client.waitingSince = null;
      notifyFriendsOf(client.id);
      broadcastPresence();

      // Grace period (15s) so quick refreshes or brief network drops reconnect cleanly
      client.disconnectTimer = setTimeout(() => {
        if (client.ws === null) {
          if (client.roomId) {
            endRoom(client.roomId, client.id, 'leave');
          }
          clients.delete(client.id);
          notifyFriendsOf(client.id);
          broadcastPresence();
        }
      }, 15_000);
    });
  });

  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get(/.*/, (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Nesr Chat server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Nesr Chat server:', err);
  process.exit(1);
});
