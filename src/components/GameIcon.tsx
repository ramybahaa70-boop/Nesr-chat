import React from 'react';
import type { GameType } from '../shared/types';

interface GameIconProps {
  type: GameType;
  size?: number;
  className?: string;
}

export const GameIcon: React.FC<GameIconProps> = ({ type, size = 28, className = '' }) => {
  switch (type) {
    case 'ttt':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <line x1="11.5" y1="5" x2="11.5" y2="27" stroke="currentColor" strokeOpacity="0.28" strokeWidth="1.6" strokeLinecap="round" />
          <line x1="20.5" y1="5" x2="20.5" y2="27" stroke="currentColor" strokeOpacity="0.28" strokeWidth="1.6" strokeLinecap="round" />
          <line x1="5" y1="11.5" x2="27" y2="11.5" stroke="currentColor" strokeOpacity="0.28" strokeWidth="1.6" strokeLinecap="round" />
          <line x1="5" y1="20.5" x2="27" y2="20.5" stroke="currentColor" strokeOpacity="0.28" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M6.5 6.5L10 10M10 6.5L6.5 10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <circle cx="24" cy="24" r="2.6" stroke="#E6AD3A" strokeWidth="2" />
          <path d="M14.3 14.3L17.7 17.7M17.7 14.3L14.3 17.7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'connect4':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <rect x="4" y="6" width="24" height="20" rx="4" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.6" />
          <circle cx="10" cy="21" r="2.4" fill="#E6AD3A" />
          <circle cx="16" cy="21" r="2.4" fill="currentColor" />
          <circle cx="22" cy="21" r="2.4" fill="#E6AD3A" />
          <circle cx="16" cy="15" r="2.4" fill="#E6AD3A" />
          <circle cx="10" cy="15" r="2.4" fill="currentColor" fillOpacity="0.22" />
          <circle cx="22" cy="15" r="2.4" fill="currentColor" fillOpacity="0.22" />
          <circle cx="10" cy="10" r="1.7" fill="currentColor" fillOpacity="0.16" />
          <circle cx="16" cy="10" r="1.7" fill="currentColor" fillOpacity="0.16" />
          <circle cx="22" cy="10" r="1.7" fill="currentColor" fillOpacity="0.16" />
        </svg>
      );
    case 'gomoku':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M6 10H26M6 16H26M6 22H26M10 6V26M16 6V26M22 6V26" stroke="currentColor" strokeOpacity="0.25" strokeWidth="1.3" strokeLinecap="round" />
          <circle cx="10" cy="10" r="3" fill="currentColor" />
          <circle cx="16" cy="16" r="3" fill="#E6AD3A" />
          <circle cx="22" cy="22" r="3" fill="currentColor" />
          <circle cx="16" cy="22" r="2.8" fill="#E6AD3A" />
        </svg>
      );
    case 'rps':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <circle cx="10" cy="11" r="4.2" fill="currentColor" />
          <rect x="17" y="7" width="8.5" height="10" rx="2.5" fill="#E6AD3A" />
          <path d="M9 24L16 19M16 24L9 19" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <circle cx="21" cy="22" r="3.4" stroke="currentColor" strokeOpacity="0.4" strokeWidth="1.8" />
        </svg>
      );
    case 'wyr':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <rect x="4" y="8" width="11" height="16" rx="3" fill="currentColor" />
          <rect x="17" y="8" width="11" height="16" rx="3" fill="#E6AD3A" />
          <circle cx="9.5" cy="16" r="2.1" fill="#F3EFE7" />
          <circle cx="22.5" cy="16" r="2.1" fill="#2B1F16" />
        </svg>
      );
    case 'hottake':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path
            d="M16 5C18.8 9.2 23 12 23 17.5C23 22 19.8 25.5 16 25.5C12.2 25.5 9 22 9 17.5C9 14.7 10.6 12.1 12.2 10.3C12.2 12.4 13.4 13.5 14.4 13.5C15.5 10.8 15.8 7.8 16 5Z"
            fill="#E6AD3A"
          />
          <path
            d="M16 15.5C17.4 17.4 18.8 18.8 18.8 21C18.8 22.8 17.6 24.1 16 24.1C14.4 24.1 13.2 22.8 13.2 21C13.2 18.8 14.6 17.4 16 15.5Z"
            fill="currentColor"
          />
        </svg>
      );
    case 'truthlie':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <rect x="5" y="7" width="22" height="4.2" rx="2.1" fill="currentColor" />
          <rect x="5" y="13.9" width="22" height="4.2" rx="2.1" fill="#E6AD3A" />
          <rect x="5" y="20.8" width="16" height="4.2" rx="2.1" fill="currentColor" fillOpacity="0.45" />
          <circle cx="25" cy="22.9" r="2.1" fill="currentColor" />
        </svg>
      );
    case 'emoji':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="10.5" fill="#E6AD3A" />
          <circle cx="12.5" cy="13.8" r="1.6" fill="#2B1F16" />
          <circle cx="19.5" cy="13.8" r="1.6" fill="#2B1F16" />
          <path d="M11.8 18.8C12.8 20.8 14.3 21.8 16 21.8C17.7 21.8 19.2 20.8 20.2 18.8" stroke="#2B1F16" strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      );
  }
};
