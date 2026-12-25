import type { SkyConfig } from '../types/surprise';

interface PrintableCardProps {
  config: SkyConfig;
}

const HEART_POINTS =
  '50,27 67,12 85,26 82,47 68,66 50,84 32,66 18,47 15,26 33,12';

const HEART_STARS = [
  { x: 50, y: 27 },
  { x: 67, y: 12 },
  { x: 85, y: 26 },
  { x: 82, y: 47 },
  { x: 68, y: 66 },
  { x: 50, y: 84 },
  { x: 32, y: 66 },
  { x: 18, y: 47 },
  { x: 15, y: 26 },
  { x: 33, y: 12 },
];

const STAR_PATH =
  'M0,-10 L2.7,-3.1 L10,-3.1 L4.2,1.2 L6.3,8.2 L0,3.9 L-6.3,8.2 L-4.2,1.2 L-10,-3.1 L-2.7,-3.1 Z';

export function PrintableCard({ config }: PrintableCardProps) {
  return (
    <section className="hidden print:flex min-h-screen w-full sky-gradient text-white flex-col items-center justify-between px-10 py-12 text-center">
      <div>
        <h1 dir="ltr" className="text-4xl font-bold text-white mb-2">
          {config.greetingTitle}
        </h1>
        <p className="text-xl text-white/90 font-semibold">{config.skySubtitle}</p>
      </div>

      <div className="w-60 my-6">
        <svg viewBox="0 0 100 94" className="w-full h-auto">
          <polygon
            points={HEART_POINTS}
            fill="rgba(102, 24, 52, 0.65)"
            stroke="#D9A84E"
            strokeWidth="0.9"
            strokeLinejoin="round"
          />
          {HEART_STARS.map((s, idx) => (
            <path
              key={idx}
              d={STAR_PATH}
              transform={`translate(${s.x}, ${s.y}) scale(0.48)`}
              fill="#F4CB63"
            />
          ))}
        </svg>
      </div>

      <ol className="w-full max-w-lg space-y-2.5 text-sm text-white/95 leading-relaxed mb-6">
        {config.messages.map((msg, idx) => (
          <li key={idx} className="flex items-baseline justify-center gap-2">
            <span className="font-mono text-xs text-[#F4CB63]">
              {(idx + 1).toString().padStart(2, '0')}.
            </span>
            <span>{msg}</span>
          </li>
        ))}
      </ol>

      <div className="pt-4 border-t border-white/20 w-full max-w-md space-y-2">
        <p className="text-xl font-bold text-white">{config.finalHeadline}</p>
        <p className="text-base font-semibold text-[#F5D27B]">{config.acceptedMessage}</p>
        <p dir="ltr" className="text-xs text-white/65 pt-2">
          Password: {config.password}
        </p>
      </div>
    </section>
  );
}
