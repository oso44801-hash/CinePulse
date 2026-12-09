import { useEffect, useState } from 'react';
import { isSafeMediaUrl, type AccentTone } from '../types';

interface MediaArtworkProps {
  src?: string;
  alt: string;
  title: string;
  subtitle?: string;
  tone?: AccentTone;
  variant?: 'poster' | 'backdrop';
  className?: string;
  imgClassName?: string;
  loading?: 'lazy' | 'eager';
}

const TONE_CLASSES: Record<AccentTone, string> = {
  slate: 'from-[#1B212C] via-[#10131A] to-[#090B0E]',
  emerald: 'from-[#0E2B23] via-[#0C1715] to-[#080A0C]',
  crimson: 'from-[#33121C] via-[#190D12] to-[#090A0D]',
  amber: 'from-[#302310] via-[#18130C] to-[#090A0C]',
};

const TONE_STROKE: Record<AccentTone, string> = {
  slate: 'rgba(203, 213, 225, 0.14)',
  emerald: 'rgba(52, 211, 153, 0.2)',
  crimson: 'rgba(251, 113, 133, 0.2)',
  amber: 'rgba(251, 191, 36, 0.2)',
};

export function MediaArtwork({
  src,
  alt,
  title,
  subtitle,
  tone = 'slate',
  variant = 'poster',
  className = '',
  imgClassName = '',
  loading = 'lazy',
}: MediaArtworkProps) {
  const safeSrc = src && isSafeMediaUrl(src) ? src : '';
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [safeSrc]);

  if (safeSrc && !failed) {
    return (
      <div className={`relative overflow-hidden bg-[#10131A] ${className}`}>
        <img
          src={safeSrc}
          alt={alt}
          loading={loading}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className={`w-full h-full object-cover ${imgClassName}`}
        />
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br ${TONE_CLASSES[tone]} flex flex-col justify-between ${
        variant === 'poster' ? 'p-4' : 'p-8'
      } ${className}`}
      role="img"
      aria-label={alt}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 240 240"
        className="absolute inset-0 w-full h-full pointer-events-none opacity-80"
        preserveAspectRatio="xMidYMid slice"
      >
        <circle cx="195" cy="48" r="92" fill="none" stroke={TONE_STROKE[tone]} strokeWidth="1" />
        <circle cx="195" cy="48" r="56" fill="none" stroke={TONE_STROKE[tone]} strokeWidth="1" />
        <line x1="0" y1="186" x2="240" y2="122" stroke={TONE_STROKE[tone]} strokeWidth="1" />
      </svg>

      <div className="relative z-10 flex items-center justify-between text-[11px] tracking-wider text-white/45 font-mono">
        <span>{variant === 'poster' ? 'EDICIÓN' : ''}</span>
        {subtitle && <span className="truncate max-w-[70%] text-right">{subtitle}</span>}
      </div>

      {variant === 'poster' && (
        <div className="relative z-10 space-y-1.5">
          <div className="h-px w-8 bg-white/25" />
          <p className="font-display font-semibold text-base leading-snug text-white/90 line-clamp-3">
            {title}
          </p>
        </div>
      )}
    </div>
  );
}
