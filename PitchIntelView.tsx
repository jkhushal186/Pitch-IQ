import { useState } from 'react';
import {
  Search,
  Wind,
  Droplets,
  Compass,
  RefreshCw,
  ArrowUpRight,
  SlidersHorizontal,
  Sun,
  Moon,
} from 'lucide-react';
import {
  CricketFormat,
  GroundedSource,
  InningsOrder,
  MatchTime,
  PitchStrip,
  Player,
  Stadium,
  Team,
  WeatherCondition,
} from './cricket';
import {
  classifyPlayer,
  computePlayerPitchFit,
  evaluatePlayerAcrossStrips,
} from './pitchEngine';
import { PlayerAvatar } from './PlayerAvatar';
import { TeamLogo } from './TeamLogo';

interface PitchIntelViewProps {
  stadiums: Stadium[];
  selectedStadium: Stadium;
  strips: PitchStrip[];
  activeStrip: PitchStrip;
  onSelectStrip: (stripId: string) => void;
  onSelectStadium: (stadium: Stadium) => void;
  onAddOrUpdateStadium: (stadium: Stadium, sources?: GroundedSource[]) => void;
  teams: Team[];
  selectedTeam: Team;
  onSelectTeam: (team: Team) => void;
  players: Player[];
  format: CricketFormat;
  onChangeFormat: (fmt: CricketFormat) => void;
  weather: WeatherCondition;
  onChangeWeather: (w: WeatherCondition) => void;
  matchTime: MatchTime;
  onChangeMatchTime: (t: MatchTime) => void;
  inningsOrder: InningsOrder;
  onChangeInningsOrder: (o: InningsOrder) => void;
  onInspectPlayer: (player: Player) => void;
  onGoToGround: () => void;
  stadiumSources: GroundedSource[];
}

const REGIONS = [
  'All',
  'India',
  'Australia',
  'England',
  'South Africa',
  'New Zealand',
  'Pakistan',
  'Sri Lanka',
  'UAE',
  'West Indies',
] as const;

const WEATHERS: WeatherCondition[] = [
  'Clear & Hot',
  'Overcast & Humid',
  'Dew-Heavy Night',
  'Windy Coastal',
  'Cool Crisp',
];

const RED_CLAY_IMG = '/src/assets/images/pitch_red_clay_macro_1797519522318.jpg';
const BLACK_SOIL_IMG = '/src/assets/images/pitch_black_soil_macro_1797519521666.jpg';

export function PitchIntelView({
  stadiums,
  selectedStadium,
  strips,
  activeStrip,
  onSelectStrip,
  onSelectStadium,
  onAddOrUpdateStadium,
  teams,
  selectedTeam,
  onSelectTeam,
  players,
  format,
  onChangeFormat,
  weather,
  onChangeWeather,
  matchTime,
  onChangeMatchTime,
  inningsOrder,
  onChangeInningsOrder,
  onInspectPlayer,
  onGoToGround,
  stadiumSources,
}: PitchIntelViewProps) {
  const [regionFilter, setRegionFilter] = useState<string>('All');
  const [stadiumSearch, setStadiumSearch] = useState('');
  const [syncingStadium, setSyncingStadium] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [playerPoolMode, setPlayerPoolMode] = useState<'team' | 'global'>('team');
  const [roleGroup, setRoleGroup] = useState<
    'All' | 'BatLHB' | 'BatRHB' | 'AllRounder' | 'Pace' | 'Spin'
  >('All');
  const [pitchMapType, setPitchMapType] = useState<'Pace' | 'Spin'>('Pace');
  const [selectedLength, setSelectedLength] = useState<'Yorker' | 'Full' | 'Good length' | 'Short' | 'Bouncer'>('Good length');

  const filteredStadiums = stadiums.filter((s) => {
    const matchesRegion = regionFilter === 'All' || s.region === regionFilter;
    const matchesText =
      !stadiumSearch.trim() ||
      s.name.toLowerCase().includes(stadiumSearch.toLowerCase()) ||
      s.city.toLowerCase().includes(stadiumSearch.toLowerCase()) ||
      s.country.toLowerCase().includes(stadiumSearch.toLowerCase());
    return matchesRegion && matchesText;
  });

  const handleLiveStadiumSync = async () => {
    const query = stadiumSearch.trim() || selectedStadium.name;
    if (!query) return;
    setSyncingStadium(true);
    setSyncError(null);
    try {
      const res = await fetch('/api/cricket/sync-stadium', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to sync stadium');
      if (data.stadium) {
        onAddOrUpdateStadium(data.stadium, data.sources || []);
        setStadiumSearch('');
      }
    } catch (err: any) {
      setSyncError(err?.message || 'Unable to sync live stadium telemetry');
    } finally {
      setSyncingStadium(false);
    }
  };

  const soilPhoto =
    selectedStadium.soilType === 'Black Cotton' || selectedStadium.soilType === 'Alluvial'
      ? BLACK_SOIL_IMG
      : RED_CLAY_IMG;

  const candidatePlayers =
    playerPoolMode === 'team'
      ? players.filter((p) => p.teamId === selectedTeam.id)
      : players;

  const filteredCandidates = candidatePlayers.filter((p) => {
    const cls = classifyPlayer(p);
    if (roleGroup === 'All') return true;
    if (roleGroup === 'BatLHB') return cls.category === 'Batsman' && cls.batHand === 'LHB';
    if (roleGroup === 'BatRHB') return cls.category === 'Batsman' && cls.batHand === 'RHB';
    if (roleGroup === 'AllRounder') return cls.category === 'All-Rounder';
    if (roleGroup === 'Pace') return cls.category === 'Bowler' && cls.bowlType === 'Pace';
    if (roleGroup === 'Spin') return cls.category === 'Bowler' && cls.bowlType === 'Spin';
    return true;
  });

  const rankedPlayers = filteredCandidates
    .map((player) => ({
      player,
      cls: classifyPlayer(player),
      fit: computePlayerPitchFit(player, selectedStadium, weather, format, matchTime, inningsOrder),
      stripEval: evaluatePlayerAcrossStrips(
        player,
        selectedStadium,
        weather,
        format,
        matchTime,
        inningsOrder
      ),
    }))
    .sort((a, b) => b.fit.overallScore - a.fit.overallScore);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-white/12">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
          {REGIONS.map((reg) => (
            <button
              key={reg}
              type="button"
              onClick={() => setRegionFilter(reg)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 backdrop-blur-md ${
                regionFilter === reg
                  ? 'bg-emerald-500 text-slate-950 font-semibold'
                  : 'bg-[#090F1A]/45 text-slate-200 hover:text-white border border-white/12 hover:border-white/25'
              }`}
            >
              {reg}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-slate-300 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={stadiumSearch}
              onChange={(e) => setStadiumSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleLiveStadiumSync();
              }}
              placeholder="Search or sync any stadium..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-[#090F1A]/50 backdrop-blur-xl border border-white/15 rounded-lg text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-400"
            />
          </div>
          <button
            type="button"
            onClick={handleLiveStadiumSync}
            disabled={syncingStadium}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#090F1A]/50 backdrop-blur-xl border border-white/15 text-slate-100 hover:border-emerald-400 hover:text-white transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncingStadium ? 'animate-spin text-emerald-400' : ''}`} />
            <span>{syncingStadium ? 'Syncing...' : 'Sync Venue'}</span>
          </button>
        </div>
      </div>

      {syncError && (
        <div className="p-3 rounded-xl bg-red-500/15 backdrop-blur-md border border-red-500/35 text-xs text-red-200">
          {syncError}
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {filteredStadiums.slice(0, stadiumSearch.trim() ? 12 : 6).map((s) => {
          const active = s.id === selectedStadium.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                onSelectStadium(s);
                onChangeWeather(s.defaultWeather);
              }}
              className={`text-left p-3 rounded-xl border backdrop-blur-xl transition-all ${
                active
                  ? 'bg-emerald-500/18 border-emerald-400/75 text-white shadow-lg shadow-emerald-950/25'
                  : 'bg-[#090F1A]/42 border-white/10 text-slate-200 hover:border-white/25 hover:bg-[#0D1626]/60 hover:text-white'
              }`}
            >
              <div className="text-xs font-semibold truncate">{s.name}</div>
              <div className="text-[11px] text-slate-300 truncate mt-0.5">
                {s.city} · {s.soilType}
              </div>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 relative rounded-2xl overflow-hidden border border-white/12 bg-[#090F1A]/48 backdrop-blur-xl flex flex-col justify-between min-h-[340px]">
          <img
            key={selectedStadium.id}
            src={`/api/cricket/stadium-photo?name=${encodeURIComponent(selectedStadium.name)}&city=${encodeURIComponent(selectedStadium.city)}&country=${encodeURIComponent(selectedStadium.country)}`}
            alt={`${selectedStadium.name}, ${selectedStadium.city}`}
            onError={(event) => { event.currentTarget.style.opacity = "0"; }}
            className="absolute inset-0 w-full h-full object-cover opacity-35 transition-opacity duration-300"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#060A12]/85 via-[#060A12]/45 to-[#060A12]/25" />

          <div className="relative z-10 p-6 flex flex-wrap items-center justify-between gap-4">
            <div className="text-xs text-slate-200 flex items-center gap-2">
              <span>{selectedStadium.city}, {selectedStadium.country}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                Cap {selectedStadium.capacity.toLocaleString()}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {selectedStadium.dimensionsMeters.straight}m × {selectedStadium.dimensionsMeters.square}m
              </span>
            </div>

            <button
              type="button"
              onClick={onGoToGround}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-500 text-slate-950 text-xs font-bold hover:bg-emerald-400 transition-colors whitespace-nowrap shrink-0"
            >
              <span>Build Playing XI Here</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="relative z-10 p-6 pt-12 space-y-4">
            <div>
              <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-white text-balance">
                {selectedStadium.name}
              </h1>
              <p className="text-sm text-slate-200 mt-2 max-w-2xl leading-relaxed">
                {selectedStadium.curatorNotes}
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-white/12">
              <div>
                <div className="text-[11px] text-slate-300">Primary Soil</div>
                <div className="font-display text-xl font-bold text-amber-400 mt-0.5">
                  {selectedStadium.soilType}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-300">Avg 1st Innings ({format})</div>
                <div className="font-mono text-xl font-semibold text-white tabular-nums mt-0.5">
                  {selectedStadium.avgFirstInnings[format]}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-300">Pace vs Spin Wickets</div>
                <div className="font-mono text-xl font-semibold text-white tabular-nums mt-0.5">
                  {selectedStadium.paceVsSpinWicketPct.pace}% / {selectedStadium.paceVsSpinWicketPct.spin}%
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-300">Dew / Wind</div>
                <div className="font-mono text-xl font-semibold text-emerald-400 tabular-nums mt-0.5">
                  {selectedStadium.dewProbability}% · {selectedStadium.windSpeedKmh}km/h
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-white/12 bg-[#090F1A]/48 backdrop-blur-xl overflow-hidden flex flex-col">
          <div className="relative h-44 w-full overflow-hidden border-b border-white/12">
            <img
              src={soilPhoto}
              alt={`${selectedStadium.soilType} pitch surface`}
              className="w-full h-full object-cover opacity-85"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#090F1A]/90 via-transparent to-black/25" />
            <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between">
              <div>
                <div className="text-[11px] text-slate-200">Pitch Surface Composition</div>
                <div className="font-display text-2xl font-bold text-white">
                  {selectedStadium.soilType} Deck
                </div>
              </div>
              <span className="font-mono text-xs text-amber-300 tabular-nums">
                Batting True {selectedStadium.battingTrueIndex}/100
              </span>
            </div>
          </div>

          <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-300 font-medium">
                  Select Ground Pitch ({strips.length} Strips)
                </span>
                <span className="font-mono text-emerald-400">{activeStrip.name}</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {strips.map((strip) => {
                  const isStripActive = strip.id === activeStrip.id;
                  return (
                    <button
                      key={strip.id}
                      type="button"
                      onClick={() => onSelectStrip(strip.id)}
                      className={`p-2 rounded-xl border text-left transition-all ${
                        isStripActive
                          ? 'bg-emerald-500/20 border-emerald-400/75 text-white'
                          : 'bg-black/28 border-white/10 text-slate-300 hover:border-white/25 hover:text-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono text-[11px] font-bold">
                          Strip {strip.stripNumber}
                        </span>
                        <span className="text-[10px] text-amber-300">{strip.soilType}</span>
                      </div>
                      <div className="text-[10px] text-slate-400 truncate mt-0.5">
                        B {strip.bounceIndex} · T {strip.turnIndex} · Sw {strip.swingIndex}
                      </div>
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-slate-200 leading-relaxed pt-1">
                {activeStrip.character}
              </p>
            </div>

            <div className="space-y-3">
              {[
                { label: 'Bounce & Carry', value: selectedStadium.bounceIndex, color: 'bg-emerald-500' },
                { label: 'Spin & Grip Turn', value: selectedStadium.turnIndex, color: 'bg-amber-500' },
                { label: 'Lateral Swing & Seam', value: selectedStadium.swingIndex, color: 'bg-sky-500' },
                { label: 'True Batting Pace', value: selectedStadium.battingTrueIndex, color: 'bg-slate-200' },
              ].map((metric) => (
                <div key={metric.label}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-slate-200">{metric.label}</span>
                    <span className="font-mono tabular-nums text-white font-medium">
                      {metric.value}/100
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${metric.color}`}
                      style={{ width: `${metric.value}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {stadiumSources.length > 0 && (
              <div className="pt-2 border-t border-white/10 text-[11px] text-slate-300 flex flex-wrap gap-x-3 gap-y-1">
                <span>Live Grounded Sources:</span>
                {stadiumSources.slice(0, 3).map((src, i) => (
                  <a
                    key={i}
                    href={src.url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-emerald-400 hover:underline truncate max-w-[180px]"
                  >
                    {src.title || src.url}
                  </a>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <section className="rounded-2xl border border-sky-400/25 bg-gradient-to-br from-[#0b1723]/95 to-[#07101b]/95 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="text-[10px] uppercase tracking-[0.2em] text-sky-300 font-semibold flex items-center gap-2">
              <Compass className="w-3.5 h-3.5" /> Pitch movement lab
            </div>
            <h2 className="text-lg font-bold text-white mt-1">3D pitch map · bowling length zones</h2>
            <p className="text-[11px] text-slate-400 mt-1">{selectedStadium.name} · {activeStrip.name} · {format}</p>
          </div>
          <div className="flex rounded-lg bg-black/40 border border-white/10 p-1">
            {(['Pace', 'Spin'] as const).map((type) => (
              <button key={type} type="button" onClick={() => setPitchMapType(type)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${pitchMapType === type ? 'bg-sky-300 text-slate-950' : 'text-slate-300 hover:text-white'}`}>
                {type}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 items-center">
          <div className="lg:col-span-3 rounded-xl border border-white/10 bg-[#07101a] p-3 sm:p-4">
            <div className="text-[10px] text-slate-400 text-center mb-2">BOWLER END</div>
            <div className="mx-auto max-w-[420px] py-3">
              <div className="relative mx-auto w-[72%] h-[260px] sm:h-[290px]"
                style={{ perspective: '850px' }}>
                <div className="absolute inset-0 rounded-[42%] border border-emerald-200/20 bg-gradient-to-b from-[#245c43] to-[#102d25]"
                  style={{ transform: 'rotateX(18deg) scaleX(1.12)' }} />
                <div className="absolute inset-x-[17%] top-2 bottom-2 flex flex-col overflow-hidden rounded-md border-2 border-amber-100/60 shadow-[0_12px_35px_rgba(0,0,0,.45)]"
                  style={{ transform: 'perspective(650px) rotateX(7deg)' }}>
                  {([
                    { id: 'Yorker', label: 'YORKER', hint: 'At the base of stumps', tone: 'bg-rose-500/55' },
                    { id: 'Full', label: 'FULL', hint: 'Full / half-volley', tone: 'bg-amber-400/50' },
                    { id: 'Good length', label: 'GOOD LENGTH', hint: 'Stock length area', tone: 'bg-emerald-400/50' },
                    { id: 'Short', label: 'SHORT', hint: 'Back of a length', tone: 'bg-sky-400/50' },
                    { id: 'Bouncer', label: 'BOUNCER', hint: 'Short-pitched', tone: 'bg-violet-400/50' },
                  ] as const).map((zone) => (
                    <button key={zone.id} type="button" onClick={() => setSelectedLength(zone.id)}
                      className={`relative flex-1 border-b border-white/30 px-1 flex flex-col items-center justify-center transition-all ${zone.tone} ${selectedLength === zone.id ? 'ring-2 ring-inset ring-white brightness-125' : 'opacity-75 hover:opacity-100'}`}>
                      <span className="text-[10px] sm:text-xs font-black tracking-wider text-white drop-shadow">{zone.label}</span>
                      <span className="text-[8px] sm:text-[9px] text-white/90">{zone.hint}</span>
                      {selectedLength === zone.id && <span className="absolute right-1 top-1 text-[8px] text-white">SELECTED</span>}
                    </button>
                  ))}
                </div>
                <div className="absolute -left-8 top-1/2 -translate-y-1/2 -rotate-90 text-[8px] tracking-widest text-slate-400">PITCH LENGTH</div>
              </div>
            </div>
            <div className="text-[10px] text-slate-400 text-center mt-1">BATTER END · Select any zone to inspect it</div>
          </div>
          <div className="lg:col-span-2 space-y-3">
            <div className="rounded-xl border border-white/10 bg-black/25 p-4">
              <div className="text-[10px] uppercase tracking-widest text-slate-400">Selected delivery zone</div>
              <div className="text-xl font-bold text-white mt-1">{selectedLength}</div>
              <div className="text-xs text-sky-200 mt-1">{pitchMapType} bowling · {activeStrip.soilType}</div>
              <div className="mt-4 space-y-3">
                {[
                  { label: pitchMapType === 'Pace' ? 'Bounce / carry' : 'Turn / grip', value: pitchMapType === 'Pace' ? activeStrip.bounceIndex : activeStrip.turnIndex },
                  { label: pitchMapType === 'Pace' ? 'Seam / swing support' : 'Surface hold', value: pitchMapType === 'Pace' ? activeStrip.swingIndex : Math.round((activeStrip.turnIndex + (100 - activeStrip.battingTrueIndex)) / 2) },
                  { label: 'Batting true index', value: activeStrip.battingTrueIndex },
                ].map((metric) => (
                  <div key={metric.label}>
                    <div className="flex justify-between text-[11px] mb-1"><span className="text-slate-300">{metric.label}</span><span className="font-mono text-white">{metric.value}/100</span></div>
                    <div className="h-1.5 rounded-full bg-white/10 overflow-hidden"><div className="h-full rounded-full bg-sky-400" style={{ width: `${Math.max(0, Math.min(100, metric.value))}%` }} /></div>
                  </div>
                ))}
              </div>
            </div>
            <div className="rounded-lg border border-amber-300/20 bg-amber-300/5 px-3 py-2.5 text-[11px] text-amber-100/90 leading-relaxed">
              Venue-condition model only. These indices describe the selected strip's surface profile; they are not delivery-level wicket, run or batter-response records. Verified ball-by-ball data will be needed for actual outcomes by length.
            </div>
          </div>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-2xl bg-[#090F1A]/48 backdrop-blur-xl border border-white/12">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-1.5">
            <SlidersHorizontal className="w-4 h-4 text-slate-300 mr-1" />
            <span className="text-xs text-slate-300">Format:</span>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-black/35 border border-white/12">
              {(['T20', 'ODI', 'Test'] as CricketFormat[]).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => onChangeFormat(fmt)}
                  className={`px-3 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    format === fmt
                      ? 'bg-emerald-500 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {fmt}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Droplets className="w-4 h-4 text-sky-400" />
            <span className="text-xs text-slate-300">Weather:</span>
            <select
              value={weather}
              onChange={(e) => onChangeWeather(e.target.value as WeatherCondition)}
              className="bg-black/35 border border-white/12 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-400"
            >
              {WEATHERS.map((w) => (
                <option key={w} value={w} className="bg-[#090F1A]">
                  {w}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-black/35 border border-white/12">
            {(['Day', 'Night'] as MatchTime[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => onChangeMatchTime(t)}
                className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors flex items-center gap-1 whitespace-nowrap shrink-0 ${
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
                className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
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

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-black/35 border border-white/12">
            <button
              type="button"
              onClick={() => setPlayerPoolMode('team')}
              className={`px-3 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                playerPoolMode === 'team'
                  ? 'bg-white/15 text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {selectedTeam.shortCode} Squad
            </button>
            <button
              type="button"
              onClick={() => setPlayerPoolMode('global')}
              className={`px-3 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                playerPoolMode === 'global'
                  ? 'bg-white/15 text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              All Global Players
            </button>
          </div>

          {playerPoolMode === 'team' && (
            <div className="flex items-center gap-2">
              <TeamLogo team={selectedTeam} size="sm" />
              <select
                value={selectedTeam.id}
                onChange={(e) => {
                  const found = teams.find((t) => t.id === e.target.value);
                  if (found) onSelectTeam(found);
                }}
                className="bg-black/35 border border-white/12 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-400"
              >
                {teams.map((t) => (
                  <option key={t.id} value={t.id} className="bg-[#090F1A]">
                    {t.name} ({t.shortCode})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-white/12 bg-[#090F1A]/48 backdrop-blur-xl overflow-hidden">
        <div className="p-5 border-b border-white/10 flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-2xl font-bold text-white">
                Best Cricketers for {selectedStadium.name}
              </h2>
              <p className="text-xs text-slate-300 mt-0.5">
                Ranked by {selectedStadium.soilType} soil, {weather.toLowerCase()}, {matchTime} lights, and {inningsOrder} splits ({format}).
              </p>
            </div>
            <div className="text-xs text-slate-300 flex items-center gap-3 shrink-0">
              <span className="flex items-center gap-1">
                <Compass className="w-3.5 h-3.5 text-emerald-400" />
                {selectedStadium.soilType}
              </span>
              <span className="flex items-center gap-1">
                {matchTime === 'Day' ? (
                  <Sun className="w-3.5 h-3.5 text-amber-400" />
                ) : (
                  <Moon className="w-3.5 h-3.5 text-sky-400" />
                )}
                {matchTime} · {inningsOrder}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {(
              [
                { id: 'All', label: 'All Roles' },
                { id: 'BatLHB', label: 'Batsmen · Left-Hand' },
                { id: 'BatRHB', label: 'Batsmen · Right-Hand' },
                { id: 'AllRounder', label: 'All-Rounders' },
                { id: 'Pace', label: 'Pace Bowlers' },
                { id: 'Spin', label: 'Spin Bowlers' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setRoleGroup(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 border ${
                  roleGroup === tab.id
                    ? 'bg-emerald-500 text-slate-950 border-emerald-400 font-semibold'
                    : 'bg-black/32 text-slate-300 border-white/12 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-black/30 text-slate-300 border-b border-white/10">
              <tr>
                <th className="py-3 px-4 font-medium">Rank & Player</th>
                <th className="py-3 px-3 font-medium">Role & Hand / Type</th>
                <th className="py-3 px-3 font-medium text-right">Strip {activeStrip.stripNumber} Fit</th>
                <th className="py-3 px-3 font-medium">Best Pitch at Ground</th>
                <th className="py-3 px-3 font-medium">Day vs Night ({format})</th>
                <th className="py-3 px-3 font-medium">Bat 1st vs 2nd ({format})</th>
                <th className="py-3 px-3 font-medium text-right">{format} Career</th>
                <th className="py-3 px-4 font-medium">Tactical Edge</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              {rankedPlayers.map(({ player, cls, fit, stripEval }, index) => {
                const st = player.stats[format];
                const isBowler = cls.category === 'Bowler';
                const isOnBestStrip = stripEval.bestStrip.id === activeStrip.id;
                const sit = fit.situational;

                return (
                  <tr
                    key={`${player.id}-${index}`}
                    onClick={() => onInspectPlayer(player)}
                    className="hover:bg-white/6 cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-xs text-slate-400 w-5 tabular-nums">
                          {String(index + 1).padStart(2, '0')}
                        </span>
                        <PlayerAvatar
                          name={player.name}
                          wikiSlug={player.wikiSlug}
                          jerseyNumber={player.jerseyNumber}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <div className="font-semibold text-white truncate">
                            {player.name}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {player.country} · #{player.jerseyNumber}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-slate-200 whitespace-nowrap">
                      <span>{player.role}</span>
                      <span className="text-slate-500 mx-1.5">·</span>
                      <span className={cls.batHand === 'LHB' ? 'text-amber-400' : 'text-sky-400'}>
                        {cls.batHand}
                      </span>
                      {cls.bowlType !== 'None' && (
                        <>
                          <span className="text-slate-500 mx-1.5">·</span>
                          <span className={cls.bowlType === 'Spin' ? 'text-emerald-400' : 'text-slate-200'}>
                            {cls.bowlType}
                          </span>
                        </>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-semibold tabular-nums">
                      <span
                        className={
                          fit.overallScore >= 92
                            ? 'text-emerald-400'
                            : fit.overallScore >= 85
                            ? 'text-amber-400'
                            : 'text-slate-200'
                        }
                      >
                        {fit.overallScore}/100
                      </span>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className={isOnBestStrip ? 'text-emerald-400 font-semibold' : 'text-amber-300 font-medium'}>
                        Strip {stripEval.bestStrip.stripNumber} · {stripEval.bestStrip.soilType}
                      </span>
                      <span className="font-mono text-slate-300 ml-1.5 tabular-nums">
                        ({stripEval.bestScore})
                      </span>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap font-mono text-[11px] tabular-nums">
                      <div className={matchTime === 'Day' ? 'text-amber-300 font-semibold' : 'text-slate-400'}>
                        D:{' '}
                        {isBowler
                          ? `${sit.day.economy.toFixed(2)}E · ${sit.day.average.toFixed(1)}A`
                          : `${sit.day.average.toFixed(1)}A · ${sit.day.strikeRate.toFixed(0)}SR`}
                      </div>
                      <div className={matchTime === 'Night' ? 'text-sky-300 font-semibold' : 'text-slate-400'}>
                        N:{' '}
                        {isBowler
                          ? `${sit.night.economy.toFixed(2)}E · ${sit.night.average.toFixed(1)}A`
                          : `${sit.night.average.toFixed(1)}A · ${sit.night.strikeRate.toFixed(0)}SR`}
                      </div>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap font-mono text-[11px] tabular-nums">
                      <div className={inningsOrder === 'Batting 1st' ? 'text-emerald-300 font-semibold' : 'text-slate-400'}>
                        1st:{' '}
                        {isBowler
                          ? `${sit.battingFirst.economy.toFixed(2)}E · ${sit.battingFirst.average.toFixed(1)}A`
                          : `${sit.battingFirst.average.toFixed(1)}A · ${sit.battingFirst.strikeRate.toFixed(0)}SR`}
                      </div>
                      <div className={inningsOrder === 'Batting 2nd' ? 'text-amber-300 font-semibold' : 'text-slate-400'}>
                        2nd:{' '}
                        {isBowler
                          ? `${sit.battingSecond.economy.toFixed(2)}E · ${sit.battingSecond.average.toFixed(1)}A`
                          : `${sit.battingSecond.average.toFixed(1)}A · ${sit.battingSecond.strikeRate.toFixed(0)}SR`}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-200 whitespace-nowrap">
                      {isBowler
                        ? `${st.wickets}w · ${st.economy ? st.economy.toFixed(2) : '—'}`
                        : `${st.runs.toLocaleString()}r · ${st.strikeRate ? st.strikeRate.toFixed(0) : '—'}`}
                    </td>
                    <td className="py-3 px-4 text-slate-300 max-w-xs truncate">
                      {player.strengths[0] || player.recentForm}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
