export type Lang = 'ar' | 'en';
export type Theme = 'light' | 'dark';
export type MatchMode = 'global' | 'near';
export type PublicStatus = 'coming_soon' | 'open' | 'maintenance';
export type Gender = 'male' | 'female';
export type PartnerPreference = 'any' | 'male' | 'female';
export type AiProtectionMode = 'block' | 'warn';

export interface AiModerationStats {
  configured: boolean;
  checks: number;
  blocked: number;
  categories: Record<string, number>;
}

export interface SiteConfig {
  publicStatus: PublicStatus;
  brandTaglineAr: string;
  brandTaglineEn: string;
  announcementAr: string;
  announcementEn: string;
  comingSoonTitleAr: string;
  comingSoonTitleEn: string;
  comingSoonBodyAr: string;
  comingSoonBodyEn: string;
  randomMatchingEnabled: boolean;
  voiceNotesEnabled: boolean;
  gamesEnabled: boolean;
  privateRoomsEnabled: boolean;
  nearMeEnabled: boolean;
  privacyShieldEnabled: boolean;
  privacyShieldMessages: number;
  aiProtectionEnabled: boolean;
  aiProtectionMode: AiProtectionMode;
  friendsEnabled: boolean;
  maxVoiceSeconds: number;
  maxMessageLength: number;
  rematchWindowSeconds: number;
  enabledGames: GameType[];
  bannedWords: string[];
  version: string;
  updatedAt: number;
}

export type FriendPresenceStatus = 'offline' | 'online' | 'in_room';

export type PartnerFriendState = 'none' | 'outgoing' | 'incoming' | 'friends';

export interface FriendSummary {
  id: string;
  region: string;
  gender: Gender | null;
  status: FriendPresenceStatus;
  addedAt: number;
}

export interface FriendRequestSummary {
  id: string;
  fromId: string;
  fromRegion: string;
  fromGender: Gender | null;
  toId: string;
  toRegion: string;
  toGender: Gender | null;
  direction: 'incoming' | 'outgoing';
  at: number;
}

export interface FriendChatInvite {
  id: string;
  fromId: string;
  fromRegion: string;
  fromGender: Gender | null;
  expiresAt: number;
}

export interface ReportEntry {
  id: string;
  roomId: string;
  reason: string;
  at: number;
}

export interface ChangelogEntry {
  id: string;
  version: string;
  noteAr: string;
  noteEn: string;
  at: number;
}

export interface DevUserSummary {
  id: string;
  shortId: string;
  region: string;
  gender: Gender | null;
  partnerPreference: PartnerPreference;
  mode: MatchMode;
  online: boolean;
  status: 'online' | 'waiting' | 'in_room';
  roomId: string | null;
  interestsCount: number;
  banned: boolean;
}

export interface DevRoomSummary {
  id: string;
  kind: 'random' | 'private';
  code?: string;
  members: { id: string; shortId: string; region: string; gender: Gender | null }[];
  messageCount: number;
  activeGame: GameType | null;
  createdAt: number;
}

export interface DevBanEntry {
  id: string;
  shortId: string;
  reason: string;
  at: number;
}

export type GameType =
  | 'ttt'
  | 'connect4'
  | 'gomoku'
  | 'rps'
  | 'wyr'
  | 'hottake'
  | 'truthlie'
  | 'emoji';

export interface PlayerInfo {
  id: string;
  nickname: string;
  region: string;
  gender?: Gender | null;
  interests: string[];
}

export interface ChatMessage {
  id: string;
  clientMsgId?: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: number;
  filtered?: boolean;
  kind?: 'user' | 'system' | 'icebreaker' | 'audio';
  audioData?: string;
  audioDuration?: number;
  encrypted?: boolean;
  iv?: string;
  ciphertext?: string;
}

export interface RpsGameView {
  type: 'rps';
  round: number;
  myChoice: 'rock' | 'paper' | 'scissors' | null;
  partnerHasChosen: boolean;
  partnerChoice: 'rock' | 'paper' | 'scissors' | null;
  scores: { me: number; partner: number };
  lastWinner: 'me' | 'partner' | 'draw' | null;
  revealed: boolean;
}

export interface TttGameView {
  type: 'ttt';
  board: (0 | 1 | null)[];
  mySymbol: 0 | 1; // 0 = X, 1 = O
  turn: 0 | 1;
  winner: 0 | 1 | 'draw' | null;
  winningLine: number[] | null;
  scores: { me: number; partner: number };
}

export interface Connect4GameView {
  type: 'connect4';
  rows: number;
  cols: number;
  board: (0 | 1 | null)[];
  mySlot: 0 | 1;
  turn: 0 | 1;
  winner: 0 | 1 | 'draw' | null;
  winningCells: number[] | null;
  lastMove: number | null;
  scores: { me: number; partner: number };
}

export interface GomokuGameView {
  type: 'gomoku';
  size: number;
  board: (0 | 1 | null)[];
  mySlot: 0 | 1;
  turn: 0 | 1;
  winner: 0 | 1 | 'draw' | null;
  winningCells: number[] | null;
  lastMove: number | null;
  scores: { me: number; partner: number };
}

export interface WyrGameView {
  type: 'wyr';
  promptIndex: number;
  myVote: 'a' | 'b' | null;
  partnerHasVoted: boolean;
  partnerVote: 'a' | 'b' | null;
  revealed: boolean;
}

export interface HotTakeGameView {
  type: 'hottake';
  promptIndex: number;
  myVote: 'agree' | 'disagree' | null;
  partnerHasVoted: boolean;
  partnerVote: 'agree' | 'disagree' | null;
  revealed: boolean;
}

export interface TruthLieGameView {
  type: 'truthlie';
  phase: 'writing' | 'guessing' | 'revealed';
  isAuthor: boolean;
  statements: string[] | null;
  myGuess: number | null;
  lieIndex: number | null;
  wasCorrect: boolean | null;
  scores: { me: number; partner: number };
}

export interface EmojiGameView {
  type: 'emoji';
  phase: 'guessing' | 'revealed';
  isClueGiver: boolean;
  emojis: string;
  answerIndex: number | null;
  hintAr: string;
  hintEn: string;
  guesses: { senderId: string; text: string; correct: boolean }[];
  winner: 'guesser' | 'timeout' | null;
  endsAt: number;
  scores: { me: number; partner: number };
  customOptions: number[];
}

export type GameView =
  | TttGameView
  | Connect4GameView
  | GomokuGameView
  | RpsGameView
  | WyrGameView
  | HotTakeGameView
  | TruthLieGameView
  | EmojiGameView;

export interface PresenceStats {
  onlineCount: number;
  activeRooms: number;
  waitingCount: number;
}

export interface RoomSnapshot {
  roomId: string;
  kind: 'random' | 'private';
  code?: string;
  me: PlayerInfo;
  partner: PlayerInfo | null;
  partnerPublicKey?: JsonWebKey | null;
  sharedInterests: string[];
  messages: ChatMessage[];
  activeGame: GameView | null;
  createdAt: number;
}

export interface EndedSessionState {
  rematchId: string | null;
  partnerId?: string;
  partnerName: string;
  partnerRegion: string;
  partnerGender?: Gender | null;
  reason: 'partner_left' | 'partner_skipped' | 'you_left' | 'you_skipped' | 'reported';
  expiresAt: number;
  iRequested: boolean;
  partnerRequested: boolean;
}

export type ClientEvent =
  | {
      type: 'hello';
      clientId: string;
      nickname: string;
      region: string;
      gender?: Gender | null;
      partnerPreference?: PartnerPreference;
      interests: string[];
    }
  | {
      type: 'profile:update';
      nickname: string;
      region: string;
      gender?: Gender | null;
      partnerPreference?: PartnerPreference;
      interests: string[];
    }
  | {
      type: 'queue:join';
      mode: MatchMode;
      nickname: string;
      region: string;
      gender?: Gender | null;
      partnerPreference?: PartnerPreference;
      interests: string[];
    }
  | { type: 'queue:leave' }
  | {
      type: 'room:create';
      nickname: string;
      region: string;
      gender?: Gender | null;
      interests: string[];
    }
  | {
      type: 'room:join';
      code: string;
      nickname: string;
      region: string;
      gender?: Gender | null;
      interests: string[];
    }
  | { type: 'e2ee:pubkey'; roomId: string; publicKey: JsonWebKey }
  | {
      type: 'chat:send';
      roomId: string;
      clientMsgId: string;
      text: string;
      encrypted?: boolean;
      iv?: string;
      ciphertext?: string;
    }
  | {
      type: 'chat:send_audio';
      roomId: string;
      clientMsgId: string;
      audioData: string;
      duration: number;
      encrypted?: boolean;
      iv?: string;
      ciphertext?: string;
    }
  | { type: 'chat:typing'; roomId: string; isTyping: boolean }
  | { type: 'chat:icebreaker'; roomId: string; promptIndex: number }
  | { type: 'chat:leave'; roomId: string; reason: 'skip' | 'leave' }
  | { type: 'chat:report'; roomId: string; reason: string }
  | { type: 'rematch:request'; rematchId: string }
  | { type: 'game:start'; roomId: string; gameType: GameType; payload?: Record<string, unknown> }
  | { type: 'game:action'; roomId: string; action: string; payload?: Record<string, unknown> }
  | { type: 'game:close'; roomId: string }
  | { type: 'friend:request'; roomId?: string; partnerId?: string }
  | { type: 'friend:respond'; requestId: string; accept: boolean }
  | { type: 'friend:remove'; friendId: string }
  | { type: 'friend:invite'; friendId: string }
  | { type: 'friend:invite_respond'; inviteId: string; accept: boolean };

export type ServerEvent =
  | { type: 'presence:update'; stats: PresenceStats }
  | { type: 'config:update'; config: SiteConfig }
  | { type: 'session:ready'; clientId: string; room: RoomSnapshot | null; waiting: boolean; mode: MatchMode; config: SiteConfig }
  | { type: 'queue:status'; waiting: boolean; mode: MatchMode; position: number }
  | { type: 'room:created'; room: RoomSnapshot }
  | { type: 'room:matched'; room: RoomSnapshot }
  | { type: 'room:partner_joined'; room: RoomSnapshot }
  | { type: 'room:error'; code: string; messageAr: string; messageEn: string }
  | { type: 'e2ee:pubkey'; roomId: string; publicKey: JsonWebKey }
  | { type: 'chat:message'; roomId: string; message: ChatMessage }
  | { type: 'chat:typing'; roomId: string; isTyping: boolean }
  | { type: 'room:ended'; roomId: string; ended: EndedSessionState }
  | { type: 'rematch:update'; rematchId: string; iRequested: boolean; partnerRequested: boolean }
  | { type: 'game:update'; roomId: string; game: GameView | null }
  | { type: 'friends:sync'; friends: FriendSummary[]; requests: FriendRequestSummary[] }
  | { type: 'friend:invite_incoming'; invite: FriendChatInvite }
  | { type: 'friend:invite_closed'; inviteId: string; status: 'declined' | 'expired' | 'cancelled' | 'busy' }
  | { type: 'friend:notice'; code: string; messageAr: string; messageEn: string };
