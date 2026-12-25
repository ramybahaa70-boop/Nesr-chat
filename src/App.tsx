import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ICEBREAKERS, getGenderLabel, getNationalityLabel, getRegion } from './shared/prompts';
import type {
  ChatMessage,
  ClientEvent,
  EndedSessionState,
  FriendChatInvite,
  FriendRequestSummary,
  FriendSummary,
  GameType,
  Gender,
  Lang,
  MatchMode,
  PartnerFriendState,
  PartnerPreference,
  PresenceStats,
  RoomSnapshot,
  ServerEvent,
  SiteConfig,
  Theme,
} from './shared/types';
import {
  computeSafetyCode,
  decryptString,
  deriveSharedAesKey,
  encryptString,
  exportPublicKeyJwk,
  generateSessionKeyPair,
  importPublicKeyJwk,
  isWebCryptoAvailable,
} from './utils/e2ee';
import { LandingView } from './components/LandingView';
import { ChatRoomView } from './components/ChatRoomView';
import { ComingSoonView } from './components/ComingSoonView';
import { DevPortalView } from './components/DevPortalView';
import { FriendsDrawer } from './components/FriendsDrawer';

const DEFAULT_SITE_CONFIG: SiteConfig = {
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
  enabledGames: ['ttt', 'connect4', 'gomoku', 'rps', 'wyr', 'hottake', 'truthlie', 'emoji'],
  bannedWords: [],
  version: 'v1.0',
  updatedAt: 0,
};

function getInitialRoute(): 'public' | 'dev' {
  try {
    return window.location.pathname.startsWith('/dev') ? 'dev' : 'public';
  } catch {
    return 'public';
  }
}

function getInitialSandbox(): boolean {
  try {
    return new URLSearchParams(window.location.search).get('sandbox') === '1';
  } catch {
    return false;
  }
}

function getOrCreateTabClientId(): string {
  try {
    const params = new URLSearchParams(window.location.search);
    const isSandbox = params.get('sandbox') === '1';
    if (isSandbox) {
      const slot = params.get('slot') || '1';
      const key = `nesrchat_sandbox_client_${slot}`;
      const existing = sessionStorage.getItem(key);
      if (existing) return existing;
      const id =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `sb-${slot}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
      sessionStorage.setItem(key, id);
      return id;
    }
    const existing = localStorage.getItem('nesrchat_client_id');
    if (existing) return existing;
    const id =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `nc-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem('nesrchat_client_id', id);
    return id;
  } catch {
    return `nc-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }
}

function loadPref<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [lang, setLang] = useState<Lang>(() => {
    try {
      return localStorage.getItem('nesrchat_lang') === 'en' ? 'en' : 'ar';
    } catch {
      return 'ar';
    }
  });

  const [theme, setTheme] = useState<Theme>(() => {
    try {
      return localStorage.getItem('nesrchat_theme') === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  const [region, setRegion] = useState<string>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const r = params.get('region');
      if (params.get('sandbox') === '1' && r && /^[A-Za-z]{2}$/.test(r)) {
        return r.toUpperCase();
      }
    } catch {
      // ignore
    }
    return '';
  });
  const [gender, setGender] = useState<Gender | null>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const g = params.get('gender');
      if (params.get('sandbox') === '1' && (g === 'male' || g === 'female')) {
        return g;
      }
    } catch {
      // ignore
    }
    return null;
  });
  const [partnerPreference, setPartnerPreference] = useState<PartnerPreference>('any');
  const [interests, setInterests] = useState<string[]>(() => loadPref<string[]>('nesrchat_interests', []));
  const [matchMode, setMatchMode] = useState<MatchMode>(() => loadPref<MatchMode>('nesrchat_mode', 'global'));

  const [route, setRoute] = useState<'public' | 'dev'>(getInitialRoute);
  const [sandboxMode, setSandboxMode] = useState<boolean>(getInitialSandbox);
  const [siteConfig, setSiteConfig] = useState<SiteConfig>(DEFAULT_SITE_CONFIG);

  const [connected, setConnected] = useState(false);
  const [stats, setStats] = useState<PresenceStats>({ onlineCount: 0, activeRooms: 0, waitingCount: 0 });
  const [waiting, setWaiting] = useState(false);
  const [room, setRoom] = useState<RoomSnapshot | null>(null);
  const [partnerTyping, setPartnerTyping] = useState(false);
  const [endedSession, setEndedSession] = useState<EndedSessionState | null>(null);
  const [roomError, setRoomError] = useState<string | null>(null);

  // Ephemeral E2EE & AI Safety Guard state (never persisted)
  const [e2eeReady, setE2eeReady] = useState(false);
  const [safetyCode, setSafetyCode] = useState<string | null>(null);
  const [decryptedMap, setDecryptedMap] = useState<Record<string, string>>({});
  const [aiChecking, setAiChecking] = useState(false);
  const [aiNotice, setAiNotice] = useState<string | null>(null);

  // Friends, Requests & Live Private Chat Invites state
  const [friends, setFriends] = useState<FriendSummary[]>([]);
  const [friendRequests, setFriendRequests] = useState<FriendRequestSummary[]>([]);
  const [friendsDrawerOpen, setFriendsDrawerOpen] = useState(false);
  const [friendNotice, setFriendNotice] = useState<string | null>(null);
  const [incomingInvite, setIncomingInvite] = useState<FriendChatInvite | null>(null);
  const [inviteNowMs, setInviteNowMs] = useState(Date.now());

  const clientIdRef = useRef<string>(getOrCreateTabClientId());
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingJoinCodeRef = useRef<string | null>(null);
  const autoMatchPendingRef = useRef<boolean>((() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get('sandbox') === '1' && params.get('automatch') === '1';
    } catch {
      return false;
    }
  })());
  const langRef = useRef<Lang>(lang);
  const profileRef = useRef({ region, gender, partnerPreference, interests, matchMode });
  const roomRef = useRef<RoomSnapshot | null>(room);
  const siteConfigRef = useRef<SiteConfig>(siteConfig);
  const aiKeyMissingWarnedRef = useRef(false);

  const e2eeRoomIdRef = useRef<string | null>(null);
  const e2eeGenRef = useRef<number>(0);
  const keyPairRef = useRef<CryptoKeyPair | null>(null);
  const myPubJwkRef = useRef<JsonWebKey | null>(null);
  const partnerPubJwkRef = useRef<JsonWebKey | null>(null);
  const aesKeyRef = useRef<CryptoKey | null>(null);
  const pendingEncryptedRef = useRef<ChatMessage[]>([]);

  langRef.current = lang;
  profileRef.current = { region, gender, partnerPreference, interests, matchMode };
  roomRef.current = room;
  siteConfigRef.current = siteConfig;

  // Capture ?room=CODE once on initial load, listen to popstate, and fetch live /api/config
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const code = params.get('room');
      if (code && code.trim().length >= 4) {
        pendingJoinCodeRef.current = code.trim().toUpperCase();
        // Clean URL gently without reloading
        const url = new URL(window.location.href);
        url.searchParams.delete('room');
        window.history.replaceState({}, '', url.toString());
      }
    } catch {
      // ignore
    }

    const onPopState = () => {
      setRoute(getInitialRoute());
      setSandboxMode(getInitialSandbox());
    };
    window.addEventListener('popstate', onPopState);

    fetch('/api/config')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: SiteConfig | null) => {
        if (
          data &&
          (data.publicStatus === 'coming_soon' ||
            data.publicStatus === 'open' ||
            data.publicStatus === 'maintenance')
        ) {
          setSiteConfig(data);
        }
      })
      .catch(() => {
        // ignore initial fetch failure; WS session:ready will also sync config
      });

    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigateTo = useCallback((path: string) => {
    try {
      window.history.pushState({}, '', path);
    } catch {
      // ignore
    }
    setRoute(path.startsWith('/dev') ? 'dev' : 'public');
    setSandboxMode(path.includes('sandbox=1'));
  }, []);

  // Sync theme on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem('nesrchat_theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  // Sync lang/dir on <html>
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    try {
      localStorage.setItem('nesrchat_lang', lang);
    } catch {
      // ignore
    }
  }, [lang]);

  // Save non-identity preferences only (gender & nationality are chosen per session)
  useEffect(() => {
    try {
      localStorage.setItem('nesrchat_interests', JSON.stringify(interests));
      localStorage.setItem('nesrchat_mode', JSON.stringify(matchMode));
    } catch {
      // ignore
    }
  }, [interests, matchMode]);

  const sendEvent = useCallback((evt: ClientEvent) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(evt));
    }
  }, []);

  const resetE2eeState = useCallback(() => {
    e2eeGenRef.current += 1;
    e2eeRoomIdRef.current = null;
    keyPairRef.current = null;
    myPubJwkRef.current = null;
    partnerPubJwkRef.current = null;
    aesKeyRef.current = null;
    pendingEncryptedRef.current = [];
    setE2eeReady(false);
    setSafetyCode(null);
    setDecryptedMap({});
    setAiNotice(null);
    setAiChecking(false);
  }, []);

  const decryptMessageIntoMap = useCallback(async (msg: ChatMessage, key: CryptoKey, gen: number) => {
    if (!msg.encrypted || !msg.iv || !msg.ciphertext) return;
    try {
      const plain = await decryptString(key, msg.iv, msg.ciphertext);
      if (gen !== e2eeGenRef.current) return;
      setDecryptedMap((prev) => (prev[msg.id] === plain ? prev : { ...prev, [msg.id]: plain }));
    } catch {
      if (gen !== e2eeGenRef.current) return;
      setDecryptedMap((prev) =>
        prev[msg.id]
          ? prev
          : {
              ...prev,
              [msg.id]:
                langRef.current === 'ar'
                  ? 'تعذر فك تشفير هذه الرسالة.'
                  : 'Could not decrypt this message.',
            },
      );
    }
  }, []);

  const deriveWithPartnerKey = useCallback(
    async (roomId: string, partnerJwk: JsonWebKey, gen: number) => {
      partnerPubJwkRef.current = partnerJwk;
      const myPair = keyPairRef.current;
      const myJwk = myPubJwkRef.current;
      if (!myPair || !myJwk || gen !== e2eeGenRef.current || e2eeRoomIdRef.current !== roomId) {
        return;
      }
      try {
        const importedPartner = await importPublicKeyJwk(partnerJwk);
        const sharedKey = await deriveSharedAesKey(myPair.privateKey, importedPartner);
        const code = await computeSafetyCode(myJwk, partnerJwk);
        if (gen !== e2eeGenRef.current || e2eeRoomIdRef.current !== roomId) return;
        aesKeyRef.current = sharedKey;
        setSafetyCode(code);
        setE2eeReady(true);

        const queued = pendingEncryptedRef.current;
        pendingEncryptedRef.current = [];
        const existing = roomRef.current?.roomId === roomId ? roomRef.current.messages : [];
        const toDecrypt = [...existing, ...queued].filter(
          (m) => m.encrypted && m.iv && m.ciphertext,
        );
        const seen = new Set<string>();
        for (const msg of toDecrypt) {
          if (seen.has(msg.id)) continue;
          seen.add(msg.id);
          void decryptMessageIntoMap(msg, sharedKey, gen);
        }
      } catch {
        if (gen === e2eeGenRef.current) {
          setE2eeReady(false);
          setSafetyCode(null);
        }
      }
    },
    [decryptMessageIntoMap],
  );

  const ensureE2eeSession = useCallback(
    async (snap: RoomSnapshot) => {
      if (!snap.partner) {
        if (e2eeRoomIdRef.current && e2eeRoomIdRef.current !== snap.roomId) {
          resetE2eeState();
        }
        return;
      }

      if (e2eeRoomIdRef.current !== snap.roomId) {
        resetE2eeState();
        e2eeRoomIdRef.current = snap.roomId;
      }

      const gen = e2eeGenRef.current;
      if (!isWebCryptoAvailable()) {
        setAiNotice(
          langRef.current === 'ar'
            ? 'متصفحك لا يدعم التشفير الكامل (Web Crypto) في هذا الاتصال.'
            : 'Web Crypto API is unavailable in this browser context.',
        );
        return;
      }

      if (!keyPairRef.current || !myPubJwkRef.current) {
        try {
          const pair = await generateSessionKeyPair();
          const jwk = await exportPublicKeyJwk(pair.publicKey);
          if (gen !== e2eeGenRef.current || e2eeRoomIdRef.current !== snap.roomId) return;
          keyPairRef.current = pair;
          myPubJwkRef.current = jwk;
          sendEvent({ type: 'e2ee:pubkey', roomId: snap.roomId, publicKey: jwk });
        } catch {
          return;
        }
      } else if (!aesKeyRef.current) {
        sendEvent({ type: 'e2ee:pubkey', roomId: snap.roomId, publicKey: myPubJwkRef.current });
      }

      const partnerKey = snap.partnerPublicKey ?? partnerPubJwkRef.current;
      if (partnerKey && !aesKeyRef.current) {
        await deriveWithPartnerKey(snap.roomId, partnerKey, gen);
      } else if (aesKeyRef.current) {
        for (const msg of snap.messages) {
          if (msg.encrypted && msg.iv && msg.ciphertext) {
            void decryptMessageIntoMap(msg, aesKeyRef.current, gen);
          }
        }
      }
    },
    [decryptMessageIntoMap, deriveWithPartnerKey, resetE2eeState, sendEvent],
  );

  // WebSocket lifecycle with auto-reconnect and idempotent event handling
  useEffect(() => {
    let closedByEffect = false;

    const connect = () => {
      if (closedByEffect) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        setConnected(true);
        const p = profileRef.current;
        ws.send(
          JSON.stringify({
            type: 'hello',
            clientId: clientIdRef.current,
            nickname: p.region ? getRegion(p.region).ar : 'عالمي',
            region: p.region || 'GL',
            gender: p.gender,
            partnerPreference: p.partnerPreference,
            interests: p.interests,
          } satisfies ClientEvent),
        );
      };

      ws.onmessage = (e) => {
        let evt: ServerEvent;
        try {
          evt = JSON.parse(String(e.data)) as ServerEvent;
        } catch {
          return;
        }

        if (evt.type === 'presence:update') {
          setStats(evt.stats);
          return;
        }

        if (evt.type === 'config:update') {
          setSiteConfig(evt.config);
          return;
        }

        if (evt.type === 'session:ready') {
          if (evt.config) setSiteConfig(evt.config);
          setRoom(evt.room);
          setWaiting(evt.waiting);
          if (evt.room) {
            void ensureE2eeSession(evt.room);
          } else {
            resetE2eeState();
          }
          if (pendingJoinCodeRef.current && !evt.room) {
            const code = pendingJoinCodeRef.current;
            pendingJoinCodeRef.current = null;
            const p = profileRef.current;
            if (p.gender && p.region) {
              ws.send(
                JSON.stringify({
                  type: 'room:join',
                  code,
                  nickname: getRegion(p.region).ar,
                  region: p.region,
                  gender: p.gender,
                  interests: p.interests,
                } satisfies ClientEvent),
              );
            } else {
              setRoomError(
                langRef.current === 'ar'
                  ? `للدخول إلى الغرفة ${code}، اختر نوعك وجنسيتك أولاً ثم أدخل الرمز.`
                  : `To join room ${code}, select your gender and nationality first then enter the code.`,
              );
            }
          } else if (autoMatchPendingRef.current && !evt.room && !evt.waiting) {
            autoMatchPendingRef.current = false;
            const p = profileRef.current;
            setWaiting(true);
            ws.send(
              JSON.stringify({
                type: 'queue:join',
                mode: 'global',
                nickname: p.region ? getRegion(p.region).ar : 'مصر',
                region: p.region || 'EG',
                gender: p.gender ?? 'male',
                partnerPreference: 'any',
                interests: [],
              } satisfies ClientEvent),
            );
          }
          return;
        }

        if (evt.type === 'queue:status') {
          setWaiting(evt.waiting);
          return;
        }

        if (evt.type === 'room:created' || evt.type === 'room:matched' || evt.type === 'room:partner_joined') {
          setRoomError(null);
          setWaiting(false);
          setEndedSession(null);
          setPartnerTyping(false);
          setRoom(evt.room);
          void ensureE2eeSession(evt.room);
          return;
        }

        if (evt.type === 'e2ee:pubkey') {
          if (e2eeRoomIdRef.current === evt.roomId || roomRef.current?.roomId === evt.roomId) {
            if (e2eeRoomIdRef.current !== evt.roomId) {
              e2eeRoomIdRef.current = evt.roomId;
            }
            if (keyPairRef.current && myPubJwkRef.current) {
              void deriveWithPartnerKey(evt.roomId, evt.publicKey, e2eeGenRef.current);
            } else {
              partnerPubJwkRef.current = evt.publicKey;
              if (roomRef.current?.roomId === evt.roomId) {
                void ensureE2eeSession({ ...roomRef.current, partnerPublicKey: evt.publicKey });
              }
            }
          }
          return;
        }

        if (evt.type === 'room:error') {
          setRoomError(langRef.current === 'ar' ? evt.messageAr : evt.messageEn);
          return;
        }

        if (evt.type === 'chat:message') {
          setRoom((prev) => {
            if (!prev || prev.roomId !== evt.roomId) return prev;
            // Idempotent dedupe against reconnection races
            if (prev.messages.some((m) => m.id === evt.message.id)) return prev;
            return { ...prev, messages: [...prev.messages, evt.message] };
          });
          if (evt.message.encrypted && evt.message.iv && evt.message.ciphertext) {
            if (aesKeyRef.current && e2eeRoomIdRef.current === evt.roomId) {
              void decryptMessageIntoMap(evt.message, aesKeyRef.current, e2eeGenRef.current);
            } else {
              pendingEncryptedRef.current.push(evt.message);
            }
          }
          return;
        }

        if (evt.type === 'chat:typing') {
          setPartnerTyping(evt.isTyping);
          return;
        }

        if (evt.type === 'room:ended') {
          setRoom(null);
          setWaiting(false);
          setPartnerTyping(false);
          setEndedSession(evt.ended);
          resetE2eeState();
          return;
        }

        if (evt.type === 'rematch:update') {
          setEndedSession((prev) => {
            if (!prev || prev.rematchId !== evt.rematchId) return prev;
            return {
              ...prev,
              iRequested: evt.iRequested,
              partnerRequested: evt.partnerRequested,
            };
          });
          return;
        }

        if (evt.type === 'game:update') {
          setRoom((prev) => {
            if (!prev || prev.roomId !== evt.roomId) return prev;
            return { ...prev, activeGame: evt.game };
          });
          return;
        }

        if (evt.type === 'friends:sync') {
          setFriends(evt.friends);
          setFriendRequests(evt.requests);
          return;
        }

        if (evt.type === 'friend:invite_incoming') {
          setIncomingInvite(evt.invite);
          setInviteNowMs(Date.now());
          return;
        }

        if (evt.type === 'friend:invite_closed') {
          setIncomingInvite((cur) => (cur?.id === evt.inviteId ? null : cur));
          return;
        }

        if (evt.type === 'friend:notice') {
          const msg = langRef.current === 'ar' ? evt.messageAr : evt.messageEn;
          setFriendNotice(msg);
          setTimeout(() => setFriendNotice((cur) => (cur === msg ? null : cur)), 4500);
        }
      };

      ws.onclose = () => {
        setConnected(false);
        if (!closedByEffect) {
          reconnectTimerRef.current = setTimeout(connect, 1800);
        }
      };
    };

    connect();

    return () => {
      closedByEffect = true;
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      wsRef.current?.close();
    };
  }, [decryptMessageIntoMap, deriveWithPartnerKey, ensureE2eeSession, resetE2eeState]);

  const handleToggleInterest = (id: string) => {
    setInterests((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) return prev;
      return [...prev, id];
    });
  };

  const effectiveMatchMode: MatchMode = siteConfig.nearMeEnabled ? matchMode : 'global';

  const handleStartRandom = useCallback(() => {
    if (!gender || !region) {
      setRoomError(
        langRef.current === 'ar'
          ? 'اختر نوعك (ولد أو بنت) وجنسيتك أولاً.'
          : 'Select your gender and nationality first.',
      );
      return;
    }
    setRoomError(null);
    setEndedSession(null);
    resetE2eeState();
    setWaiting(true);
    sendEvent({
      type: 'queue:join',
      mode: effectiveMatchMode,
      nickname: getRegion(region).ar,
      region,
      gender,
      partnerPreference,
      interests,
    });
  }, [sendEvent, effectiveMatchMode, region, gender, partnerPreference, interests, resetE2eeState]);

  const handleCancelQueue = useCallback(() => {
    setWaiting(false);
    sendEvent({ type: 'queue:leave' });
  }, [sendEvent]);

  const handleCreatePrivate = useCallback(() => {
    if (!gender || !region) {
      setRoomError(
        langRef.current === 'ar'
          ? 'اختر نوعك (ولد أو بنت) وجنسيتك أولاً.'
          : 'Select your gender and nationality first.',
      );
      return;
    }
    setRoomError(null);
    setEndedSession(null);
    resetE2eeState();
    sendEvent({
      type: 'room:create',
      nickname: getRegion(region).ar,
      region,
      gender,
      interests,
    });
  }, [sendEvent, region, gender, interests, resetE2eeState]);

  const handleJoinPrivate = useCallback(
    (code: string) => {
      if (!gender || !region) {
        setRoomError(
          langRef.current === 'ar'
            ? 'اختر نوعك (ولد أو بنت) وجنسيتك أولاً.'
            : 'Select your gender and nationality first.',
        );
        return;
      }
      setRoomError(null);
      setEndedSession(null);
      resetE2eeState();
      sendEvent({
        type: 'room:join',
        code,
        nickname: getRegion(region).ar,
        region,
        gender,
        interests,
      });
    },
    [sendEvent, region, gender, interests, resetE2eeState],
  );

  const handleSendMessageResult = useCallback(
    async (text: string): Promise<boolean> => {
      const currentRoom = roomRef.current;
      if (!currentRoom) return false;
      const trimmed = text.trim();
      if (!trimmed) return false;

      // Clear previous non-persistent AI banner before checking the new draft
      setAiNotice(null);

      // Step 1: Pre-send stateless Gemini AI safety guard (runs BEFORE encryption)
      if (siteConfigRef.current.aiProtectionEnabled) {
        setAiChecking(true);
        try {
          const res = await fetch('/api/ai/guard', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text: trimmed }),
          });
          if (res.ok) {
            const data = (await res.json()) as {
              enabled: boolean;
              mode: 'block' | 'warn';
              blocked?: boolean;
              verdict: {
                safe: boolean;
                category: string;
                severity: string;
                reasonAr: string;
                reasonEn: string;
              } | null;
            };
            if (data.blocked && data.verdict) {
              setAiNotice(
                langRef.current === 'ar'
                  ? data.verdict.reasonAr || 'تم منع الرسالة بواسطة الحماية الذكية.'
                  : data.verdict.reasonEn || 'Message blocked by AI safety protection.',
              );
              return false;
            }
            if (data.enabled && data.verdict && !data.verdict.safe) {
              setAiNotice(
                langRef.current === 'ar'
                  ? data.verdict.reasonAr || 'تنبيه: حافظ على خصوصيتك واحترام الطرف الآخر.'
                  : data.verdict.reasonEn || 'Warning: please keep this conversation safe and respectful.',
              );
            }
          } else if (res.status === 503 && !aiKeyMissingWarnedRef.current) {
            aiKeyMissingWarnedRef.current = true;
            setAiNotice(
              langRef.current === 'ar'
                ? 'تنبيه: الحماية الذكية (Gemini AI) غير مفعّلة بعد — أضف GEMINI_API_KEY في الإعدادات. التشفير بين الطرفين يعمل الآن.'
                : 'Note: Gemini AI guard is not configured yet (add GEMINI_API_KEY in Settings). End-to-end encryption is active.',
            );
          }
        } catch {
          // Do not fake an AI verdict on network error; continue with E2EE delivery
          if (!aiKeyMissingWarnedRef.current) {
            aiKeyMissingWarnedRef.current = true;
            setAiNotice(
              langRef.current === 'ar'
                ? 'تعذر الوصول لفحص الحماية الذكية حالياً. التشفير بين الطرفين ما زال نشطاً.'
                : 'AI safety check temporarily unreachable. End-to-end encryption remains active.',
            );
          }
        } finally {
          setAiChecking(false);
        }
      }

      // Confirm room didn't change while checking
      if (!roomRef.current || roomRef.current.roomId !== currentRoom.roomId) return false;

      const clientMsgId = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

      // Step 2: Encrypt locally with shared AES-GCM-256 key so server relays ciphertext only
      if (currentRoom.partner && isWebCryptoAvailable()) {
        const key = aesKeyRef.current;
        if (!key) {
          setAiNotice(
            langRef.current === 'ar'
              ? 'جاري تبادل مفاتيح التشفير مع الطرف الآخر... حاول بعد لحظة.'
              : 'Finishing end-to-end encryption handshake... try again in a moment.',
          );
          return false;
        }
        try {
          const encrypted = await encryptString(key, trimmed);
          sendEvent({
            type: 'chat:send',
            roomId: currentRoom.roomId,
            clientMsgId,
            text: '',
            encrypted: true,
            iv: encrypted.iv,
            ciphertext: encrypted.ciphertext,
          });
          return true;
        } catch {
          setAiNotice(
            langRef.current === 'ar'
              ? 'تعذر تشفير الرسالة. حاول مرة أخرى.'
              : 'Failed to encrypt message. Please retry.',
          );
          return false;
        }
      }

      sendEvent({
        type: 'chat:send',
        roomId: currentRoom.roomId,
        clientMsgId,
        text: trimmed,
      });
      return true;
    },
    [sendEvent],
  );

  const handleSendMessage = useCallback(
    (text: string) => {
      void handleSendMessageResult(text);
    },
    [handleSendMessageResult],
  );

  const handleSendAudio = useCallback(
    (audioData: string, duration: number) => {
      const currentRoom = roomRef.current;
      if (!currentRoom) return;
      const clientMsgId = `aud-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
      if (currentRoom.partner && isWebCryptoAvailable()) {
        const key = aesKeyRef.current;
        if (!key) {
          setAiNotice(
            langRef.current === 'ar'
              ? 'جاري إتمام التشفير قبل إرسال الصوت... حاول بعد لحظة.'
              : 'Completing encryption handshake before sending audio... try again shortly.',
          );
          return;
        }
        void encryptString(key, audioData)
          .then((encrypted) => {
            if (!roomRef.current || roomRef.current.roomId !== currentRoom.roomId) return;
            sendEvent({
              type: 'chat:send_audio',
              roomId: currentRoom.roomId,
              clientMsgId,
              audioData: '',
              duration,
              encrypted: true,
              iv: encrypted.iv,
              ciphertext: encrypted.ciphertext,
            });
          })
          .catch(() => {
            setAiNotice(
              langRef.current === 'ar'
                ? 'تعذر تشفير التسجيل الصوتي.'
                : 'Failed to encrypt voice note.',
            );
          });
        return;
      }
      sendEvent({
        type: 'chat:send_audio',
        roomId: currentRoom.roomId,
        clientMsgId,
        audioData,
        duration,
      });
    },
    [sendEvent],
  );

  const handleTyping = useCallback(
    (isTyping: boolean) => {
      if (!room) return;
      sendEvent({ type: 'chat:typing', roomId: room.roomId, isTyping });
    },
    [room, sendEvent],
  );

  const handleIcebreaker = useCallback(
    (promptIndex?: number) => {
      if (!room) return;
      const idx =
        typeof promptIndex === 'number' && promptIndex >= 0 && promptIndex < ICEBREAKERS.length
          ? promptIndex
          : Math.floor(Math.random() * ICEBREAKERS.length);
      sendEvent({ type: 'chat:icebreaker', roomId: room.roomId, promptIndex: idx });
    },
    [room, sendEvent],
  );

  const handleSkip = useCallback(() => {
    if (!room) return;
    sendEvent({ type: 'chat:leave', roomId: room.roomId, reason: 'skip' });
    resetE2eeState();
    setTimeout(() => {
      setEndedSession(null);
      setWaiting(true);
      const p = profileRef.current;
      sendEvent({
        type: 'queue:join',
        mode: effectiveMatchMode,
        nickname: p.region ? getRegion(p.region).ar : 'مصر',
        region: p.region || 'EG',
        gender: p.gender ?? 'male',
        partnerPreference: p.partnerPreference,
        interests: p.interests,
      });
    }, 60);
  }, [room, sendEvent, effectiveMatchMode, resetE2eeState]);

  const handleLeave = useCallback(() => {
    if (!room) return;
    sendEvent({ type: 'chat:leave', roomId: room.roomId, reason: 'leave' });
    resetE2eeState();
  }, [room, sendEvent, resetE2eeState]);

  const handleReport = useCallback(
    (reason: string) => {
      if (!room) return;
      sendEvent({ type: 'chat:report', roomId: room.roomId, reason });
    },
    [room, sendEvent],
  );

  const handleRematch = useCallback(() => {
    if (!endedSession?.rematchId) return;
    sendEvent({ type: 'rematch:request', rematchId: endedSession.rematchId });
  }, [endedSession?.rematchId, sendEvent]);

  const handleBackHome = useCallback(() => {
    setEndedSession(null);
    setWaiting(false);
    setRoom(null);
    resetE2eeState();
  }, [resetE2eeState]);

  const handleStartGame = useCallback(
    (gameType: GameType, payload?: Record<string, unknown>) => {
      if (!room) return;
      sendEvent({ type: 'game:start', roomId: room.roomId, gameType, payload });
    },
    [room, sendEvent],
  );

  const handleGameAction = useCallback(
    (action: string, payload?: Record<string, unknown>) => {
      if (!room) return;
      sendEvent({ type: 'game:action', roomId: room.roomId, action, payload });
    },
    [room, sendEvent],
  );

  const handleCloseGame = useCallback(() => {
    if (!room) return;
    sendEvent({ type: 'game:close', roomId: room.roomId });
  }, [room, sendEvent]);

  // Countdown tick for incoming friend private chat invite
  useEffect(() => {
    if (!incomingInvite) return undefined;
    const t = setInterval(() => {
      const now = Date.now();
      setInviteNowMs(now);
      if (now >= incomingInvite.expiresAt) {
        setIncomingInvite(null);
      }
    }, 500);
    return () => clearInterval(t);
  }, [incomingInvite]);

  const getFriendStateFor = useCallback(
    (targetId: string | undefined): PartnerFriendState => {
      if (!targetId) return 'none';
      if (friends.some((f) => f.id === targetId)) return 'friends';
      const req = friendRequests.find(
        (r) =>
          (r.direction === 'incoming' && r.fromId === targetId) ||
          (r.direction === 'outgoing' && r.toId === targetId),
      );
      if (!req) return 'none';
      return req.direction === 'incoming' ? 'incoming' : 'outgoing';
    },
    [friends, friendRequests],
  );

  const getIncomingRequestIdFrom = useCallback(
    (targetId: string | undefined): string | null => {
      if (!targetId) return null;
      const req = friendRequests.find((r) => r.direction === 'incoming' && r.fromId === targetId);
      return req?.id ?? null;
    },
    [friendRequests],
  );

  const handleAddFriend = useCallback(() => {
    if (!room?.partner) return;
    sendEvent({ type: 'friend:request', roomId: room.roomId });
  }, [room, sendEvent]);

  const handleAcceptPartnerFriend = useCallback(() => {
    const reqId = getIncomingRequestIdFrom(room?.partner?.id);
    if (!reqId) return;
    sendEvent({ type: 'friend:respond', requestId: reqId, accept: true });
  }, [getIncomingRequestIdFrom, room?.partner?.id, sendEvent]);

  const handleAddEndedFriend = useCallback(() => {
    if (!endedSession?.partnerId) return;
    sendEvent({ type: 'friend:request', partnerId: endedSession.partnerId });
  }, [endedSession?.partnerId, sendEvent]);

  const handleAcceptEndedFriend = useCallback(() => {
    const reqId = getIncomingRequestIdFrom(endedSession?.partnerId);
    if (!reqId) return;
    sendEvent({ type: 'friend:respond', requestId: reqId, accept: true });
  }, [getIncomingRequestIdFrom, endedSession?.partnerId, sendEvent]);

  const handleRespondFriendRequest = useCallback(
    (requestId: string, accept: boolean) => {
      sendEvent({ type: 'friend:respond', requestId, accept });
    },
    [sendEvent],
  );

  const handleInviteFriend = useCallback(
    (friendId: string) => {
      sendEvent({ type: 'friend:invite', friendId });
    },
    [sendEvent],
  );

  const handleRemoveFriend = useCallback(
    (friendId: string) => {
      sendEvent({ type: 'friend:remove', friendId });
    },
    [sendEvent],
  );

  const handleRespondInvite = useCallback(
    (accept: boolean) => {
      if (!incomingInvite) return;
      sendEvent({ type: 'friend:invite_respond', inviteId: incomingInvite.id, accept });
      setIncomingInvite(null);
      if (accept) {
        setFriendsDrawerOpen(false);
        setEndedSession(null);
        setWaiting(false);
        resetE2eeState();
      }
    },
    [incomingInvite, resetE2eeState, sendEvent],
  );

  const onlineFriendsCount = friends.filter((f) => f.status === 'online').length;
  const incomingFriendRequestsCount = friendRequests.filter((r) => r.direction === 'incoming').length;
  const partnerFriendState = getFriendStateFor(room?.partner?.id);
  const endedFriendState = getFriendStateFor(endedSession?.partnerId);
  const inSessionView = Boolean(room) || waiting || Boolean(endedSession);

  const renderFriendsOverlays = () => {
    const invRegion = incomingInvite ? getRegion(incomingInvite.fromRegion) : null;
    const invNat = incomingInvite
      ? getNationalityLabel(incomingInvite.fromRegion, incomingInvite.fromGender, lang)
      : '';
    const invGender =
      incomingInvite && incomingInvite.fromGender
        ? getGenderLabel(incomingInvite.fromGender, lang)
        : null;
    const invLeft = incomingInvite
      ? Math.max(0, Math.ceil((incomingInvite.expiresAt - inviteNowMs) / 1000))
      : 0;

    return (
      <>
        <FriendsDrawer
          open={friendsDrawerOpen}
          lang={lang}
          friends={friends}
          requests={friendRequests}
          notice={friendNotice}
          onClose={() => setFriendsDrawerOpen(false)}
          onRespondRequest={handleRespondFriendRequest}
          onInviteFriend={handleInviteFriend}
          onRemoveFriend={handleRemoveFriend}
        />

        {incomingInvite && invRegion && invLeft > 0 && (
          <div className="fixed bottom-5 start-1/2 -translate-x-1/2 rtl:translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-sm rounded-2xl bg-[#121A26] text-[#F2F4F7] border border-[#E6AD3A]/60 shadow-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xl shrink-0">{invRegion.flag}</span>
                <div className="min-w-0">
                  <div className="text-xs text-[#E6AD3A] font-bold">
                    {lang === 'ar' ? 'طلب محادثة خاصة مشفّرة' : 'Private Encrypted Chat Invite'}
                  </div>
                  <div className="text-sm font-semibold truncate">
                    {invNat}
                    {invGender ? ` · ${invGender}` : ''}
                  </div>
                </div>
              </div>
              <span className="text-xs font-mono text-[#9AA7BA] tabular-nums shrink-0">
                {invLeft}s
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleRespondInvite(true)}
                className="h-9 rounded-xl text-xs font-bold bg-[#E6AD3A] text-[#0B1018] hover:bg-[#D49A28] cursor-pointer"
              >
                {lang === 'ar' ? 'قبول ودخول الشات' : 'Accept & Join'}
              </button>
              <button
                type="button"
                onClick={() => handleRespondInvite(false)}
                className="h-9 rounded-xl text-xs font-semibold bg-[#1E2838] text-[#F2F4F7] hover:bg-[#2A3648] cursor-pointer"
              >
                {lang === 'ar' ? 'رفض' : 'Decline'}
              </button>
            </div>
          </div>
        )}
      </>
    );
  };

  if (route === 'dev') {
    return (
      <DevPortalView
        lang={lang}
        theme={theme}
        onToggleLang={() => setLang((l) => (l === 'ar' ? 'en' : 'ar'))}
        onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
        onOpenSandbox={() => navigateTo('/?sandbox=1')}
        onPreviewPublic={() => navigateTo('/')}
        onConfigSynced={setSiteConfig}
      />
    );
  }

  if (inSessionView) {
    return (
      <>
        <ChatRoomView
          lang={lang}
          room={room}
          waiting={waiting}
          matchMode={effectiveMatchMode}
          partnerTyping={partnerTyping}
          endedSession={endedSession}
          stats={stats}
          voiceNotesEnabled={siteConfig.voiceNotesEnabled}
          gamesEnabled={siteConfig.gamesEnabled}
          maxVoiceSeconds={siteConfig.maxVoiceSeconds}
          maxMessageLength={siteConfig.maxMessageLength}
          enabledGames={siteConfig.enabledGames}
          onCancelQueue={handleCancelQueue}
          onSendMessage={handleSendMessage}
          onSendAudio={handleSendAudio}
          onTyping={handleTyping}
          onIcebreaker={handleIcebreaker}
          onSkip={handleSkip}
          onLeave={handleLeave}
          onReport={handleReport}
          onRematch={handleRematch}
          onFindNew={handleStartRandom}
          onBackHome={handleBackHome}
          onStartGame={handleStartGame}
          onGameAction={handleGameAction}
          onCloseGame={handleCloseGame}
          e2eeReady={e2eeReady}
          safetyCode={safetyCode}
          aiProtectionEnabled={siteConfig.aiProtectionEnabled}
          aiChecking={aiChecking}
          aiNotice={aiNotice}
          onDismissAiNotice={() => setAiNotice(null)}
          onSendMessageResult={handleSendMessageResult}
          decryptedMap={decryptedMap}
          friendsEnabled={siteConfig.friendsEnabled}
          partnerFriendState={partnerFriendState}
          endedFriendState={endedFriendState}
          friendNotice={friendNotice}
          onDismissFriendNotice={() => setFriendNotice(null)}
          onAddFriend={handleAddFriend}
          onAcceptPartnerFriend={handleAcceptPartnerFriend}
          onAddEndedFriend={handleAddEndedFriend}
          onAcceptEndedFriend={handleAcceptEndedFriend}
          onOpenFriends={() => setFriendsDrawerOpen(true)}
        />
        {renderFriendsOverlays()}
      </>
    );
  }

  if (!sandboxMode && siteConfig.publicStatus !== 'open') {
    return (
      <ComingSoonView
        lang={lang}
        theme={theme}
        config={siteConfig}
        stats={stats}
        connected={connected}
        onToggleLang={() => setLang((l) => (l === 'ar' ? 'en' : 'ar'))}
        onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
        onOpenDev={() => navigateTo('/dev')}
      />
    );
  }

  return (
    <>
      <LandingView
        lang={lang}
        theme={theme}
        stats={stats}
        region={region}
        gender={gender}
        interests={interests}
        matchMode={effectiveMatchMode}
        roomError={roomError}
        connected={connected}
        siteConfig={siteConfig}
        onRegionChange={setRegion}
        onGenderChange={setGender}
        onToggleInterest={handleToggleInterest}
        onModeChange={setMatchMode}
        onStartRandom={handleStartRandom}
        onCreatePrivate={handleCreatePrivate}
        onJoinPrivate={handleJoinPrivate}
        onToggleLang={() => setLang((l) => (l === 'ar' ? 'en' : 'ar'))}
        onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
        onOpenDev={() => navigateTo('/dev')}
        onOpenFriends={() => setFriendsDrawerOpen(true)}
        onlineFriendsCount={onlineFriendsCount}
        incomingFriendRequestsCount={incomingFriendRequestsCount}
      />
      {renderFriendsOverlays()}
    </>
  );
}
