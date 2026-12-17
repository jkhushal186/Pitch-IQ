import { useEffect, useState } from 'react';
import { Team } from './cricket';

import ausLogo from './aus.png';
import cskLogo from './csk.png';
import dcLogo from './dc.png';
import dsgLogo from './dsg.png';
import engLogo from './eng.png';
import gtLogo from './gt.png';
import indLogo from './ind.png';
import jskLogo from './jsk.png';
import kkrLogo from './kkr.png';
import lsgLogo from './lsg.png';
import miLogo from './mi.png';
import mictLogo from './mict.png';
import nzLogo from './nz.png';
import pakLogo from './pak.png';
import pbksLogo from './pbks.png';
import pcLogo from './pc.png';
import prLogo from './pr.png';
import rcbLogo from './rcb.png';
import rrLogo from './rr.png';
import saLogo from './sa.png';
import secLogo from './sec.png';
import srhLogo from './srh.png';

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
