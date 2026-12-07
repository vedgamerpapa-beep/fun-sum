import { useId } from 'react';
import { getRankTierForLevel } from '../utils/learnerJourney';

interface RankEmblemProps {
  level: number;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  locked?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<RankEmblemProps['size']>, string> = {
  xs: 'h-6 w-6',
  sm: 'h-9 w-9',
  md: 'h-12 w-12',
  lg: 'h-16 w-16',
  xl: 'h-24 w-24',
};

export function RankEmblem({
  level,
  size = 'md',
  locked = false,
  className = '',
}: RankEmblemProps) {
  const uid = useId().replace(/:/g, '');
  const tier = getRankTierForLevel(level);
  const sizeClass = SIZE_CLASSES[size];
  const opacityClass = locked ? 'opacity-65 grayscale-[35%]' : '';

  const renderTierArtwork = () => {
    switch (tier.tierNumber) {
      case 1:
        // Levels 1-5: Copper Initiate Crest
        return (
          <>
            <defs>
              <linearGradient id={`${uid}-g1`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FDBA74" />
                <stop offset="100%" stopColor="#9A3412" />
              </linearGradient>
            </defs>
            <circle cx="32" cy="32" r="26" fill="#FFF7ED" stroke={`url(#${uid}-g1)`} strokeWidth="2.5" />
            <polygon
              points="32,12 50,45 14,45"
              fill={`url(#${uid}-g1)`}
              stroke="#7C2D12"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <polygon points="32,21 41,39 23,39" fill="#FFEDD5" />
            <circle cx="32" cy="33" r="3" fill="#9A3412" />
          </>
        );

      case 2:
        // Levels 6-10: Steel Scout Shield
        return (
          <>
            <defs>
              <linearGradient id={`${uid}-g2`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#94A3B8" />
                <stop offset="100%" stopColor="#0F766E" />
              </linearGradient>
            </defs>
            <polygon
              points="32,6 54,18 54,42 32,58 10,42 10,18"
              fill="#F0FDFA"
              stroke={`url(#${uid}-g2)`}
              strokeWidth="2.8"
              strokeLinejoin="round"
            />
            <polygon
              points="32,12 48,21 48,39 32,52 16,39 16,21"
              fill={`url(#${uid}-g2)`}
            />
            <path d="M23 30 L32 22 L41 30" fill="none" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M23 38 L32 30 L41 38" fill="none" stroke="#CCFBF1" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </>
        );

      case 3:
        // Levels 11-15: Cobalt Striker Diamond
        return (
          <>
            <defs>
              <linearGradient id={`${uid}-g3`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#60A5FA" />
                <stop offset="100%" stopColor="#1D4ED8" />
              </linearGradient>
            </defs>
            <path d="M6 26 L18 22 L18 42 L6 38 Z" fill="#93C5FD" stroke="#1E40AF" strokeWidth="1.4" strokeLinejoin="round" />
            <path d="M58 26 L46 22 L46 42 L58 38 Z" fill="#93C5FD" stroke="#1E40AF" strokeWidth="1.4" strokeLinejoin="round" />
            <polygon
              points="32,6 50,32 32,58 14,32"
              fill={`url(#${uid}-g3)`}
              stroke="#1E3A8A"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <polygon points="32,15 41,32 32,49 23,32" fill="#DBEAFE" />
            <polygon points="32,23 36,32 32,41 28,32" fill="#1D4ED8" />
          </>
        );

      case 4:
        // Levels 16-20: Emerald Vanguard Seal
        return (
          <>
            <defs>
              <linearGradient id={`${uid}-g4`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#34D399" />
                <stop offset="100%" stopColor="#047857" />
              </linearGradient>
            </defs>
            <polygon
              points="22,7 42,7 57,22 57,42 42,57 22,57 7,42 7,22"
              fill="#ECFDF5"
              stroke={`url(#${uid}-g4)`}
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            <circle cx="32" cy="32" r="19" fill={`url(#${uid}-g4)`} />
            <path d="M18 42 C14 31, 18 21, 27 16" fill="none" stroke="#A7F3D0" strokeWidth="2" strokeLinecap="round" />
            <path d="M46 42 C50 31, 46 21, 37 16" fill="none" stroke="#A7F3D0" strokeWidth="2" strokeLinecap="round" />
            <polygon
              points="32,16 36,28 48,32 36,36 32,48 28,36 16,32 28,28"
              fill="#FFFFFF"
            />
          </>
        );

      case 5:
        // Levels 21-25: Amethyst Oracle Crown
        return (
          <>
            <defs>
              <linearGradient id={`${uid}-g5`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#C084FC" />
                <stop offset="100%" stopColor="#6D28D9" />
              </linearGradient>
            </defs>
            <ellipse
              cx="32"
              cy="33"
              rx="27"
              ry="11"
              transform="rotate(-22 32 33)"
              fill="none"
              stroke="#A855F7"
              strokeWidth="2"
              strokeDasharray="4 2"
            />
            <path d="M20 17 L24 9 L32 15 L40 9 L44 17 Z" fill="#E9D5FF" stroke="#6D28D9" strokeWidth="1.6" strokeLinejoin="round" />
            <polygon
              points="32,16 51,26 46,49 32,57 18,49 13,26"
              fill={`url(#${uid}-g5)`}
              stroke="#4C1D95"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <polygon points="32,22 42,33 32,48 22,33" fill="#F3E8FF" />
            <circle cx="32" cy="34" r="4" fill="#6D28D9" />
          </>
        );

      case 6:
        // Levels 26-30: Crimson Sovereign Crest
        return (
          <>
            <defs>
              <linearGradient id={`${uid}-g6`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FB7185" />
                <stop offset="100%" stopColor="#9F1239" />
              </linearGradient>
            </defs>
            <path d="M5 20 L20 26 L16 42 L7 34 Z" fill="#FDA4AF" stroke="#881337" strokeWidth="1.5" strokeLinejoin="round" />
            <path d="M59 20 L44 26 L48 42 L57 34 Z" fill="#FDA4AF" stroke="#881337" strokeWidth="1.5" strokeLinejoin="round" />
            <path
              d="M32 6 L51 16 L47 41 L32 58 L17 41 L13 16 Z"
              fill={`url(#${uid}-g6)`}
              stroke="#881337"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <path d="M21 21 L43 43 M43 21 L21 43" stroke="#FFE4E6" strokeWidth="2.4" strokeLinecap="round" />
            <polygon points="32,19 39,32 32,45 25,32" fill="#FFF1F2" stroke="#9F1239" strokeWidth="1.5" />
          </>
        );

      case 7:
        // Levels 31-35: Sapphire Titan Halo
        return (
          <>
            <defs>
              <linearGradient id={`${uid}-g7`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#38BDF8" />
                <stop offset="100%" stopColor="#0369A1" />
              </linearGradient>
            </defs>
            <circle cx="32" cy="32" r="27" fill="none" stroke="#38BDF8" strokeWidth="1.8" strokeDasharray="6 3" />
            <polygon points="32,3 35,10 29,10" fill="#0284C7" />
            <polygon points="32,61 35,54 29,54" fill="#0284C7" />
            <polygon points="3,32 10,29 10,35" fill="#0284C7" />
            <polygon points="61,32 54,29 54,35" fill="#0284C7" />
            <circle cx="32" cy="32" r="20" fill={`url(#${uid}-g7)`} stroke="#0C4A6E" strokeWidth="2" />
            <polygon points="32,15 46,39 18,39" fill="none" stroke="#E0F2FE" strokeWidth="2.2" strokeLinejoin="round" />
            <polygon points="32,49 46,25 18,25" fill="none" stroke="#E0F2FE" strokeWidth="2.2" strokeLinejoin="round" />
            <circle cx="32" cy="32" r="4.5" fill="#FFFFFF" />
          </>
        );

      case 8:
        // Levels 36-40: Obsidian Prodigy Sigil
        return (
          <>
            <defs>
              <linearGradient id={`${uid}-g8`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#334155" />
                <stop offset="100%" stopColor="#0F172A" />
              </linearGradient>
            </defs>
            <path d="M4 16 L18 22 L14 44 L5 34 Z" fill="#1E293B" stroke="#F59E0B" strokeWidth="1.5" strokeLinejoin="round" />
            <path d="M60 16 L46 22 L50 44 L59 34 Z" fill="#1E293B" stroke="#F59E0B" strokeWidth="1.5" strokeLinejoin="round" />
            <polygon
              points="32,6 50,20 44,50 32,59 20,50 14,20"
              fill={`url(#${uid}-g8)`}
              stroke="#F59E0B"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <polygon points="32,16 42,32 32,48 22,32" fill="none" stroke="#FCD34D" strokeWidth="2" />
            <polygon points="32,23 37,32 32,41 27,32" fill="#F59E0B" />
          </>
        );

      case 9:
        // Levels 41-45: Solar Mythic Star
        return (
          <>
            <defs>
              <linearGradient id={`${uid}-g9`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FDE047" />
                <stop offset="100%" stopColor="#EA580C" />
              </linearGradient>
            </defs>
            <circle cx="32" cy="32" r="27" fill="#FFFBEB" stroke="#F59E0B" strokeWidth="1.8" />
            <circle cx="32" cy="32" r="22" fill="none" stroke="#EA580C" strokeWidth="1.5" strokeDasharray="3 2" />
            <polygon
              points="32,5 37,20 51,13 44,27 59,32 44,37 51,51 37,44 32,59 27,44 13,51 20,37 5,32 20,27 13,13 27,20"
              fill={`url(#${uid}-g9)`}
              stroke="#9A3412"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <circle cx="32" cy="32" r="8" fill="#FFFBEB" stroke="#C2410C" strokeWidth="1.8" />
            <circle cx="32" cy="32" r="3.5" fill="#EA580C" />
          </>
        );

      case 10:
        // Level 45: Chrono Logician Astrolabe
        return (
          <>
            <defs>
              <linearGradient id={`${uid}-g10`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FCD34D" />
                <stop offset="100%" stopColor="#B45309" />
              </linearGradient>
            </defs>
            <circle cx="32" cy="32" r="27" fill="#FFFBEB" stroke={`url(#${uid}-g10)`} strokeWidth="2.2" />
            <ellipse cx="32" cy="32" rx="25" ry="10" transform="rotate(30 32 32)" fill="none" stroke="#D97706" strokeWidth="1.6" />
            <ellipse cx="32" cy="32" rx="25" ry="10" transform="rotate(-30 32 32)" fill="none" stroke="#D97706" strokeWidth="1.6" />
            <polygon
              points="20,16 44,16 32,32 44,48 20,48 32,32"
              fill={`url(#${uid}-g10)`}
              stroke="#78350F"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <circle cx="32" cy="32" r="4.5" fill="#FEF3C7" stroke="#92400E" strokeWidth="1.4" />
          </>
        );

      case 11:
        // Level 46: Transcendental Prism
        return (
          <>
            <defs>
              <linearGradient id={`${uid}-g11`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#22D3EE" />
                <stop offset="50%" stopColor="#6366F1" />
                <stop offset="100%" stopColor="#A855F7" />
              </linearGradient>
            </defs>
            <ellipse cx="32" cy="32" rx="27" ry="12" transform="rotate(-24 32 32)" fill="none" stroke="#38BDF8" strokeWidth="1.8" />
            <ellipse cx="32" cy="32" rx="27" ry="12" transform="rotate(24 32 32)" fill="none" stroke="#C084FC" strokeWidth="1.8" />
            <polygon
              points="32,7 51,32 32,57 13,32"
              fill={`url(#${uid}-g11)`}
              stroke="#312E81"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <polygon points="32,7 51,32 32,32" fill="#E0F2FE" fillOpacity="0.45" />
            <polygon points="32,57 13,32 32,32" fill="#1E1B4B" fillOpacity="0.35" />
            <polygon points="32,21 39,32 32,43 25,32" fill="#FFFFFF" />
          </>
        );

      case 12:
        // Level 47: Cosmic Proofkeeper Aegis
        return (
          <>
            <defs>
              <linearGradient id={`${uid}-g12`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#F472B6" />
                <stop offset="50%" stopColor="#7C3AED" />
                <stop offset="100%" stopColor="#1E1B4B" />
              </linearGradient>
            </defs>
            <path d="M4 17 L18 14 L21 40 L9 46 Z" fill="#E9D5FF" stroke="#5B21B6" strokeWidth="1.5" strokeLinejoin="round" />
            <path d="M60 17 L46 14 L43 40 L55 46 Z" fill="#E9D5FF" stroke="#5B21B6" strokeWidth="1.5" strokeLinejoin="round" />
            <polygon
              points="32,8 51,20 47,46 32,58 17,46 13,20"
              fill={`url(#${uid}-g12)`}
              stroke="#F9A8D4"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <path d="M22 22 L42 42 M42 22 L22 42" stroke="#FBCFE8" strokeWidth="2" strokeLinecap="round" />
            <polygon points="32,18 39,32 32,46 25,32" fill="#FFFFFF" fillOpacity="0.92" />
            <circle cx="32" cy="32" r="3.2" fill="#6D28D9" />
          </>
        );

      case 13:
        // Level 48: Omega Horizon Crown
        return (
          <>
            <defs>
              <linearGradient id={`${uid}-g13`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FB7185" />
                <stop offset="55%" stopColor="#E11D48" />
                <stop offset="100%" stopColor="#1E293B" />
              </linearGradient>
            </defs>
            <path d="M4 22 L17 17 L15 39 L6 35 Z" fill="#FECDD3" stroke="#9F1239" strokeWidth="1.4" strokeLinejoin="round" />
            <path d="M60 22 L47 17 L49 39 L58 35 Z" fill="#FECDD3" stroke="#9F1239" strokeWidth="1.4" strokeLinejoin="round" />
            <path d="M20 15 L25 6 L32 12 L39 6 L44 15" fill="#FDE047" stroke="#9F1239" strokeWidth="1.5" strokeLinejoin="round" />
            <polygon
              points="32,12 50,24 46,48 32,59 18,48 14,24"
              fill={`url(#${uid}-g13)`}
              stroke="#FBBF24"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <path
              d="M23 41 L26 41 A9 9 0 1 1 38 41 L41 41"
              fill="none"
              stroke="#FEF08A"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
          </>
        );

      case 14:
        // Level 49: Immortal Axiom Sanctum
        return (
          <>
            <defs>
              <linearGradient id={`${uid}-g14`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#E2E8F0" />
                <stop offset="50%" stopColor="#334155" />
                <stop offset="100%" stopColor="#0F172A" />
              </linearGradient>
              <linearGradient id={`${uid}-g14-trim`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FEF08A" />
                <stop offset="100%" stopColor="#D97706" />
              </linearGradient>
            </defs>
            <path d="M3 16 L18 19 L14 34 L21 41 L11 46 L5 31 Z" fill="#F1F5F9" stroke={`url(#${uid}-g14-trim)`} strokeWidth="1.5" strokeLinejoin="round" />
            <path d="M61 16 L46 19 L50 34 L43 41 L53 46 L59 31 Z" fill="#F1F5F9" stroke={`url(#${uid}-g14-trim)`} strokeWidth="1.5" strokeLinejoin="round" />
            <circle cx="32" cy="32" r="20" fill="none" stroke={`url(#${uid}-g14-trim)`} strokeWidth="2" />
            <polygon
              points="32,10 49,21 49,43 32,55 15,43 15,21"
              fill={`url(#${uid}-g14)`}
              stroke={`url(#${uid}-g14-trim)`}
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <polygon
              points="32,17 36,28 47,32 36,36 32,47 28,36 17,32 28,28"
              fill="#FDE047"
            />
            <circle cx="32" cy="32" r="3.5" fill="#E11D48" />
          </>
        );

      default:
        // Level 50 Personal Apex Emblem: ETERNAL DEVINE MATHEMATICIAN
        return (
          <>
            <defs>
              <linearGradient id={`${uid}-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FEF08A" />
                <stop offset="45%" stopColor="#F59E0B" />
                <stop offset="100%" stopColor="#B45309" />
              </linearGradient>
              <linearGradient id={`${uid}-core`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#1E1B4B" />
                <stop offset="100%" stopColor="#090D16" />
              </linearGradient>
            </defs>

            {/* Outer Solar 12-Ray Halo */}
            <g stroke={`url(#${uid}-gold)`} strokeWidth="2" strokeLinecap="round">
              <line x1="32" y1="2" x2="32" y2="9" />
              <line x1="32" y1="55" x2="32" y2="62" />
              <line x1="2" y1="32" x2="9" y2="32" />
              <line x1="55" y1="32" x2="62" y2="32" />
              <line x1="11" y1="11" x2="16" y2="16" />
              <line x1="48" y1="48" x2="53" y2="53" />
              <line x1="53" y1="11" x2="48" y2="16" />
              <line x1="16" y1="48" x2="11" y2="53" />
            </g>

            {/* Twin Swept Celestial Golden Wings */}
            <path
              d="M3 15 L17 19 L14 27 L20 29 L16 37 L23 41 L14 48 L6 34 Z"
              fill={`url(#${uid}-gold)`}
              stroke="#78350F"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <path
              d="M61 15 L47 19 L50 27 L44 29 L48 37 L41 41 L50 48 L58 34 Z"
              fill={`url(#${uid}-gold)`}
              stroke="#78350F"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />

            {/* Sovereign Crown Points */}
            <path
              d="M21 15 L25 6 L32 12 L39 6 L43 15 Z"
              fill={`url(#${uid}-gold)`}
              stroke="#78350F"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />

            {/* Sacred Outer Astrolabe Ring */}
            <circle cx="32" cy="33" r="21" fill="none" stroke={`url(#${uid}-gold)`} strokeWidth="2.4" />

            {/* Obsidian & Indigo Octagonal Core */}
            <polygon
              points="32,14 47,21 50,36 42,50 32,55 22,50 14,36 17,21"
              fill={`url(#${uid}-core)`}
              stroke={`url(#${uid}-gold)`}
              strokeWidth="2.2"
              strokeLinejoin="round"
            />

            {/* Inner Geometric Sacred Star & Infinity Diamond */}
            <polygon
              points="32,19 42,33 32,47 22,33"
              fill="none"
              stroke="#FDE047"
              strokeWidth="1.8"
            />
            <polygon
              points="23,27 41,27 32,44"
              fill="none"
              stroke="#F59E0B"
              strokeWidth="1.4"
            />
            <polygon
              points="32,22 36,30 44,33 36,36 32,44 28,36 20,33 28,30"
              fill="#FEF08A"
            />
            <circle cx="32" cy="33" r="2.8" fill="#B45309" />
          </>
        );
    }
  };

  return (
    <svg
      viewBox="0 0 64 64"
      className={`${sizeClass} ${opacityClass} shrink-0 ${className}`}
      role="img"
      aria-label={`${tier.tierName} emblem (${tier.rangeLabel})`}
    >
      {renderTierArtwork()}
    </svg>
  );
}

interface JourneyNavIconProps {
  isApexAchieved: boolean;
  className?: string;
}

export function JourneyNavIcon({ isApexAchieved, className = 'h-4 w-4' }: JourneyNavIconProps) {
  const uid = useId().replace(/:/g, '');

  if (isApexAchieved) {
    return (
      <svg
        viewBox="0 0 24 24"
        className={`${className} shrink-0`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`${uid}-nav-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FDE047" />
            <stop offset="55%" stopColor="#F59E0B" />
            <stop offset="100%" stopColor="#B45309" />
          </linearGradient>
        </defs>
        <circle
          cx="12"
          cy="12"
          r="10"
          fill="#0F172A"
          stroke={`url(#${uid}-nav-gold)`}
          strokeWidth="2.2"
        />
        <polygon
          points="12,4.5 14.2,9.8 19.5,12 14.2,14.2 12,19.5 9.8,14.2 4.5,12 9.8,9.8"
          fill="#FEF08A"
          stroke="#D97706"
          strokeWidth="0.8"
        />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`${className} shrink-0`}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <polygon points="15.5,8.5 13.4,13.4 8.5,15.5 10.6,10.6" />
    </svg>
  );
}
