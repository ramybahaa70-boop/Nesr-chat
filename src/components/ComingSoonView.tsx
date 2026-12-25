import React from 'react';
import { Moon, Sun, Lock } from 'lucide-react';
import type { Lang, PresenceStats, SiteConfig, Theme } from '../shared/types';
import { NesrLogo } from './NesrLogo';

const HERO_EAGLE_IMG = '/src/assets/images/nesr_hero_eagle_1798194488072.jpg';

interface ComingSoonViewProps {
  lang: Lang;
  theme: Theme;
  config: SiteConfig;
  stats: PresenceStats;
  connected: boolean;
  onToggleLang: () => void;
  onToggleTheme: () => void;
  onOpenDev: () => void;
}

export const ComingSoonView: React.FC<ComingSoonViewProps> = ({
  lang,
  theme,
  config,
  stats,
  connected,
  onToggleLang,
  onToggleTheme,
  onOpenDev,
}) => {
  const isMaintenance = config.publicStatus === 'maintenance';
  const title = isMaintenance
    ? lang === 'ar'
      ? 'الموقع في وضع الصيانة مؤقتاً'
      : 'Temporarily Under Maintenance'
    : lang === 'ar'
      ? config.comingSoonTitleAr
      : config.comingSoonTitleEn;
  const body = isMaintenance
    ? lang === 'ar'
      ? 'نجري الآن تحديثات وتحسينات على Nesr Chat. سنعود للعمل خلال وقت قصير.'
      : 'We are currently updating Nesr Chat. We will be back online shortly.'
    : lang === 'ar'
      ? config.comingSoonBodyAr
      : config.comingSoonBodyEn;
  const announcement =
    lang === 'ar'
      ? config.announcementAr || config.announcementEn
      : config.announcementEn || config.announcementAr;

  return (
    <div className="min-h-screen bg-[#F4F5F7] text-[#0F1724] dark:bg-[#0B1018] dark:text-[#F2F4F7] flex flex-col">
      {/* Top Bar */}
      <header className="w-full border-b border-[#DFE3EA] dark:border-[#1E2838] bg-[#F4F5F7]/90 dark:bg-[#0B1018]/90 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <NesrLogo size={34} />
            <span className="font-brand text-lg font-bold tracking-tight text-[#0F1724] dark:text-[#F2F4F7]">
              Nesr Chat
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleLang}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#ECEFF4] dark:bg-[#1A2433] text-[#0F1724] dark:text-[#F2F4F7] hover:bg-[#DFE4EC] dark:hover:bg-[#243247] transition-colors cursor-pointer whitespace-nowrap"
            >
              {lang === 'ar' ? 'English' : 'العربية'}
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Light mode' : 'Dark mode'}
              className="h-8 w-8 rounded-lg bg-[#ECEFF4] dark:bg-[#1A2433] text-[#0F1724] dark:text-[#F2F4F7] hover:bg-[#DFE4EC] dark:hover:bg-[#243247] flex items-center justify-center transition-colors cursor-pointer"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Optional Live Announcement Strip */}
      {announcement && (
        <div className="border-b border-[#E6AD3A]/30 bg-[#E6AD3A]/12 dark:bg-[#E6AD3A]/10">
          <div className="max-w-5xl mx-auto px-5 sm:px-8 py-2.5 text-center text-xs sm:text-sm font-medium text-[#6B4E12] dark:text-[#F3CA6B]">
            {announcement}
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 flex items-center">
        <div className="max-w-5xl mx-auto w-full px-5 sm:px-8 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-6">
              <div className="font-mono text-xs font-semibold tracking-wider text-[#B68216] dark:text-[#E6AD3A] uppercase mb-3">
                {config.version}
              </div>
              <h1
                className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight leading-[1.18] text-[#0F1724] dark:text-[#F2F4F7]"
                style={{ textWrap: 'balance' }}
              >
                {title}
              </h1>
              <p className="mt-4 text-base sm:text-lg text-[#566376] dark:text-[#9AA7BA] leading-relaxed max-w-lg">
                {body}
              </p>

              <div className="mt-8 pt-6 border-t border-[#DFE3EA] dark:border-[#1E2838] grid grid-cols-2 sm:grid-cols-3 gap-5 max-w-md">
                <div>
                  <div className="text-2xl font-bold tabular-nums text-[#0F1724] dark:text-[#F2F4F7]">
                    {connected ? stats.onlineCount : '—'}
                  </div>
                  <div className="text-xs text-[#566376] dark:text-[#9AA7BA] mt-0.5">
                    {lang === 'ar' ? 'متصل الآن' : 'Online now'}
                  </div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-[#0F1724] dark:text-[#F2F4F7]">
                    {lang === 'ar' ? 'مجهول' : 'Anon'}
                  </div>
                  <div className="text-xs text-[#566376] dark:text-[#9AA7BA] mt-0.5">
                    {lang === 'ar' ? 'اسم الدولة فقط' : 'Country only'}
                  </div>
                </div>
                <div>
                  <div className="text-2xl font-bold tabular-nums text-[#0F1724] dark:text-[#F2F4F7]">
                    8
                  </div>
                  <div className="text-xs text-[#566376] dark:text-[#9AA7BA] mt-0.5">
                    {lang === 'ar' ? 'ألعاب مباشرة' : 'Live games'}
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative aspect-[4/3] w-full rounded-3xl overflow-hidden bg-[#0E1520] border border-[#DFE3EA] dark:border-[#222E40]">
                <img
                  src={HERO_EAGLE_IMG}
                  alt="Nesr Chat"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-center"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0B1018]/85 via-transparent to-transparent flex flex-col justify-end p-6 sm:p-7">
                  <div className="flex items-center gap-2.5">
                    <NesrLogo size={26} />
                    <span className="font-brand text-lg font-bold tracking-tight text-[#F2F4F7]">
                      Nesr Chat
                    </span>
                  </div>
                  <p className="mt-1 text-xs sm:text-sm text-[#C7D0DC]">
                    {lang === 'ar'
                      ? 'دردشة عشوائية، تسجيل صوتي مؤقت، وألعاب مباشرة بين دول العالم.'
                      : 'Random chat, ephemeral voice notes, and live mini-games across borders.'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Quiet Footer with Developer Edition Entry */}
      <footer className="border-t border-[#DFE3EA] dark:border-[#1E2838] py-6">
        <div className="max-w-5xl mx-auto px-5 sm:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[#566376] dark:text-[#9AA7BA]">
          <span>
            {lang === 'ar'
              ? 'Nesr Chat — قيد التجهيز لنسخة المستخدمين'
              : 'Nesr Chat — Preparing the public Users Edition'}
          </span>
          <button
            type="button"
            onClick={onOpenDev}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#566376] dark:text-[#9AA7BA] hover:text-[#0F1724] dark:hover:text-[#E6AD3A] transition-colors cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? 'نسخة المطور' : 'Developer Edition'}</span>
          </button>
        </div>
      </footer>
    </div>
  );
};
