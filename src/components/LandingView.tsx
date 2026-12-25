import React, { useState } from 'react';
import {
  Globe,
  MapPin,
  Moon,
  Sun,
  KeyRound,
  Plus,
  ArrowLeft,
  Lock,
  Users,
  Gamepad2,
  SkipForward,
  SlidersHorizontal,
  X,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { INTERESTS, REGIONS, getGenderLabel, getNationalityLabel, getRegion } from '../shared/prompts';
import type { Gender, Lang, MatchMode, PresenceStats, SiteConfig, Theme } from '../shared/types';
import { COPY } from '../i18n/copy';
import { NesrLogo } from './NesrLogo';

interface LandingViewProps {
  lang: Lang;
  theme: Theme;
  stats: PresenceStats;
  region: string;
  gender: Gender | null;
  interests: string[];
  matchMode: MatchMode;
  roomError: string | null;
  connected: boolean;
  siteConfig?: SiteConfig;
  onRegionChange: (v: string) => void;
  onGenderChange: (g: Gender) => void;
  onToggleInterest: (id: string) => void;
  onModeChange: (m: MatchMode) => void;
  onStartRandom: () => void;
  onCreatePrivate: () => void;
  onJoinPrivate: (code: string) => void;
  onToggleLang: () => void;
  onToggleTheme: () => void;
  onOpenDev?: () => void;
  onOpenFriends?: () => void;
  onlineFriendsCount?: number;
  incomingFriendRequestsCount?: number;
}

export const LandingView: React.FC<LandingViewProps> = ({
  lang,
  theme,
  stats,
  region,
  gender,
  interests,
  matchMode,
  roomError,
  connected,
  siteConfig,
  onRegionChange,
  onGenderChange,
  onToggleInterest,
  onModeChange,
  onStartRandom,
  onCreatePrivate,
  onJoinPrivate,
  onToggleLang,
  onToggleTheme,
  onOpenDev,
  onOpenFriends,
  onlineFriendsCount = 0,
  incomingFriendRequestsCount = 0,
}) => {
  const isAr = lang === 'ar';
  const c = COPY[lang];
  const [joinCode, setJoinCode] = useState('');
  const [validationHint, setValidationHint] = useState<string | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const [privateOpen, setPrivateOpen] = useState(false);

  const currentRegion = region ? getRegion(region) : null;
  const profileComplete = Boolean(gender) && Boolean(region);
  const requireProfileHint = isAr
    ? 'اختر نوعك (ولد أو بنت) وجنسيتك أولاً.'
    : 'Please select your gender and nationality first.';

  const nearMeEnabled = siteConfig?.nearMeEnabled ?? true;
  const privateRoomsEnabled = siteConfig?.privateRoomsEnabled ?? true;
  const randomMatchingEnabled = siteConfig?.randomMatchingEnabled ?? true;
  const friendsEnabled = siteConfig?.friendsEnabled ?? true;
  const announcement = siteConfig
    ? isAr
      ? siteConfig.announcementAr || siteConfig.announcementEn
      : siteConfig.announcementEn || siteConfig.announcementAr
    : '';

  const handleStartClick = () => {
    if (!profileComplete) {
      setValidationHint(requireProfileHint);
      return;
    }
    setValidationHint(null);
    onStartRandom();
  };

  const handleCreateClick = () => {
    if (!profileComplete) {
      setValidationHint(requireProfileHint);
      setPrivateOpen(false);
      return;
    }
    setValidationHint(null);
    setPrivateOpen(false);
    onCreatePrivate();
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!profileComplete) {
      setValidationHint(requireProfileHint);
      setPrivateOpen(false);
      return;
    }
    const clean = joinCode.trim().toUpperCase();
    if (clean.length < 4) return;
    setValidationHint(null);
    setPrivateOpen(false);
    onJoinPrivate(clean);
  };

  const friendsBadge =
    incomingFriendRequestsCount > 0 ? incomingFriendRequestsCount : onlineFriendsCount;

  return (
    <div className="min-h-[100dvh] bg-[#F6F5F2] text-[#14110E] dark:bg-[#12100E] dark:text-[#F4EFE9] flex flex-col">
      {/* Ultra-minimal single-row header matching reference rhythm */}
      <header className="w-full max-w-2xl mx-auto px-5 pt-4 pb-2 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 shrink-0">
          <NesrLogo size={32} />
          <span className="font-brand text-base font-bold tracking-tight hidden sm:inline">
            Nesr Chat
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Real live online count pill */}
          <div
            title={c.onlineNow}
            className="h-8 px-2.5 rounded-full bg-[#22C55E]/15 text-[#15803D] dark:text-[#4ADE80] text-xs font-bold inline-flex items-center gap-1.5 tabular-nums whitespace-nowrap"
          >
            <span className="w-2 h-2 rounded-full bg-[#22C55E]" />
            <span>{connected ? stats.onlineCount : '—'}</span>
          </div>

          {/* Friends icon button */}
          {friendsEnabled && onOpenFriends && (
            <button
              type="button"
              onClick={onOpenFriends}
              aria-label={isAr ? 'الأصدقاء' : 'Friends'}
              title={isAr ? 'الأصدقاء' : 'Friends'}
              className="relative h-8 w-8 rounded-full text-[#4D453B] dark:text-[#C8BFAF] hover:bg-black/5 dark:hover:bg-white/10 inline-flex items-center justify-center transition-colors cursor-pointer"
            >
              <Users className="w-4.5 h-4.5" />
              {friendsBadge > 0 && (
                <span
                  className={`absolute -top-0.5 -end-0.5 h-4 min-w-4 px-1 rounded-full text-[10px] font-bold inline-flex items-center justify-center tabular-nums ${
                    incomingFriendRequestsCount > 0
                      ? 'bg-[#E6AD3A] text-[#12100E]'
                      : 'bg-[#22C55E] text-[#0B1018]'
                  }`}
                >
                  {friendsBadge}
                </span>
              )}
            </button>
          )}

          {/* Private Room icon button */}
          {privateRoomsEnabled && (
            <button
              type="button"
              onClick={() => setPrivateOpen(true)}
              aria-label={isAr ? 'غرفة خاصة' : 'Private Room'}
              title={isAr ? 'غرفة خاصة' : 'Private Room'}
              className="h-8 w-8 rounded-full text-[#4D453B] dark:text-[#C8BFAF] hover:bg-black/5 dark:hover:bg-white/10 inline-flex items-center justify-center transition-colors cursor-pointer"
            >
              <KeyRound className="w-4.5 h-4.5" />
            </button>
          )}

          {/* Language toggle */}
          <button
            type="button"
            onClick={onToggleLang}
            aria-label={isAr ? 'Switch to English' : 'التبديل للعربية'}
            className="h-8 px-2 rounded-full text-xs font-semibold text-[#4D453B] dark:text-[#C8BFAF] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
          >
            {isAr ? 'EN' : 'ع'}
          </button>

          {/* Theme toggle */}
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Light mode' : 'Dark mode'}
            className="h-8 w-8 rounded-full text-[#4D453B] dark:text-[#C8BFAF] hover:bg-black/5 dark:hover:bg-white/10 inline-flex items-center justify-center cursor-pointer"
          >
            {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Optional developer announcement banner */}
      {announcement && (
        <div className="max-w-2xl w-full mx-auto px-5 pt-2">
          <div className="px-3.5 py-2 rounded-xl bg-[#E6AD3A]/12 border border-[#E6AD3A]/25 text-center text-xs font-medium text-[#7A5912] dark:text-[#F3CA6B]">
            {announcement}
          </div>
        </div>
      )}

      {/* Main single-screen centered focus */}
      <main className="flex-1 w-full max-w-md mx-auto px-6 py-6 sm:py-10 flex flex-col justify-center">
        {/* Crisp two-line headline */}
        <h1 className="text-[2.65rem] sm:text-5xl font-bold tracking-tight leading-[1.08]">
          <span className="block text-[#14110E] dark:text-[#F4EFE9]">
            {isAr ? 'غريبان.' : 'Two strangers.'}
          </span>
          <span className="block text-[#D49A28] dark:text-[#E6AD3A]">
            {isAr ? 'محادثة واحدة.' : 'One chat.'}
          </span>
        </h1>

        <p className="mt-3.5 text-sm sm:text-base text-[#5C5347] dark:text-[#A99F91] leading-relaxed">
          {isAr
            ? 'اختر نوعك وجنسيتك وابدأ فوراً بدون حساب — كل الرسائل مشفّرة ولا يتم حفظها.'
            : 'Pick your gender and nationality, then start instantly. No account, encrypted end-to-end, nothing stored.'}
        </p>

        {/* Minimal inline selection controls */}
        <div className="mt-6 space-y-3.5">
          {/* Mandatory: Gender */}
          <div>
            <div className="flex items-center justify-between text-[11px] font-medium text-[#6B6155] dark:text-[#9D9384] mb-1.5">
              <span>{isAr ? 'نوعك' : 'Your gender'}</span>
              <span className="text-[#C88F1F] dark:text-[#E6AD3A]">
                {isAr ? 'إجباري' : 'Required'}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'male' as Gender, ar: 'ولد', en: 'Male' },
                { id: 'female' as Gender, ar: 'بنت', en: 'Female' },
              ].map((opt) => {
                const active = gender === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      onGenderChange(opt.id);
                      if (region) setValidationHint(null);
                    }}
                    className={`h-11 rounded-xl text-sm font-bold border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#E6AD3A] border-[#D49A28] text-[#12100E]'
                        : 'bg-white dark:bg-[#1C1814] border-[#E0DBD3] dark:border-[#2C2620] text-[#14110E] dark:text-[#F4EFE9] hover:border-[#E6AD3A]'
                    }`}
                  >
                    {isAr ? opt.ar : opt.en}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Mandatory: Nationality */}
          <div>
            <div className="flex items-center justify-between text-[11px] font-medium text-[#6B6155] dark:text-[#9D9384] mb-1.5">
              <span>{isAr ? 'جنسيتك / دولتك' : 'Your nationality'}</span>
              <span className="text-[#C88F1F] dark:text-[#E6AD3A]">
                {isAr ? 'إجباري' : 'Required'}
              </span>
            </div>
            <select
              value={region}
              onChange={(e) => {
                onRegionChange(e.target.value);
                if (gender && e.target.value) setValidationHint(null);
              }}
              aria-label={isAr ? 'اختر جنسيتك' : 'Select your nationality'}
              className="w-full h-11 px-3.5 rounded-xl text-sm font-medium bg-white dark:bg-[#1C1814] border border-[#E0DBD3] dark:border-[#2C2620] focus:outline-none focus:border-[#E6AD3A] text-[#14110E] dark:text-[#F4EFE9]"
            >
              <option value="">
                {isAr ? '— اختر جنسيتك —' : '— Select your nationality —'}
              </option>
              {REGIONS.map((r) => (
                <option key={r.code} value={r.code}>
                  {r.flag}{' '}
                  {isAr
                    ? `${gender === 'female' ? r.natFemaleAr : r.natMaleAr} (${r.ar})`
                    : `${r.natEn} (${r.en})`}
                </option>
              ))}
            </select>
            {currentRegion && gender && (
              <p className="mt-1.5 text-[11px] text-[#6B6155] dark:text-[#9D9384]">
                {isAr ? 'سيظهر للطرف الآخر:' : 'Visible to match:'}{' '}
                <span className="font-semibold text-[#14110E] dark:text-[#E6AD3A]">
                  {currentRegion.flag} {getNationalityLabel(currentRegion.code, gender, lang)} ·{' '}
                  {getGenderLabel(gender, lang)}
                </span>
              </p>
            )}
          </div>

          {/* Collapsible Optional Filters (Mode + Interests) to keep main screen razor-clean */}
          <div>
            <button
              type="button"
              onClick={() => setMoreOpen((o) => !o)}
              className="w-full py-1.5 flex items-center justify-between text-xs font-medium text-[#6B6155] dark:text-[#9D9384] hover:text-[#14110E] dark:hover:text-[#F4EFE9] cursor-pointer"
            >
              <span className="inline-flex items-center gap-1.5">
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>
                  {isAr ? 'خيارات إضافية (اهتمامات / قريب مني)' : 'More options (interests / nearby)'}
                </span>
              </span>
              {moreOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>

            {moreOpen && (
              <div className="mt-2 pt-3 border-t border-[#E0DBD3] dark:border-[#2C2620] space-y-3">
                {nearMeEnabled && (
                  <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#EAE6DF] dark:bg-[#1C1814]">
                    <button
                      type="button"
                      onClick={() => onModeChange('global')}
                      className={`py-2 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                        matchMode === 'global'
                          ? 'bg-white dark:bg-[#2A241E] text-[#14110E] dark:text-[#F4EFE9] shadow-xs'
                          : 'text-[#6B6155] dark:text-[#9D9384]'
                      }`}
                    >
                      <Globe className="w-3.5 h-3.5" />
                      <span>{c.modeGlobal}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onModeChange('near')}
                      className={`py-2 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                        matchMode === 'near'
                          ? 'bg-white dark:bg-[#2A241E] text-[#14110E] dark:text-[#F4EFE9] shadow-xs'
                          : 'text-[#6B6155] dark:text-[#9D9384]'
                      }`}
                    >
                      <MapPin className="w-3.5 h-3.5" />
                      <span>{c.modeNear}</span>
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap gap-1.5">
                  {INTERESTS.map((item) => {
                    const active = interests.includes(item.id);
                    const maxed = !active && interests.length >= 3;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={maxed}
                        onClick={() => onToggleInterest(item.id)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap ${
                          active
                            ? 'bg-[#E6AD3A] text-[#12100E] font-semibold'
                            : 'bg-[#EAE6DF] dark:bg-[#1C1814] text-[#5C5347] dark:text-[#B8AEA0]'
                        }`}
                      >
                        #{isAr ? item.ar : item.en}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Inline validation or room error */}
        {(validationHint || roomError) && (
          <p className="mt-3 text-xs font-semibold text-[#B8412F] dark:text-[#F09A8C]">
            {validationHint || roomError}
          </p>
        )}

        {/* Primary Big Golden Button */}
        <div className="mt-5">
          <button
            type="button"
            onClick={handleStartClick}
            disabled={!connected || !randomMatchingEnabled}
            className={`w-full sm:w-auto sm:min-w-[240px] h-14 px-8 rounded-2xl text-base font-bold bg-[#E6AD3A] text-[#12100E] hover:bg-[#F0BA4B] transition-colors inline-flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-45 ${
              !profileComplete ? 'opacity-75' : ''
            }`}
          >
            <span>
              {randomMatchingEnabled
                ? isAr
                  ? 'ابدأ الدردشة'
                  : 'Start chatting'
                : isAr
                  ? 'الدخول العشوائي متوقف'
                  : 'Matching paused'}
            </span>
            <ArrowLeft className={`w-4.5 h-4.5 ${isAr ? '' : 'rotate-180'}`} />
          </button>
        </div>

        {/* Quiet 18+ & private room shortcut */}
        <div className="mt-3.5 text-xs text-[#6B6155] dark:text-[#9D9384] leading-relaxed">
          {isAr
            ? '+18 فقط · محادثات مشفّرة بالكامل ولا يتم حفظ أي رسائل.'
            : '18+ only · End-to-end encrypted and nothing is ever stored.'}{' '}
          {privateRoomsEnabled && (
            <button
              type="button"
              onClick={() => setPrivateOpen(true)}
              className="underline underline-offset-2 font-semibold text-[#14110E] dark:text-[#E6AD3A] hover:opacity-80 cursor-pointer"
            >
              {isAr ? 'غرفة خاصة برمز' : 'Private room code'}
            </button>
          )}
        </div>

        {/* 3 crisp bullet rows matching reference layout */}
        <ul className="mt-7 space-y-2.5 text-xs sm:text-sm text-[#5C5347] dark:text-[#B8AEA0]">
          <li className="flex items-center gap-2.5">
            <Lock className="w-4 h-4 shrink-0 text-[#C88F1F] dark:text-[#E6AD3A]" />
            <span>
              {isAr
                ? 'مشفّرة بين الطرفين وحماية ذكية بدون تسجيل'
                : 'End-to-end encrypted, AI protected, no sign-up'}
            </span>
          </li>
          <li className="flex items-center gap-2.5">
            <Gamepad2 className="w-4 h-4 shrink-0 text-[#C88F1F] dark:text-[#E6AD3A]" />
            <span>
              {isAr
                ? 'تسجيل صوتي و8 ألعاب مباشرة داخل الشات'
                : 'Voice notes and 8 live games to play together'}
            </span>
          </li>
          <li className="flex items-center gap-2.5">
            <SkipForward className="w-4 h-4 shrink-0 text-[#C88F1F] dark:text-[#E6AD3A]" />
            <span>
              {isAr
                ? 'تخطّي فوري أو إضافة أصدقاء في أي لحظة'
                : 'Skip anytime or add friends to chat later'}
            </span>
          </li>
        </ul>
      </main>

      {/* Discreet minimal footer */}
      <footer className="w-full max-w-2xl mx-auto px-5 pb-4 pt-2 flex items-center justify-between text-[11px] text-[#7D7265] dark:text-[#7F7668]">
        <span>Nesr Chat</span>
        {onOpenDev && (
          <button
            type="button"
            onClick={onOpenDev}
            className="inline-flex items-center gap-1 hover:text-[#14110E] dark:hover:text-[#E6AD3A] transition-colors cursor-pointer"
          >
            <Lock className="w-3 h-3" />
            <span>{isAr ? 'نسخة المطور' : 'Developer'}</span>
          </button>
        )}
      </footer>

      {/* Private Room Modal (Create / Join by Code) */}
      {privateOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-5"
          onClick={() => setPrivateOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label={isAr ? 'غرفة خاصة' : 'Private Room'}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-white dark:bg-[#1C1814] border border-[#E0DBD3] dark:border-[#2C2620] p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-bold">{isAr ? 'غرفة خاصة' : 'Private Room'}</h2>
              <button
                type="button"
                onClick={() => setPrivateOpen(false)}
                aria-label={isAr ? 'إغلاق' : 'Close'}
                className="h-8 w-8 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#6B6155] dark:text-[#9D9384] leading-relaxed">
              {isAr
                ? 'أنشئ غرفة مشفّرة برمز وشاركه مع صديقك، أو أدخل الرمز للانضمام فوراً.'
                : 'Create an encrypted room with a code to share, or enter a code to join.'}
            </p>
            <button
              type="button"
              onClick={handleCreateClick}
              disabled={!connected || !profileComplete}
              className="w-full h-11 rounded-xl text-sm font-bold bg-[#E6AD3A] text-[#12100E] hover:bg-[#F0BA4B] disabled:opacity-45 inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{c.createRoom}</span>
            </button>
            <div className="flex items-center gap-3 text-[11px] text-[#7D7265] dark:text-[#7F7668]">
              <span className="flex-1 h-px bg-[#E0DBD3] dark:bg-[#2C2620]" />
              <span>{isAr ? 'أو' : 'or'}</span>
              <span className="flex-1 h-px bg-[#E0DBD3] dark:bg-[#2C2620]" />
            </div>
            <form onSubmit={handleJoinSubmit} className="flex gap-2">
              <input
                type="text"
                maxLength={8}
                dir="ltr"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                placeholder={c.joinCodePlaceholder}
                className="flex-1 h-11 px-3.5 rounded-xl font-mono text-sm tracking-widest uppercase bg-[#F6F5F2] dark:bg-[#12100E] border border-[#E0DBD3] dark:border-[#2C2620] focus:outline-none focus:border-[#E6AD3A]"
              />
              <button
                type="submit"
                disabled={!connected || !profileComplete || joinCode.length < 4}
                className="h-11 px-4 rounded-xl text-xs font-bold bg-[#14110E] text-[#F4EFE9] dark:bg-[#F4EFE9] dark:text-[#12100E] disabled:opacity-40 cursor-pointer whitespace-nowrap"
              >
                {c.joinRoom}
              </button>
            </form>
            {!profileComplete && (
              <p className="text-[11px] text-[#B8412F] dark:text-[#F09A8C]">
                {requireProfileHint}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
