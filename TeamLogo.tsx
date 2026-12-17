import { useEffect, useState } from 'react';
import { Team } from '../types/cricket';

import ausLogo from '../assets/logos/aus.png';
import cskLogo from '../assets/logos/csk.png';
import dcLogo from '../assets/logos/dc.png';
import dsgLogo from '../assets/logos/dsg.png';
import engLogo from '../assets/logos/eng.png';
import gtLogo from '../assets/logos/gt.png';
import indLogo from '../assets/logos/ind.png';
import jskLogo from '../assets/logos/jsk.png';
import kkrLogo from '../assets/logos/kkr.png';
import lsgLogo from '../assets/logos/lsg.png';
import miLogo from '../assets/logos/mi.png';
import mictLogo from '../assets/logos/mict.png';
import nzLogo from '../assets/logos/nz.png';
import pakLogo from '../assets/logos/pak.png';
import pbksLogo from '../assets/logos/pbks.png';
import pcLogo from '../assets/logos/pc.png';
import prLogo from '../assets/logos/pr.png';
import rcbLogo from '../assets/logos/rcb.png';
import rrLogo from '../assets/logos/rr.png';
import saLogo from '../assets/logos/sa.png';
import secLogo from '../assets/logos/sec.png';
import srhLogo from '../assets/logos/srh.png';

interface TeamLogoProps {
  team: Pick<Team, 'id' | 'shortCode' | 'name' | 'primaryColor' | 'accentColor'>;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<TeamLogoProps['size']>, string> = {
  xs: 'w-7 h-7 p-0.5 rounded-md',
  sm: 'w-9 h-9 p-1 rounded-lg',
  md: 'w-12 h-12 p-1 rounded-xl',
  lg: 'w-16 h-16 p-1.5 rounded-2xl',
};

const OFFICIAL_LOGOS: Record<string, string> = {
  MI: miLogo,
  PBKS: pbksLogo,
  CSK: cskLogo,
  RCB: rcbLogo,
  KKR: kkrLogo,
  SRH: srhLogo,
  RR: rrLogo,
  DC: dcLogo,
  GT: gtLogo,
  LSG: lsgLogo,
  MICT: mictLogo,
  SEC: secLogo,
  DSG: dsgLogo,
  JSK: jskLogo,
  PR: prLogo,
  PC: pcLogo,
  IND: indLogo,
  AUS: ausLogo,
  ENG: engLogo,
  SA: saLogo,
  NZ: nzLogo,
  PAK: pakLogo,
};

export function TeamLogo({ team, size = 'md', className = '' }: TeamLogoProps) {
  const codeKey = team.shortCode.trim().toUpperCase();
  const primarySrc =
    OFFICIAL_LOGOS[codeKey] ||
    `/api/cricket/team-logo?name=${encodeURIComponent(team.name)}&code=${encodeURIComponent(codeKey)}`;

  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [primarySrc]);

  const gradId = `shield-${team.id}-${size}`.replace(/[^a-zA-Z0-9_-]/g, '');

  return (
    <div
      className={`relative shrink-0 flex items-center justify-center bg-white/92 backdrop-blur-sm border border-white/35 shadow-[0_4px_14px_rgba(0,0,0,0.45)] overflow-hidden select-none ${SIZE_CLASSES[size]} ${className}`}
    >
      {!imgFailed ? (
        <img
          src={primarySrc}
          alt={`${team.name} official logo`}
          draggable={false}
          className="w-full h-full object-contain drop-shadow-[0_1px_2px_rgba(15,23,42,0.22)]"
          onError={() => setImgFailed(true)}
        />
      ) : (
        <svg viewBox="0 0 64 64" className="w-full h-full" aria-label={`${team.name} emblem`} role="img">
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={team.primaryColor || '#10B981'} />
              <stop offset="100%" stopColor="#090F1A" />
            </linearGradient>
          </defs>
          <path
            d="M12 14 L32 8 L52 14 L50 38 C49 49 32 57 32 57 C32 57 15 49 14 38 Z"
            fill={`url(#${gradId})`}
            stroke={team.accentColor || '#F59E0B'}
            strokeWidth="2.4"
          />
          <text
            x="32"
            y="37"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="16"
            fontWeight="800"
            fontFamily="Barlow Condensed, sans-serif"
          >
            {codeKey.slice(0, 4)}
          </text>
        </svg>
      )}
    </div>
  );
}
