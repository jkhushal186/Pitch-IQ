import { useMemo } from 'react';
import { ArrowUpRight, Compass, Droplets, Moon, RefreshCw, Sun, Trophy, Video } from 'lucide-react';
import {
  CricketFormat,
  GroundedSource,
  InningsOrder,
  LeagueType,
  MatchTime,
  Player,
  Stadium,
  Team,
  WeatherCondition,
} from '../types/cricket';
import { buildInstantPlayingXI, resolveStadiumWithStrip } from '../utils/pitchEngine';
import { CategorizedSquadSection } from './CategorizedSquadSection';
import { PlayerAvatar } from './PlayerAvatar';
import { TeamLogo } from './TeamLogo';

interface LeagueHubViewProps {
  league: Extract<LeagueType, 'IPL' | 'SA20'>;
  teams: Team[];
  selectedTeam: Team;
  onSelectTeam: (team: Team) => void;
  stadiums: Stadium[];
  selectedStadium: Stadium;
  selectedStripId: string | null;
  onSelectStrip: (stripId: string, venue?: Stadium) => void;
  onSelectStadium: (stadium: Stadium) => void;
  weather: WeatherCondition;
  onChangeWeather: (w: WeatherCondition) => void;
  matchTime: MatchTime;
  onChangeMatchTime: (t: MatchTime) => void;
  inningsOrder: InningsOrder;
  onChangeInningsOrder: (o: InningsOrder) => void;
  players: Player[];
  format: CricketFormat;
  onSyncTeam: (teamName: string) => Promise<void>;
  isSyncingTeam: boolean;
  syncSources: GroundedSource[];
  syncError: string | null;
  onInspectPlayer: (player: Player) => void;
  onOpenTacticalGround: (team: Team, stadium: Stadium) => void;
  onOpenExportStudio: (team: Team, stadium: Stadium) => void;
}

const WEATHERS: WeatherCondition[] = [
  'Dew-Heavy Night',
  'Clear & Hot',
  'Overcast & Humid',
  'Windy Coastal',
  'Cool Crisp',
];

export function LeagueHubView({
  league,
  teams,
  selectedTeam,
  onSelectTeam,
  stadiums,
  selectedStadium,
  selectedStripId,
  onSelectStrip,
  onSelectStadium,
  weather,
  onChangeWeather,
  matchTime,
  onChangeMatchTime,
  inningsOrder,
  onChangeInningsOrder,
  players,
  format,
  onSyncTeam,
  isSyncingTeam,
  syncSources,
  syncError,
  onInspectPlayer,
  onOpenTacticalGround,
  onOpenExportStudio,
}: LeagueHubViewProps) {
  const leagueTeams = useMemo(() => teams.filter((t) => t.league === league), [teams, league]);

  const activeFranchise = useMemo(
    () => (selectedTeam.league === league ? selectedTeam : leagueTeams[0] || selectedTeam),
    [selectedTeam, league, leagueTeams]
  );

  const homeStadium = useMemo(
    () => stadiums.find((s) => s.id === activeFranchise.homeStadiumId) || selectedStadium,
    [stadiums, activeFranchise.homeStadiumId, selectedStadium]
  );

  const rawSelectedStadium = useMemo(
    () => stadiums.find((s) => s.id === selectedStadium.id) || selectedStadium,
    [stadiums, selectedStadium]
  );

  const baseVenue =
    rawSelectedStadium.id === homeStadium.id ||
    leagueTeams.some((t) => t.homeStadiumId === rawSelectedStadium.id)
      ? rawSelectedStadium
      : homeStadium;

  const {
    effectiveStadium: activeVenue,
    strips: venueStrips,
    activeStrip,
  } = useMemo(() => resolveStadiumWithStrip(baseVenue, selectedStripId), [baseVenue, selectedStripId]);

  const franchiseSquad = useMemo(
    () => players.filter((p) => p.teamId === activeFranchise.id),
    [players, activeFranchise.id]
  );

  const bestXIPreview = useMemo(
    () =>
      buildInstantPlayingXI(
        activeFranchise.name,
        activeFranchise.captain,
        franchiseSquad,
        activeVenue,
        weather,
        'T20',
        inningsOrder === 'Batting 1st' ? 'Bat First' : 'Bowl First',
        league,
        matchTime,
        inningsOrder
      ),
    [activeFranchise, franchiseSquad, activeVenue, weather, league, matchTime, inningsOrder]
  );

  const handleFranchiseClick = (team: Team) => {
    onSelectTeam(team);
    const home = stadiums.find((s) => s.id === team.homeStadiumId);
    if (home) {
      onSelectStadium(home);
      onChangeWeather(home.defaultWeather);
    }
  };

  const leagueTitle =
    league === 'IPL' ? 'IPL 2027 · Auction & Trade Hub' : 'SA20 Season 5 · Franchise Hub';
  const leagueSubtitle =
    league === 'IPL'
      ? 'Post–Dec 16 auction squads · Strict 3-overseas Playing XI cap · Role-separated matchups'
      : 'All 6 South African franchises · Highveld & coastal soil intelligence · Instant Best XI';

  return (
    <div className="space-y-6">
      <div className="p-6 rounded-2xl bg-[#090F1A]/48 backdrop-blur-xl border border-white/12 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="text-xs text-amber-400 font-semibold flex items-center gap-2">
            <Trophy className="w-3.5 h-3.5" />
            <span>{league === 'IPL' ? 'Indian Premier League 2027' : 'SA20 League Season 5'}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-slate-200">
              {leagueTeams.length} Franchises
            </span>
            {league === 'IPL' && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-emerald-400">Max 3 Overseas Rule</span>
              </>
            )}
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-white mt-1">
            {leagueTitle}
          </h1>
          <p className="text-xs text-slate-300 mt-1 max-w-2xl">
            {leagueSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={isSyncingTeam}
            onClick={() => onSyncTeam(activeFranchise.name)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-black/35 backdrop-blur-md border border-white/15 text-xs font-semibold text-white hover:border-emerald-400 transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncingTeam ? 'animate-spin text-emerald-400' : ''}`} />
            <span>{isSyncingTeam ? 'Syncing...' : `Sync ${activeFranchise.shortCode}`}</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenTacticalGround(activeFranchise, activeVenue)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 text-xs font-bold hover:bg-emerald-400 transition-colors whitespace-nowrap shrink-0"
          >
            <span>Animated Ground XI</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => onOpenExportStudio(activeFranchise, activeVenue)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-black/35 backdrop-blur-md border border-emerald-400/50 text-emerald-300 text-xs font-semibold hover:bg-emerald-500/20 transition-colors whitespace-nowrap shrink-0"
          >
            <Video className="w-3.5 h-3.5" />
            <span>Export Reel + Voice</span>
          </button>
        </div>
      </div>

      {syncError && (
        <div className="p-3 rounded-xl bg-red-500/15 backdrop-blur-md border border-red-500/35 text-xs text-red-200">
          {syncError}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
        {leagueTeams.map((team) => {
          const active = team.id === activeFranchise.id;
          return (
            <button
              key={team.id}
              type="button"
              title={`${team.name} · Captain ${team.captain}`}
              onClick={() => handleFranchiseClick(team)}
              className={`group flex flex-col items-center justify-center w-16 h-16 sm:w-[70px] sm:h-[70px] rounded-2xl border backdrop-blur-xl transition-all ${
                active
                  ? 'bg-emerald-500/20 border-emerald-400/80 text-white shadow-lg shadow-emerald-950/30 scale-105'
                  : 'bg-[#090F1A]/42 border-white/10 text-slate-300 hover:border-white/30 hover:bg-[#0D1626]/65 hover:text-white'
              }`}
            >
              <TeamLogo team={team} size="sm" />
              <span className="font-mono text-[10px] font-bold tracking-wider mt-1">
                {team.shortCode}
              </span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 p-5 rounded-2xl bg-[#090F1A]/48 backdrop-blur-xl border border-white/12 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <TeamLogo team={activeFranchise} size="md" />
              <div className="min-w-0">
                <div className="text-xs text-slate-300 truncate">
                  {activeFranchise.shortCode} · Captain {activeFranchise.captain} ·{' '}
                  <span className="font-mono tabular-nums">{franchiseSquad.length} Players</span>
                </div>
                <h2 className="font-display text-3xl font-bold text-white truncate mt-0.5">
                  {activeFranchise.name}
                </h2>
              </div>
            </div>
          </div>

          {activeFranchise.auctionSummary && (
            <p className="text-xs text-emerald-200 bg-emerald-500/12 border border-emerald-400/25 rounded-xl p-3 leading-relaxed">
              {activeFranchise.auctionSummary}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-white/10">
            <div>
              <label className="text-[11px] text-slate-300 flex items-center gap-1 mb-1">
                <Compass className="w-3 h-3 text-emerald-400" />
                <span>Match Venue ({activeVenue.soilType})</span>
              </label>
              <select
                value={activeVenue.id}
                onChange={(e) => {
                  const found = stadiums.find((s) => s.id === e.target.value);
                  if (found) {
                    onSelectStadium(found);
                    onChangeWeather(found.defaultWeather);
                  }
                }}
                className="w-full bg-black/35 border border-white/12 rounded-lg px-2.5 py-2 text-xs text-white focus:outline-none focus:border-emerald-400"
              >
                {stadiums.map((s) => (
                  <option key={s.id} value={s.id} className="bg-[#090F1A]">
                    {s.name} ({s.soilType})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[11px] text-slate-300 flex items-center gap-1 mb-1">
                <Droplets className="w-3 h-3 text-sky-400" />
                <span>Weather Condition</span>
              </label>
              <select
                value={weather}
                onChange={(e) => onChangeWeather(e.target.value as WeatherCondition)}
                className="w-full bg-black/35 border border-white/12 rounded-lg px-2.5 py-2 text-xs text-white focus:outline-none focus:border-emerald-400"
              >
                {WEATHERS.map((w) => (
                  <option key={w} value={w} className="bg-[#090F1A]">
                    {w}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[11px] text-slate-300 flex items-center gap-1 mb-1">
                {matchTime === 'Day' ? (
                  <Sun className="w-3 h-3 text-amber-400" />
                ) : (
                  <Moon className="w-3 h-3 text-sky-400" />
                )}
                <span>Match Time</span>
              </label>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-black/35 border border-white/12">
                {(['Day', 'Night'] as MatchTime[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => onChangeMatchTime(t)}
                    className={`py-1 text-xs font-medium rounded-md transition-colors flex items-center justify-center gap-1 ${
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
            </div>

            <div>
              <label className="text-[11px] text-slate-300 block mb-1">Innings Scenario</label>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-black/35 border border-white/12">
                {(['Batting 1st', 'Batting 2nd'] as InningsOrder[]).map((ord) => (
                  <button
                    key={ord}
                    type="button"
                    onClick={() => onChangeInningsOrder(ord)}
                    className={`py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      inningsOrder === ord
                        ? 'bg-amber-400 text-slate-950 font-semibold'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {ord === 'Batting 1st' ? 'Bat 1st' : 'Bat 2nd'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-white/10 space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-300">Ground Pitch Square ({venueStrips.length} Strips)</span>
              <span className="font-mono text-amber-300">{activeStrip.name}</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {venueStrips.map((strip) => {
                const isStripActive = strip.id === activeStrip.id;
                return (
                  <button
                    key={strip.id}
                    type="button"
                    onClick={() => onSelectStrip(strip.id, baseVenue)}
                    className={`px-2 py-1.5 rounded-lg border text-left transition-colors ${
                      isStripActive
                        ? 'bg-emerald-500/20 border-emerald-400/75 text-white'
                        : 'bg-black/28 border-white/10 text-slate-300 hover:border-white/25 hover:text-white'
                    }`}
                  >
                    <div className="font-mono text-[10px] font-bold">Strip {strip.stripNumber}</div>
                    <div className="text-[10px] text-slate-300 truncate">{strip.soilType}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 pt-3 border-t border-white/10 text-xs">
            <div>
              <div className="text-[11px] text-slate-400">Pitch Soil</div>
              <div className="font-semibold text-amber-400 mt-0.5">{activeVenue.soilType}</div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Pace / Spin Wkts</div>
              <div className="font-mono text-white tabular-nums mt-0.5">
                {activeVenue.paceVsSpinWicketPct.pace}% / {activeVenue.paceVsSpinWicketPct.spin}%
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Par T20 Score</div>
              <div className="font-mono text-emerald-400 tabular-nums mt-0.5">
                {bestXIPreview.expectedParScore}
              </div>
            </div>
          </div>

          <p className="text-xs text-slate-300 leading-relaxed">{activeVenue.curatorNotes}</p>
        </div>

        <div className="lg:col-span-7 p-5 rounded-2xl bg-[#090F1A]/48 backdrop-blur-xl border border-white/12 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-white/10">
            <div>
              <h3 className="font-display text-2xl font-bold text-white">
                {activeFranchise.shortCode} Optimal XI · {activeVenue.name}
              </h3>
              <p className="text-xs text-slate-300 flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                <span>
                  <span className="text-amber-300 font-semibold">{matchTime}</span> ·{' '}
                  <span className="text-emerald-400 font-semibold">{inningsOrder}</span>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Toss Edge: <span className="text-white font-semibold">{bestXIPreview.recommendedToss}</span>
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-white tabular-nums">
                  {bestXIPreview.bowlingSplit.paceOvers}ov Pace / {bestXIPreview.bowlingSplit.spinOvers}ov Spin
                </span>
                {bestXIPreview.maxOverseas !== undefined && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-amber-300 tabular-nums">
                      Overseas {bestXIPreview.overseasCount ?? 0}/{bestXIPreview.maxOverseas}
                    </span>
                  </>
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenTacticalGround(activeFranchise, activeVenue)}
              className="text-xs font-semibold text-emerald-400 hover:underline whitespace-nowrap shrink-0"
            >
              Launch Full Animated Ground →
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {bestXIPreview.playingXI.map((xi) => {
              const full = franchiseSquad.find((p) => p.id === xi.playerId || p.name === xi.name);
              return (
                <button
                  key={`${xi.order}-${xi.name}`}
                  type="button"
                  onClick={() => {
                    if (full) onInspectPlayer(full);
                  }}
                  className="text-left px-3 py-2 rounded-xl bg-black/28 border border-white/10 hover:border-emerald-400/60 hover:bg-black/45 transition-colors flex items-center justify-between gap-2.5"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-mono text-[11px] text-slate-400 w-4 tabular-nums shrink-0">
                      {xi.order}
                    </span>
                    <PlayerAvatar
                      name={xi.name}
                      wikiSlug={full?.wikiSlug}
                      jerseyNumber={full?.jerseyNumber}
                      accentColor={activeFranchise.primaryColor}
                      size="xs"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white truncate">
                        {xi.name}
                        {xi.designation ? (
                          <span className="text-amber-400 font-mono text-[10px] ml-1">
                            {xi.designation}
                          </span>
                        ) : null}
                        {full?.overseas ? (
                          <span className="text-sky-300 font-mono text-[10px] ml-1">OS</span>
                        ) : null}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">{xi.role}</div>
                    </div>
                  </div>
                  <span className="font-mono text-xs font-semibold text-emerald-400 tabular-nums shrink-0">
                    {xi.pitchFitScore}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="pt-2 border-t border-white/10 text-xs text-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-amber-400 font-semibold">Impact Sub / 12th Man: </span>
              {bestXIPreview.twelfthMan.name}
            </div>
            <span className="text-[11px] text-slate-400">Click any player for A–Z soil & stats</span>
          </div>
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

      {/* Full Separated Roster: Batsmen (Left/Right) + All-Rounders + Bowlers (Pace/Spin) */}
      <CategorizedSquadSection
        team={activeFranchise}
        players={franchiseSquad}
        stadium={activeVenue}
        weather={weather}
        format={format === 'Test' ? 'T20' : format}
        matchTime={matchTime}
        inningsOrder={inningsOrder}
        showAuctionTags
        onInspectPlayer={onInspectPlayer}
      />
    </div>
  );
}
