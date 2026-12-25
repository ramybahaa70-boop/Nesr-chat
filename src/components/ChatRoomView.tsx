import React, { useEffect, useRef, useState } from 'react';
import {
  Send,
  Gamepad2,
  SkipForward,
  LogOut,
  Flag,
  Copy,
  Check,
  MessageSquarePlus,
  RefreshCw,
  ShieldAlert,
  X,
  Mic,
  Trash2,
  Lock,
  ShieldCheck,
  UserPlus,
  UserCheck,
  Clock,
  Users,
} from 'lucide-react';
import { ICEBREAKERS, INTERESTS, getGenderLabel, getNationalityLabel, getRegion } from '../shared/prompts';
import type {
  EndedSessionState,
  GameType,
  Lang,
  MatchMode,
  PartnerFriendState,
  PresenceStats,
  RoomSnapshot,
} from '../shared/types';
import { COPY, t } from '../i18n/copy';
import { NesrLogo } from './NesrLogo';
import { GamesPanel } from './GamesPanel';
import { VoiceNotePlayer } from './VoiceNotePlayer';

interface ChatRoomViewProps {
  lang: Lang;
  room: RoomSnapshot | null;
  waiting: boolean;
  matchMode: MatchMode;
  partnerTyping: boolean;
  endedSession: EndedSessionState | null;
  stats: PresenceStats;
  onCancelQueue: () => void;
  onSendMessage: (text: string) => void;
  onSendAudio: (audioData: string, duration: number) => void;
  onTyping: (isTyping: boolean) => void;
  onIcebreaker: (promptIndex?: number) => void;
  onSkip: () => void;
  onLeave: () => void;
  onReport: (reason: string) => void;
  onRematch: () => void;
  onFindNew: () => void;
  onBackHome: () => void;
  onStartGame: (gameType: GameType, payload?: Record<string, unknown>) => void;
  onGameAction: (action: string, payload?: Record<string, unknown>) => void;
  onCloseGame: () => void;
  voiceNotesEnabled?: boolean;
  gamesEnabled?: boolean;
  maxVoiceSeconds?: number;
  maxMessageLength?: number;
  enabledGames?: GameType[];
  e2eeReady?: boolean;
  safetyCode?: string | null;
  aiProtectionEnabled?: boolean;
  aiChecking?: boolean;
  aiNotice?: string | null;
  onDismissAiNotice?: () => void;
  onSendMessageResult?: (text: string) => Promise<boolean>;
  decryptedMap?: Record<string, string>;
  friendsEnabled?: boolean;
  partnerFriendState?: PartnerFriendState;
  endedFriendState?: PartnerFriendState;
  friendNotice?: string | null;
  onDismissFriendNotice?: () => void;
  onAddFriend?: () => void;
  onAcceptPartnerFriend?: () => void;
  onAddEndedFriend?: () => void;
  onAcceptEndedFriend?: () => void;
  onOpenFriends?: () => void;
}

export const ChatRoomView: React.FC<ChatRoomViewProps> = ({
  lang,
  room,
  waiting,
  matchMode,
  partnerTyping,
  endedSession,
  stats,
  onCancelQueue,
  onSendMessage,
  onSendAudio,
  onTyping,
  onIcebreaker,
  onSkip,
  onLeave,
  onReport,
  onRematch,
  onFindNew,
  onBackHome,
  onStartGame,
  onGameAction,
  onCloseGame,
  voiceNotesEnabled = true,
  gamesEnabled = true,
  maxVoiceSeconds = 60,
  maxMessageLength = 800,
  enabledGames,
  e2eeReady = false,
  safetyCode = null,
  aiProtectionEnabled = false,
  aiChecking = false,
  aiNotice = null,
  onDismissAiNotice,
  onSendMessageResult,
  decryptedMap = {},
  friendsEnabled = true,
  partnerFriendState = 'none',
  endedFriendState = 'none',
  friendNotice = null,
  onDismissFriendNotice,
  onAddFriend,
  onAcceptPartnerFriend,
  onAddEndedFriend,
  onAcceptEndedFriend,
  onOpenFriends,
}) => {
  const c = COPY[lang];
  const [draft, setDraft] = useState('');
  const [gamesOpen, setGamesOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [securityModalOpen, setSecurityModalOpen] = useState(false);
  const [starterVisible, setStarterVisible] = useState(true);
  const [starterIdx, setStarterIdx] = useState(() => Math.floor(Math.random() * ICEBREAKERS.length));
  const [reportReason, setReportReason] = useState<string>(c.reportReasons[0]);
  const [copiedType, setCopiedType] = useState<'code' | 'link' | null>(null);
  const [nowMs, setNowMs] = useState(Date.now());
  const [isRecording, setIsRecording] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recStartRef = useRef<number>(0);
  const recActionRef = useRef<'send' | 'cancel'>('cancel');

  // Auto-open games panel when partner starts a game (only if enabled)
  useEffect(() => {
    if (gamesEnabled && room?.activeGame) {
      setGamesOpen(true);
    } else if (!gamesEnabled) {
      setGamesOpen(false);
    }
  }, [room?.activeGame?.type, gamesEnabled]);

  // Scroll to bottom on new messages or typing
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [room?.messages.length, partnerTyping]);

  // Desktop Escape shortcut to Skip quickly
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && room?.partner && !reportOpen) {
        if (gamesOpen) {
          setGamesOpen(false);
        } else {
          onSkip();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [room?.partner, reportOpen, gamesOpen, onSkip]);

  // Countdown tick for 120s Chat Again window
  useEffect(() => {
    if (!endedSession?.rematchId) return undefined;
    const interval = setInterval(() => setNowMs(Date.now()), 500);
    return () => clearInterval(interval);
  }, [endedSession?.rematchId]);

  const copyText = async (text: string, type: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(type);
      setTimeout(() => setCopiedType(null), 1800);
    } catch {
      // Clipboard fallback ignored quietly
    }
  };

  const cleanupRecording = () => {
    if (recTimerRef.current) {
      clearInterval(recTimerRef.current);
      recTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    recorderRef.current = null;
    chunksRef.current = [];
    setIsRecording(false);
    setRecSeconds(0);
  };

  useEffect(() => {
    return () => {
      recActionRef.current = 'cancel';
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop();
      }
      cleanupRecording();
    };
  }, [room?.roomId]);

  const startRecording = async () => {
    setMicError(null);
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      setMicError(c.micError);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const candidates = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/ogg;codecs=opus',
        'audio/ogg',
      ];
      let chosenMime = '';
      if (typeof MediaRecorder !== 'undefined' && typeof MediaRecorder.isTypeSupported === 'function') {
        chosenMime = candidates.find((m) => MediaRecorder.isTypeSupported(m)) ?? '';
      }

      const recorder = chosenMime ? new MediaRecorder(stream, { mimeType: chosenMime }) : new MediaRecorder(stream);
      recorderRef.current = recorder;
      chunksRef.current = [];
      recActionRef.current = 'send';
      recStartRef.current = Date.now();

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        const shouldSend = recActionRef.current === 'send';
        const mime = recorder.mimeType || chosenMime || 'audio/webm';
        const duration = Math.max(
          1,
          Math.min(maxVoiceSeconds, Math.round((Date.now() - recStartRef.current) / 1000)),
        );
        const blob = new Blob(chunksRef.current, { type: mime });
        cleanupRecording();

        if (!shouldSend || blob.size < 200) return;
        const reader = new FileReader();
        reader.onloadend = () => {
          if (typeof reader.result === 'string' && reader.result.startsWith('data:audio/')) {
            onSendAudio(reader.result, duration);
          }
        };
        reader.readAsDataURL(blob);
      };

      recorder.start(250);
      setIsRecording(true);
      setRecSeconds(0);
      recTimerRef.current = setInterval(() => {
        const elapsed = Math.floor((Date.now() - recStartRef.current) / 1000);
        setRecSeconds(elapsed);
        if (elapsed >= maxVoiceSeconds && recorderRef.current && recorderRef.current.state !== 'inactive') {
          recActionRef.current = 'send';
          recorderRef.current.stop();
        }
      }, 250);
    } catch {
      cleanupRecording();
      setMicError(c.micError);
    }
  };

  const stopRecording = (action: 'send' | 'cancel') => {
    recActionRef.current = action;
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    } else {
      cleanupRecording();
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || aiChecking) return;
    if (onSendMessageResult) {
      const ok = await onSendMessageResult(text);
      if (ok) {
        setDraft('');
        onTyping(false);
      }
      inputRef.current?.focus();
      return;
    }
    onSendMessage(text);
    setDraft('');
    onTyping(false);
    inputRef.current?.focus();
  };

  const handleDraftChange = (val: string) => {
    setDraft(val);
    onTyping(val.length > 0);
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => onTyping(false), 1800);
  };

  // 1) Waiting Queue Screen
  if (waiting && !room) {
    return (
      <div className="min-h-screen bg-[#F4F5F7] dark:bg-[#0B1018] text-[#0F1724] dark:text-[#F2F4F7] flex flex-col items-center justify-center p-6">
        <div className="w-full max-w-md text-center">
          <div className="inline-block mb-6 animate-float-soft">
            <NesrLogo size={88} />
          </div>
          <h1 className="text-2xl font-bold">{c.waitingTitle}</h1>
          <p className="mt-2 text-sm text-[#566376] dark:text-[#9AA7BA]">
            {matchMode === 'near' ? c.waitingSubNear : c.waitingSubGlobal}
          </p>
          <div className="mt-5 text-xs text-[#566376] dark:text-[#9AA7BA] tabular-nums">
            {stats.onlineCount} {c.onlineNow}
          </div>
          <p className="mt-6 p-4 rounded-xl bg-white dark:bg-[#121A26] border border-[#DFE3EA] dark:border-[#222E40] text-xs text-[#566376] dark:text-[#9AA7BA] leading-relaxed">
            {c.waitingHint}
          </p>
          <button
            type="button"
            onClick={onCancelQueue}
            className="mt-6 h-11 px-6 rounded-xl text-sm font-semibold bg-[#ECEFF4] dark:bg-[#1A2433] text-[#0F1724] dark:text-[#F2F4F7] hover:bg-[#DDD5C7] dark:hover:bg-[#3A2E24] transition-colors cursor-pointer"
          >
            {c.waitingCancel}
          </button>
        </div>
      </div>
    );
  }

  // 2) Private Room Waiting for Friend
  if (room && !room.partner && room.kind === 'private' && room.code) {
    const shareUrl = `${window.location.origin}/?room=${room.code}`;
    return (
      <div className="min-h-screen bg-[#F4F5F7] dark:bg-[#0B1018] text-[#0F1724] dark:text-[#F2F4F7] flex flex-col items-center justify-center p-6">
        <div className="w-full max-w-md p-7 rounded-3xl bg-white dark:bg-[#121A26] border border-[#DFE3EA] dark:border-[#222E40] text-center">
          <div className="inline-block mb-4">
            <NesrLogo size={64} />
          </div>
          <h1 className="text-xl font-bold">{c.privateWaitingTitle}</h1>
          <p className="mt-1.5 text-sm text-[#566376] dark:text-[#9AA7BA]">{c.privateWaitingSub}</p>

          <div
            dir="ltr"
            className="mt-6 py-4 px-5 rounded-2xl bg-[#F4F5F7] dark:bg-[#0B1018] border border-[#DFE3EA] dark:border-[#222E40] font-mono text-2xl font-bold tracking-[0.2em] text-[#0B1018] dark:text-[#E6AD3A] tabular-nums select-all"
          >
            {room.code}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => copyText(room.code!, 'code')}
              className="h-11 rounded-xl text-sm font-semibold bg-[#E6AD3A] text-[#0B1018] hover:bg-[#D49A28] flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              {copiedType === 'code' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copiedType === 'code' ? c.copied : c.copyCode}
            </button>
            <button
              type="button"
              onClick={() => copyText(shareUrl, 'link')}
              className="h-11 rounded-xl text-sm font-semibold bg-[#0B1018] text-[#F2F4F7] dark:bg-[#2C231B] dark:text-[#F2F4F7] hover:opacity-90 flex items-center justify-center gap-2 cursor-pointer transition-opacity"
            >
              {copiedType === 'link' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copiedType === 'link' ? c.copied : c.copyLink}
            </button>
          </div>

          <button
            type="button"
            onClick={onLeave}
            className="mt-5 text-xs font-semibold text-[#566376] dark:text-[#9AA7BA] hover:text-[#0B1018] dark:hover:text-[#F2F4F7] cursor-pointer"
          >
            {c.leave}
          </button>
        </div>
      </div>
    );
  }

  // 3) Ended Session Screen (120-second Chat Again window)
  if (!room && endedSession) {
    const rematchLeft = Math.max(0, Math.ceil((endedSession.expiresAt - nowMs) / 1000));
    const canRematch = Boolean(endedSession.rematchId) && rematchLeft > 0;
    const reasonText =
      endedSession.reason === 'partner_left'
        ? c.endedPartnerLeft
        : endedSession.reason === 'partner_skipped'
          ? c.endedPartnerSkipped
          : endedSession.reason === 'you_left'
            ? c.endedYouLeft
            : endedSession.reason === 'you_skipped'
              ? c.endedYouSkipped
              : c.endedReported;

    return (
      <div className="min-h-screen bg-[#F4F5F7] dark:bg-[#0B1018] text-[#0F1724] dark:text-[#F2F4F7] flex flex-col items-center justify-center p-6">
        <div className="w-full max-w-md p-7 rounded-3xl bg-white dark:bg-[#121A26] border border-[#DFE3EA] dark:border-[#222E40] text-center">
          <div className="inline-block mb-4">
            <NesrLogo size={56} />
          </div>
          <h1 className="text-xl font-bold">{reasonText}</h1>
          <p className="mt-2 text-xs text-[#566376] dark:text-[#9AA7BA]">{c.chatWipedNote}</p>

          {canRematch && (
            <div className="mt-6 p-4 rounded-2xl bg-[#F4F5F7] dark:bg-[#0B1018] border border-[#DFE3EA] dark:border-[#222E40]">
              {endedSession.partnerRequested && !endedSession.iRequested && (
                <p className="text-xs font-semibold text-[#C8941F] mb-2">{c.chatAgainPartnerWants}</p>
              )}
              <button
                type="button"
                disabled={endedSession.iRequested}
                onClick={onRematch}
                className="w-full h-11 rounded-xl text-sm font-semibold bg-[#0B1018] text-[#F2F4F7] dark:bg-[#E6AD3A] dark:text-[#0B1018] disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer tabular-nums"
              >
                <RefreshCw className="w-4 h-4" />
                {endedSession.iRequested
                  ? `${c.chatAgainWaiting} (${rematchLeft}s)`
                  : `${c.chatAgain} (${rematchLeft}s)`}
              </button>
            </div>
          )}

          {friendsEnabled && endedSession.partnerId && endedSession.reason !== 'reported' && (
            <div className="mt-4">
              {endedFriendState === 'friends' ? (
                <div className="h-10 rounded-xl bg-[#1E7E4E]/12 border border-[#1E7E4E]/30 text-xs font-bold text-[#1E7E4E] dark:text-[#6EE7A6] flex items-center justify-center gap-1.5">
                  <UserCheck className="w-4 h-4" />
                  <span>{t(lang, 'أنتما أصدقاء الآن', 'You are friends')}</span>
                </div>
              ) : endedFriendState === 'incoming' ? (
                <button
                  type="button"
                  onClick={onAcceptEndedFriend}
                  className="w-full h-10 rounded-xl text-xs font-bold bg-[#E6AD3A] text-[#0B1018] hover:bg-[#D49A28] flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>{t(lang, 'قبول طلب الصداقة', 'Accept Friend Request')}</span>
                </button>
              ) : endedFriendState === 'outgoing' ? (
                <div className="h-10 rounded-xl bg-[#ECEFF4] dark:bg-[#1A2433] text-xs font-semibold text-[#566376] dark:text-[#9AA7BA] flex items-center justify-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{t(lang, 'تم إرسال طلب الصداقة', 'Friend request sent')}</span>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={onAddEndedFriend}
                  className="w-full h-10 rounded-xl text-xs font-bold border border-[#E6AD3A] text-[#8B6A2B] dark:text-[#E6AD3A] hover:bg-[#E6AD3A]/12 flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>{t(lang, 'إضافة صديق للتحدث لاحقاً', 'Add Friend to Chat Later')}</span>
                </button>
              )}
              {onOpenFriends && (
                <button
                  type="button"
                  onClick={onOpenFriends}
                  className="mt-2 w-full h-9 rounded-xl text-xs font-semibold bg-[#ECEFF4] dark:bg-[#1A2433] text-[#0F1724] dark:text-[#F2F4F7] hover:bg-[#DFE4EC] dark:hover:bg-[#243247] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>{t(lang, 'فتح قائمة الأصدقاء', 'Open Friends List')}</span>
                </button>
              )}
            </div>
          )}

          <div className="mt-5 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onFindNew}
              className="h-11 rounded-xl text-sm font-bold bg-[#E6AD3A] text-[#0B1018] hover:bg-[#D49A28] cursor-pointer transition-colors"
            >
              {c.findNew}
            </button>
            <button
              type="button"
              onClick={onBackHome}
              className="h-11 rounded-xl text-sm font-semibold bg-[#ECEFF4] dark:bg-[#1A2433] text-[#0F1724] dark:text-[#F2F4F7] hover:bg-[#DDD5C7] dark:hover:bg-[#3A2E24] cursor-pointer transition-colors"
            >
              {c.backHome}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!room || !room.partner) return null;

  const partnerRegion = getRegion(room.partner.region);
  const partnerNationality = getNationalityLabel(room.partner.region, room.partner.gender, lang);
  const partnerGenderLabel = room.partner.gender ? getGenderLabel(room.partner.gender, lang) : null;
  const partnerDisplayLabel = partnerGenderLabel
    ? `${partnerNationality} · ${partnerGenderLabel}`
    : partnerNationality;
  const myRegion = getRegion(room.me.region);
  const myNationality = getNationalityLabel(room.me.region, room.me.gender, lang);
  const myGenderLabel = room.me.gender ? getGenderLabel(room.me.gender, lang) : null;
  const sharedLabels = room.sharedInterests
    .map((id) => INTERESTS.find((i) => i.id === id))
    .filter(Boolean)
    .map((i) => (lang === 'ar' ? i!.ar : i!.en));

  return (
    <div className="h-screen bg-[#F4F5F7] dark:bg-[#0B1018] text-[#0F1724] dark:text-[#F2F4F7] flex flex-col overflow-hidden">
      {/* Compact Active Chat Top Bar */}
      <header className="shrink-0 bg-white dark:bg-[#121A26] border-b border-[#DFE3EA] dark:border-[#222E40] px-3 sm:px-5 h-15 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <NesrLogo size={32} className="shrink-0" />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-sm leading-none shrink-0" aria-label={partnerRegion.en}>
                {partnerRegion.flag}
              </span>
              <span className="text-sm font-bold truncate">{partnerDisplayLabel}</span>
            </div>
            <div className="text-[11px] text-[#566376] dark:text-[#9AA7BA] truncate">
              {partnerTyping
                ? c.typing
                : sharedLabels.length > 0
                  ? `${c.sharedInterests}: ${sharedLabels.join(' · ')}`
                  : room.kind === 'private' && room.code
                    ? `${t(lang, 'غرفة خاصة', 'Private room')} · ${room.code}`
                    : `${t(lang, 'أنت', 'You')}: ${myRegion.flag} ${myNationality}${myGenderLabel ? ` · ${myGenderLabel}` : ''}`}
            </div>
          </div>
        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-1.5 shrink-0">
          {friendsEnabled && (
            partnerFriendState === 'friends' ? (
              <span
                title={t(lang, 'أنتما أصدقاء', 'Friends')}
                className="h-9 px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 bg-[#1E7E4E]/15 text-[#1E7E4E] dark:text-[#6EE7A6] whitespace-nowrap"
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span className="hidden md:inline">{t(lang, 'صديق', 'Friend')}</span>
              </span>
            ) : partnerFriendState === 'incoming' ? (
              <button
                type="button"
                onClick={onAcceptPartnerFriend}
                title={t(lang, 'قبول طلب الصداقة', 'Accept friend request')}
                className="h-9 px-2.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 bg-[#E6AD3A] text-[#0B1018] hover:bg-[#D49A28] cursor-pointer whitespace-nowrap"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span className="hidden md:inline">{t(lang, 'قبول الصداقة', 'Accept')}</span>
              </button>
            ) : partnerFriendState === 'outgoing' ? (
              <span
                title={t(lang, 'في انتظار موافقة الطرف الآخر', 'Request sent')}
                className="h-9 px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 bg-[#ECEFF4] dark:bg-[#1A2433] text-[#566376] dark:text-[#9AA7BA] whitespace-nowrap"
              >
                <Clock className="w-3.5 h-3.5" />
                <span className="hidden md:inline">{t(lang, 'تم الإرسال', 'Sent')}</span>
              </span>
            ) : (
              <button
                type="button"
                onClick={onAddFriend}
                title={t(lang, 'إضافة صديق', 'Add friend')}
                className="h-9 px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 bg-[#ECEFF4] dark:bg-[#1A2433] text-[#0F1724] dark:text-[#F2F4F7] hover:bg-[#E6AD3A]/20 hover:text-[#8B6A2B] dark:hover:text-[#F3CA6B] transition-colors cursor-pointer whitespace-nowrap"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span className="hidden md:inline">{t(lang, 'إضافة صديق', 'Add Friend')}</span>
              </button>
            )
          )}

          <button
            type="button"
            onClick={() => setSecurityModalOpen(true)}
            title={
              e2eeReady
                ? t(lang, 'محادثة مشفّرة طرف لطرف', 'End-to-end encrypted')
                : t(lang, 'جاري تأمين التشفير...', 'Securing encryption...')
            }
            className={`h-9 px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
              e2eeReady
                ? 'bg-[#E6AD3A]/15 text-[#8B6A2B] dark:text-[#F3CA6B]'
                : 'bg-[#ECEFF4] dark:bg-[#1A2433] text-[#566376] dark:text-[#9AA7BA]'
            }`}
          >
            <Lock className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">
              {e2eeReady ? t(lang, 'مشفّر', 'Encrypted') : t(lang, 'جاري التشفير', 'Securing')}
            </span>
          </button>

          {gamesEnabled && (
            <button
              type="button"
              onClick={() => setGamesOpen((o) => !o)}
              className={`h-9 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                gamesOpen || room.activeGame
                  ? 'bg-[#E6AD3A] text-[#0B1018]'
                  : 'bg-[#ECEFF4] dark:bg-[#1A2433] text-[#0F1724] dark:text-[#F2F4F7] hover:bg-[#E2DACB] dark:hover:bg-[#3A2E24]'
              }`}
            >
              <Gamepad2 className="w-4 h-4" />
              <span className="hidden sm:inline">{c.games}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onSkip}
            title="Esc"
            className="h-9 px-3 rounded-lg text-xs font-semibold bg-[#0B1018] text-[#F2F4F7] dark:bg-[#F2F4F7] dark:text-[#0B1018] hover:opacity-90 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <SkipForward className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{c.next}</span>
          </button>

          <button
            type="button"
            onClick={() => setReportOpen(true)}
            className="h-9 w-9 rounded-lg bg-[#ECEFF4] dark:bg-[#1A2433] text-[#566376] dark:text-[#9AA7BA] hover:text-[#A33A2A] dark:hover:text-[#F09A8C] flex items-center justify-center cursor-pointer transition-colors"
            aria-label={c.report}
            title={c.report}
          >
            <Flag className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onLeave}
            className="h-9 w-9 rounded-lg bg-[#ECEFF4] dark:bg-[#1A2433] text-[#566376] dark:text-[#9AA7BA] hover:text-[#0B1018] dark:hover:text-[#F2F4F7] flex items-center justify-center cursor-pointer transition-colors"
            aria-label={c.leave}
            title={c.leave}
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* TwoStranger-style shared icebreaker strip */}
      {starterVisible && (
        <div className="shrink-0 bg-[#ECEFF4]/70 dark:bg-[#0E141E] border-b border-[#DFE3EA] dark:border-[#1E2838] px-4 sm:px-6 py-2 flex items-center justify-between gap-3">
          <div className="min-w-0 flex items-center gap-2 text-xs">
            <span className="font-bold text-[#B68216] dark:text-[#E6AD3A] shrink-0">
              {t(lang, 'سؤال للبدء:', 'Icebreaker:')}
            </span>
            <span className="truncate text-[#0F1724] dark:text-[#E5E9F0]">
              {lang === 'ar'
                ? ICEBREAKERS[starterIdx % ICEBREAKERS.length].ar
                : ICEBREAKERS[starterIdx % ICEBREAKERS.length].en}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setStarterIdx((i) => (i + 1) % ICEBREAKERS.length)}
              title={t(lang, 'سؤال آخر', 'Next prompt')}
              className="h-7 w-7 rounded-lg bg-white dark:bg-[#1A2433] border border-[#DFE3EA] dark:border-[#222E40] text-[#566376] dark:text-[#9AA7BA] hover:text-[#E6AD3A] flex items-center justify-center cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                onIcebreaker(starterIdx % ICEBREAKERS.length);
                setStarterVisible(false);
              }}
              className="h-7 px-2.5 rounded-lg text-[11px] font-bold bg-[#E6AD3A]/15 text-[#8B6A2B] dark:text-[#F3CA6B] hover:bg-[#E6AD3A]/25 cursor-pointer whitespace-nowrap"
            >
              {t(lang, 'اطرحه في الشات', 'Send')}
            </button>
            <button
              type="button"
              onClick={() => setStarterVisible(false)}
              aria-label={t(lang, 'إخفاء', 'Hide')}
              className="h-7 w-7 rounded-lg text-[#566376] dark:text-[#9AA7BA] hover:text-[#0F1724] dark:hover:text-[#F2F4F7] flex items-center justify-center cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Main Split Workspace: Chat + Games Panel */}
      <div className="flex-1 flex min-h-0 relative overflow-hidden">
        {/* Chat Column */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Messages List */}
          <div className="flex-1 overflow-y-auto ts-scroll px-4 sm:px-6 py-5 space-y-3">
            <div className="text-center pb-2 space-y-1">
              <div className="text-xs text-[#566376] dark:text-[#9AA7BA]">
                {lang === 'ar'
                  ? `متصل الآن مع ${partnerDisplayLabel} ${partnerRegion.flag} · أنت: ${myRegion.flag} ${myNationality}${myGenderLabel ? ` · ${myGenderLabel}` : ''}`
                  : `Connected with ${partnerDisplayLabel} ${partnerRegion.flag} · You: ${myRegion.flag} ${myNationality}${myGenderLabel ? ` · ${myGenderLabel}` : ''}`}
              </div>
              <div className="inline-flex items-center gap-1.5 text-[11px] text-[#8B6A2B] dark:text-[#E6AD3A]">
                <Lock className="w-3 h-3" />
                <span>
                  {e2eeReady
                    ? t(
                        lang,
                        'هذه المحادثة مشفّرة بالكامل بينكما فقط — لا أحد غيركما يقرأها أو يسمعها.',
                        'End-to-end encrypted between the two of you only.',
                      )
                    : t(
                        lang,
                        'جاري إنشاء مفاتيح التشفير الخاصة بينكما...',
                        'Establishing end-to-end encryption keys...',
                      )}
                </span>
              </div>
            </div>

            {friendNotice && (
              <div className="mx-auto max-w-md px-4 py-2 rounded-xl bg-[#E6AD3A]/15 border border-[#E6AD3A]/35 flex items-center justify-between gap-2 text-xs font-semibold text-[#6B4E12] dark:text-[#F3CA6B]">
                <span>{friendNotice}</span>
                {onDismissFriendNotice && (
                  <button
                    type="button"
                    onClick={onDismissFriendNotice}
                    aria-label={t(lang, 'إغلاق', 'Dismiss')}
                    className="opacity-70 hover:opacity-100 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}

            {room.messages.map((msg) => {
              if (msg.kind === 'system') {
                return (
                  <div
                    key={msg.id}
                    className="mx-auto max-w-md px-4 py-2 rounded-xl bg-[#E6AD3A]/12 border border-[#E6AD3A]/35 text-center animate-msg-in"
                  >
                    <p className="text-xs font-semibold text-[#6B4E12] dark:text-[#F3CA6B]">
                      {msg.text}
                    </p>
                  </div>
                );
              }

              if (msg.kind === 'icebreaker') {
                const idx = Number(msg.text);
                const prompt = ICEBREAKERS[idx] ?? ICEBREAKERS[0];
                return (
                  <div
                    key={msg.id}
                    className="mx-auto max-w-md px-4 py-3 rounded-2xl bg-[#ECEFF4] dark:bg-[#1A2433] border border-[#D8D0C1] dark:border-[#3D3127] text-center animate-msg-in"
                  >
                    <div className="text-[11px] font-semibold text-[#8A7757] dark:text-[#E6AD3A] mb-1">
                      {c.icebreaker}
                    </div>
                    <p className="text-sm font-medium text-[#0F1724] dark:text-[#F2F4F7]">
                      {lang === 'ar' ? prompt.ar : prompt.en}
                    </p>
                  </div>
                );
              }

              const isMine = msg.senderId === room.me.id;
              const decryptedValue = msg.encrypted ? decryptedMap[msg.id] : undefined;
              const audioSrc = msg.encrypted ? decryptedValue : msg.audioData;
              if (msg.kind === 'audio') {
                if (!audioSrc) {
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col animate-msg-in ${isMine ? 'items-end' : 'items-start'}`}
                    >
                      <div className="px-3.5 py-2 rounded-2xl text-xs bg-[#ECEFF4] dark:bg-[#1A2433] text-[#566376] dark:text-[#9AA7BA]">
                        {t(lang, 'جاري فك تشفير الرسالة الصوتية...', 'Decrypting voice note...')}
                      </div>
                    </div>
                  );
                }
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col animate-msg-in ${isMine ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`px-3.5 py-2.5 rounded-2xl ${
                        isMine
                          ? 'bg-[#E6AD3A] text-[#0B1018] rounded-be-sm'
                          : 'bg-white dark:bg-[#121A26] text-[#0F1724] dark:text-[#F2F4F7] border border-[#DFE3EA] dark:border-[#222E40] rounded-bs-sm'
                      }`}
                    >
                      <VoiceNotePlayer
                        src={audioSrc}
                        durationSec={msg.audioDuration ?? 1}
                        isMine={isMine}
                      />
                    </div>
                  </div>
                );
              }

              const displayText = msg.encrypted
                ? decryptedValue ?? t(lang, 'جاري فك التشفير...', 'Decrypting...')
                : msg.text;

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col animate-msg-in ${isMine ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[82%] sm:max-w-[68%] px-4 py-2.5 rounded-2xl text-sm leading-relaxed break-words ${
                      isMine
                        ? 'bg-[#E6AD3A] text-[#0B1018] rounded-be-sm'
                        : 'bg-white dark:bg-[#121A26] text-[#0F1724] dark:text-[#F2F4F7] border border-[#DFE3EA] dark:border-[#222E40] rounded-bs-sm'
                    }`}
                  >
                    {displayText}
                  </div>
                  {msg.filtered && (
                    <span className="mt-1 inline-flex items-center gap-1 text-[11px] text-[#8B6A2B] dark:text-[#E6AD3A]">
                      <ShieldAlert className="w-3 h-3" />
                      {c.filteredNotice}
                    </span>
                  )}
                </div>
              );
            })}

            {partnerTyping && (
              <div className="flex items-start animate-msg-in">
                <div className="px-4 py-3 rounded-2xl bg-white dark:bg-[#121A26] border border-[#DFE3EA] dark:border-[#222E40] flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#6E6257] dark:bg-[#A99D91] animate-typing-dot" style={{ animationDelay: '0ms' }} />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#6E6257] dark:bg-[#A99D91] animate-typing-dot" style={{ animationDelay: '180ms' }} />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#6E6257] dark:bg-[#A99D91] animate-typing-dot" style={{ animationDelay: '360ms' }} />
                </div>
              </div>
            )}

            <div ref={bottomRef} />
          </div>

          {/* Composer Bar (Text + Voice Note Recording) */}
          <div className="shrink-0 bg-white dark:bg-[#121A26] border-t border-[#DFE3EA] dark:border-[#222E40] px-3 sm:px-5 py-3">
            {aiNotice && (
              <div className="mb-2 flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#E6AD3A]/15 border border-[#E6AD3A]/35 text-[#6B4E12] dark:text-[#F3CA6B] text-xs font-medium">
                <div className="flex items-center gap-1.5 min-w-0">
                  <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{aiNotice}</span>
                </div>
                {onDismissAiNotice && (
                  <button
                    type="button"
                    onClick={onDismissAiNotice}
                    className="p-0.5 cursor-pointer shrink-0"
                    aria-label={c.cancel}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}

            {micError && (
              <div className="mb-2 flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-[#A33A2A]/10 text-[#A33A2A] dark:text-[#F09A8C] text-xs">
                <span>{micError}</span>
                <button
                  type="button"
                  onClick={() => setMicError(null)}
                  className="p-0.5 cursor-pointer"
                  aria-label={c.cancel}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {isRecording ? (
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => stopRecording('cancel')}
                  aria-label={c.cancelVoice}
                  title={c.cancelVoice}
                  className="h-11 w-11 shrink-0 rounded-xl bg-[#A33A2A]/12 text-[#A33A2A] dark:text-[#F09A8C] hover:bg-[#A33A2A]/20 flex items-center justify-center cursor-pointer transition-colors"
                >
                  <Trash2 className="w-4.5 h-4.5" />
                </button>

                <div className="flex-1 h-11 px-4 rounded-xl bg-[#F4F5F7] dark:bg-[#0B1018] border border-[#E6AD3A] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#0F1724] dark:text-[#F2F4F7]">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#C0392B] animate-pulse" aria-hidden="true" />
                    <span>{c.recording}</span>
                  </div>
                  <div className="flex items-center gap-1 h-4" aria-hidden="true">
                    {[0, 1, 2, 3, 4].map((bar) => (
                      <span
                        key={bar}
                        className="w-1 rounded-full bg-[#E6AD3A] animate-typing-dot"
                        style={{
                          height: bar % 2 === 0 ? '14px' : '8px',
                          animationDelay: `${bar * 120}ms`,
                        }}
                      />
                    ))}
                  </div>
                  <span className="font-mono text-xs font-semibold tabular-nums text-[#0F1724] dark:text-[#F2F4F7]">
                    {String(Math.floor(recSeconds / 60)).padStart(2, '0')}:{String(recSeconds % 60).padStart(2, '0')} /{' '}
                    {String(Math.floor(maxVoiceSeconds / 60)).padStart(2, '0')}:{String(maxVoiceSeconds % 60).padStart(2, '0')}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => stopRecording('send')}
                  aria-label={c.sendVoice}
                  className="h-11 px-4 rounded-xl bg-[#E6AD3A] text-[#0B1018] font-semibold text-sm hover:bg-[#D49A28] flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
                >
                  <Send className={`w-4 h-4 ${lang === 'ar' ? '-scale-x-100' : ''}`} />
                  <span className="hidden sm:inline">{c.sendVoice}</span>
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onIcebreaker()}
                  title={c.icebreaker}
                  aria-label={c.icebreaker}
                  className="h-11 w-11 shrink-0 rounded-xl bg-[#ECEFF4] dark:bg-[#1A2433] text-[#566376] dark:text-[#9AA7BA] hover:text-[#0B1018] dark:hover:text-[#F2F4F7] flex items-center justify-center cursor-pointer transition-colors"
                >
                  <MessageSquarePlus className="w-4.5 h-4.5" />
                </button>
                <input
                  ref={inputRef}
                  type="text"
                  maxLength={maxMessageLength}
                  value={draft}
                  onChange={(e) => handleDraftChange(e.target.value)}
                  placeholder={c.chatInputPlaceholder}
                  className="flex-1 min-w-0 h-11 px-4 rounded-xl text-sm bg-[#F4F5F7] dark:bg-[#0B1018] border border-[#DFE3EA] dark:border-[#222E40] focus:outline-none focus:border-[#E6AD3A] text-[#0F1724] dark:text-[#F2F4F7]"
                />
                {voiceNotesEnabled && !draft.trim() ? (
                  <button
                    type="button"
                    onClick={startRecording}
                    title={c.recordVoice}
                    aria-label={c.recordVoice}
                    className="h-11 px-4 rounded-xl bg-[#0B1018] text-[#F2F4F7] dark:bg-[#E6AD3A] dark:text-[#0B1018] font-semibold text-sm hover:opacity-90 flex items-center justify-center gap-1.5 cursor-pointer transition-opacity whitespace-nowrap shrink-0"
                  >
                    <Mic className="w-4 h-4" />
                    <span className="hidden sm:inline">{t(lang, 'صوت', 'Voice')}</span>
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={!draft.trim()}
                    aria-label={c.send}
                    className="h-11 px-4 rounded-xl bg-[#E6AD3A] text-[#0B1018] font-semibold text-sm hover:bg-[#D49A28] disabled:opacity-45 flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
                  >
                    <Send className={`w-4 h-4 ${lang === 'ar' ? '-scale-x-100' : ''}`} />
                    <span className="hidden sm:inline">{c.send}</span>
                  </button>
                )}
              </form>
            )}
          </div>
        </div>

        {/* Desktop Side Games Panel */}
        {gamesEnabled && gamesOpen && (
          <aside className="hidden lg:block w-[370px] shrink-0 border-s border-[#DFE3EA] dark:border-[#222E40] h-full">
            <GamesPanel
              lang={lang}
              activeGame={room.activeGame}
              partnerName={partnerDisplayLabel}
              myId={room.me.id}
              enabledGames={enabledGames}
              onStartGame={onStartGame}
              onAction={onGameAction}
              onCloseGame={onCloseGame}
              onClosePanel={() => setGamesOpen(false)}
            />
          </aside>
        )}

        {/* Mobile Overlay Games Drawer */}
        {gamesEnabled && gamesOpen && (
          <div className="lg:hidden fixed inset-0 z-40 flex flex-col justify-end bg-black/45 backdrop-blur-[2px]">
            <div className="h-[78vh] rounded-t-3xl overflow-hidden border-t border-[#DFE3EA] dark:border-[#222E40] shadow-2xl">
              <GamesPanel
                lang={lang}
                activeGame={room.activeGame}
                partnerName={partnerDisplayLabel}
                myId={room.me.id}
                enabledGames={enabledGames}
                onStartGame={onStartGame}
                onAction={onGameAction}
                onCloseGame={onCloseGame}
                onClosePanel={() => setGamesOpen(false)}
              />
            </div>
          </div>
        )}
      </div>

      {/* End-to-End Encryption Verification Modal */}
      {securityModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#121A26] border border-[#DFE3EA] dark:border-[#222E40] p-6">
            <div className="flex items-start justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#E6AD3A]" />
                <h2 className="text-lg font-bold text-[#0B1018] dark:text-[#F2F4F7]">
                  {t(lang, 'حماية وتشفير المحادثة', 'Encryption & AI Safety')}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSecurityModalOpen(false)}
                className="p-1 text-[#6E6257] hover:text-[#0B1018] dark:hover:text-[#F2F4F7] cursor-pointer"
                aria-label={c.cancel}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#566376] dark:text-[#9AA7BA] leading-relaxed">
              {t(
                lang,
                'تُشفَّر كل رسالة نصية وصوتية داخل متصفحك بمفاتيح مؤقتة (ECDH P-256 + AES-GCM-256) خاصة بكما فقط. الخادم يمرّر البيانات مشفّرة ولا يستطيع قراءتها أو حفظها.',
                'Every text and voice note is encrypted inside your browser using ephemeral ECDH P-256 + AES-GCM-256 keys shared only between the two of you. The server relays ciphertext only.',
              )}
            </p>
            <div className="mt-4 p-4 rounded-xl bg-[#F4F5F7] dark:bg-[#0B1018] border border-[#DFE3EA] dark:border-[#222E40] text-center">
              <div className="text-[11px] font-medium text-[#566376] dark:text-[#9AA7BA]">
                {t(lang, 'رمز التحقق المشترك بينكما', 'Shared Safety Code')}
              </div>
              <div
                dir="ltr"
                className="mt-1 font-mono text-2xl font-bold tracking-widest text-[#B68216] dark:text-[#E6AD3A] tabular-nums"
              >
                {safetyCode ?? '----'}
              </div>
            </div>
            <p className="mt-3 text-[11px] text-[#566376] dark:text-[#9AA7BA] leading-relaxed">
              {aiProtectionEnabled
                ? t(
                    lang,
                    'الحماية الذكية بالذكاء الاصطناعي مفعّلة لفحص الرسالة قبل تشفيرها وإرسالها لمنع الإساءة والاحتيال.',
                    'AI Safety Protection is active and checks drafts before encryption to block harassment and scams.',
                  )
                : t(
                    lang,
                    'الحماية الذكية بالذكاء الاصطناعي متوقفة حالياً من إعدادات المطور.',
                    'AI Safety Protection is currently paused by the developer.',
                  )}
            </p>
            <button
              type="button"
              onClick={() => setSecurityModalOpen(false)}
              className="mt-5 w-full h-10 rounded-xl text-sm font-bold bg-[#E6AD3A] text-[#0B1018] hover:bg-[#D49A28] cursor-pointer"
            >
              {t(lang, 'حسناً', 'Got it')}
            </button>
          </div>
        </div>
      )}

      {/* Report & Block Modal */}
      {reportOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#121A26] border border-[#DFE3EA] dark:border-[#222E40] p-6">
            <div className="flex items-start justify-between gap-2 mb-2">
              <h2 className="text-lg font-bold text-[#0B1018] dark:text-[#F2F4F7]">{c.reportTitle}</h2>
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                className="p-1 text-[#6E6257] hover:text-[#0B1018] dark:hover:text-[#F2F4F7] cursor-pointer"
                aria-label={c.cancel}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#6E6257] dark:text-[#A99D91] mb-4">{c.reportSub}</p>
            <div className="space-y-2 mb-5">
              {c.reportReasons.map((reason) => (
                <button
                  key={reason}
                  type="button"
                  onClick={() => setReportReason(reason)}
                  className={`w-full text-start px-3.5 py-2.5 rounded-xl text-sm border transition-colors cursor-pointer ${
                    reportReason === reason
                      ? 'bg-[#0B1018] text-[#F2F4F7] border-[#0B1018] dark:bg-[#E6AD3A] dark:text-[#0B1018] dark:border-[#E6AD3A]'
                      : 'bg-[#F2F4F7] dark:bg-[#191410] border-[#DFE3EA] dark:border-[#222E40]'
                  }`}
                >
                  {reason}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                className="flex-1 h-10 rounded-xl text-sm font-semibold bg-[#EDE8DE] dark:bg-[#2C231B] cursor-pointer"
              >
                {c.cancel}
              </button>
              <button
                type="button"
                onClick={() => {
                  setReportOpen(false);
                  onReport(reportReason);
                }}
                className="flex-1 h-10 rounded-xl text-sm font-semibold bg-[#A33A2A] text-white hover:bg-[#8C3022] cursor-pointer"
              >
                {c.confirmReport}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
