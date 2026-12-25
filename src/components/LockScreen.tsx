import { useState, type FormEvent } from 'react';
import { Download, Settings2, Volume2, VolumeX } from 'lucide-react';
import type { SkyConfig } from '../types/surprise';
import { downloadStandaloneHtml } from '../utils/exportHtml';
import { normalizeInput } from '../utils/storage';

interface LockScreenProps {
  config: SkyConfig;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onUnlock: () => void;
  onOpenCustomizer: () => void;
}

export function LockScreen({
  config,
  soundEnabled,
  onToggleSound,
  onUnlock,
  onOpenCustomizer,
}: LockScreenProps) {
  const [input, setInput] = useState('');
  const [error, setError] = useState('');
  const [shakeKey, setShakeKey] = useState(0);
  const [unlocking, setUnlocking] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (unlocking) return;

    if (!input.trim()) {
      setError('اكتب الباسورد الأول');
      setShakeKey((k) => k + 1);
      return;
    }

    if (normalizeInput(input) === normalizeInput(config.password)) {
      setError('');
      setUnlocking(true);
      window.setTimeout(() => {
        onUnlock();
      }, 320);
    } else {
      setError('الباسورد غلط، جرّب تاني');
      setShakeKey((k) => k + 1);
    }
  };

  return (
    <main className="relative z-10 min-h-screen w-full flex flex-col justify-between items-center px-6 py-8">
      {/* Quiet top sound toggle */}
      <div className="w-full max-w-md flex items-center justify-end">
        <button
          type="button"
          onClick={onToggleSound}
          aria-label={soundEnabled ? 'كتم الصوت' : 'تفعيل الصوت'}
          className="p-2 rounded-full text-white/60 hover:text-white transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#F3C860]"
        >
          {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
        </button>
      </div>

      {/* Centered Night-Sky Password Lock matching the video */}
      <div
        className={`w-full max-w-sm flex flex-col items-center text-center transition-all duration-300 ${
          unlocking ? 'opacity-0 scale-95' : 'opacity-100 scale-100 animate-fade-rise'
        }`}
      >
        <h1
          dir="ltr"
          className="text-[clamp(2rem,6vw,2.6rem)] font-bold leading-tight text-white tracking-tight mb-2"
        >
          {config.greetingTitle}
        </h1>

        <p className="text-[clamp(1.25rem,4vw,1.6rem)] font-semibold leading-snug text-white/95 mb-10 text-balance">
          {config.skySubtitle}
        </p>

        {/* Glowing golden crescent moon SVG */}
        <div
          className="mb-10 animate-moon-float"
          style={{ filter: 'drop-shadow(0 0 22px rgba(246, 206, 98, 0.55))' }}
          aria-hidden="true"
        >
          <svg width="78" height="78" viewBox="0 0 100 100" fill="none">
            <defs>
              <linearGradient id="moonGrad" x1="20" y1="10" x2="80" y2="90" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#FFF0A8" />
                <stop offset="55%" stopColor="#F5C754" />
                <stop offset="100%" stopColor="#DDA234" />
              </linearGradient>
            </defs>
            <path
              d="M62 12C43 16 30 33 30 53C30 74 47 91 68 91C76 91 84 88 90 84C82 92 70 97 57 97C31 97 10 76 10 50C10 24 31 3 57 3C60 3 62 3 64 4C63 6 62 9 62 12Z"
              fill="url(#moonGrad)"
              transform="translate(-4, 0) scale(1.03)"
            />
          </svg>
        </div>

        <form onSubmit={handleSubmit} noValidate className="w-full max-w-[270px] flex flex-col items-center">
          <div key={shakeKey} className={`w-full ${error ? 'animate-shake' : ''}`}>
            <input
              id="sky-password"
              type="text"
              inputMode="text"
              dir="ltr"
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                if (error) setError('');
              }}
              placeholder="الباسورد"
              aria-label="الباسورد"
              autoComplete="off"
              autoFocus
              className="w-full h-[50px] px-6 rounded-full bg-white text-[#1A152C] placeholder:text-[#9893A8] text-center text-base font-semibold shadow-[0_8px_28px_rgba(0,0,0,0.28)] focus:outline-none focus:ring-3 focus:ring-[#F3C860]/60 transition-shadow"
            />
          </div>

          {error && (
            <p role="alert" className="mt-3 text-xs font-medium text-[#FFD0D6]">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="mt-5 px-9 h-[48px] rounded-full bg-[#E5B85B] hover:bg-[#F0C86E] active:scale-[0.98] text-[#1D1528] text-base font-bold shadow-[0_8px_24px_rgba(229,184,91,0.3)] transition-all duration-150 cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            {config.unlockButtonLabel}
          </button>
        </form>
      </div>

      {/* Unobtrusive bottom customize & download links */}
      <footer className="w-full max-w-md flex items-center justify-center gap-5 pt-4 text-xs text-white/45">
        <button
          type="button"
          onClick={onOpenCustomizer}
          className="inline-flex items-center gap-1.5 hover:text-white/85 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Settings2 className="w-3.5 h-3.5" />
          <span>تعديل الكلام والباسورد</span>
        </button>
        <span aria-hidden="true">·</span>
        <button
          type="button"
          onClick={() => downloadStandaloneHtml(config)}
          className="inline-flex items-center gap-1.5 text-[#E5B85B]/85 hover:text-[#F5D27B] transition-colors cursor-pointer whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5" />
          <span>تحميل ملف index.html</span>
        </button>
      </footer>
    </main>
  );
}
