import { useMemo } from 'react';

interface TinyStar {
  x: number;
  y: number;
  size: number;
  duration: number;
  delay: number;
  baseOpacity: number;
}

// Deterministic pseudo-random helper so background stars never flicker across renders
function seededRandom(seed: number): number {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

export function AmbientStars() {
  const stars = useMemo<TinyStar[]>(() => {
    return Array.from({ length: 34 }, (_, i) => ({
      x: seededRandom(i + 1) * 100,
      y: seededRandom(i + 41) * 78,
      size: 1 + seededRandom(i + 83) * 1.8,
      duration: 2.6 + seededRandom(i + 127) * 3.8,
      delay: seededRandom(i + 191) * 4,
      baseOpacity: 0.16 + seededRandom(i + 251) * 0.4,
    }));
  }, []);

  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
      {stars.map((s, idx) => (
        <span
          key={idx}
          className="absolute rounded-full bg-white"
          style={{
            left: `${s.x}%`,
            top: `${s.y}%`,
            width: `${s.size}px`,
            height: `${s.size}px`,
            opacity: s.baseOpacity,
            animation: `twinkle ${s.duration}s ease-in-out ${s.delay}s infinite`,
          }}
        />
      ))}
    </div>
  );
}
