import React, { useCallback, useEffect, useState } from 'react';
import {
  Sliders,
  Columns2,
  Users,
  Flag,
  History,
  LogOut,
  Eye,
  ExternalLink,
  RefreshCw,
  Moon,
  Sun,
  Check,
  Trash2,
  Lock,
  ShieldCheck,
  Ban,
  Send,
  XCircle,
  Sparkles,
  UserX,
} from 'lucide-react';
import { getGenderLabel, getRegion } from '../shared/prompts';
import { GAMES_META } from '../i18n/copy';
import type {
  AiModerationStats,
  AiProtectionMode,
  ChangelogEntry,
  DevBanEntry,
  DevRoomSummary,
  DevUserSummary,
  GameType,
  Lang,
  PresenceStats,
  PublicStatus,
  ReportEntry,
  SiteConfig,
  Theme,
} from '../shared/types';
import { NesrLogo } from './NesrLogo';

interface DevPortalViewProps {
  lang: Lang;
  theme: Theme;
  onToggleLang: () => void;
  onToggleTheme: () => void;
  onOpenSandbox: () => void;
  onPreviewPublic: () => void;
  onConfigSynced: (cfg: SiteConfig) => void;
}

type DevTab = 'sandbox' | 'controls' | 'users' | 'reports' | 'versions';

interface DevStatusResponse {
  configured: boolean;
  envControlled: boolean;
  authenticated: boolean;
}

interface DevOverviewResponse {
  config: SiteConfig;
  stats: PresenceStats;
  aiStats?: AiModerationStats;
  reports: ReportEntry[];
  blockedPairCount: number;
  changelog: ChangelogEntry[];
  users: DevUserSummary[];
  rooms: DevRoomSummary[];
  bans: DevBanEntry[];
}

interface AiTestVerdict {
  safe: boolean;
  category: string;
  severity: string;
  reasonAr: string;
  reasonEn: string;
}

export const DevPortalView: React.FC<DevPortalViewProps> = ({
  lang,
  theme,
  onToggleLang,
  onToggleTheme,
  onOpenSandbox,
  onPreviewPublic,
  onConfigSynced,
}) => {
  const isAr = lang === 'ar';

  // Bearer token lives strictly in React memory (never persisted to localStorage/sessionStorage)
  const [token, setToken] = useState<string | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [configured, setConfigured] = useState(false);
  const [envControlled, setEnvControlled] = useState(false);

  // Auth forms
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  // Portal state (defaults to 'controls' so developer sees full command center, with 1-click Test Chat button)
  const [activeTab, setActiveTab] = useState<DevTab>('controls');
  const [overview, setOverview] = useState<DevOverviewResponse | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(false);
  const [draftConfig, setDraftConfig] = useState<SiteConfig | null>(null);
  const [bannedWordsDraft, setBannedWordsDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Sandbox state
  const [sandboxSeed, setSandboxSeed] = useState(1);
  const [sandboxAutoMatch, setSandboxAutoMatch] = useState(true);

  // Users & Rooms controls
  const [broadcastText, setBroadcastText] = useState('');
  const [actionToast, setActionToast] = useState<string | null>(null);
  const [roomNotices, setRoomNotices] = useState<Record<string, string>>({});
  const [confirmCloseAll, setConfirmCloseAll] = useState(false);

  // Reports inline confirm
  const [confirmClearReports, setConfirmClearReports] = useState(false);
  const [clearingReports, setClearingReports] = useState(false);

  // Changelog form
  const [nextVersion, setNextVersion] = useState('');
  const [noteAr, setNoteAr] = useState('');
  const [noteEn, setNoteEn] = useState('');
  const [postingLog, setPostingLog] = useState(false);
  const [logError, setLogError] = useState<string | null>(null);
  const [logSaved, setLogSaved] = useState(false);

  // Live Gemini AI tester state
  const [aiTestText, setAiTestText] = useState('');
  const [aiTestBusy, setAiTestBusy] = useState(false);
  const [aiTestError, setAiTestError] = useState<string | null>(null);
  const [aiTestResult, setAiTestResult] = useState<AiTestVerdict | null>(null);

  const showToast = useCallback((msg: string) => {
    setActionToast(msg);
    setTimeout(() => setActionToast((cur) => (cur === msg ? null : cur)), 3200);
  }, []);

  const checkStatus = useCallback(
    async (currentToken: string | null) => {
      setStatusLoading(true);
      try {
        const headers: Record<string, string> = {};
        if (currentToken) headers.Authorization = `Bearer ${currentToken}`;
        const res = await fetch('/api/dev/status', { headers });
        if (!res.ok) throw new Error('status failed');
        const data = (await res.json()) as DevStatusResponse;
        setConfigured(data.configured);
        setEnvControlled(data.envControlled);
        if (!data.authenticated && currentToken) {
          setToken(null);
        }
      } catch {
        setAuthError(
          isAr ? 'تعذر الاتصال بالخادم. حاول مرة أخرى.' : 'Could not reach server. Please retry.',
        );
      } finally {
        setStatusLoading(false);
      }
    },
    [isAr],
  );

  useEffect(() => {
    void checkStatus(null);
  }, [checkStatus]);

  const fetchOverview = useCallback(
    async (bearer: string, syncDraft = false) => {
      setOverviewLoading(true);
      try {
        const res = await fetch('/api/dev/overview', {
          headers: { Authorization: `Bearer ${bearer}` },
        });
        if (res.status === 401) {
          setToken(null);
          setOverview(null);
          void checkStatus(null);
          return;
        }
        if (!res.ok) throw new Error('overview failed');
        const data = (await res.json()) as DevOverviewResponse;
        setOverview(data);
        setDraftConfig((prev) => (syncDraft || !prev ? data.config : prev));
        setBannedWordsDraft((prev) =>
          syncDraft || !prev ? data.config.bannedWords.join(', ') : prev,
        );
        onConfigSynced(data.config);
      } catch {
        setSaveError(isAr ? 'فشل تحديث البيانات الحية.' : 'Failed to refresh live data.');
      } finally {
        setOverviewLoading(false);
      }
    },
    [checkStatus, isAr, onConfigSynced],
  );

  useEffect(() => {
    if (token) {
      void fetchOverview(token, true);
    }
  }, [token, fetchOverview]);

  const authedFetch = useCallback(
    async (path: string, init: RequestInit = {}) => {
      if (!token) return null;
      const headers = new Headers(init.headers);
      headers.set('Authorization', `Bearer ${token}`);
      if (init.body && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      const res = await fetch(path, { ...init, headers });
      if (res.status === 401) {
        setToken(null);
        setOverview(null);
        void checkStatus(null);
        return null;
      }
      return res;
    },
    [token, checkStatus],
  );

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (password.length < 6) {
      setAuthError(
        isAr ? 'كلمة المرور يجب أن تكون 6 أحرف على الأقل.' : 'Password must be at least 6 characters.',
      );
      return;
    }
    if (password !== confirmPassword) {
      setAuthError(isAr ? 'كلمتا المرور غير متطابقتين.' : 'Passwords do not match.');
      return;
    }
    setAuthBusy(true);
    try {
      const res = await fetch('/api/dev/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(
          res.status === 403
            ? isAr
              ? 'تم إعداد كلمة مرور المطور مسبقاً.'
              : 'Developer password is already configured.'
            : isAr
              ? 'تعذر حفظ كلمة المرور.'
              : data.error || 'Could not configure password.',
        );
        if (res.status === 403) setConfigured(true);
        return;
      }
      setPassword('');
      setConfirmPassword('');
      setConfigured(true);
      setToken(data.token as string);
    } catch {
      setAuthError(isAr ? 'حدث خطأ أثناء الإعداد.' : 'An error occurred during setup.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!password) return;
    setAuthBusy(true);
    try {
      const res = await fetch('/api/dev/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(isAr ? 'كلمة المرور غير صحيحة.' : 'Incorrect password.');
        return;
      }
      setPassword('');
      setToken(data.token as string);
    } catch {
      setAuthError(isAr ? 'تعذر تسجيل الدخول.' : 'Could not sign in.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    const current = token;
    setToken(null);
    setOverview(null);
    setDraftConfig(null);
    setSaveMessage(null);
    setSaveError(null);
    if (current) {
      try {
        await fetch('/api/dev/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${current}` },
        });
      } catch {
        // ignore network errors on logout
      }
    }
    void checkStatus(null);
  };

  const handleSaveConfig = async () => {
    if (!draftConfig) return;
    setSaving(true);
    setSaveError(null);
    setSaveMessage(null);
    const parsedBannedWords = bannedWordsDraft
      .split(/[,\n،]+/)
      .map((w) => w.trim().toLowerCase())
      .filter((w) => w.length >= 2);
    try {
      const res = await authedFetch('/api/dev/config', {
        method: 'PATCH',
        body: JSON.stringify({
          publicStatus: draftConfig.publicStatus,
          brandTaglineAr: draftConfig.brandTaglineAr,
          brandTaglineEn: draftConfig.brandTaglineEn,
          announcementAr: draftConfig.announcementAr,
          announcementEn: draftConfig.announcementEn,
          comingSoonTitleAr: draftConfig.comingSoonTitleAr,
          comingSoonTitleEn: draftConfig.comingSoonTitleEn,
          comingSoonBodyAr: draftConfig.comingSoonBodyAr,
          comingSoonBodyEn: draftConfig.comingSoonBodyEn,
          randomMatchingEnabled: draftConfig.randomMatchingEnabled,
          voiceNotesEnabled: draftConfig.voiceNotesEnabled,
          gamesEnabled: draftConfig.gamesEnabled,
          privateRoomsEnabled: draftConfig.privateRoomsEnabled,
          nearMeEnabled: draftConfig.nearMeEnabled,
          privacyShieldEnabled: draftConfig.privacyShieldEnabled,
          privacyShieldMessages: Number(draftConfig.privacyShieldMessages),
          aiProtectionEnabled: draftConfig.aiProtectionEnabled,
          aiProtectionMode: draftConfig.aiProtectionMode,
          friendsEnabled: draftConfig.friendsEnabled,
          maxVoiceSeconds: Number(draftConfig.maxVoiceSeconds),
          maxMessageLength: Number(draftConfig.maxMessageLength),
          rematchWindowSeconds: Number(draftConfig.rematchWindowSeconds),
          enabledGames: draftConfig.enabledGames,
          bannedWords: parsedBannedWords,
        }),
      });
      if (!res) return;
      if (!res.ok) throw new Error('save failed');
      const data = (await res.json()) as { config: SiteConfig };
      setDraftConfig(data.config);
      setBannedWordsDraft(data.config.bannedWords.join(', '));
      setOverview((prev) => (prev ? { ...prev, config: data.config } : prev));
      onConfigSynced(data.config);
      setSaveMessage(
        isAr ? 'تم حفظ جميع الصلاحيات والإعدادات وبثها فوراً.' : 'All settings saved and broadcast live.',
      );
      setTimeout(() => setSaveMessage(null), 3500);
    } catch {
      setSaveError(isAr ? 'تعذر حفظ التحديثات.' : 'Could not save updates.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleGame = (gameId: GameType) => {
    setDraftConfig((prev) => {
      if (!prev) return prev;
      const exists = prev.enabledGames.includes(gameId);
      const next = exists
        ? prev.enabledGames.filter((g) => g !== gameId)
        : [...prev.enabledGames, gameId];
      return { ...prev, enabledGames: next };
    });
  };

  const handleQuickStatus = (next: PublicStatus) => {
    setDraftConfig((prev) => (prev ? { ...prev, publicStatus: next } : prev));
  };

  const handleStartLiveChatTest = () => {
    setSandboxAutoMatch(true);
    setSandboxSeed((s) => s + 1);
    setActiveTab('sandbox');
  };

  const handleKickUser = async (userId: string) => {
    const res = await authedFetch(`/api/dev/users/${encodeURIComponent(userId)}/kick`, {
      method: 'POST',
    });
    if (res && res.ok && token) {
      showToast(isAr ? 'تم فصل المستخدم فوراً.' : 'User disconnected.');
      void fetchOverview(token);
    }
  };

  const handleBanUser = async (userId: string) => {
    const res = await authedFetch('/api/dev/bans', {
      method: 'POST',
      body: JSON.stringify({
        clientId: userId,
        reason: isAr ? 'حظر إداري من لوحة المطور' : 'Banned from Developer Edition',
      }),
    });
    if (res && res.ok && token) {
      showToast(isAr ? 'تم حظر الجلسة وفصلها.' : 'Session banned and disconnected.');
      void fetchOverview(token);
    }
  };

  const handleUnban = async (userId: string) => {
    const res = await authedFetch(`/api/dev/bans/${encodeURIComponent(userId)}`, {
      method: 'DELETE',
    });
    if (res && res.ok && token) {
      showToast(isAr ? 'تم رفع الحظر.' : 'Ban removed.');
      void fetchOverview(token);
    }
  };

  const handleSendRoomNotice = async (roomId: string) => {
    const text = (roomNotices[roomId] ?? '').trim();
    if (!text) return;
    const res = await authedFetch(`/api/dev/rooms/${encodeURIComponent(roomId)}/notice`, {
      method: 'POST',
      body: JSON.stringify({ text }),
    });
    if (res && res.ok) {
      setRoomNotices((prev) => ({ ...prev, [roomId]: '' }));
      showToast(isAr ? 'تم إرسال التنبيه داخل الغرفة.' : 'Notice sent to room.');
    }
  };

  const handleCloseRoom = async (roomId: string) => {
    const res = await authedFetch(`/api/dev/rooms/${encodeURIComponent(roomId)}`, {
      method: 'DELETE',
    });
    if (res && res.ok && token) {
      showToast(isAr ? 'تم إغلاق الغرفة.' : 'Room closed.');
      void fetchOverview(token);
    }
  };

  const handleCloseAllRooms = async () => {
    const res = await authedFetch('/api/dev/rooms/close-all', { method: 'POST' });
    if (res && res.ok && token) {
      setConfirmCloseAll(false);
      showToast(isAr ? 'تم إغلاق جميع الغرف النشطة.' : 'All active rooms closed.');
      void fetchOverview(token);
    }
  };

  const handleClearQueue = async () => {
    const res = await authedFetch('/api/dev/queue/clear', { method: 'POST' });
    if (res && res.ok && token) {
      showToast(isAr ? 'تم تفريغ قائمة الانتظار.' : 'Waiting queue cleared.');
      void fetchOverview(token);
    }
  };

  const handleClearBlocks = async () => {
    const res = await authedFetch('/api/dev/blocks', { method: 'DELETE' });
    if (res && res.ok && token) {
      showToast(isAr ? 'تم مسح جميع حالات الحظر المتبادل.' : 'All blocked pairs cleared.');
      void fetchOverview(token);
    }
  };

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = broadcastText.trim();
    if (!text) return;
    const res = await authedFetch('/api/dev/broadcast', {
      method: 'POST',
      body: JSON.stringify({ text }),
    });
    if (res && res.ok) {
      const data = (await res.json()) as { delivered: number };
      setBroadcastText('');
      showToast(
        isAr
          ? `تم بث الرسالة لـ ${data.delivered} غرفة نشطة.`
          : `Broadcast delivered to ${data.delivered} active rooms.`,
      );
    }
  };

  const handleClearReports = async () => {
    setClearingReports(true);
    try {
      const res = await authedFetch('/api/dev/reports', { method: 'DELETE' });
      if (!res || !res.ok) throw new Error('clear failed');
      setOverview((prev) => (prev ? { ...prev, reports: [] } : prev));
      setConfirmClearReports(false);
    } catch {
      setSaveError(isAr ? 'تعذر مسح البلاغات.' : 'Could not clear reports.');
    } finally {
      setClearingReports(false);
    }
  };

  const handlePostChangelog = async (e: React.FormEvent) => {
    e.preventDefault();
    setLogError(null);
    setLogSaved(false);
    if (!nextVersion.trim() || (!noteAr.trim() && !noteEn.trim())) {
      setLogError(
        isAr ? 'اكتب رقم الإصدار ووصف التحديث.' : 'Enter a version number and release note.',
      );
      return;
    }
    setPostingLog(true);
    try {
      const res = await authedFetch('/api/dev/changelog', {
        method: 'POST',
        body: JSON.stringify({
          version: nextVersion.trim(),
          noteAr: noteAr.trim(),
          noteEn: noteEn.trim(),
        }),
      });
      if (!res || !res.ok) throw new Error('changelog failed');
      const data = (await res.json()) as { entry: ChangelogEntry; config: SiteConfig };
      setOverview((prev) =>
        prev
          ? {
              ...prev,
              config: data.config,
              changelog: [data.entry, ...prev.changelog],
            }
          : prev,
      );
      setDraftConfig(data.config);
      onConfigSynced(data.config);
      setNextVersion('');
      setNoteAr('');
      setNoteEn('');
      setLogSaved(true);
      setTimeout(() => setLogSaved(false), 3000);
    } catch {
      setLogError(isAr ? 'تعذر نشر الإصدار.' : 'Could not publish version.');
    } finally {
      setPostingLog(false);
    }
  };

  const handleAiTest = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = aiTestText.trim();
    if (!text) return;
    setAiTestBusy(true);
    setAiTestError(null);
    setAiTestResult(null);
    try {
      const res = await authedFetch('/api/dev/ai-test', {
        method: 'POST',
        body: JSON.stringify({ text }),
      });
      if (!res) return;
      const data = (await res.json()) as {
        verdict?: AiTestVerdict;
        aiStats?: AiModerationStats;
        error?: string;
      };
      if (!res.ok) {
        setAiTestError(
          data.error ||
            (isAr ? 'تعذر اختبار نموذج الحماية الذكية.' : 'Could not reach AI safety model.'),
        );
        return;
      }
      if (data.verdict) setAiTestResult(data.verdict);
      if (data.aiStats) {
        setOverview((prev) => (prev ? { ...prev, aiStats: data.aiStats } : prev));
      }
    } catch {
      setAiTestError(isAr ? 'حدث خطأ أثناء الاتصال.' : 'Connection error while testing AI guard.');
    } finally {
      setAiTestBusy(false);
    }
  };

  const formatDate = (ts: number) => {
    try {
      return new Intl.DateTimeFormat(isAr ? 'ar-EG' : 'en-US', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(ts));
    } catch {
      return new Date(ts).toISOString();
    }
  };

  // Unauthenticated View (First-run Setup OR Login)
  if (!token) {
    return (
      <div className="min-h-screen bg-[#F4F5F7] text-[#0F1724] dark:bg-[#0B1018] dark:text-[#F2F4F7] flex flex-col">
        <header className="border-b border-[#DFE3EA] dark:border-[#1E2838] bg-[#F4F5F7]/90 dark:bg-[#0B1018]/90 backdrop-blur-md">
          <div className="max-w-5xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 whitespace-nowrap">
              <NesrLogo size={32} />
              <span className="font-brand text-lg font-bold tracking-tight">Nesr Chat</span>
              <span className="text-xs font-medium text-[#566376] dark:text-[#9AA7BA] border-s border-[#DFE3EA] dark:border-[#222E40] ps-2.5">
                {isAr ? 'نسخة المطور' : 'Developer Edition'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onPreviewPublic}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#ECEFF4] dark:bg-[#1A2433] hover:bg-[#DFE4EC] dark:hover:bg-[#243247] transition-colors cursor-pointer whitespace-nowrap"
              >
                {isAr ? 'نسخة المستخدمين' : 'Public View'}
              </button>
              <button
                type="button"
                onClick={onToggleLang}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#ECEFF4] dark:bg-[#1A2433] hover:bg-[#DFE4EC] dark:hover:bg-[#243247] transition-colors cursor-pointer whitespace-nowrap"
              >
                {isAr ? 'English' : 'العربية'}
              </button>
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={theme === 'dark' ? 'Light mode' : 'Dark mode'}
                className="h-8 w-8 rounded-lg bg-[#ECEFF4] dark:bg-[#1A2433] hover:bg-[#DFE4EC] dark:hover:bg-[#243247] flex items-center justify-center cursor-pointer"
              >
                {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center px-5 py-12">
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#121A26] border border-[#DFE3EA] dark:border-[#222E40] p-7 sm:p-8">
            <div className="w-12 h-12 rounded-2xl bg-[#E6AD3A]/15 text-[#B68216] dark:text-[#E6AD3A] flex items-center justify-center mb-5">
              {configured ? <Lock className="w-5 h-5" /> : <ShieldCheck className="w-5 h-5" />}
            </div>

            {statusLoading ? (
              <p className="text-sm text-[#566376] dark:text-[#9AA7BA]">
                {isAr ? 'جاري التحقق من حالة نسخة المطور...' : 'Checking Developer Edition status...'}
              </p>
            ) : !configured ? (
              <>
                <h1 className="text-2xl font-bold tracking-tight">
                  {isAr ? 'إعداد كلمة مرور المطور' : 'Set Up Developer Password'}
                </h1>
                <p className="mt-2 text-sm text-[#566376] dark:text-[#9AA7BA] leading-relaxed">
                  {isAr
                    ? 'اختر كلمة مرور خاصة بك لمرة واحدة للحصول على تحكم كامل بالموقع وتجربة الشات مباشرة.'
                    : 'Choose your one-time developer password to unlock full site control and live chat testing.'}
                </p>
                <form onSubmit={handleSetup} className="mt-6 space-y-4">
                  <label className="block">
                    <span className="block text-xs font-medium text-[#566376] dark:text-[#9AA7BA] mb-1.5">
                      {isAr ? 'كلمة المرور (6 أحرف على الأقل)' : 'Password (min 6 characters)'}
                    </span>
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="new-password"
                      required
                      minLength={6}
                      maxLength={128}
                      className="w-full h-11 px-3.5 rounded-xl text-sm bg-[#F4F5F7] dark:bg-[#0B1018] border border-[#DFE3EA] dark:border-[#222E40] focus:outline-none focus:border-[#E6AD3A]"
                    />
                  </label>
                  <label className="block">
                    <span className="block text-xs font-medium text-[#566376] dark:text-[#9AA7BA] mb-1.5">
                      {isAr ? 'تأكيد كلمة المرور' : 'Confirm Password'}
                    </span>
                    <input
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      autoComplete="new-password"
                      required
                      minLength={6}
                      maxLength={128}
                      className="w-full h-11 px-3.5 rounded-xl text-sm bg-[#F4F5F7] dark:bg-[#0B1018] border border-[#DFE3EA] dark:border-[#222E40] focus:outline-none focus:border-[#E6AD3A]"
                    />
                  </label>
                  {authError && (
                    <p className="text-xs font-medium text-[#B8412F] dark:text-[#F09A8C]">{authError}</p>
                  )}
                  <button
                    type="submit"
                    disabled={authBusy}
                    className="w-full h-11 rounded-xl text-sm font-bold bg-[#E6AD3A] text-[#0B1018] hover:bg-[#D49A28] disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    {authBusy
                      ? isAr
                        ? 'جاري الحفظ...'
                        : 'Saving...'
                      : isAr
                        ? 'حفظ والدخول للوحة المطور'
                        : 'Save & Enter Developer Edition'}
                  </button>
                </form>
              </>
            ) : (
              <>
                <h1 className="text-2xl font-bold tracking-tight">
                  {isAr ? 'دخول المطور' : 'Developer Sign In'}
                </h1>
                <p className="mt-2 text-sm text-[#566376] dark:text-[#9AA7BA] leading-relaxed">
                  {envControlled
                    ? isAr
                      ? 'هذه النسخة محمية بمفتاح المطور المضبوط في إعدادات الخادم (DEV_PASSKEY).'
                      : 'Protected by the DEV_PASSKEY secret configured on the server.'
                    : isAr
                      ? 'أدخل كلمة مرور المطور للوصول إلى جميع صلاحيات الموقع وتجربة الشات.'
                      : 'Enter your developer password to access full site controls and chat testing.'}
                </p>
                <form onSubmit={handleLogin} className="mt-6 space-y-4">
                  <label className="block">
                    <span className="block text-xs font-medium text-[#566376] dark:text-[#9AA7BA] mb-1.5">
                      {isAr ? 'كلمة مرور المطور' : 'Developer Password'}
                    </span>
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="current-password"
                      required
                      className="w-full h-11 px-3.5 rounded-xl text-sm bg-[#F4F5F7] dark:bg-[#0B1018] border border-[#DFE3EA] dark:border-[#222E40] focus:outline-none focus:border-[#E6AD3A]"
                    />
                  </label>
                  {authError && (
                    <p className="text-xs font-medium text-[#B8412F] dark:text-[#F09A8C]">{authError}</p>
                  )}
                  <button
                    type="submit"
                    disabled={authBusy}
                    className="w-full h-11 rounded-xl text-sm font-bold bg-[#E6AD3A] text-[#0B1018] hover:bg-[#D49A28] disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    {authBusy
                      ? isAr
                        ? 'جاري التحقق...'
                        : 'Checking...'
                      : isAr
                        ? 'دخول'
                        : 'Sign In'}
                  </button>
                </form>
              </>
            )}
          </div>
        </main>
      </div>
    );
  }

  const tabs: { id: DevTab; labelAr: string; labelEn: string; icon: React.ReactNode }[] = [
    { id: 'controls', labelAr: 'الصلاحيات والتحكم', labelEn: 'Full Controls', icon: <Sliders className="w-4 h-4" /> },
    { id: 'sandbox', labelAr: 'تجربة الشات', labelEn: 'Test Chat', icon: <Columns2 className="w-4 h-4" /> },
    { id: 'users', labelAr: 'المستخدمون والغرف', labelEn: 'Users & Rooms', icon: <Users className="w-4 h-4" /> },
    { id: 'reports', labelAr: 'البلاغات', labelEn: 'Reports', icon: <Flag className="w-4 h-4" /> },
    { id: 'versions', labelAr: 'الإصدارات', labelEn: 'Versions', icon: <History className="w-4 h-4" /> },
  ];

  const stats = overview?.stats ?? { onlineCount: 0, activeRooms: 0, waitingCount: 0 };
  const users = overview?.users ?? [];
  const rooms = overview?.rooms ?? [];
  const bans = overview?.bans ?? [];
  const reports = overview?.reports ?? [];
  const changelog = overview?.changelog ?? [];

  const featureFlags: {
    key:
      | 'randomMatchingEnabled'
      | 'voiceNotesEnabled'
      | 'gamesEnabled'
      | 'privateRoomsEnabled'
      | 'nearMeEnabled'
      | 'privacyShieldEnabled'
      | 'friendsEnabled';
    titleAr: string;
    titleEn: string;
    descAr: string;
    descEn: string;
  }[] = [
    {
      key: 'friendsEnabled',
      titleAr: 'الأصدقاء وطلبات الشات الخاص',
      titleEn: 'Friends & Private Invites',
      descAr: 'السماح بإضافة الأصدقاء وإظهار حالتهم المباشرة وطلب شات خاص مشفّر بينهم.',
      descEn: 'Allow mutual friend requests, live online presence, and private encrypted chat invites.',
    },
    {
      key: 'randomMatchingEnabled',
      titleAr: 'الدخول العشوائي',
      titleEn: 'Random Matching',
      descAr: 'السماح للمستخدمين بالدخول في قائمة المطابقة العشوائية الفورية.',
      descEn: 'Allow users to enter instant random matching queue.',
    },
    {
      key: 'voiceNotesEnabled',
      titleAr: 'التسجيل الصوتي',
      titleEn: 'Voice Notes',
      descAr: 'السماح بإرسال واستقبال الرسائل الصوتية داخل الشات.',
      descEn: 'Allow sending ephemeral voice notes inside chat rooms.',
    },
    {
      key: 'gamesEnabled',
      titleAr: 'الألعاب المباشرة',
      titleEn: 'Live Mini-Games',
      descAr: 'تشغيل أو إيقاف نظام الألعاب داخل الغرف بالكامل.',
      descEn: 'Master switch for synchronized mini-games in chat.',
    },
    {
      key: 'privateRoomsEnabled',
      titleAr: 'الغرف الخاصة',
      titleEn: 'Private Rooms',
      descAr: 'السماح بإنشاء أو دخول الغرف عبر رمز خاص.',
      descEn: 'Allow creating and joining invite-only rooms by code.',
    },
    {
      key: 'nearMeEnabled',
      titleAr: 'البحث القريب من دولتي',
      titleEn: 'Near My Country Mode',
      descAr: 'إظهار خيار تفضيل المستخدمين من نفس الدولة أو المنطقة.',
      descEn: 'Allow prioritizing matches within the same region.',
    },
    {
      key: 'privacyShieldEnabled',
      titleAr: 'درع الخصوصية التلقائي',
      titleEn: 'Privacy Shield',
      descAr: 'إخفاء الروابط والأرقام والحسابات تلقائياً في بداية المحادثة.',
      descEn: 'Hide links, phone numbers, and handles in early messages.',
    },
  ];

  return (
    <div className="min-h-screen bg-[#F4F5F7] text-[#0F1724] dark:bg-[#0B1018] dark:text-[#F2F4F7] flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-[#DFE3EA] dark:border-[#1E2838] bg-[#F4F5F7]/92 dark:bg-[#0B1018]/92 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <NesrLogo size={32} className="shrink-0" />
            <span className="font-brand text-lg font-bold tracking-tight whitespace-nowrap">
              Nesr Chat
            </span>
            <span className="hidden sm:inline text-xs font-medium text-[#566376] dark:text-[#9AA7BA] border-s border-[#DFE3EA] dark:border-[#222E40] ps-2.5 whitespace-nowrap">
              {isAr ? 'تحكم المطور الكامل' : 'Full Developer Console'}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleStartLiveChatTest}
              className="h-9 px-3.5 rounded-lg text-xs font-bold bg-[#E6AD3A] text-[#0B1018] hover:bg-[#D49A28] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isAr ? 'جرّب الشات الآن' : 'Test Chat Now'}</span>
            </button>
            <button
              type="button"
              onClick={onPreviewPublic}
              className="h-9 px-3 rounded-lg text-xs font-semibold bg-[#ECEFF4] dark:bg-[#1A2433] hover:bg-[#DFE4EC] dark:hover:bg-[#243247] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Eye className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{isAr ? 'معاينة المستخدمين' : 'Public View'}</span>
            </button>
            <button
              type="button"
              onClick={onToggleLang}
              className="h-9 px-2.5 rounded-lg text-xs font-semibold bg-[#ECEFF4] dark:bg-[#1A2433] hover:bg-[#DFE4EC] dark:hover:bg-[#243247] cursor-pointer whitespace-nowrap"
            >
              {isAr ? 'EN' : 'ع'}
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Light mode' : 'Dark mode'}
              className="h-9 w-9 rounded-lg bg-[#ECEFF4] dark:bg-[#1A2433] hover:bg-[#DFE4EC] dark:hover:bg-[#243247] flex items-center justify-center cursor-pointer"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={handleLogout}
              title={isAr ? 'تسجيل الخروج' : 'Sign out'}
              aria-label={isAr ? 'تسجيل الخروج' : 'Sign out'}
              className="h-9 w-9 rounded-lg bg-[#ECEFF4] dark:bg-[#1A2433] text-[#566376] dark:text-[#9AA7BA] hover:text-[#B8412F] dark:hover:text-[#F09A8C] flex items-center justify-center cursor-pointer transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Navigation Tabs */}
      <div className="border-b border-[#DFE3EA] dark:border-[#1E2838] bg-white dark:bg-[#121A26]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center justify-between gap-4 overflow-x-auto">
          <nav className="flex items-center gap-1 py-2">
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    if (token && tab.id !== 'sandbox') void fetchOverview(token);
                  }}
                  className={`h-9 px-3.5 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#E6AD3A] text-[#0B1018]'
                      : 'text-[#566376] dark:text-[#9AA7BA] hover:text-[#0F1724] dark:hover:text-[#F2F4F7] hover:bg-[#ECEFF4] dark:hover:bg-[#1A2433]'
                  }`}
                >
                  {tab.icon}
                  <span>{isAr ? tab.labelAr : tab.labelEn}</span>
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => token && void fetchOverview(token)}
            disabled={overviewLoading}
            className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-[#566376] dark:text-[#9AA7BA] hover:text-[#0F1724] dark:hover:text-[#F2F4F7] cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${overviewLoading ? 'animate-spin' : ''}`} />
            <span>{isAr ? 'تحديث' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {/* Inline Toast */}
      {actionToast && (
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 pt-4">
          <div className="px-4 py-2.5 rounded-xl bg-[#E6AD3A]/15 border border-[#E6AD3A]/35 text-xs font-semibold text-[#6B4E12] dark:text-[#F3CA6B] flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0" />
            <span>{actionToast}</span>
          </div>
        </div>
      )}

      {/* Body */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-7">
        {/* Live Chat Sandbox Tab */}
        {activeTab === 'sandbox' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold">
                  {isAr ? 'تجربة الشات المباشرة (نافذتان متصلتان)' : 'Live Chat Sandbox (Two Paired Users)'}
                </h2>
                <p className="text-xs text-[#566376] dark:text-[#9AA7BA] mt-0.5">
                  {isAr
                    ? 'نافذتان حقيقيتان منفصلتان (مصر والسعودية) — جرّب الرسائل النصية، الصوتية، التنبيهات، وجميع الألعاب بنفسك.'
                    : 'Two real independent sessions (Egypt & Saudi Arabia) — test text, voice notes, notices, and all mini-games live.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setSandboxAutoMatch(true);
                    setSandboxSeed((s) => s + 1);
                  }}
                  className="h-9 px-3.5 rounded-lg text-xs font-bold bg-[#E6AD3A] text-[#0B1018] hover:bg-[#D49A28] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{isAr ? 'مطابقة فورية تلقائية' : 'Auto-match pair'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSandboxAutoMatch(false);
                    setSandboxSeed((s) => s + 1);
                  }}
                  className="h-9 px-3.5 rounded-lg text-xs font-semibold bg-[#ECEFF4] dark:bg-[#1A2433] hover:bg-[#DFE4EC] dark:hover:bg-[#243247] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{isAr ? 'عرض الصفحة الرئيسية' : 'Open landing view'}</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenSandbox}
                  className="h-9 px-3.5 rounded-lg text-xs font-semibold bg-[#ECEFF4] dark:bg-[#1A2433] hover:bg-[#DFE4EC] dark:hover:bg-[#243247] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{isAr ? 'ملء الشاشة' : 'Full screen'}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {[
                {
                  num: 1,
                  region: 'EG',
                  gender: 'male',
                  labelAr: 'مستخدم تجريبي 1 (مصري · ولد)',
                  labelEn: 'Test User 1 (Egyptian · Male)',
                },
                {
                  num: 2,
                  region: 'SA',
                  gender: 'female',
                  labelAr: 'مستخدم تجريبي 2 (سعودية · بنت)',
                  labelEn: 'Test User 2 (Saudi · Female)',
                },
              ].map((slot) => (
                <div
                  key={`${sandboxSeed}-${sandboxAutoMatch}-${slot.num}`}
                  className="rounded-2xl overflow-hidden border border-[#DFE3EA] dark:border-[#222E40] bg-white dark:bg-[#121A26] flex flex-col"
                >
                  <div className="px-4 py-2 border-b border-[#DFE3EA] dark:border-[#1E2838] flex items-center justify-between text-xs font-semibold text-[#566376] dark:text-[#9AA7BA]">
                    <span>{isAr ? slot.labelAr : slot.labelEn}</span>
                    <span className="font-mono">
                      {sandboxAutoMatch ? 'e2ee + auto-match' : 'landing'}
                    </span>
                  </div>
                  <iframe
                    src={`/?sandbox=1&slot=${slot.num}&region=${slot.region}&gender=${slot.gender}${sandboxAutoMatch ? '&automatch=1' : ''}&v=${sandboxSeed}`}
                    title={`Nesr Chat Sandbox ${slot.num}`}
                    allow="microphone"
                    className="w-full h-[640px] bg-[#0B1018] border-0"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Full Controls Tab */}
        {activeTab === 'controls' && draftConfig && (
          <div className="space-y-6">
            {/* Real Live Metrics */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-5 rounded-2xl bg-white dark:bg-[#121A26] border border-[#DFE3EA] dark:border-[#222E40]">
                <div className="text-xs text-[#566376] dark:text-[#9AA7BA]">
                  {isAr ? 'المتصلون الآن' : 'Connected now'}
                </div>
                <div className="mt-1 text-3xl font-bold tabular-nums">{stats.onlineCount}</div>
              </div>
              <div className="p-5 rounded-2xl bg-white dark:bg-[#121A26] border border-[#DFE3EA] dark:border-[#222E40]">
                <div className="text-xs text-[#566376] dark:text-[#9AA7BA]">
                  {isAr ? 'غرف نشطة' : 'Active rooms'}
                </div>
                <div className="mt-1 text-3xl font-bold tabular-nums">{stats.activeRooms}</div>
              </div>
              <div className="p-5 rounded-2xl bg-white dark:bg-[#121A26] border border-[#DFE3EA] dark:border-[#222E40]">
                <div className="text-xs text-[#566376] dark:text-[#9AA7BA]">
                  {isAr ? 'في الانتظار' : 'Waiting queue'}
                </div>
                <div className="mt-1 text-3xl font-bold tabular-nums">{stats.waitingCount}</div>
              </div>
              <div className="p-5 rounded-2xl bg-white dark:bg-[#121A26] border border-[#DFE3EA] dark:border-[#222E40]">
                <div className="text-xs text-[#566376] dark:text-[#9AA7BA]">
                  {isAr ? 'جلسات محظورة' : 'Banned sessions'}
                </div>
                <div className="mt-1 text-3xl font-bold tabular-nums">{bans.length}</div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left Column: Site Status + Master Switches + Individual Games */}
              <div className="lg:col-span-6 space-y-6">
                <section className="p-6 rounded-2xl bg-white dark:bg-[#121A26] border border-[#DFE3EA] dark:border-[#222E40]">
                  <h2 className="text-base font-bold">
                    {isAr ? 'حالة الموقع للجمهور' : 'Public Site Mode'}
                  </h2>
                  <p className="mt-1 text-xs text-[#566376] dark:text-[#9AA7BA]">
                    {isAr
                      ? 'تحكم كامل في وضع الموقع للزوار (تقدر تجرب الشات دايماً من "جرّب الشات الآن").'
                      : 'Switch the public experience live anytime (Sandbox always works for testing).'}
                  </p>
                  <div className="mt-4 grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#ECEFF4] dark:bg-[#0B1018]">
                    {[
                      { id: 'coming_soon' as PublicStatus, ar: 'قريباً', en: 'Coming Soon' },
                      { id: 'open' as PublicStatus, ar: 'مفتوح', en: 'Open' },
                      { id: 'maintenance' as PublicStatus, ar: 'صيانة', en: 'Maintenance' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleQuickStatus(opt.id)}
                        className={`py-2.5 px-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                          draftConfig.publicStatus === opt.id
                            ? opt.id === 'open'
                              ? 'bg-[#E6AD3A] text-[#0B1018] shadow-xs'
                              : 'bg-white dark:bg-[#1B2535] text-[#0F1724] dark:text-[#E6AD3A] shadow-xs'
                            : 'text-[#566376] dark:text-[#9AA7BA]'
                        }`}
                      >
                        {isAr ? opt.ar : opt.en}
                      </button>
                    ))}
                  </div>
                </section>

                <section className="p-6 rounded-2xl bg-white dark:bg-[#121A26] border border-[#DFE3EA] dark:border-[#222E40]">
                  <h2 className="text-base font-bold mb-4">
                    {isAr ? 'صلاحيات تشغيل المزايا' : 'Master Feature Switches'}
                  </h2>
                  <div className="divide-y divide-[#DFE3EA] dark:divide-[#1E2838]">
                    {featureFlags.map((flag) => {
                      const enabled = draftConfig[flag.key];
                      return (
                        <div
                          key={flag.key}
                          className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-4"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-semibold">
                              {isAr ? flag.titleAr : flag.titleEn}
                            </div>
                            <div className="text-xs text-[#566376] dark:text-[#9AA7BA] mt-0.5">
                              {isAr ? flag.descAr : flag.descEn}
                            </div>
                          </div>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={enabled}
                            onClick={() =>
                              setDraftConfig((prev) =>
                                prev ? { ...prev, [flag.key]: !prev[flag.key] } : prev,
                              )
                            }
                            className={`w-12 h-7 rounded-full p-0.5 transition-colors shrink-0 cursor-pointer ${
                              enabled ? 'bg-[#E6AD3A]' : 'bg-[#CBD3DF] dark:bg-[#2A3648]'
                            }`}
                          >
                            <span
                              className={`block w-6 h-6 rounded-full bg-white shadow-xs transition-transform ${
                                enabled
                                  ? isAr
                                    ? '-translate-x-5'
                                    : 'translate-x-5'
                                  : 'translate-x-0'
                              }`}
                            />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </section>

                <section className="p-6 rounded-2xl bg-white dark:bg-[#121A26] border border-[#DFE3EA] dark:border-[#222E40]">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <h2 className="text-base font-bold">
                      {isAr ? 'التحكم في كل لعبة على حدة' : 'Per-Game Switches'}
                    </h2>
                    <span className="text-xs font-mono text-[#566376] dark:text-[#9AA7BA] tabular-nums">
                      {draftConfig.enabledGames.length}/8
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {GAMES_META.map((g) => {
                      const active = draftConfig.enabledGames.includes(g.id);
                      return (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => handleToggleGame(g.id)}
                          className={`px-3 py-2.5 rounded-xl text-xs font-semibold border transition-colors text-start cursor-pointer flex items-center justify-between gap-2 ${
                            active
                              ? 'bg-[#E6AD3A]/15 border-[#E6AD3A] text-[#0F1724] dark:text-[#F3CA6B]'
                              : 'bg-[#F4F5F7] dark:bg-[#0B1018] border-[#DFE3EA] dark:border-[#222E40] text-[#566376] dark:text-[#9AA7BA]'
                          }`}
                        >
                          <span className="truncate">{isAr ? g.titleAr : g.titleEn}</span>
                          {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* Gemini AI Protection & E2EE Card */}
                <section className="p-6 rounded-2xl bg-white dark:bg-[#121A26] border border-[#DFE3EA] dark:border-[#222E40] space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-base font-bold flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4 text-[#B68216] dark:text-[#E6AD3A]" />
                        <span>{isAr ? 'الحماية الذكية (Gemini AI) والتشفير' : 'Gemini AI Guard & E2EE'}</span>
                      </h2>
                      <p className="text-xs text-[#566376] dark:text-[#9AA7BA] mt-0.5 leading-relaxed">
                        {isAr
                          ? 'تُفحص الرسالة قبل تشفيرها بدون تخزين النص، ثم تُشفّر محلياً بمفاتيح ECDH + AES-GCM-256.'
                          : 'Drafts are checked statelessly before encryption, then encrypted locally via ECDH + AES-GCM-256.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={draftConfig.aiProtectionEnabled}
                      onClick={() =>
                        setDraftConfig((prev) =>
                          prev ? { ...prev, aiProtectionEnabled: !prev.aiProtectionEnabled } : prev,
                        )
                      }
                      className={`w-12 h-7 rounded-full p-0.5 transition-colors shrink-0 cursor-pointer ${
                        draftConfig.aiProtectionEnabled
                          ? 'bg-[#E6AD3A]'
                          : 'bg-[#CBD3DF] dark:bg-[#2A3648]'
                      }`}
                    >
                      <span
                        className={`block w-6 h-6 rounded-full bg-white shadow-xs transition-transform ${
                          draftConfig.aiProtectionEnabled
                            ? isAr
                              ? '-translate-x-5'
                              : 'translate-x-5'
                            : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>

                  {/* Mode Toggle */}
                  <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#ECEFF4] dark:bg-[#0B1018]">
                    {[
                      { id: 'block' as AiProtectionMode, ar: 'منع تلقائي (Block)', en: 'Auto-block' },
                      { id: 'warn' as AiProtectionMode, ar: 'تحذير فقط (Warn)', en: 'Warn only' },
                    ].map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() =>
                          setDraftConfig((prev) =>
                            prev ? { ...prev, aiProtectionMode: m.id } : prev,
                          )
                        }
                        className={`py-2 px-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                          draftConfig.aiProtectionMode === m.id
                            ? 'bg-white dark:bg-[#1B2535] text-[#0F1724] dark:text-[#E6AD3A] shadow-xs'
                            : 'text-[#566376] dark:text-[#9AA7BA]'
                        }`}
                      >
                        {isAr ? m.ar : m.en}
                      </button>
                    ))}
                  </div>

                  {/* Real Metrics */}
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="p-2.5 rounded-xl bg-[#F4F5F7] dark:bg-[#0B1018] border border-[#DFE3EA] dark:border-[#1E2838]">
                      <div className="text-[11px] text-[#566376] dark:text-[#9AA7BA]">
                        {isAr ? 'حالة المفتاح' : 'API Key'}
                      </div>
                      <div
                        className={`mt-0.5 text-xs font-bold ${
                          overview?.aiStats?.configured
                            ? 'text-[#1E7E4E] dark:text-[#6EE7A6]'
                            : 'text-[#B8412F] dark:text-[#F09A8C]'
                        }`}
                      >
                        {overview?.aiStats?.configured
                          ? isAr
                            ? 'مفعّل'
                            : 'Active'
                          : isAr
                            ? 'غير مضبوط'
                            : 'Missing'}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#F4F5F7] dark:bg-[#0B1018] border border-[#DFE3EA] dark:border-[#1E2838]">
                      <div className="text-[11px] text-[#566376] dark:text-[#9AA7BA]">
                        {isAr ? 'فحوصات' : 'Checks'}
                      </div>
                      <div className="mt-0.5 text-sm font-bold tabular-nums">
                        {overview?.aiStats?.checks ?? 0}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#F4F5F7] dark:bg-[#0B1018] border border-[#DFE3EA] dark:border-[#1E2838]">
                      <div className="text-[11px] text-[#566376] dark:text-[#9AA7BA]">
                        {isAr ? 'محجوبة' : 'Blocked'}
                      </div>
                      <div className="mt-0.5 text-sm font-bold tabular-nums">
                        {overview?.aiStats?.blocked ?? 0}
                      </div>
                    </div>
                  </div>

                  {!overview?.aiStats?.configured && (
                    <p className="text-xs text-[#B8412F] dark:text-[#F09A8C] leading-relaxed">
                      {isAr
                        ? 'لتشغيل فحص الذكاء الاصطناعي الحقيقي، أضف GEMINI_API_KEY في الإعدادات (Secrets) ثم أعد التشغيل.'
                        : 'Add GEMINI_API_KEY in Settings > Secrets and restart to activate live Gemini safety checks.'}
                    </p>
                  )}

                  {overview?.aiStats && Object.keys(overview.aiStats.categories).length > 0 && (
                    <div className="flex flex-wrap gap-2 text-[11px] font-mono text-[#566376] dark:text-[#9AA7BA]">
                      {Object.entries(overview.aiStats.categories).map(([cat, count]) => (
                        <span
                          key={cat}
                          className="px-2 py-0.5 rounded bg-[#ECEFF4] dark:bg-[#1A2433]"
                        >
                          {cat}: {count}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Interactive Tester */}
                  <form onSubmit={handleAiTest} className="space-y-2 pt-2 border-t border-[#DFE3EA] dark:border-[#1E2838]">
                    <div className="text-xs font-semibold text-[#566376] dark:text-[#9AA7BA]">
                      {isAr ? 'اختبار فوري للحماية الذكية' : 'Test Gemini Safety Guard'}
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        maxLength={500}
                        value={aiTestText}
                        onChange={(e) => setAiTestText(e.target.value)}
                        placeholder={
                          isAr ? 'اكتب جملة لاختبار تقييم الذكاء الاصطناعي...' : 'Enter a sample message to analyze...'
                        }
                        className="flex-1 h-9 px-3 rounded-lg text-xs bg-[#F4F5F7] dark:bg-[#0B1018] border border-[#DFE3EA] dark:border-[#222E40] focus:outline-none focus:border-[#E6AD3A]"
                      />
                      <button
                        type="submit"
                        disabled={aiTestBusy || !aiTestText.trim()}
                        className="h-9 px-3.5 rounded-lg text-xs font-bold bg-[#E6AD3A] text-[#0B1018] hover:bg-[#D49A28] disabled:opacity-45 cursor-pointer whitespace-nowrap"
                      >
                        {aiTestBusy ? (isAr ? 'يفحص...' : 'Checking...') : isAr ? 'اختبار' : 'Test'}
                      </button>
                    </div>
                    {aiTestError && (
                      <p className="text-xs font-medium text-[#B8412F] dark:text-[#F09A8C]">
                        {aiTestError}
                      </p>
                    )}
                    {aiTestResult && (
                      <div
                        className={`p-3 rounded-xl text-xs border ${
                          aiTestResult.safe
                            ? 'bg-[#1E7E4E]/10 border-[#1E7E4E]/30 text-[#1E7E4E] dark:text-[#6EE7A6]'
                            : 'bg-[#B8412F]/10 border-[#B8412F]/30 text-[#B8412F] dark:text-[#F09A8C]'
                        }`}
                      >
                        <div className="font-bold flex items-center justify-between gap-2">
                          <span>
                            {aiTestResult.safe
                              ? isAr
                                ? 'آمنة'
                                : 'Safe'
                              : isAr
                                ? `مرفوضة · ${aiTestResult.category}`
                                : `Flagged · ${aiTestResult.category}`}
                          </span>
                          <span className="font-mono uppercase">{aiTestResult.severity}</span>
                        </div>
                        <p className="mt-1 opacity-90">
                          {isAr ? aiTestResult.reasonAr : aiTestResult.reasonEn}
                        </p>
                      </div>
                    )}
                  </form>
                </section>
              </div>

              {/* Right Column: Limits, Moderation, Brand Copy, Announcement */}
              <div className="lg:col-span-6 space-y-6">
                <section className="p-6 rounded-2xl bg-white dark:bg-[#121A26] border border-[#DFE3EA] dark:border-[#222E40] space-y-4">
                  <h2 className="text-base font-bold">
                    {isAr ? 'الحدود وقواعد الإشراف' : 'Limits & Moderation Rules'}
                  </h2>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="block">
                      <span className="block text-xs font-medium text-[#566376] dark:text-[#9AA7BA] mb-1">
                        {isAr ? 'حد التسجيل الصوتي (ثانية)' : 'Max voice note (sec)'}
                      </span>
                      <input
                        type="number"
                        min={10}
                        max={120}
                        value={draftConfig.maxVoiceSeconds}
                        onChange={(e) =>
                          setDraftConfig((prev) =>
                            prev ? { ...prev, maxVoiceSeconds: Number(e.target.value) } : prev,
                          )
                        }
                        className="w-full h-10 px-3 rounded-xl font-mono text-sm tabular-nums bg-[#F4F5F7] dark:bg-[#0B1018] border border-[#DFE3EA] dark:border-[#222E40] focus:outline-none focus:border-[#E6AD3A]"
                      />
                    </label>
                    <label className="block">
                      <span className="block text-xs font-medium text-[#566376] dark:text-[#9AA7BA] mb-1">
                        {isAr ? 'أقصى طول للرسالة (حرف)' : 'Max message length'}
                      </span>
                      <input
                        type="number"
                        min={100}
                        max={1200}
                        value={draftConfig.maxMessageLength}
                        onChange={(e) =>
                          setDraftConfig((prev) =>
                            prev ? { ...prev, maxMessageLength: Number(e.target.value) } : prev,
                          )
                        }
                        className="w-full h-10 px-3 rounded-xl font-mono text-sm tabular-nums bg-[#F4F5F7] dark:bg-[#0B1018] border border-[#DFE3EA] dark:border-[#222E40] focus:outline-none focus:border-[#E6AD3A]"
                      />
                    </label>
                    <label className="block">
                      <span className="block text-xs font-medium text-[#566376] dark:text-[#9AA7BA] mb-1">
                        {isAr ? 'رسائل درع الخصوصية' : 'Shield first N msgs'}
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={20}
                        value={draftConfig.privacyShieldMessages}
                        onChange={(e) =>
                          setDraftConfig((prev) =>
                            prev
                              ? { ...prev, privacyShieldMessages: Number(e.target.value) }
                              : prev,
                          )
                        }
                        className="w-full h-10 px-3 rounded-xl font-mono text-sm tabular-nums bg-[#F4F5F7] dark:bg-[#0B1018] border border-[#DFE3EA] dark:border-[#222E40] focus:outline-none focus:border-[#E6AD3A]"
                      />
                    </label>
                    <label className="block">
                      <span className="block text-xs font-medium text-[#566376] dark:text-[#9AA7BA] mb-1">
                        {isAr ? 'مهلة إعادة المحادثة (ثانية)' : 'Rematch window (sec)'}
                      </span>
                      <input
                        type="number"
                        min={30}
                        max={300}
                        value={draftConfig.rematchWindowSeconds}
                        onChange={(e) =>
                          setDraftConfig((prev) =>
                            prev
                              ? { ...prev, rematchWindowSeconds: Number(e.target.value) }
                              : prev,
                          )
                        }
                        className="w-full h-10 px-3 rounded-xl font-mono text-sm tabular-nums bg-[#F4F5F7] dark:bg-[#0B1018] border border-[#DFE3EA] dark:border-[#222E40] focus:outline-none focus:border-[#E6AD3A]"
                      />
                    </label>
                  </div>

                  <label className="block">
                    <span className="block text-xs font-medium text-[#566376] dark:text-[#9AA7BA] mb-1">
                      {isAr
                        ? 'كلمات محظورة (تُستبدل بـ *** تلقائياً — افصل بفاصلة)'
                        : 'Banned words (auto-masked with *** — comma separated)'}
                    </span>
                    <textarea
                      rows={2}
                      value={bannedWordsDraft}
                      onChange={(e) => setBannedWordsDraft(e.target.value)}
                      placeholder={isAr ? 'كلمة1, كلمة2' : 'word1, word2'}
                      className="w-full p-3 rounded-xl text-sm bg-[#F4F5F7] dark:bg-[#0B1018] border border-[#DFE3EA] dark:border-[#222E40] focus:outline-none focus:border-[#E6AD3A] resize-none"
                    />
                  </label>
                </section>

                <section className="p-6 rounded-2xl bg-white dark:bg-[#121A26] border border-[#DFE3EA] dark:border-[#222E40] space-y-4">
                  <h2 className="text-base font-bold">
                    {isAr ? 'الشعار والإعلان المباشر' : 'Brand Tagline & Live Banner'}
                  </h2>
                  <label className="block">
                    <span className="block text-xs font-medium text-[#566376] dark:text-[#9AA7BA] mb-1">
                      {isAr ? 'وصف الهيرو (عربي)' : 'Hero tagline (Arabic)'}
                    </span>
                    <input
                      type="text"
                      maxLength={160}
                      value={draftConfig.brandTaglineAr}
                      onChange={(e) =>
                        setDraftConfig((prev) =>
                          prev ? { ...prev, brandTaglineAr: e.target.value } : prev,
                        )
                      }
                      className="w-full h-10 px-3.5 rounded-xl text-sm bg-[#F4F5F7] dark:bg-[#0B1018] border border-[#DFE3EA] dark:border-[#222E40] focus:outline-none focus:border-[#E6AD3A]"
                    />
                  </label>
                  <label className="block">
                    <span className="block text-xs font-medium text-[#566376] dark:text-[#9AA7BA] mb-1">
                      {isAr ? 'وصف الهيرو (إنجليزي)' : 'Hero tagline (English)'}
                    </span>
                    <input
                      type="text"
                      maxLength={160}
                      dir="ltr"
                      value={draftConfig.brandTaglineEn}
                      onChange={(e) =>
                        setDraftConfig((prev) =>
                          prev ? { ...prev, brandTaglineEn: e.target.value } : prev,
                        )
                      }
                      className="w-full h-10 px-3.5 rounded-xl text-sm bg-[#F4F5F7] dark:bg-[#0B1018] border border-[#DFE3EA] dark:border-[#222E40] focus:outline-none focus:border-[#E6AD3A]"
                    />
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="block">
                      <span className="block text-xs font-medium text-[#566376] dark:text-[#9AA7BA] mb-1">
                        {isAr ? 'شريط إعلان (عربي)' : 'Announcement (Arabic)'}
                      </span>
                      <input
                        type="text"
                        maxLength={200}
                        value={draftConfig.announcementAr}
                        onChange={(e) =>
                          setDraftConfig((prev) =>
                            prev ? { ...prev, announcementAr: e.target.value } : prev,
                          )
                        }
                        placeholder={isAr ? 'اتركه فارغاً للإخفاء' : 'Leave blank to hide'}
                        className="w-full h-10 px-3 rounded-xl text-sm bg-[#F4F5F7] dark:bg-[#0B1018] border border-[#DFE3EA] dark:border-[#222E40] focus:outline-none focus:border-[#E6AD3A]"
                      />
                    </label>
                    <label className="block">
                      <span className="block text-xs font-medium text-[#566376] dark:text-[#9AA7BA] mb-1">
                        {isAr ? 'شريط إعلان (إنجليزي)' : 'Announcement (English)'}
                      </span>
                      <input
                        type="text"
                        maxLength={200}
                        dir="ltr"
                        value={draftConfig.announcementEn}
                        onChange={(e) =>
                          setDraftConfig((prev) =>
                            prev ? { ...prev, announcementEn: e.target.value } : prev,
                          )
                        }
                        placeholder="Optional banner"
                        className="w-full h-10 px-3 rounded-xl text-sm bg-[#F4F5F7] dark:bg-[#0B1018] border border-[#DFE3EA] dark:border-[#222E40] focus:outline-none focus:border-[#E6AD3A]"
                      />
                    </label>
                  </div>
                </section>

                <section className="p-6 rounded-2xl bg-white dark:bg-[#121A26] border border-[#DFE3EA] dark:border-[#222E40] space-y-3">
                  <h2 className="text-base font-bold">
                    {isAr ? 'نصوص صفحة "قريباً"' : 'Coming Soon Page Copy'}
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      maxLength={120}
                      value={draftConfig.comingSoonTitleAr}
                      onChange={(e) =>
                        setDraftConfig((prev) =>
                          prev ? { ...prev, comingSoonTitleAr: e.target.value } : prev,
                        )
                      }
                      placeholder={isAr ? 'العنوان بالعربية' : 'Arabic title'}
                      className="w-full h-10 px-3 rounded-xl text-sm bg-[#F4F5F7] dark:bg-[#0B1018] border border-[#DFE3EA] dark:border-[#222E40] focus:outline-none focus:border-[#E6AD3A]"
                    />
                    <input
                      type="text"
                      maxLength={120}
                      dir="ltr"
                      value={draftConfig.comingSoonTitleEn}
                      onChange={(e) =>
                        setDraftConfig((prev) =>
                          prev ? { ...prev, comingSoonTitleEn: e.target.value } : prev,
                        )
                      }
                      placeholder="English title"
                      className="w-full h-10 px-3 rounded-xl text-sm bg-[#F4F5F7] dark:bg-[#0B1018] border border-[#DFE3EA] dark:border-[#222E40] focus:outline-none focus:border-[#E6AD3A]"
                    />
                  </div>
                  <textarea
                    rows={2}
                    maxLength={300}
                    value={draftConfig.comingSoonBodyAr}
                    onChange={(e) =>
                      setDraftConfig((prev) =>
                        prev ? { ...prev, comingSoonBodyAr: e.target.value } : prev,
                      )
                    }
                    placeholder={isAr ? 'الوصف بالعربية' : 'Arabic description'}
                    className="w-full p-3 rounded-xl text-sm bg-[#F4F5F7] dark:bg-[#0B1018] border border-[#DFE3EA] dark:border-[#222E40] focus:outline-none focus:border-[#E6AD3A] resize-none"
                  />
                  <textarea
                    rows={2}
                    maxLength={300}
                    dir="ltr"
                    value={draftConfig.comingSoonBodyEn}
                    onChange={(e) =>
                      setDraftConfig((prev) =>
                        prev ? { ...prev, comingSoonBodyEn: e.target.value } : prev,
                      )
                    }
                    placeholder="English description"
                    className="w-full p-3 rounded-xl text-sm bg-[#F4F5F7] dark:bg-[#0B1018] border border-[#DFE3EA] dark:border-[#222E40] focus:outline-none focus:border-[#E6AD3A] resize-none"
                  />
                </section>
              </div>
            </div>

            {/* Save Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[#DFE3EA] dark:border-[#1E2838]">
              <div className="text-xs">
                {saveMessage && (
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#1E7E4E] dark:text-[#6EE7A6]">
                    <Check className="w-4 h-4" />
                    {saveMessage}
                  </span>
                )}
                {saveError && (
                  <span className="font-semibold text-[#B8412F] dark:text-[#F09A8C]">
                    {saveError}
                  </span>
                )}
                {!saveMessage && !saveError && (
                  <span className="text-[#566376] dark:text-[#9AA7BA]">
                    {isAr ? 'الإصدار الحالي:' : 'Current version:'}{' '}
                    <span className="font-mono font-semibold text-[#0F1724] dark:text-[#F2F4F7]">
                      {draftConfig.version}
                    </span>
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={handleSaveConfig}
                disabled={saving}
                className="h-11 px-7 rounded-xl text-sm font-bold bg-[#E6AD3A] text-[#0B1018] hover:bg-[#D49A28] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                {saving
                  ? isAr
                    ? 'جاري الحفظ...'
                    : 'Saving...'
                  : isAr
                    ? 'حفظ وبث كل الإعدادات'
                    : 'Save & Broadcast All'}
              </button>
            </div>
          </div>
        )}

        {/* Live Users & Rooms Control Tab */}
        {activeTab === 'users' && (
          <div className="space-y-6">
            {/* Global Live Broadcast & Emergency Controls */}
            <section className="p-6 rounded-2xl bg-white dark:bg-[#121A26] border border-[#DFE3EA] dark:border-[#222E40] space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold">
                    {isAr ? 'بث تنبيه مباشر لكل الغرف وإجراءات فورية' : 'Global Broadcast & Quick Actions'}
                  </h2>
                  <p className="text-xs text-[#566376] dark:text-[#9AA7BA] mt-0.5">
                    {isAr
                      ? 'أرسل رسالة نظام تظهر فوراً في كل محادثة نشطة، أو تحكم في الطابور والغرف.'
                      : 'Send an instant system notice to all active rooms or manage queue and rooms.'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleClearQueue}
                    className="h-9 px-3 rounded-lg text-xs font-semibold bg-[#ECEFF4] dark:bg-[#1A2433] hover:bg-[#DFE4EC] dark:hover:bg-[#243247] cursor-pointer"
                  >
                    {isAr ? 'تفريغ الانتظار' : 'Clear queue'}
                  </button>
                  <button
                    type="button"
                    onClick={handleClearBlocks}
                    className="h-9 px-3 rounded-lg text-xs font-semibold bg-[#ECEFF4] dark:bg-[#1A2433] hover:bg-[#DFE4EC] dark:hover:bg-[#243247] cursor-pointer"
                  >
                    {isAr
                      ? `مسح الحظر (${overview?.blockedPairCount ?? 0})`
                      : `Clear blocks (${overview?.blockedPairCount ?? 0})`}
                  </button>
                  {confirmCloseAll ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setConfirmCloseAll(false)}
                        className="h-9 px-3 rounded-lg text-xs font-semibold bg-[#ECEFF4] dark:bg-[#1A2433] cursor-pointer"
                      >
                        {isAr ? 'إلغاء' : 'Cancel'}
                      </button>
                      <button
                        type="button"
                        onClick={handleCloseAllRooms}
                        className="h-9 px-3 rounded-lg text-xs font-semibold bg-[#B8412F] text-white cursor-pointer"
                      >
                        {isAr ? 'تأكيد إغلاق الكل' : 'Confirm close all'}
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmCloseAll(true)}
                      className="h-9 px-3 rounded-lg text-xs font-semibold bg-[#ECEFF4] dark:bg-[#1A2433] text-[#B8412F] dark:text-[#F09A8C] hover:bg-[#E7D8D6] dark:hover:bg-[#3A2220] cursor-pointer"
                    >
                      {isAr ? 'إغلاق كل الغرف' : 'Close all rooms'}
                    </button>
                  )}
                </div>
              </div>

              <form onSubmit={handleBroadcast} className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  maxLength={240}
                  value={broadcastText}
                  onChange={(e) => setBroadcastText(e.target.value)}
                  placeholder={
                    isAr ? 'اكتب تنبيهاً يظهر داخل جميع الغرف النشطة...' : 'Broadcast a notice to every active room...'
                  }
                  className="flex-1 h-11 px-4 rounded-xl text-sm bg-[#F4F5F7] dark:bg-[#0B1018] border border-[#DFE3EA] dark:border-[#222E40] focus:outline-none focus:border-[#E6AD3A]"
                />
                <button
                  type="submit"
                  disabled={!broadcastText.trim()}
                  className="h-11 px-5 rounded-xl text-sm font-bold bg-[#E6AD3A] text-[#0B1018] hover:bg-[#D49A28] disabled:opacity-45 inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <Send className={`w-4 h-4 ${isAr ? '-scale-x-100' : ''}`} />
                  <span>{isAr ? 'بث الآن' : 'Broadcast'}</span>
                </button>
              </form>
            </section>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Active Rooms */}
              <section className="lg:col-span-6 space-y-3">
                <h2 className="text-base font-bold">
                  {isAr ? `الغرف النشطة (${rooms.length})` : `Active Rooms (${rooms.length})`}
                </h2>
                {rooms.length === 0 ? (
                  <div className="p-8 rounded-2xl bg-white dark:bg-[#121A26] border border-[#DFE3EA] dark:border-[#222E40] text-center text-sm text-[#566376] dark:text-[#9AA7BA]">
                    {isAr
                      ? 'لا توجد غرف نشطة حالياً. اضغط "جرّب الشات الآن" لتجربة محادثة حية.'
                      : 'No active rooms right now. Click "Test Chat Now" to start a live chat.'}
                  </div>
                ) : (
                  rooms.map((r) => (
                    <div
                      key={r.id}
                      className="p-4 rounded-2xl bg-white dark:bg-[#121A26] border border-[#DFE3EA] dark:border-[#222E40] space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-sm font-bold">
                            <span>
                              {r.kind === 'private'
                                ? isAr
                                  ? `غرفة خاصة ${r.code ?? ''}`
                                  : `Private ${r.code ?? ''}`
                                : isAr
                                  ? 'محادثة عشوائية'
                                  : 'Random Chat'}
                            </span>
                            {r.activeGame && (
                              <span className="text-xs font-mono text-[#B68216] dark:text-[#E6AD3A]">
                                {r.activeGame}
                              </span>
                            )}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#566376] dark:text-[#9AA7BA]">
                            {r.members.map((m) => {
                              const reg = getRegion(m.region);
                              const gLabel = m.gender ? getGenderLabel(m.gender, lang) : null;
                              return (
                                <span key={m.id}>
                                  {reg.flag} {isAr ? reg.ar : reg.en}
                                  {gLabel ? ` · ${gLabel}` : ''} ({m.shortId})
                                </span>
                              );
                            })}
                            <span>· {r.messageCount} {isAr ? 'رسالة' : 'msgs'}</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCloseRoom(r.id)}
                          title={isAr ? 'إغلاق الغرفة' : 'Close room'}
                          className="h-8 px-2.5 rounded-lg text-xs font-semibold bg-[#ECEFF4] dark:bg-[#1A2433] text-[#B8412F] dark:text-[#F09A8C] hover:bg-[#E7D8D6] dark:hover:bg-[#3A2220] inline-flex items-center gap-1 cursor-pointer shrink-0"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>{isAr ? 'إغلاق' : 'Close'}</span>
                        </button>
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          maxLength={240}
                          value={roomNotices[r.id] ?? ''}
                          onChange={(e) =>
                            setRoomNotices((prev) => ({ ...prev, [r.id]: e.target.value }))
                          }
                          placeholder={isAr ? 'إرسال تنبيه لهذه الغرفة...' : 'Send notice to this room...'}
                          className="flex-1 h-9 px-3 rounded-lg text-xs bg-[#F4F5F7] dark:bg-[#0B1018] border border-[#DFE3EA] dark:border-[#222E40] focus:outline-none focus:border-[#E6AD3A]"
                        />
                        <button
                          type="button"
                          onClick={() => handleSendRoomNotice(r.id)}
                          disabled={!(roomNotices[r.id] ?? '').trim()}
                          className="h-9 px-3 rounded-lg text-xs font-bold bg-[#E6AD3A] text-[#0B1018] disabled:opacity-40 cursor-pointer"
                        >
                          {isAr ? 'إرسال' : 'Send'}
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </section>

              {/* Connected Users & Banned Sessions */}
              <section className="lg:col-span-6 space-y-5">
                <div className="space-y-3">
                  <h2 className="text-base font-bold">
                    {isAr ? `الجلسات المتصلة (${users.length})` : `Connected Sessions (${users.length})`}
                  </h2>
                  {users.length === 0 ? (
                    <div className="p-8 rounded-2xl bg-white dark:bg-[#121A26] border border-[#DFE3EA] dark:border-[#222E40] text-center text-sm text-[#566376] dark:text-[#9AA7BA]">
                      {isAr ? 'لا توجد جلسات متصلة حالياً.' : 'No sessions connected right now.'}
                    </div>
                  ) : (
                    <div className="rounded-2xl bg-white dark:bg-[#121A26] border border-[#DFE3EA] dark:border-[#222E40] divide-y divide-[#DFE3EA] dark:divide-[#1E2838]">
                      {users.map((u) => {
                        const reg = getRegion(u.region);
                        return (
                          <div
                            key={u.id}
                            className="p-4 flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 text-sm font-semibold">
                                <span>{reg.flag}</span>
                                <span>{isAr ? reg.ar : reg.en}</span>
                                {u.gender && (
                                  <span className="text-xs font-medium text-[#B68216] dark:text-[#E6AD3A]">
                                    {getGenderLabel(u.gender, lang)}
                                  </span>
                                )}
                                <span className="font-mono text-xs text-[#566376] dark:text-[#9AA7BA]">
                                  {u.shortId}
                                </span>
                              </div>
                              <div className="text-xs text-[#566376] dark:text-[#9AA7BA] mt-0.5">
                                {u.status === 'in_room'
                                  ? isAr
                                    ? 'داخل محادثة'
                                    : 'In room'
                                  : u.status === 'waiting'
                                    ? isAr
                                      ? 'في الانتظار'
                                      : 'Waiting'
                                    : isAr
                                      ? 'متصل'
                                      : 'Online'}
                                {' · '}
                                {u.mode === 'near' ? (isAr ? 'قريب' : 'Near') : isAr ? 'عالمي' : 'Global'}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleKickUser(u.id)}
                                className="h-8 px-2.5 rounded-lg text-xs font-semibold bg-[#ECEFF4] dark:bg-[#1A2433] hover:bg-[#DFE4EC] dark:hover:bg-[#243247] inline-flex items-center gap-1 cursor-pointer"
                              >
                                <UserX className="w-3.5 h-3.5" />
                                <span>{isAr ? 'فصل' : 'Kick'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleBanUser(u.id)}
                                className="h-8 px-2.5 rounded-lg text-xs font-semibold bg-[#ECEFF4] dark:bg-[#1A2433] text-[#B8412F] dark:text-[#F09A8C] hover:bg-[#E7D8D6] dark:hover:bg-[#3A2220] inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Ban className="w-3.5 h-3.5" />
                                <span>{isAr ? 'حظر' : 'Ban'}</span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {bans.length > 0 && (
                  <div className="space-y-3">
                    <h2 className="text-base font-bold">
                      {isAr ? `قائمة الحظر (${bans.length})` : `Banned Sessions (${bans.length})`}
                    </h2>
                    <div className="rounded-2xl bg-white dark:bg-[#121A26] border border-[#DFE3EA] dark:border-[#222E40] divide-y divide-[#DFE3EA] dark:divide-[#1E2838]">
                      {bans.map((b) => (
                        <div key={b.id} className="p-4 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="font-mono text-xs font-bold">{b.shortId}</div>
                            <div className="text-xs text-[#566376] dark:text-[#9AA7BA] mt-0.5 truncate">
                              {b.reason}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleUnban(b.id)}
                            className="h-8 px-3 rounded-lg text-xs font-semibold bg-[#ECEFF4] dark:bg-[#1A2433] hover:bg-[#DFE4EC] dark:hover:bg-[#243247] cursor-pointer shrink-0"
                          >
                            {isAr ? 'رفع الحظر' : 'Unban'}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </section>
            </div>
          </div>
        )}

        {/* Reports Tab */}
        {activeTab === 'reports' && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold">{isAr ? 'البلاغات والحظر' : 'Reports & Blocks'}</h2>
                <p className="text-xs text-[#566376] dark:text-[#9AA7BA] mt-0.5 tabular-nums">
                  {isAr
                    ? `الأزواج المحظورة حالياً في الذاكرة: ${overview?.blockedPairCount ?? 0}`
                    : `Blocked pairs currently in memory: ${overview?.blockedPairCount ?? 0}`}
                </p>
              </div>

              {reports.length > 0 && (
                <div className="flex items-center gap-2">
                  {confirmClearReports ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setConfirmClearReports(false)}
                        className="h-9 px-3 rounded-lg text-xs font-semibold bg-[#ECEFF4] dark:bg-[#1A2433] cursor-pointer"
                      >
                        {isAr ? 'إلغاء' : 'Cancel'}
                      </button>
                      <button
                        type="button"
                        onClick={handleClearReports}
                        disabled={clearingReports}
                        className="h-9 px-3.5 rounded-lg text-xs font-semibold bg-[#B8412F] text-white hover:bg-[#9E3525] cursor-pointer"
                      >
                        {isAr ? 'تأكيد المسح' : 'Confirm Clear'}
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmClearReports(true)}
                      className="h-9 px-3.5 rounded-lg text-xs font-semibold bg-[#ECEFF4] dark:bg-[#1A2433] text-[#B8412F] dark:text-[#F09A8C] hover:bg-[#E7D8D6] dark:hover:bg-[#3A2220] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{isAr ? 'مسح السجل' : 'Clear reports'}</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {reports.length === 0 ? (
              <div className="p-10 rounded-2xl bg-white dark:bg-[#121A26] border border-[#DFE3EA] dark:border-[#222E40] text-center text-sm text-[#566376] dark:text-[#9AA7BA]">
                {isAr ? 'لا توجد بلاغات مسجلة حتى الآن.' : 'No reports logged yet.'}
              </div>
            ) : (
              <div className="rounded-2xl bg-white dark:bg-[#121A26] border border-[#DFE3EA] dark:border-[#222E40] divide-y divide-[#DFE3EA] dark:divide-[#1E2838]">
                {reports.map((rep) => (
                  <div
                    key={rep.id}
                    className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div>
                      <div className="text-sm font-semibold">{rep.reason}</div>
                      <div className="text-xs text-[#566376] dark:text-[#9AA7BA] font-mono mt-0.5">
                        {rep.roomId}
                      </div>
                    </div>
                    <div className="text-xs text-[#566376] dark:text-[#9AA7BA] tabular-nums">
                      {formatDate(rep.at)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Versions / Changelog Tab */}
        {activeTab === 'versions' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form
              onSubmit={handlePostChangelog}
              className="lg:col-span-5 p-6 rounded-2xl bg-white dark:bg-[#121A26] border border-[#DFE3EA] dark:border-[#222E40] space-y-4 h-fit"
            >
              <div>
                <h2 className="text-base font-bold">
                  {isAr ? 'تسجيل تحديث جديد' : 'Publish New Version Note'}
                </h2>
                <p className="mt-1 text-xs text-[#566376] dark:text-[#9AA7BA]">
                  {isAr
                    ? `الإصدار الحالي: ${overview?.config.version ?? 'v1.0'}`
                    : `Current version: ${overview?.config.version ?? 'v1.0'}`}
                </p>
              </div>
              <label className="block">
                <span className="block text-xs font-medium text-[#566376] dark:text-[#9AA7BA] mb-1">
                  {isAr ? 'رقم الإصدار' : 'Version'}
                </span>
                <input
                  type="text"
                  maxLength={24}
                  dir="ltr"
                  value={nextVersion}
                  onChange={(e) => setNextVersion(e.target.value)}
                  placeholder="v1.1"
                  className="w-full h-10 px-3.5 rounded-xl font-mono text-sm bg-[#F4F5F7] dark:bg-[#0B1018] border border-[#DFE3EA] dark:border-[#222E40] focus:outline-none focus:border-[#E6AD3A]"
                />
              </label>
              <label className="block">
                <span className="block text-xs font-medium text-[#566376] dark:text-[#9AA7BA] mb-1">
                  {isAr ? 'ملخص التحديث (عربي)' : 'Release note (Arabic)'}
                </span>
                <textarea
                  rows={2}
                  maxLength={240}
                  value={noteAr}
                  onChange={(e) => setNoteAr(e.target.value)}
                  className="w-full p-3 rounded-xl text-sm bg-[#F4F5F7] dark:bg-[#0B1018] border border-[#DFE3EA] dark:border-[#222E40] focus:outline-none focus:border-[#E6AD3A] resize-none"
                />
              </label>
              <label className="block">
                <span className="block text-xs font-medium text-[#566376] dark:text-[#9AA7BA] mb-1">
                  {isAr ? 'ملخص التحديث (إنجليزي)' : 'Release note (English)'}
                </span>
                <textarea
                  rows={2}
                  maxLength={240}
                  dir="ltr"
                  value={noteEn}
                  onChange={(e) => setNoteEn(e.target.value)}
                  className="w-full p-3 rounded-xl text-sm bg-[#F4F5F7] dark:bg-[#0B1018] border border-[#DFE3EA] dark:border-[#222E40] focus:outline-none focus:border-[#E6AD3A] resize-none"
                />
              </label>
              {logError && (
                <p className="text-xs font-medium text-[#B8412F] dark:text-[#F09A8C]">{logError}</p>
              )}
              {logSaved && (
                <p className="text-xs font-semibold text-[#1E7E4E] dark:text-[#6EE7A6]">
                  {isAr ? 'تم إضافة الإصدار وتحديث رقم النسخة.' : 'Version added and updated live.'}
                </p>
              )}
              <button
                type="submit"
                disabled={postingLog}
                className="w-full h-11 rounded-xl text-sm font-bold bg-[#E6AD3A] text-[#0B1018] hover:bg-[#D49A28] disabled:opacity-50 transition-colors cursor-pointer"
              >
                {postingLog
                  ? isAr
                    ? 'جاري النشر...'
                    : 'Publishing...'
                  : isAr
                    ? 'نشر الإصدار'
                    : 'Publish Version'}
              </button>
            </form>

            <div className="lg:col-span-7 space-y-3">
              {changelog.map((entry) => (
                <article
                  key={entry.id}
                  className="p-5 rounded-2xl bg-white dark:bg-[#121A26] border border-[#DFE3EA] dark:border-[#222E40]"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-mono text-sm font-bold text-[#B68216] dark:text-[#E6AD3A]">
                      {entry.version}
                    </span>
                    <span className="text-xs text-[#566376] dark:text-[#9AA7BA] tabular-nums">
                      {formatDate(entry.at)}
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-[#0F1724] dark:text-[#F2F4F7]">
                    {isAr ? entry.noteAr : entry.noteEn}
                  </p>
                </article>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
