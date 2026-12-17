import { useEffect, useState } from 'react';

interface PlayerAvatarProps {
  name: string;
  wikiSlug?: string;
  jerseyNumber?: number;
  accentColor?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<PlayerAvatarProps['size']>, string> = {
  xs: 'w-8 h-8 text-[11px]',
  sm: 'w-10 h-10 text-xs',
  md: 'w-12 h-12 text-sm',
  lg: 'w-16 h-16 text-base',
  xl: 'w-24 h-24 text-2xl',
};

export function PlayerAvatar({
  name,
  wikiSlug,
  jerseyNumber,
  accentColor = '#10B981',
  size = 'md',
  className = '',
}: PlayerAvatarProps) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  const src = `/api/cricket/player-photo?name=${encodeURIComponent(name)}${
    wikiSlug ? `&wiki=${encodeURIComponent(wikiSlug)}` : ''
  }`;

  useEffect(() => {
    setFailed(false);
    setLoaded(false);
  }, [src]);

  return (
    <div
      className={`relative shrink-0 overflow-hidden rounded-lg bg-[#141D2B] border border-slate-800 flex items-center justify-center select-none ${SIZE_CLASSES[size]} ${className}`}
    >
      {/* Fallback Jersey Crest & Monogram */}
      <div
        className={`absolute inset-0 flex flex-col items-center justify-center transition-opacity duration-200 ${
          loaded && !failed ? 'opacity-0' : 'opacity-100'
        }`}
        style={{
          background: `radial-gradient(circle at 30% 20%, ${accentColor}30, #0F172A 75%)`,
        }}
      >
        <span className="font-display font-bold tracking-wider text-slate-200 leading-none">
          {initials || 'CR'}
        </span>
        {typeof jerseyNumber === 'number' && jerseyNumber > 0 && size !== 'xs' && (
          <span className="font-mono text-[9px] text-slate-400 mt-0.5 tabular-nums">
            #{jerseyNumber}
          </span>
        )}
      </div>

      {/* Real HD Portrait via Same-Origin Proxy */}
      {!failed && (
        <img
          src={src}
          alt={name}
          referrerPolicy="no-referrer"
          loading="lazy"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={`relative z-10 w-full h-full object-cover object-top transition-opacity duration-300 ${
            loaded ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}
    </div>
  );
}
