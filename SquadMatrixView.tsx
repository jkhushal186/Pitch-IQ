import { useState } from 'react';
import { RefreshCw, Search, Globe2, ArrowUpRight, Sun, Moon } from 'lucide-react';
import {
  CricketFormat,
  GroundedSource,
  InningsOrder,
  MatchTime,
  Player,
  Stadium,
  Team,
  WeatherCondition,
} from './cricket';
import { CategorizedSquadSection } from './CategorizedSquadSection';
import { TeamLogo } from './TeamLogo';

interface SquadMatrixViewProps {
  teams: Team[];
  selectedTeam: Team;
  onSelectTeam: (team: Team) => void;
  onSyncNewTeam: (teamName: string) => Promise<void>;
  isSyncingTeam: boolean;
  syncSources: GroundedSource[];
  syncError: string | null;
  players: Player[];
  stadium: Stadium;
  weather: WeatherCondition;
  format: CricketFormat;
  matchTime: MatchTime;
  onChangeMatchTime: (t: MatchTime) => void;
  inningsOrder: InningsOrder;
  onChangeInningsOrder: (o: InningsOrder) => void;
  onInspectPlayer: (player: Player) => void;
  onGoToGround: () => void;
}

export function SquadMatrixView({
  teams,
  selectedTeam,
  onSelectTeam,
  onSyncNewTeam,
  isSyncingTeam,
  syncSources,
  syncError,
  players,
  stadium,
  weather,
  format,
  matchTime,
  onChangeMatchTime,
  inningsOrder,
  onChangeInningsOrder,
  onInspectPlayer,
  onGoToGround,
}: SquadMatrixViewProps) {
  const [customTeamInput, setCustomTeamInput] = useState('');

  const intlTeams = teams.filter((t) => t.league === 'International');
  const activeDisplayTeam = selectedTeam.league === 'International' ? selectedTeam : intlTeams[0] || selectedTeam;
  // Apply format eligibility before the squad reaches any role grouping or player card.
  const teamPlayers = players.filter(
    (p) => p.teamId === activeDisplayTeam.id &&
      (activeDisplayTeam.league !== 'International' || !p.retiredFormats?.includes(format))
  );

  const handleSyncSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = customTeamInput.trim() || activeDisplayTeam.name;
    await onSyncNewTeam(target);
    setCustomTeamInput('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pb-5 border-b border-white/12">
        <div className="flex items-center gap-2.5 overflow-x-auto pb-1 xl:pb-0">
          {intlTeams.map((t) => {
            const active = t.id === activeDisplayTeam.id;
            return (
              <button
                key={t.id}
                type="button"
                title={t.name}
                onClick={() => onSelectTeam(t)}
                className={`flex flex-col items-center justify-center w-14 h-14 rounded-2xl transition-all shrink-0 border backdrop-blur-xl ${
                  active
                    ? 'bg-emerald-500/20 border-emerald-400/80 text-white shadow-lg shadow-emerald-950/30'
                    : 'bg-[#090F1A]/45 text-slate-300 border-white/12 hover:border-white/30 hover:text-white'
                }`}
              >
                <TeamLogo team={t} size="sm" />
                <span className="font-mono text-[10px] font-bold mt-0.5">{t.shortCode}</span>
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSyncSubmit} className="flex items-center gap-2 shrink-0">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-slate-300 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={customTeamInput}
              onChange={(e) => setCustomTeamInput(e.target.value)}
              placeholder="Sync any nation (e.g. Sri Lanka)..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-[#090F1A]/50 backdrop-blur-xl border border-white/15 rounded-lg text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-400"
            />
          </div>
          <button
            type="submit"
            disabled={isSyncingTeam}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#090F1A]/50 backdrop-blur-xl border border-white/15 text-xs font-semibold text-white hover:border-emerald-400 transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncingTeam ? 'animate-spin text-emerald-400' : ''}`} />
            <span>{isSyncingTeam ? 'Syncing Stats...' : 'Auto-Sync Squad'}</span>
          </button>
        </form>
      </div>

      {syncError && (
        <div className="p-3 rounded-xl bg-red-500/15 backdrop-blur-md border border-red-500/35 text-xs text-red-200">
          {syncError}
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-[#090F1A]/48 backdrop-blur-xl border border-white/12">
        <div className="flex items-center gap-4">
          <TeamLogo team={activeDisplayTeam} size="lg" />
          <div>
            <div className="text-xs text-slate-300 flex items-center gap-2">
              <Globe2 className="w-3.5 h-3.5 text-emerald-400" />
              <span>{activeDisplayTeam.league === 'International' ? 'International Player Pool' : 'Franchise Player Pool'}</span>
              <span aria-hidden="true">·</span>
              <span>Captain: {activeDisplayTeam.captainByFormat?.[format] || (activeDisplayTeam.league === 'International' ? 'Not verified' : activeDisplayTeam.captain)}</span>
              {activeDisplayTeam.viceCaptainByFormat?.[format] && <><span aria-hidden="true">·</span><span>Vice-captain: {activeDisplayTeam.viceCaptainByFormat[format]}</span></>}
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{teamPlayers.length} Players</span>
            </div>
            <h2 className="font-display text-3xl font-bold text-white mt-1">
              {activeDisplayTeam.name} — Role-Separated Pitch Matrix
            </h2>
            <p className="text-xs text-slate-300 mt-1">
              Evaluated against <span className="text-white">{stadium.name}</span> ({stadium.soilType} · {weather} · {format} · {matchTime} · {inningsOrder}).
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0 self-start sm:self-center">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-black/35 border border-white/12">
            {(['Day', 'Night'] as MatchTime[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => onChangeMatchTime(t)}
                className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors flex items-center gap-1 ${
                  matchTime === t
                    ? 'bg-emerald-500 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {t === 'Day' ? <Sun className="w-3 h-3" /> : <Moon className="w-3 h-3" />}
                <span>{t}</span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-black/35 border border-white/12">
            {(['Batting 1st', 'Batting 2nd'] as InningsOrder[]).map((ord) => (
              <button
                key={ord}
                type="button"
                onClick={() => onChangeInningsOrder(ord)}
                className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                  inningsOrder === ord
                    ? 'bg-amber-400 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {ord === 'Batting 1st' ? 'Bat 1st' : 'Bat 2nd'}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              if (activeDisplayTeam.id !== selectedTeam.id) {
                onSelectTeam(activeDisplayTeam);
              }
              onGoToGround();
            }}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 text-xs font-bold hover:bg-emerald-400 transition-colors whitespace-nowrap shrink-0"
          >
            <span>Auto-Pick Best XI</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {syncSources.length > 0 && (
        <div className="px-4 py-2.5 rounded-xl bg-[#090F1A]/48 backdrop-blur-xl border border-white/12 text-xs text-slate-300 flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="text-emerald-400 font-medium">Real-Time Google Search Sources:</span>
          {syncSources.slice(0, 4).map((src, i) => (
            <a
              key={i}
              href={src.url}
              target="_blank"
              rel="noreferrer"
              className="hover:text-white underline truncate max-w-[220px]"
            >
              {src.title || src.url}
            </a>
          ))}
        </div>
      )}

      <CategorizedSquadSection
        team={activeDisplayTeam}
        players={teamPlayers}
        stadium={stadium}
        weather={weather}
        format={format}
        matchTime={matchTime}
        inningsOrder={inningsOrder}
        onInspectPlayer={onInspectPlayer}
      />
    </div>
  );
}
