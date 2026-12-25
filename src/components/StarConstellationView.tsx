import { useMemo, useState } from 'react';
import { Lock, RotateCcw, Settings2, Volume2, VolumeX } from 'lucide-react';
import type { SkyConfig } from '../types/surprise';

interface StarConstellationViewProps {
  config: SkyConfig;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onStarLit: (newCount: number, isComplete: boolean) => void;
  onAcceptFinal: () => void;
  onLock: () => void;
  onOpenCustomizer: () => void;
}

// 10 star coordinates arranged clockwise around a symmetric heart (0..100 SVG box)
const HEART_STARS: Array<{ x: number; y: number }> = [
  { x: 50, y: 27 }, // 0: Top center dip
  { x: 67, y: 12 }, // 1: Upper right peak
  { x: 85, y: 26 }, // 2: Upper right outer
  { x: 82, y: 47 }, // 3: Right mid curve
  { x: 68, y: 66 }, // 4: Lower right slope
  { x: 50, y: 84 }, // 5: Bottom tip
  { x: 32, y: 66 }, // 6: Lower left slope
  { x: 18, y: 47 }, // 7: Left mid curve
  { x: 15, y: 26 }, // 8: Upper left outer
  { x: 33, y: 12 }, // 9: Upper left peak
];

const STAR_PATH =
  'M0,-10 L2.7,-3.1 L10,-3.1 L4.2,1.2 L6.3,8.2 L0,3.9 L-6.3,8.2 L-4.2,1.2 L-10,-3.1 L-2.7,-3.1 Z';

export function StarConstellationView({
  config,
  soundEnabled,
  onToggleSound,
  onStarLit,
  onAcceptFinal,
  onLock,
  onOpenCustomizer,
}: StarConstellationViewProps) {
  // Maps each star index (0..9) -> message order index (0..9) assigned when tapped
  const [litOrderMap, setLitOrderMap] = useState<Record<number, number>>({});
  const [activeMessageIndex, setActiveMessageIndex] = useState<number | null>(null);
  const [accepted, setAccepted] = useState(false);

  const litCount = Object.keys(litOrderMap).length;
  const allLit = litCount === HEART_STARS.length;

  const polygonPoints = useMemo(
    () => HEART_STARS.map((s) => `${s.x},${s.y}`).join(' '),
    []
  );

  const handleStarClick = (starIdx: number) => {
    const existingOrder = litOrderMap[starIdx];
    if (existingOrder !== undefined) {
      setActiveMessageIndex(existingOrder);
      return;
    }

    const nextOrder = litCount;
    const nextMap = { ...litOrderMap, [starIdx]: nextOrder };
    const newCount = nextOrder + 1;
    setLitOrderMap(nextMap);
    setActiveMessageIndex(nextOrder);
    onStarLit(newCount, newCount === HEART_STARS.length);
  };

  const handleReplay = () => {
    setLitOrderMap({});
    setActiveMessageIndex(null);
    setAccepted(false);
  };

  const handleAccept = () => {
    setAccepted(true);
    onAcceptFinal();
  };

  const currentMessage =
    activeMessageIndex !== null
      ? config.messages[activeMessageIndex] ?? config.tapPrompt
      : config.tapPrompt;

  return (
    <main className="relative z-10 min-h-screen w-full flex flex-col justify-between items-center px-5 py-7 sm:py-10">
      {/* Quiet top bar controls */}
      <div className="w-full max-w-md flex items-center justify-between">
        <button
          type="button"
          onClick={onLock}
          aria-label="قفل الصفحة"
          className="inline-flex items-center gap-1.5 text-xs text-white/55 hover:text-white transition-colors cursor-pointer whitespace-nowrap px-2 py-1 rounded-md"
        >
          <Lock className="w-3.5 h-3.5" />
          <span>قفل</span>
        </button>

        <button
          type="button"
          onClick={onToggleSound}
          aria-label={soundEnabled ? 'كتم الصوت' : 'تفعيل الصوت'}
          className="p-2 rounded-full text-white/60 hover:text-white transition-colors cursor-pointer"
        >
          {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
        </button>
      </div>

      {/* Main Centered Heart Constellation Experience */}
      <div className="w-full max-w-md flex flex-col items-center text-center my-auto py-4">
        <h1 className="text-[clamp(1.85rem,5vw,2.35rem)] font-bold text-white leading-tight mb-2">
          {config.constellationTitle}
        </h1>

        <p className="text-sm sm:text-base text-white/80 font-semibold tabular-nums mb-6">
          {litCount} من {HEART_STARS.length}
        </p>

        {/* Interactive 10-Star Heart Constellation */}
        <div className="relative w-full max-w-[330px] sm:max-w-[370px] aspect-[100/92] select-none">
          <svg
            viewBox="0 0 100 94"
            className="w-full h-full overflow-visible"
            role="group"
            aria-label="نجوم على شكل قلب"
          >
            <defs>
              <radialGradient id="heartInnerGlow" cx="50%" cy="48%" r="55%">
                <stop offset="0%" stopColor="rgba(128, 36, 66, 0.72)" />
                <stop offset="70%" stopColor="rgba(86, 24, 48, 0.56)" />
                <stop offset="100%" stopColor="rgba(68, 22, 46, 0.44)" />
              </radialGradient>
              <filter id="goldGlow" x="-60%" y="-60%" width="220%" height="220%">
                <feGaussianBlur stdDeviation="2.1" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Completed Heart Fill + Glowing Connecting Lines */}
            {allLit && (
              <>
                <polygon
                  points={polygonPoints}
                  fill="url(#heartInnerGlow)"
                  className="animate-heart-fill"
                />
                <polygon
                  points={polygonPoints}
                  fill="none"
                  stroke="#D9A84E"
                  strokeWidth="0.65"
                  strokeLinejoin="round"
                  className="animate-draw-line"
                />
              </>
            )}

            {/* 10 Clickable Stars */}
            {HEART_STARS.map((star, idx) => {
              const isLit = litOrderMap[idx] !== undefined;
              const isActive =
                activeMessageIndex !== null && litOrderMap[idx] === activeMessageIndex;

              return (
                <g
                  key={idx}
                  transform={`translate(${star.x}, ${star.y})`}
                  onClick={() => handleStarClick(idx)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleStarClick(idx);
                    }
                  }}
                  role="button"
                  tabIndex={0}
                  aria-label={isLit ? `نجمة مضاءة رقم ${litOrderMap[idx] + 1}` : 'اضغط لإضاءة النجمة'}
                  className="cursor-pointer focus:outline-none"
                >
                  {/* Generous invisible hit area for easy touch tapping */}
                  <circle cx="0" cy="0" r="8.5" fill="transparent" />

                  <g
                    className={`transition-transform duration-200 ${
                      isLit ? 'animate-star-pop' : 'hover:scale-125'
                    }`}
                  >
                    <path
                      d={STAR_PATH}
                      transform={isActive ? 'scale(0.56)' : isLit ? 'scale(0.5)' : 'scale(0.46)'}
                      fill={isLit ? '#F4CB63' : 'rgba(255, 255, 255, 0.30)'}
                      filter={isLit ? 'url(#goldGlow)' : undefined}
                      className="transition-colors duration-300"
                    />
                  </g>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Dynamic Star Message */}
        <div className="min-h-[60px] flex items-center justify-center px-3 mt-4 mb-5">
          <p
            key={activeMessageIndex ?? 'prompt'}
            className={`text-base sm:text-lg leading-relaxed animate-message-swap text-balance ${
              activeMessageIndex === null ? 'text-white/75 font-normal' : 'text-white font-semibold'
            }`}
          >
            {currentMessage}
          </p>
        </div>

        {/* Finale Reveal once all 10 stars are lit */}
        {allLit && (
          <div className="w-full pt-4 animate-fade-rise flex flex-col items-center">
            <h2 className="text-[clamp(1.6rem,4.8vw,2.1rem)] font-bold text-white leading-snug mb-3 text-balance">
              {config.finalHeadline}
            </h2>

            {!accepted ? (
              <>
                <p className="text-sm sm:text-base text-white/85 mb-5">{config.finalQuestion}</p>
                <div className="flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={handleAccept}
                    className="px-7 h-[44px] rounded-full bg-[#E5B85B] hover:bg-[#F0C86E] active:scale-[0.97] text-[#1D1528] text-sm sm:text-base font-bold shadow-[0_6px_20px_rgba(229,184,91,0.3)] transition-all cursor-pointer whitespace-nowrap"
                  >
                    {config.yesButtonOne}
                  </button>
                  <button
                    type="button"
                    onClick={handleAccept}
                    className="px-7 h-[44px] rounded-full bg-[#E5B85B] hover:bg-[#F0C86E] active:scale-[0.97] text-[#1D1528] text-sm sm:text-base font-bold shadow-[0_6px_20px_rgba(229,184,91,0.3)] transition-all cursor-pointer whitespace-nowrap"
                  >
                    {config.yesButtonTwo}
                  </button>
                </div>
              </>
            ) : (
              <p className="text-xl sm:text-2xl font-bold text-[#F5D27B] mt-2 animate-message-swap">
                {config.acceptedMessage}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Subtle bottom actions */}
      <footer className="w-full max-w-md flex items-center justify-center gap-5 pt-4 text-xs text-white/45">
        {litCount > 0 && (
          <button
            type="button"
            onClick={handleReplay}
            className="inline-flex items-center gap-1.5 hover:text-white/90 transition-colors cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>من الأول</span>
          </button>
        )}
        <button
          type="button"
          onClick={onOpenCustomizer}
          className="inline-flex items-center gap-1.5 hover:text-white/90 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Settings2 className="w-3.5 h-3.5" />
          <span>تعديل الكلام</span>
        </button>
      </footer>
    </main>
  );
}
