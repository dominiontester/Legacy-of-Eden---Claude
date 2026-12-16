import type { RankTier } from '../types/game';

export type GameIconName =
  | 'rift'
  | 'blade'
  | 'shield'
  | 'relic'
  | 'squad'
  | 'archive'
  | 'star'
  | 'star_outline'
  | 'lock'
  | 'play'
  | 'pause'
  | 'replay'
  | 'sound_on'
  | 'sound_off'
  | 'music'
  | 'battery'
  | 'settings'
  | 'close'
  | 'chevron_right'
  | 'chevron_left'
  | 'arrow_left'
  | 'arrow_up_right'
  | 'clock'
  | 'eye'
  | 'eye_off'
  | 'skip'
  | 'layers'
  | 'map_pin'
  | 'target'
  | 'gift'
  | 'comms'
  | 'resonance'
  | 'check'
  | 'market'
  | 'dossier'
  | 'crest'
  | 'crosshair'
  | 'crate'
  | 'boss_warning'
  | 'dash'
  | 'heart'
  | 'flame'
  | 'reroll'
  | 'chronicle';

interface GameIconProps {
  name: GameIconName;
  className?: string;
}

/**
 * Hand-crafted dark-fantasy & tactical PMC SVG iconography.
 * Replaces generic stock SaaS outline icons with sharp, forged RPG silhouettes.
 */
export function GameIcon({ name, className = 'w-4 h-4' }: GameIconProps) {
  const common = {
    viewBox: '0 0 24 24',
    fill: 'none',
    xmlns: 'http://www.w3.org/2000/svg',
    className,
    'aria-hidden': true as const,
  };

  switch (name) {
    case 'rift':
      return (
        <svg {...common}>
          <path
            d="M12 2L16.5 7.5L14 12L17.5 16.5L12 22L6.5 16.5L10 12L7.5 7.5L12 2Z"
            fill="currentColor"
            fillOpacity="0.18"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinejoin="miter"
          />
          <path d="M12 6.5L13.8 12L12 17.5L10.2 12L12 6.5Z" fill="currentColor" />
        </svg>
      );
    case 'blade':
      return (
        <svg {...common}>
          <path
            d="M19.5 4.5L11 13L8.5 10.5L17 2H19.5V4.5Z"
            fill="currentColor"
            fillOpacity="0.22"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinejoin="miter"
          />
          <path d="M6.5 11.5L12.5 17.5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="square" />
          <path d="M4.5 19.5L9.5 14.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="square" />
        </svg>
      );
    case 'shield':
      return (
        <svg {...common}>
          <path
            d="M12 2.5L19.5 5.5V12.2C19.5 16.8 16.2 20 12 21.5C7.8 20 4.5 16.8 4.5 12.2V5.5L12 2.5Z"
            fill="currentColor"
            fillOpacity="0.16"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinejoin="miter"
          />
          <path d="M12 6.5V17.2M8.5 9.8L12 7.8L15.5 9.8" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );
    case 'relic':
      return (
        <svg {...common}>
          <polygon
            points="12,2.5 20,7.5 20,16.5 12,21.5 4,16.5 4,7.5"
            fill="currentColor"
            fillOpacity="0.15"
            stroke="currentColor"
            strokeWidth="1.7"
          />
          <polygon points="12,7 15.5,12 12,17 8.5,12" fill="currentColor" />
        </svg>
      );
    case 'squad':
      return (
        <svg {...common}>
          <path
            d="M12 4L15 6.8L14 10.5H10L9 6.8L12 4Z"
            fill="currentColor"
            fillOpacity="0.24"
            stroke="currentColor"
            strokeWidth="1.6"
          />
          <path
            d="M6.5 20L8.2 14H15.8L17.5 20"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinejoin="miter"
          />
          <path d="M3.5 18.5L5.2 13.5H7.2M20.5 18.5L18.8 13.5H16.8" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );
    case 'archive':
      return (
        <svg {...common}>
          <path
            d="M4.5 4.5H19.5V19.5H4.5V4.5Z"
            fill="currentColor"
            fillOpacity="0.12"
            stroke="currentColor"
            strokeWidth="1.7"
          />
          <path d="M8.5 4.5V19.5M11.5 9H16.5M11.5 13H16.5M11.5 16.5H14.5" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );
    case 'star':
      return (
        <svg {...common}>
          <polygon
            points="12,2.5 14.7,8.6 21.3,9.2 16.3,13.6 17.8,20.2 12,16.7 6.2,20.2 7.7,13.6 2.7,9.2 9.3,8.6"
            fill="currentColor"
            stroke="currentColor"
            strokeWidth="1.2"
          />
        </svg>
      );
    case 'star_outline':
      return (
        <svg {...common}>
          <polygon
            points="12,2.8 14.6,8.7 21,9.3 16.1,13.6 17.6,20 12,16.6 6.4,20 7.9,13.6 3,9.3 9.4,8.7"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinejoin="miter"
          />
        </svg>
      );
    case 'lock':
      return (
        <svg {...common}>
          <path
            d="M8 10V7.5C8 5.2 9.8 3.5 12 3.5C14.2 3.5 16 5.2 16 7.5V10"
            stroke="currentColor"
            strokeWidth="1.7"
          />
          <path
            d="M5.5 10H18.5V19.5L16.5 21H7.5L5.5 19.5V10Z"
            fill="currentColor"
            fillOpacity="0.18"
            stroke="currentColor"
            strokeWidth="1.7"
          />
          <path d="M12 13.5V17" stroke="currentColor" strokeWidth="2" />
        </svg>
      );
    case 'play':
      return (
        <svg {...common}>
          <polygon points="6.5,4 20.5,12 6.5,20" fill="currentColor" />
        </svg>
      );
    case 'pause':
      return (
        <svg {...common}>
          <rect x="5.5" y="4.5" width="4.5" height="15" fill="currentColor" />
          <rect x="14" y="4.5" width="4.5" height="15" fill="currentColor" />
        </svg>
      );
    case 'replay':
      return (
        <svg {...common}>
          <path d="M5 9.5A7.5 7.5 0 1 1 6.5 17" stroke="currentColor" strokeWidth="1.9" strokeLinecap="square" />
          <polygon points="4.5,5 4.5,10.5 10,10.5" fill="currentColor" />
        </svg>
      );
    case 'sound_on':
      return (
        <svg {...common}>
          <polygon points="4,9 9,9 14,4.5 14,19.5 9,15 4,15" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="1.7" />
          <path d="M17 8.5C18.5 10.2 18.5 13.8 17 15.5M19.5 6C22 9.2 22 14.8 19.5 18" stroke="currentColor" strokeWidth="1.7" />
        </svg>
      );
    case 'sound_off':
      return (
        <svg {...common}>
          <polygon points="4,9 9,9 14,4.5 14,19.5 9,15 4,15" fill="currentColor" fillOpacity="0.14" stroke="currentColor" strokeWidth="1.7" />
          <path d="M17 9L21.5 15M21.5 9L17 15" stroke="currentColor" strokeWidth="1.9" />
        </svg>
      );
    case 'music':
      return (
        <svg {...common}>
          <path d="M9 17.5V6L19 4V15.5" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="miter" />
          <polygon points="6.5,15.5 9.5,15.5 9.5,19.5 6.5,19.5" fill="currentColor" />
          <polygon points="16.5,13.5 19.5,13.5 19.5,17.5 16.5,17.5" fill="currentColor" />
        </svg>
      );
    case 'battery':
      return (
        <svg {...common}>
          <rect x="2.5" y="7" width="16.5" height="10" stroke="currentColor" strokeWidth="1.7" fill="currentColor" fillOpacity="0.14" />
          <rect x="19.5" y="10" width="2" height="4" fill="currentColor" />
          <polygon points="11.5,8.5 8.5,12.5 11,12.5 10,15.5 13.5,11.5 11,11.5" fill="currentColor" />
        </svg>
      );
    case 'settings':
      return (
        <svg {...common}>
          <polygon
            points="12,3 15,5 19,5 20,9 22,12 20,15 19,19 15,19 12,21 9,19 5,19 4,15 2,12 4,9 5,5 9,5"
            fill="currentColor"
            fillOpacity="0.14"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <polygon points="12,8.5 15.5,12 12,15.5 8.5,12" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      );
    case 'close':
      return (
        <svg {...common}>
          <path d="M5.5 5.5L18.5 18.5M18.5 5.5L5.5 18.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="square" />
        </svg>
      );
    case 'chevron_right':
      return (
        <svg {...common}>
          <path d="M9 5L16 12L9 19" stroke="currentColor" strokeWidth="2.1" strokeLinecap="square" />
        </svg>
      );
    case 'chevron_left':
      return (
        <svg {...common}>
          <path d="M15 5L8 12L15 19" stroke="currentColor" strokeWidth="2.1" strokeLinecap="square" />
        </svg>
      );
    case 'arrow_left':
      return (
        <svg {...common}>
          <path d="M19 12H5.5M11.5 6L5.5 12L11.5 18" stroke="currentColor" strokeWidth="2" strokeLinecap="square" />
        </svg>
      );
    case 'arrow_up_right':
      return (
        <svg {...common}>
          <path d="M6.5 17.5L17.5 6.5M9.5 6.5H17.5V14.5" stroke="currentColor" strokeWidth="2" strokeLinecap="square" />
        </svg>
      );
    case 'clock':
      return (
        <svg {...common}>
          <polygon points="12,2.5 19.5,6.8 19.5,17.2 12,21.5 4.5,17.2 4.5,6.8" stroke="currentColor" strokeWidth="1.7" />
          <path d="M12 7V12.5L15.5 14.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="square" />
        </svg>
      );
    case 'eye':
      return (
        <svg {...common}>
          <path d="M2.5 12L7 6.5H17L21.5 12L17 17.5H7L2.5 12Z" stroke="currentColor" strokeWidth="1.7" />
          <polygon points="12,9 15,12 12,15 9,12" fill="currentColor" />
        </svg>
      );
    case 'eye_off':
      return (
        <svg {...common}>
          <path d="M3 12L7.5 7H16.5L21 12L16.5 17H7.5L3 12Z" stroke="currentColor" strokeWidth="1.5" strokeOpacity="0.6" />
          <path d="M4 4L20 20" stroke="currentColor" strokeWidth="2" />
        </svg>
      );
    case 'skip':
      return (
        <svg {...common}>
          <polygon points="4,6 12,12 4,18" fill="currentColor" />
          <polygon points="12.5,6 20.5,12 12.5,18" fill="currentColor" />
        </svg>
      );
    case 'layers':
      return (
        <svg {...common}>
          <polygon points="12,3 21,8 12,13 3,8" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="1.6" />
          <path d="M3 12.5L12 17.5L21 12.5M3 16.5L12 21.5L21 16.5" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      );
    case 'map_pin':
      return (
        <svg {...common}>
          <polygon points="12,2.5 19,9.5 12,21.5 5,9.5" fill="currentColor" fillOpacity="0.18" stroke="currentColor" strokeWidth="1.7" />
          <polygon points="12,7.5 14.2,9.7 12,11.9 9.8,9.7" fill="currentColor" />
        </svg>
      );
    case 'target':
      return (
        <svg {...common}>
          <polygon points="12,3 21,12 12,21 3,12" stroke="currentColor" strokeWidth="1.6" />
          <path d="M12 1V5.5M12 18.5V23M1 12H5.5M18.5 12H23" stroke="currentColor" strokeWidth="1.7" />
          <polygon points="12,9.5 14.5,12 12,14.5 9.5,12" fill="currentColor" />
        </svg>
      );
    case 'gift':
      return (
        <svg {...common}>
          <rect x="4" y="9" width="16" height="11.5" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth="1.7" />
          <path d="M12 9V20.5M4 13.5H20" stroke="currentColor" strokeWidth="1.6" />
          <path d="M12 9L8 4.5L6.5 6.5L12 9L16 4.5L17.5 6.5L12 9Z" fill="currentColor" />
        </svg>
      );
    case 'comms':
      return (
        <svg {...common}>
          <path
            d="M4 5H20V16H11L6 20V16H4V5Z"
            fill="currentColor"
            fillOpacity="0.16"
            stroke="currentColor"
            strokeWidth="1.7"
          />
          <path d="M8 9.5H16M8 12.5H13" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      );
    case 'resonance':
      return (
        <svg {...common}>
          <polygon
            points="12,2 14.4,9.6 22,12 14.4,14.4 12,22 9.6,14.4 2,12 9.6,9.6"
            fill="currentColor"
            fillOpacity="0.25"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <polygon points="12,8.5 13.5,12 12,15.5 10.5,12" fill="currentColor" />
        </svg>
      );
    case 'check':
      return (
        <svg {...common}>
          <path d="M4.5 12.5L9.5 17.5L19.5 6.5" stroke="currentColor" strokeWidth="2.3" strokeLinecap="square" />
        </svg>
      );
    case 'market':
      return (
        <svg {...common}>
          <path d="M4.5 8.5L6.5 4H17.5L19.5 8.5V20H4.5V8.5Z" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth="1.7" />
          <path d="M4.5 8.5H19.5M9.5 12.5H14.5" stroke="currentColor" strokeWidth="1.7" />
        </svg>
      );
    case 'dossier':
      return (
        <svg {...common}>
          <path d="M6 3H15L19 7V21H6V3Z" fill="currentColor" fillOpacity="0.14" stroke="currentColor" strokeWidth="1.7" />
          <path d="M14.5 3V7.5H19M9 11.5H16M9 15H16M9 18H13" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );
    case 'crest':
      return (
        <svg {...common}>
          <polygon points="12,2.5 19,6.5 19,14 12,21.5 5,14 5,6.5" fill="currentColor" fillOpacity="0.18" stroke="currentColor" strokeWidth="1.7" />
          <path d="M9 11L12 8L15 11L12 16L9 11Z" fill="currentColor" />
        </svg>
      );
    case 'crosshair':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="7" stroke="currentColor" strokeWidth="1.6" />
          <path d="M12 2.5V7M12 17V21.5M2.5 12H7M17 12H21.5" stroke="currentColor" strokeWidth="1.8" />
        </svg>
      );
    case 'crate':
      return (
        <svg {...common}>
          <polygon points="12,3 20.5,7.5 20.5,16.5 12,21 3.5,16.5 3.5,7.5" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth="1.7" />
          <path d="M3.5 7.5L12 12L20.5 7.5M12 12V21" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      );
    case 'boss_warning':
      return (
        <svg {...common}>
          <polygon points="12,2.5 21.5,19.5 2.5,19.5" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="1.8" />
          <path d="M12 8.5V14M12 16.5V17.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="square" />
        </svg>
      );
    case 'dash':
      return (
        <svg {...common}>
          <polygon points="13.5,2.5 5.5,13 11.5,13 10.5,21.5 18.5,10.5 12.5,10.5" fill="currentColor" />
        </svg>
      );
    case 'heart':
      return (
        <svg {...common}>
          <path
            d="M12 20.5L4.2 12.6C2.5 10.8 2.5 7.8 4.4 6C6.2 4.3 9.1 4.5 10.8 6.4L12 7.8L13.2 6.4C14.9 4.5 17.8 4.3 19.6 6C21.5 7.8 21.5 10.8 19.8 12.6L12 20.5Z"
            fill="currentColor"
            fillOpacity="0.28"
            stroke="currentColor"
            strokeWidth="1.6"
          />
        </svg>
      );
    case 'flame':
      return (
        <svg {...common}>
          <path
            d="M12 2.5C15.5 6.8 18 9.8 18 13.8C18 17.5 15.3 20.5 12 20.5C8.7 20.5 6 17.5 6 13.8C6 11.2 7.4 9 9.2 7.2L10.5 10C10.8 7.5 11.2 4.8 12 2.5Z"
            fill="currentColor"
            fillOpacity="0.28"
            stroke="currentColor"
            strokeWidth="1.6"
          />
        </svg>
      );
    case 'reroll':
      return (
        <svg {...common}>
          <path d="M19 9A7.5 7.5 0 0 0 6.5 6.5M5 15A7.5 7.5 0 0 0 17.5 17.5" stroke="currentColor" strokeWidth="1.8" />
          <polygon points="19.5,4.5 19.5,10 14,10" fill="currentColor" />
          <polygon points="4.5,19.5 4.5,14 10,14" fill="currentColor" />
        </svg>
      );
    case 'chronicle':
      return (
        <svg {...common}>
          <path d="M4 5.5L12 3.5L20 5.5V18.5L12 20.5L4 18.5V5.5Z" fill="currentColor" fillOpacity="0.14" stroke="currentColor" strokeWidth="1.7" />
          <path d="M12 3.5V20.5" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );
  }
}

const RANK_SEAL_STYLES: Record<
  RankTier,
  { border: string; fillFrom: string; fillTo: string; text: string; glow: string }
> = {
  F: { border: '#94A3B8', fillFrom: '#232834', fillTo: '#12151C', text: '#E2E8F0', glow: 'rgba(148,163,184,0.22)' },
  E: { border: '#6EE7B7', fillFrom: '#122923', fillTo: '#0A1714', text: '#A7F3D0', glow: 'rgba(110,231,183,0.28)' },
  D: { border: '#38BDF8', fillFrom: '#102436', fillTo: '#09131E', text: '#BAE6FD', glow: 'rgba(56,189,248,0.32)' },
  C: { border: '#FB7185', fillFrom: '#33121C', fillTo: '#19080E', text: '#FECDD3', glow: 'rgba(251,113,133,0.34)' },
  B: { border: '#C084FC', fillFrom: '#261436', fillTo: '#14091E', text: '#E9D5FF', glow: 'rgba(192,132,252,0.36)' },
  A: { border: '#F59E0B', fillFrom: '#36230B', fillTo: '#1A1105', text: '#FDE68A', glow: 'rgba(245,158,11,0.42)' },
  S: { border: '#FCD34D', fillFrom: '#422808', fillTo: '#1D1104', text: '#FFF7D6', glow: 'rgba(252,211,77,0.52)' },
  SS: { border: '#F43F5E', fillFrom: '#450A19', fillTo: '#1B0409', text: '#FFE4E6', glow: 'rgba(244,63,94,0.55)' },
  SSS: { border: '#FDE68A', fillFrom: '#4A1812', fillTo: '#1A0B0A', text: '#FFFBEB', glow: 'rgba(253,230,138,0.62)' },
};

interface RankCrestProps {
  rank: RankTier;
  size?: 'sm' | 'md' | 'lg';
}

/**
 * Original Heraldic Hex-Shield Rank Seal (distinct warm gold/obsidian military-knightly crest).
 */
export function RankCrest({ rank, size = 'md' }: RankCrestProps) {
  const s = RANK_SEAL_STYLES[rank];
  const dims =
    size === 'sm'
      ? { box: 'w-8 h-9', text: rank.length >= 3 ? 'text-[9px]' : 'text-xs' }
      : size === 'lg'
      ? { box: 'w-14 h-16', text: rank.length >= 3 ? 'text-sm' : 'text-xl' }
      : { box: 'w-11 h-12', text: rank.length >= 3 ? 'text-[10px]' : 'text-base' };

  const gradId = `crest_${rank}_${size}`;

  return (
    <div
      className={`relative ${dims.box} flex items-center justify-center shrink-0 select-none`}
      style={{ filter: `drop-shadow(0 4px 10px ${s.glow})` }}
    >
      <svg viewBox="0 0 44 50" fill="none" className="absolute inset-0 w-full h-full" aria-hidden="true">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={s.fillFrom} />
            <stop offset="100%" stopColor={s.fillTo} />
          </linearGradient>
        </defs>
        <path
          d="M22 2L41 10.5V29.5L22 48L3 29.5V10.5L22 2Z"
          fill={`url(#${gradId})`}
          stroke={s.border}
          strokeWidth="2"
        />
        <path
          d="M22 6.5L36.5 13V27.5L22 42.5L7.5 27.5V13L22 6.5Z"
          stroke={s.border}
          strokeOpacity="0.38"
          strokeWidth="1"
        />
      </svg>
      <span
        className={`relative z-10 font-display font-extrabold tracking-tight leading-none ${dims.text}`}
        style={{ color: s.text }}
      >
        {rank}
      </span>
    </div>
  );
}

/* ============================================================================
   NAMED FORGED RPG ICON EXPORTS (Replaces all generic Lucide outline icons)
   ============================================================================ */
type IconClassProps = { className?: string };

const makeForgedIcon = (name: GameIconName) =>
  function ForgedIcon({ className }: IconClassProps) {
    return <GameIcon name={name} className={className} />;
  };

export const Compass = makeForgedIcon('rift');
export const Shield = makeForgedIcon('shield');
export const Sword = makeForgedIcon('blade');
export const Cpu = makeForgedIcon('relic');
export const Star = makeForgedIcon('star');
export const Lock = makeForgedIcon('lock');
export const Play = makeForgedIcon('play');
export const ArrowUpRight = makeForgedIcon('arrow_up_right');
export const RotateCcw = makeForgedIcon('replay');
export const Volume2 = makeForgedIcon('sound_on');
export const VolumeX = makeForgedIcon('sound_off');
export const BookOpen = makeForgedIcon('chronicle');
export const X = makeForgedIcon('close');
export const ChevronRight = makeForgedIcon('chevron_right');
export const ChevronLeft = makeForgedIcon('chevron_left');
export const Clock = makeForgedIcon('clock');
export const Eye = makeForgedIcon('eye');
export const EyeOff = makeForgedIcon('eye_off');
export const Layers = makeForgedIcon('layers');
export const MapPin = makeForgedIcon('map_pin');
export const Users = makeForgedIcon('squad');
export const Target = makeForgedIcon('target');
export const Gift = makeForgedIcon('gift');
export const MessageSquare = makeForgedIcon('comms');
export const Sparkles = makeForgedIcon('resonance');
export const Check = makeForgedIcon('check');
export const ShoppingBag = makeForgedIcon('market');
export const FileText = makeForgedIcon('dossier');
export const Award = makeForgedIcon('crest');
export const Crosshair = makeForgedIcon('crosshair');
export const Package = makeForgedIcon('crate');
export const Settings = makeForgedIcon('settings');
export const Music = makeForgedIcon('music');
export const BatteryCharging = makeForgedIcon('battery');

