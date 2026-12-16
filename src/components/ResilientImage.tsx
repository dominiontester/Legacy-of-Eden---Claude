import { useState } from 'react';
import { Shield } from './GameIcons';

interface ResilientImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export function ResilientImage({ src, alt, className = '', fallbackLabel }: ResilientImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#14161E] via-[#0E1017] to-[#1A150E] text-[#A8A298] p-4 ${className}`}
      >
        <Shield className="w-8 h-8 text-[#D9A441]/80 mb-2" />
        <span className="text-xs font-tactical font-bold uppercase tracking-[0.14em] text-[#EFECE6] text-center">
          {fallbackLabel || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
