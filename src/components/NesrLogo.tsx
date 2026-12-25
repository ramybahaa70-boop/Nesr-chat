import React from 'react';

interface NesrLogoProps {
  size?: number;
  className?: string;
}

/**
 * Geometric Nesr Chat emblem: sleek angular soaring eagle crest in burnished
 * antique gold over a deep midnight-obsidian squircle.
 */
export const NesrLogo: React.FC<NesrLogoProps> = ({ size = 36, className = '' }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Nesr Chat"
    >
      <rect width="100" height="100" rx="26" fill="#0E1520" />
      <rect
        x="1.5"
        y="1.5"
        width="97"
        height="97"
        rx="24.5"
        stroke="#E6AD3A"
        strokeOpacity="0.35"
        strokeWidth="2"
      />
      {/* Swept geometric eagle wings */}
      <path
        d="M14 31L46 53L50 49L54 53L86 31L79 44L62 56L50 75L38 56L21 44L14 31Z"
        fill="#E6AD3A"
      />
      {/* Secondary upper feather bevel */}
      <path
        d="M19 46L37 59L43 68L27 56L19 46ZM81 46L73 56L57 68L63 59L81 46Z"
        fill="#F5D07B"
        fillOpacity="0.82"
      />
      {/* Central diamond/beak cut */}
      <path d="M41 44L50 32L59 44L50 55L41 44Z" fill="#0E1520" />
      <path d="M45.5 43.5L50 37.5L54.5 43.5L50 49L45.5 43.5Z" fill="#E6AD3A" />
    </svg>
  );
};
