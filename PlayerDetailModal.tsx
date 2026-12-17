import { useState } from 'react';
import { X, ShieldCheck, AlertTriangle, Sun, Moon, Activity } from 'lucide-react';
import {
  CricketFormat,
  InningsOrder,
  MatchTime,
  Player,
  Stadium,
  WeatherCondition,
} from './cricket';
import { PlayerAvatar } from './PlayerAvatar';
import { classifyPlayer, computePlayerPitchFit, evaluatePlayerAcrossStrips } from './pitchEngine';

interface PlayerDetailModalProps {
  player: Player | null;
  stadium: Stadium;
  activeStripId?: string;
  onSelectStrip?: (stripId: string) => void;
  weather: WeatherCondition;
  format: CricketFormat;
  matchTime?: MatchTime;
  inningsOrder?: InningsOrder;
  teamColor?: string;
  onClose: () => void;
}

const SOIL_LABELS: Array<{ key: keyof Player['soilAffinity']; label: string; note: string }> = [
  { key: 'redClay', label: 'Red Clay', note: 'Bounce & true pace carry' },
  { key: 'blackCotton', label: 'Black Cotton', note: 'Grip, cutters & sharp turn' },
  { key: 'alluvial', label: 'Alluvial', note: 'Skid under lights & flat pace' },
  { key: 'clayLoam', label: 'Clay-Loam', note: 'Lateral seam & English swing' },
  { key: 'sandClay', label: 'Sand-Clay', note: 'Coastal wind & slow grip' },
];

const WEATHER_LABELS: Array<{ key: keyof Player['weatherAffinity']; label: string }> = [
  { key: 'clearHot', label: 'Clear & Hot' },
  { key: 'overcastHumid', label: 'Overcast & Humid' },
  { key: 'dewNight', label: 'Dew-Heavy Night' },
  { key: 'windyCoastal', label: 'Windy Coastal' },
];

export function PlayerDetailModal({
  player,
  stadium,
  activeStripId,
  onSelectStrip,
  weather,
  format,
  matchTime = 'Night',
  inningsOrder = 'Batting 1st',
  teamColor = '#10B981',
  onClose,
}: PlayerDetailModalProps) {
  if (!player) return null;

  const fit = computePlayerPitchFit(player, stadium, weather, format, matchTime, inningsOrder);
  const stripEval = evaluatePlayerAcrossStrips(
    player,
    stadium,
    weather,
    format,
    matchTime,
    inningsOrder
  );
  const cls = classifyPlayer(player);
  const isBowlerFocus = cls.category === 'Bowler';
  const sit = fit.situational;
  const hasVerifiedSituational = Boolean(player.situational?.[format]);
  const [scoutBowlingType, setScoutBowlingType] = useState<'Pace' | 'Spin'>('Pace');
  const [scoutTime, setScoutTime] = useState<'Day' | 'Night'>(matchTime);
  const [selectedLength, setSelectedLength] = useState<'Yorker' | 'Full' | 'Good length' | 'Short' | 'Bouncer'>('Good length');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-md p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#090F1A]/75 backdrop-blur-2xl border border-white/15 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 p-6 border-b border-white/10">
          <div className="flex items-center gap-4">
            <PlayerAvatar
              name={player.name}
              wikiSlug={player.wikiSlug}
              jerseyNumber={player.jerseyNumber}
              accentColor={teamColor}
              size="xl"
            />
            <div>
              <div className="text-xs text-slate-300 flex items-center gap-2">
                <span>{player.country}</span>
                <span aria-hidden="true">·</span>
                <span>{player.role}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">#{player.jerseyNumber}</span>
                {player.overseas && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-amber-300">OS</span>
                  </>
                )}
              </div>
              <h2 className="font-display text-3xl font-bold tracking-tight text-white mt-0.5">
                {player.name}
              </h2>
              <p className="text-xs text-slate-300 mt-1">
                {player.battingStyle} · {player.bowlingStyle}
              </p>
              <p className="mt-2 text-[9px] uppercase tracking-wider text-slate-500">PitchIQ scouting note · model-generated</p><p className="text-sm text-emerald-400 mt-1">{player.recentForm}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close player profile"
            className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          <section className="rounded-2xl border border-emerald-400/25 bg-gradient-to-br from-[#0b1820]/90 to-[#07101b]/90 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="text-[10px] uppercase tracking-[0.2em] text-emerald-300 font-semibold flex items-center gap-2"><Activity className="w-3.5 h-3.5" /> Batter movement lab</div>
                <h3 className="text-lg font-bold text-white mt-1">3D scoring & dismissal map</h3>
                <p className="text-[11px] text-slate-400 mt-1">Ground-direction view · {player.name}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <div className="flex rounded-lg bg-black/40 border border-white/10 p-1">
                  {(['Pace','Spin'] as const).map(type => <button key={type} type="button" onClick={() => setScoutBowlingType(type)} className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${scoutBowlingType === type ? 'bg-emerald-400 text-slate-950' : 'text-slate-300 hover:text-white'}`}>{type}</button>)}
                </div>
                <div className="flex rounded-lg bg-black/40 border border-white/10 p-1">
                  {(['Day','Night'] as const).map(time => <button key={time} type="button" onClick={() => setScoutTime(time)} className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${scoutTime === time ? 'bg-amber-300 text-slate-950' : 'text-slate-300 hover:text-white'}`}>{time}</button>)}
                </div>
              </div>
            </div>
            <div className="relative overflow-hidden rounded-xl border border-white/10 p-2 sm:p-4 bg-[#10251f]">
              <div className="absolute inset-0 opacity-30" style={{background: 'radial-gradient(circle at 50% 5%, #39785e, transparent 60%)'}} />
              <div className="relative mx-auto max-w-[620px] aspect-[1.35/1] flex items-center justify-center">
                <div className="w-[88%] h-[72%] relative" style={{transform:'perspective(700px) rotateX(48deg) rotateZ(0deg)', transformStyle:'preserve-3d'}}>
                  <svg viewBox="0 0 600 430" className="w-full h-full overflow-visible" role="img" aria-label="Illustrative 3D cricket ground showing batting directions">
                    <defs>
                      <radialGradient id="fieldGrass"><stop offset="0%" stopColor="#78a96b"/><stop offset="100%" stopColor="#285b3d"/></radialGradient>
                      <filter id="glow"><feGaussianBlur stdDeviation="5" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
                    </defs>
                    <ellipse cx="300" cy="215" rx="278" ry="195" fill="url(#fieldGrass)" stroke="#b7d6a0" strokeOpacity=".75" strokeWidth="3"/>
                    <ellipse cx="300" cy="215" rx="218" ry="150" fill="none" stroke="#d8e9c9" strokeOpacity=".35" strokeDasharray="5 7" strokeWidth="2"/>
                    <path d="M300 22 L300 408 M22 215 L578 215 M105 78 L495 352 M495 78 L105 352" stroke="#d9e8d0" strokeOpacity=".18" strokeWidth="1.5"/>
                    <ellipse cx="300" cy="215" rx="54" ry="25" fill="#c8ad7c" stroke="#f1d7a4" strokeWidth="2"/>
                    <path d="M276 202 L324 202 L324 228 L276 228 Z" fill="#d6bd91" stroke="#fff0c9" strokeWidth="1.5"/>
                    <path d="M300 215 Q230 155 142 115" fill="none" stroke="#67e8f9" strokeWidth="5" strokeLinecap="round" strokeDasharray="9 8" className="animate-pulse"/>
                    <path d="M300 215 Q390 160 475 115" fill="none" stroke="#fbbf24" strokeWidth="5" strokeLinecap="round" strokeDasharray="8 9" className="animate-pulse"/>
                    <path d="M300 215 Q390 265 440 340" fill="none" stroke="#fb7185" strokeWidth="4" strokeLinecap="round" strokeDasharray="4 8"/>
                    <circle cx="142" cy="115" r="9" fill="#67e8f9" filter="url(#glow)"/>
                    <circle cx="475" cy="115" r="9" fill="#fbbf24" filter="url(#glow)"/>
                    <circle cx="440" cy="340" r="8" fill="#fb7185" filter="url(#glow)"/>
                    <circle cx="300" cy="215" r="7" fill="#fff"/>
                    <g fill="#fff" fontSize="13" fontWeight="600" textAnchor="middle">
                      <text x="142" y="96">Scoring</text><text x="475" y="96">Scoring</text><text x="440" y="365">Dismissal</text>
                    </g>
                  </svg>
                </div>
              </div>
              <div className="relative flex flex-wrap justify-center gap-x-5 gap-y-2 text-[10px] text-slate-200">
                <span className="flex items-center gap-1.5"><i className="w-2 h-2 rounded-full bg-cyan-300"/> Scoring direction</span>
                <span className="flex items-center gap-1.5"><i className="w-2 h-2 rounded-full bg-amber-300"/> Scoring direction</span>
                <span className="flex items-center gap-1.5"><i className="w-2 h-2 rounded-full bg-rose-400"/> Dismissal direction</span>
              </div>
            </div>
            <div className="rounded-xl border border-sky-300/20 bg-[#07131c]/80 p-3 sm:p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-bold text-white">Player-wise bowling length map</h4>
                  <p className="text-[10px] text-slate-400 mt-0.5">{player.name} · {scoutBowlingType} · {scoutTime} matches</p>
                </div>
                <span className="text-[10px] text-sky-200 border border-sky-300/20 rounded-full px-2 py-1">Select a length</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_180px] gap-3 items-center">
                <div className="rounded-lg bg-[#102b23] border border-white/10 p-3">
                  <div className="text-[9px] text-slate-300 text-center mb-2 tracking-widest">BOWLER END</div>
                  <div className="mx-auto w-full max-w-[270px] h-[210px] relative rounded-[28px] border border-emerald-200/30 bg-gradient-to-b from-[#2e754c] to-[#17442f] p-3 shadow-[inset_0_0_30px_rgba(0,0,0,.35)]" style={{ perspective: '650px' }}>
                    <div className="absolute inset-x-[19%] inset-y-2 flex flex-col overflow-hidden rounded border-2 border-amber-100/70" style={{ transform: 'rotateX(8deg)' }}>
                      {([
                        {id:'Yorker',label:'YORKER',color:'bg-rose-500/65'},
                        {id:'Full',label:'FULL',color:'bg-amber-400/60'},
                        {id:'Good length',label:'GOOD LENGTH',color:'bg-emerald-300/60'},
                        {id:'Short',label:'SHORT',color:'bg-sky-400/60'},
                        {id:'Bouncer',label:'BOUNCER',color:'bg-violet-400/60'},
                      ] as const).map(zone => (
                        <button key={zone.id} type="button" onClick={() => setSelectedLength(zone.id)} className={`relative flex-1 border-b border-white/35 text-[10px] font-black tracking-wider text-white transition-all ${zone.color} ${selectedLength === zone.id ? 'ring-2 ring-inset ring-white brightness-125' : 'opacity-75 hover:opacity-100'}`}>
                          {zone.label}{selectedLength === zone.id ? '  •' : ''}
                        </button>
                      ))}
                    </div>
                    <div className="absolute bottom-1 left-0 right-0 text-center text-[8px] text-white/75">BATTER END</div>
                    <div className="absolute bottom-5 left-1/2 -translate-x-1/2 flex items-end justify-center gap-[3px] [transform-style:preserve-3d] [transform:perspective(180px)_rotateX(-8deg)]" aria-label="Animated three-dimensional cricket stumps">
                      <span className="h-9 w-[5px] rounded-t-sm bg-gradient-to-r from-amber-100 via-white to-slate-300 shadow-[2px_2px_5px_rgba(0,0,0,.55)] animate-pulse" />
                      <span className="h-10 w-[5px] rounded-t-sm bg-gradient-to-r from-amber-100 via-white to-slate-300 shadow-[2px_2px_5px_rgba(0,0,0,.55)] animate-pulse" />
                      <span className="h-9 w-[5px] rounded-t-sm bg-gradient-to-r from-amber-100 via-white to-slate-300 shadow-[2px_2px_5px_rgba(0,0,0,.55)] animate-pulse" />
                      <span className="absolute -top-1 left-[-2px] h-[3px] w-[22px] rounded-full bg-gradient-to-r from-amber-200 via-white to-amber-200 shadow-[0_0_7px_rgba(255,255,255,.7)]" />
                    </div>
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="text-[10px] uppercase tracking-widest text-slate-400">Selected length</div>
                  <div className="text-xl font-bold text-white">{selectedLength}</div>
                  <div className="text-[10px] text-slate-300">{scoutBowlingType} bowling · {scoutTime} performance filter</div>
                  <div className="rounded-lg bg-amber-300/5 border border-amber-300/15 p-2.5 text-[10px] leading-relaxed text-amber-100/90">
                    {player.name}'s verified runs, dots, boundaries and dismissals for this length are not available in the current dataset. This selector is ready for ball-by-ball analysis; no made-up outcomes are displayed.
                  </div>
                </div>
              </div>
            </div>
            <div className="rounded-lg border border-amber-300/20 bg-amber-300/5 px-3 py-2.5 text-[11px] text-amber-100/90 leading-relaxed">
              Preview visualization only. Day / Night refers to match-performance splits, not ground lighting. {scoutBowlingType} / {scoutTime} filters are selected, but player-specific shot, miss and dismissal locations require verified ball-by-ball data. These sample paths are not this batter's recorded data.
            </div>
          </section>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-xl bg-black/30 border border-white/12">
            <div>
              <div className="text-xs text-slate-300">Venue Pitch Fit</div>
              <div className="font-mono text-2xl font-semibold text-emerald-400 tabular-nums mt-0.5">
                {fit.overallScore}/100
              </div>
              <div className="text-xs text-slate-400 mt-0.5">{fit.verdictLabel}</div>
            </div>
            <div>
              <div className="text-xs text-slate-300">{stadium.soilType} Score</div>
              <div className="font-mono text-2xl font-semibold text-white tabular-nums mt-0.5">
                {fit.soilScore}
              </div>
              <div className="text-xs text-slate-400 mt-0.5">{stadium.city}</div>
            </div>
            <div>
              <div className="text-xs text-slate-300">Weather Fit</div>
              <div className="font-mono text-2xl font-semibold text-amber-400 tabular-nums mt-0.5">
                {fit.weatherScore}
              </div>
              <div className="text-xs text-slate-400 mt-0.5">{weather}</div>
            </div>
            <div>
              <div className="text-xs text-slate-300">Phase Peak</div>
              <div className="font-mono text-2xl font-semibold text-white tabular-nums mt-0.5">
                {Math.max(
                  player.phaseImpact.powerplay,
                  player.phaseImpact.middle,
                  player.phaseImpact.death
                )}
              </div>
              <div className="text-xs text-slate-400 mt-0.5">
                PP {player.phaseImpact.powerplay} · Mid {player.phaseImpact.middle} · D {player.phaseImpact.death}
              </div>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="text-sm font-semibold text-white">
                Performance Across {stadium.name} Pitches
              </h3>
              <span className="text-xs text-emerald-400 font-medium">
                Best: {stripEval.bestStrip.name} ({stripEval.bestScore}/100)
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {stripEval.stripScores.map(({ strip, score }) => {
                const isBest = strip.id === stripEval.bestStrip.id;
                const isSelected = strip.id === activeStripId;
                return (
                  <button
                    key={strip.id}
                    type="button"
                    onClick={() => onSelectStrip?.(strip.id)}
                    className={`p-3 rounded-xl border text-left transition-colors ${
                      isSelected
                        ? 'bg-amber-500/18 border-amber-400/75 ring-1 ring-amber-400/40'
                        : isBest
                        ? 'bg-emerald-500/15 border-emerald-400/60 hover:border-emerald-300'
                        : 'bg-black/25 border-white/10 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-mono font-bold text-white">
                        Strip {strip.stripNumber}
                      </span>
                      <span
                        className={`font-mono font-bold tabular-nums ${
                          isBest ? 'text-emerald-400' : 'text-slate-200'
                        }`}
                      >
                        {score}
                      </span>
                    </div>
                    <div className="text-[11px] text-amber-300 mt-0.5">{strip.soilType}</div>
                    <div className="text-[10px] text-slate-400 truncate mt-0.5">
                      {isSelected ? 'Active Strip' : isBest ? 'Best Match Fit' : strip.character}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
              <h3 className="text-sm font-semibold text-white">
                Day vs Night & Batting 1st vs 2nd Splits ({format})
              </h3>
              <span className="text-xs text-slate-300">
                Active: <span className="text-amber-300 font-semibold">{matchTime}</span> ·{' '}
                <span className="text-emerald-400 font-semibold">{inningsOrder}</span>
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {[
                {
                  title: 'Day Matches',
                  subtitle: 'Sun & Dry Grip',
                  split: sit.day,
                  active: matchTime === 'Day',
                  icon: <Sun className="w-3.5 h-3.5 text-amber-400" />,
                  accent: 'border-amber-400/75 bg-amber-500/12',
                },
                {
                  title: 'Night Matches',
                  subtitle: 'Floodlights & Dew',
                  split: sit.night,
                  active: matchTime === 'Night',
                  icon: <Moon className="w-3.5 h-3.5 text-sky-400" />,
                  accent: 'border-sky-400/75 bg-sky-500/12',
                },
                {
                  title: 'Batting 1st',
                  subtitle: isBowlerFocus ? 'Defending Target (Bowl 2nd)' : 'Setting Target',
                  split: sit.battingFirst,
                  active: inningsOrder === 'Batting 1st',
                  icon: null,
                  accent: 'border-emerald-400/75 bg-emerald-500/12',
                },
                {
                  title: 'Batting 2nd',
                  subtitle: isBowlerFocus ? 'Fresh Deck (Bowl 1st)' : 'Chasing Target',
                  split: sit.battingSecond,
                  active: inningsOrder === 'Batting 2nd',
                  icon: null,
                  accent: 'border-amber-400/75 bg-amber-500/12',
                },
              ].map((card) => (
                <div
                  key={card.title}
                  className={`p-3.5 rounded-xl border transition-colors ${
                    card.active ? card.accent : 'bg-black/28 border-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                      {card.icon}
                      <span>{card.title}</span>
                    </div>
                    {hasVerifiedSituational && (
                      <span className="text-[9px] uppercase tracking-wider text-emerald-300">Verified split</span>
                    )}
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5">{card.subtitle}</div>
                  {hasVerifiedSituational ? (
                    <div className="grid grid-cols-3 gap-1.5 pt-2.5 mt-2.5 border-t border-white/10 font-mono text-[11px] tabular-nums">
                      <div><div className="text-[9px] text-slate-400 font-sans">Mat</div><div className="text-white font-semibold">{card.split.matches}</div></div>
                      <div><div className="text-[9px] text-slate-400 font-sans">{isBowlerFocus ? 'Bowl Avg' : 'Bat Avg'}</div><div className="text-white font-semibold">{card.split.average.toFixed(1)}</div></div>
                      <div className="text-right"><div className="text-[9px] text-slate-400 font-sans">{isBowlerFocus ? 'Econ' : 'SR'}</div><div className="text-white font-semibold">{isBowlerFocus ? card.split.economy.toFixed(2) : card.split.strikeRate.toFixed(1)}</div></div>
                    </div>
                  ) : (
                    <div className="pt-2.5 mt-2.5 border-t border-white/10 text-[10px] leading-relaxed text-amber-200/90">
                      Verified {card.title.toLowerCase()} split unavailable. No estimated figures shown as actual stats.
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h3 className="text-sm font-semibold text-white mb-3">
                Soil Type Suitability
              </h3>
              <div className="space-y-3">
                {SOIL_LABELS.map((item) => {
                  const val = player.soilAffinity[item.key];
                  const isActiveSoil = stadium.soilType === item.label;
                  return (
                    <div key={item.key}>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className={isActiveSoil ? 'text-emerald-400 font-semibold' : 'text-slate-200'}>
                          {item.label} <span className="text-slate-400 font-normal">· {item.note}</span>
                        </span>
                        <span className="font-mono tabular-nums text-slate-100">{val}</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            isActiveSoil ? 'bg-emerald-500' : 'bg-slate-400'
                          }`}
                          style={{ width: `${val}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-white mb-3">
                Weather & Atmospheric Affinity
              </h3>
              <div className="space-y-3">
                {WEATHER_LABELS.map((item) => {
                  const val = player.weatherAffinity[item.key];
                  const isActive =
                    (weather === 'Clear & Hot' && item.key === 'clearHot') ||
                    (weather === 'Dew-Heavy Night' && item.key === 'dewNight') ||
                    ((weather === 'Overcast & Humid' || weather === 'Cool Crisp') &&
                      item.key === 'overcastHumid') ||
                    (weather === 'Windy Coastal' && item.key === 'windyCoastal');
                  return (
                    <div key={item.key}>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className={isActive ? 'text-amber-400 font-semibold' : 'text-slate-200'}>
                          {item.label}
                        </span>
                        <span className="font-mono tabular-nums text-slate-100">{val}</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            isActive ? 'bg-amber-500' : 'bg-slate-400'
                          }`}
                          style={{ width: `${val}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-5 pt-4 border-t border-white/10 space-y-2.5">
                <div className="flex items-start gap-2 text-xs text-slate-200">
                  <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="text-slate-400">Role-based strengths · model-generated: </span>
                    {player.strengths.join(' · ')}
                  </div>
                </div>
                <div className="flex items-start gap-2 text-xs text-slate-200">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="text-slate-400">Potential limitations · model-generated: </span>
                    {player.weaknesses.join(' · ')}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white mb-3">
              International & Format Career Breakdown
            </h3>
            {player.statsVerified ? (
              <div className="overflow-x-auto rounded-xl border border-white/12 bg-black/25">
                <table className="w-full text-left text-xs">
                  <thead className="bg-black/35 text-slate-300 border-b border-white/10">
                    <tr><th className="py-2.5 px-3 font-medium">Format</th><th className="py-2.5 px-3 font-medium text-right">Matches</th><th className="py-2.5 px-3 font-medium text-right">Runs</th><th className="py-2.5 px-3 font-medium text-right">Bat Avg</th><th className="py-2.5 px-3 font-medium text-right">Strike Rate</th><th className="py-2.5 px-3 font-medium text-right">Wickets</th><th className="py-2.5 px-3 font-medium text-right">Econ</th></tr>
                  </thead>
                  <tbody className="divide-y divide-white/8 font-mono tabular-nums">
                    {(['T20', 'ODI', 'Test'] as CricketFormat[]).map((fmt) => {
                      const st = player.stats[fmt];
                      const isCurrent = fmt === format;
                      return <tr key={fmt} className={isCurrent ? 'bg-emerald-500/15 text-white' : 'text-slate-200'}>
                        <td className="py-2.5 px-3 font-sans font-semibold">{fmt}</td><td className="py-2.5 px-3 text-right">{st.matches}</td><td className="py-2.5 px-3 text-right">{st.runs.toLocaleString()}</td><td className="py-2.5 px-3 text-right">{st.average ? st.average.toFixed(1) : '—'}</td><td className="py-2.5 px-3 text-right">{st.strikeRate ? st.strikeRate.toFixed(1) : '—'}</td><td className="py-2.5 px-3 text-right">{st.wickets}</td><td className="py-2.5 px-3 text-right">{st.economy ? st.economy.toFixed(2) : '—'}</td>
                      </tr>;
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="rounded-xl border border-amber-400/20 bg-amber-400/5 p-4 text-sm text-amber-100">
                Official career figures are not verified for this profile yet. PitchIQ is hiding stored estimates rather than presenting them as real statistics.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
