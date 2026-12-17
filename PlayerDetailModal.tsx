import { X, ShieldCheck, AlertTriangle, Sun, Moon } from 'lucide-react';
import {
  CricketFormat,
  InningsOrder,
  MatchTime,
  Player,
  Stadium,
  WeatherCondition,
} from '../types/cricket';
import { PlayerAvatar } from './PlayerAvatar';
import { classifyPlayer, computePlayerPitchFit, evaluatePlayerAcrossStrips } from '../utils/pitchEngine';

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
              <p className="text-sm text-emerald-400 mt-2">{player.recentForm}</p>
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
                    <span className="font-mono text-xs font-bold text-emerald-400 tabular-nums">
                      {card.split.impactScore}/100
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5">{card.subtitle}</div>
                  <div className="grid grid-cols-3 gap-1.5 pt-2.5 mt-2.5 border-t border-white/10 font-mono text-[11px] tabular-nums">
                    <div>
                      <div className="text-[9px] text-slate-400 font-sans">Mat</div>
                      <div className="text-white font-semibold">{card.split.matches}</div>
                    </div>
                    <div>
                      <div className="text-[9px] text-slate-400 font-sans">
                        {isBowlerFocus ? 'Bowl Avg' : 'Bat Avg'}
                      </div>
                      <div className="text-white font-semibold">{card.split.average.toFixed(1)}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-[9px] text-slate-400 font-sans">
                        {isBowlerFocus ? 'Econ' : 'SR'}
                      </div>
                      <div className="text-white font-semibold">
                        {isBowlerFocus
                          ? card.split.economy.toFixed(2)
                          : card.split.strikeRate.toFixed(1)}
                      </div>
                    </div>
                  </div>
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
                    <span className="text-slate-400">Strengths: </span>
                    {player.strengths.join(' · ')}
                  </div>
                </div>
                <div className="flex items-start gap-2 text-xs text-slate-200">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="text-slate-400">Vulnerabilities: </span>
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
            <div className="overflow-x-auto rounded-xl border border-white/12 bg-black/25">
              <table className="w-full text-left text-xs">
                <thead className="bg-black/35 text-slate-300 border-b border-white/10">
                  <tr>
                    <th className="py-2.5 px-3 font-medium">Format</th>
                    <th className="py-2.5 px-3 font-medium text-right">Matches</th>
                    <th className="py-2.5 px-3 font-medium text-right">Runs</th>
                    <th className="py-2.5 px-3 font-medium text-right">Bat Avg</th>
                    <th className="py-2.5 px-3 font-medium text-right">Strike Rate</th>
                    <th className="py-2.5 px-3 font-medium text-right">Wickets</th>
                    <th className="py-2.5 px-3 font-medium text-right">Econ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/8 font-mono tabular-nums">
                  {(['T20', 'ODI', 'Test'] as CricketFormat[]).map((fmt) => {
                    const st = player.stats[fmt];
                    const isCurrent = fmt === format;
                    return (
                      <tr
                        key={fmt}
                        className={isCurrent ? 'bg-emerald-500/15 text-white' : 'text-slate-200'}
                      >
                        <td className="py-2.5 px-3 font-sans font-semibold">{fmt}</td>
                        <td className="py-2.5 px-3 text-right">{st.matches}</td>
                        <td className="py-2.5 px-3 text-right">{st.runs.toLocaleString()}</td>
                        <td className="py-2.5 px-3 text-right">{st.average ? st.average.toFixed(1) : '—'}</td>
                        <td className="py-2.5 px-3 text-right">{st.strikeRate ? st.strikeRate.toFixed(1) : '—'}</td>
                        <td className="py-2.5 px-3 text-right">{st.wickets}</td>
                        <td className="py-2.5 px-3 text-right">{st.economy ? st.economy.toFixed(2) : '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
