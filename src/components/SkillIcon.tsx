import type { ElementType } from '../types/game';

interface SkillIconProps {
  skillId: string;
  element?: ElementType;
  size?: 'sm' | 'md';
  isFusion?: boolean;
  isEvolved?: boolean;
}

const ELEMENT_FRAME: Record<ElementType | 'Passive', { border: string; bg: string; stroke: string; glow: string }> = {
  Physical: {
    border: 'border-sky-400/35',
    bg: 'bg-[#0C1420]',
    stroke: '#38BDF8',
    glow: '#E0F2FE',
  },
  Fire: {
    border: 'border-orange-400/40',
    bg: 'bg-[#1D110A]',
    stroke: '#FB923C',
    glow: '#FEF08A',
  },
  Water: {
    border: 'border-cyan-400/40',
    bg: 'bg-[#081722]',
    stroke: '#38BDF8',
    glow: '#BAE6FD',
  },
  Earth: {
    border: 'border-amber-500/40',
    bg: 'bg-[#1A140A]',
    stroke: '#F59E0B',
    glow: '#FDE68A',
  },
  Wind: {
    border: 'border-emerald-400/40',
    bg: 'bg-[#081B15]',
    stroke: '#34D399',
    glow: '#A7F3D0',
  },
  Passive: {
    border: 'border-slate-500/40',
    bg: 'bg-[#11151E]',
    stroke: '#CBD5E1',
    glow: '#F8FAFC',
  },
};

export function SkillIcon({
  skillId,
  element,
  size = 'md',
  isFusion = false,
  isEvolved = false,
}: SkillIconProps) {
  const palette = isFusion || isEvolved
    ? {
        border: 'border-amber-400/65',
        bg: 'bg-gradient-to-br from-[#23190B] to-[#0E131D]',
        stroke: '#FBBF24',
        glow: '#FEF3C7',
      }
    : ELEMENT_FRAME[element ?? 'Passive'];

  const boxClass = size === 'sm' ? 'w-7 h-7' : 'w-11 h-11';
  const svgClass = size === 'sm' ? 'w-4 h-4' : 'w-6 h-6';

  const renderGlyph = () => {
    switch (skillId) {
      case 'dual_daggers':
        return (
          <>
            <path d="M5 19L15 9L19 5L15 9L13 7L19 5L17 11L15 9" stroke={palette.glow} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M5 19L9 15M7 13L11 17" stroke={palette.stroke} strokeWidth="2" strokeLinecap="round" />
          </>
        );
      case 'ember_zone':
        return (
          <>
            <path d="M12 3C14.8 7 17.5 9.5 17.5 13.5C17.5 16.8 15 19.5 12 19.5C9 19.5 6.5 16.8 6.5 13.5C6.5 11.2 7.8 9.2 9.4 7.6C9.7 9.3 10.6 10.1 11.4 9.5C11.1 7.2 11.4 5 12 3Z" fill={palette.stroke} fillOpacity="0.24" stroke={palette.stroke} strokeWidth="1.8" strokeLinejoin="round" />
            <path d="M12 11.5C13.3 13 14 14.3 14 15.6C14 16.9 13.1 17.8 12 17.8C10.9 17.8 10 16.9 10 15.6C10 14.4 10.8 13.1 12 11.5Z" fill={palette.glow} />
          </>
        );
      case 'seismic_slam':
        return (
          <>
            <path d="M4 17L8 11L11.5 14L15.5 7L20 17Z" fill={palette.stroke} fillOpacity="0.22" stroke={palette.stroke} strokeWidth="1.8" strokeLinejoin="round" />
            <path d="M3 19.5H21M12 14L10 19.5M14.5 12L16.5 19.5" stroke={palette.glow} strokeWidth="1.5" strokeLinecap="round" />
          </>
        );
      case 'tidal_wave':
        return (
          <>
            <path d="M3 14.5C5.5 10 8.5 8 12.5 8C15.5 8 17.5 9.5 17.5 11.5C17.5 13.2 16 14 14.5 13.5C13.3 13.1 13.5 11.5 14.8 11.3" stroke={palette.glow} strokeWidth="1.9" strokeLinecap="round" />
            <path d="M3 17.5C6 15.8 9 15.8 12 17.5C15 19.2 18 19.2 21 17.5" stroke={palette.stroke} strokeWidth="1.9" strokeLinecap="round" />
          </>
        );
      case 'gale_blades':
        return (
          <>
            <path d="M4 9.5C7 6.5 14 6 19.5 9.5C15 10.2 11 11.5 7.5 14.5" stroke={palette.glow} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M5.5 16.5C9.5 14.2 15.5 14 20 16.5" stroke={palette.stroke} strokeWidth="1.8" strokeLinecap="round" />
          </>
        );
      case 'orbiting_blades':
        return (
          <>
            <circle cx="12" cy="12" r="6.5" stroke={palette.stroke} strokeWidth="1.6" strokeDasharray="4 3" />
            <path d="M12 3.5L14 7L12 6L10 7Z" fill={palette.glow} />
            <path d="M20.5 12L17 14L18 12L17 10Z" fill={palette.glow} />
            <path d="M12 20.5L10 17L12 18L14 17Z" fill={palette.glow} />
            <circle cx="12" cy="12" r="2" fill={palette.stroke} />
          </>
        );
      case 'rift_nova':
        return (
          <>
            <circle cx="12" cy="12" r="8" stroke={palette.stroke} strokeWidth="1.7" />
            <circle cx="12" cy="12" r="4.2" fill={palette.stroke} fillOpacity="0.28" stroke={palette.glow} strokeWidth="1.6" />
            <path d="M12 2.5V5M12 19V21.5M2.5 12H5M19 12H21.5" stroke={palette.glow} strokeWidth="1.6" strokeLinecap="round" />
          </>
        );
      case 'neural_arc':
        return (
          <path d="M13.5 3L6.5 13H11.5L10 21L17.5 10.5H12.5L13.5 3Z" fill={palette.stroke} fillOpacity="0.26" stroke={palette.glow} strokeWidth="1.8" strokeLinejoin="round" />
        );
      case 'blade_fan':
        return (
          <>
            <path d="M12 19L12 4.5M12 19L5.5 7.5M12 19L18.5 7.5" stroke={palette.glow} strokeWidth="1.8" strokeLinecap="round" />
            <path d="M5 10.5C8.5 7.5 15.5 7.5 19 10.5" stroke={palette.stroke} strokeWidth="1.6" strokeLinecap="round" />
          </>
        );
      case 'vital_core':
        return (
          <>
            <path d="M12 3.5L18.5 6.2V11.8C18.5 16 15.7 19.2 12 20.5C8.3 19.2 5.5 16 5.5 11.8V6.2L12 3.5Z" fill={palette.stroke} fillOpacity="0.18" stroke={palette.stroke} strokeWidth="1.8" strokeLinejoin="round" />
            <path d="M12 8.5V15.5M8.5 12H15.5" stroke={palette.glow} strokeWidth="1.9" strokeLinecap="round" />
          </>
        );
      case 'kinetic_haste':
        return (
          <>
            <path d="M4 15L10.5 9L14 12.5L20 6.5" stroke={palette.glow} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M15.5 6.5H20V11" stroke={palette.glow} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M4 19H12" stroke={palette.stroke} strokeWidth="1.7" strokeLinecap="round" />
          </>
        );
      case 'lethal_edge':
        return (
          <>
            <circle cx="12" cy="12" r="7" stroke={palette.stroke} strokeWidth="1.6" />
            <path d="M12 3V7M12 17V21M3 12H7M17 12H21" stroke={palette.glow} strokeWidth="1.7" strokeLinecap="round" />
            <circle cx="12" cy="12" r="2.2" fill="#FB7185" />
          </>
        );
      case 'fusion_magma':
      case 'fusion_frost_tempest':
      case 'fusion_inferno_cyclone':
      case 'fusion_quake_tsunami':
        return (
          <>
            <polygon points="12,3 14.8,9.2 21,12 14.8,14.8 12,21 9.2,14.8 3,12 9.2,9.2" fill={palette.stroke} fillOpacity="0.28" stroke={palette.glow} strokeWidth="1.6" strokeLinejoin="round" />
            <circle cx="12" cy="12" r="2.4" fill={palette.glow} />
          </>
        );
      default:
        return (
          <>
            <polygon points="12,4 19,12 12,20 5,12" fill={palette.stroke} fillOpacity="0.24" stroke={palette.glow} strokeWidth="1.7" strokeLinejoin="round" />
            <circle cx="12" cy="12" r="2" fill={palette.glow} />
          </>
        );
    }
  };

  return (
    <div
      className={`${boxClass} ${palette.bg} border ${palette.border} flex items-center justify-center shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]`}
      style={{
        clipPath:
          size === 'sm'
            ? 'polygon(5px 0, 100% 0, 100% calc(100% - 5px), calc(100% - 5px) 100%, 0 100%, 0 5px)'
            : 'polygon(7px 0, 100% 0, 100% calc(100% - 7px), calc(100% - 7px) 100%, 0 100%, 0 7px)',
      }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" fill="none" className={svgClass}>
        {renderGlyph()}
      </svg>
    </div>
  );
}
