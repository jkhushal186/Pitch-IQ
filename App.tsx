import { useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { GLOBAL_STADIUMS } from './stadiums';
import { GLOBAL_TEAMS, INITIAL_PLAYERS } from './teams';
import { IPL_PLAYERS, IPL_TEAMS } from './iplTeams';
import { SA20_PLAYERS, SA20_TEAMS } from './sa20Teams';
import {
  CricketFormat,
  GroundedSource,
  InningsOrder,
  LeagueType,
  MatchAnalysisResult,
  MatchTime,
  Player,
  Stadium,
  Team,
  WeatherCondition,
} from './cricket';
import { buildInstantPlayingXI, resolveStadiumWithStrip } from './pitchEngine';
import { PitchIntelView } from './PitchIntelView';
import { SquadMatrixView } from './SquadMatrixView';
import { TacticalGroundView } from './TacticalGroundView';
import { BroadcastExportStudio } from './BroadcastExportStudio';
import { PlayerDetailModal } from './PlayerDetailModal';
import { LeagueHubView } from './LeagueHubView';
import { OngoingSeriesView } from './OngoingSeriesView';

type AppTab = 'pitch' | 'ipl' | 'sa20' | 'series' | 'squad' | 'ground' | 'export';

const ALL_INITIAL_TEAMS: Team[] = [...GLOBAL_TEAMS, ...IPL_TEAMS, ...SA20_TEAMS];
const ALL_INITIAL_PLAYERS: Player[] = [...INITIAL_PLAYERS, ...IPL_PLAYERS, ...SA20_PLAYERS];

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('pitch');

  const [stadiums, setStadiums] = useState<Stadium[]>(GLOBAL_STADIUMS);
  const [selectedStadiumId, setSelectedStadiumId] = useState<string>(GLOBAL_STADIUMS[0].id);
  const [selectedStripId, setSelectedStripId] = useState<string | null>(null);
  const [stadiumSources, setStadiumSources] = useState<GroundedSource[]>([]);

  const [teams, setTeams] = useState<Team[]>(ALL_INITIAL_TEAMS);
  const [selectedTeamId, setSelectedTeamId] = useState<string>(ALL_INITIAL_TEAMS[0].id);
  const [opponentName, setOpponentName] = useState<string>('Australia');

  const [players, setPlayers] = useState<Player[]>(ALL_INITIAL_PLAYERS);
  const [seriesAnalysisPlayers, setSeriesAnalysisPlayers] = useState<Player[] | null>(null);
  const [format, setFormat] = useState<CricketFormat>('T20');
  const [weather, setWeather] = useState<WeatherCondition>(GLOBAL_STADIUMS[0].defaultWeather);
  const [matchTime, setMatchTime] = useState<MatchTime>('Night');
  const [tossDecision, setTossDecision] = useState<'Bat First' | 'Bowl First'>('Bowl First');
  const inningsOrder: InningsOrder = tossDecision === 'Bat First' ? 'Batting 1st' : 'Batting 2nd';
  const handleInningsOrderChange = (order: InningsOrder) => {
    setTossDecision(order === 'Batting 1st' ? 'Bat First' : 'Bowl First');
  };

  const [aiAnalysisOverride, setAiAnalysisOverride] = useState<{
    key: string;
    result: MatchAnalysisResult;
  } | null>(null);

  const [isSyncingTeam, setIsSyncingTeam] = useState(false);
  const [syncSources, setSyncSources] = useState<GroundedSource[]>([]);
  const [syncError, setSyncError] = useState<string | null>(null);

  const [isAnalyzingXI, setIsAnalyzingXI] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);

  const [inspectedPlayer, setInspectedPlayer] = useState<Player | null>(null);

  const selectedStadium = useMemo(
    () => stadiums.find((s) => s.id === selectedStadiumId) || stadiums[0],
    [stadiums, selectedStadiumId]
  );

  const {
    effectiveStadium,
    strips: stadiumStrips,
    activeStrip,
  } = useMemo(
    () => resolveStadiumWithStrip(selectedStadium, selectedStripId),
    [selectedStadium, selectedStripId]
  );

  const selectedTeam = useMemo(
    () => teams.find((t) => t.id === selectedTeamId) || teams[0],
    [teams, selectedTeamId]
  );

  const activeTeamSquad = useMemo(
    () => seriesAnalysisPlayers
      ? seriesAnalysisPlayers.filter((p) => !p.retiredFormats?.includes(format))
      : players.filter((p) => p.teamId === selectedTeam.id &&
          (selectedTeam.league !== 'International' || !p.retiredFormats?.includes(format))),
    [players, selectedTeam.id, selectedTeam.league, format, seriesAnalysisPlayers]
  );

  const handleAnalyzeSeriesSquad = (teamName: string, seriesFormat: CricketFormat, squadPlayers: Player[]) => {
    if (squadPlayers.length === 0) return;
    let internationalTeam = teams.find((team) => team.name.toLowerCase() === teamName.toLowerCase() && team.league === 'International');
    if (!internationalTeam) {
      internationalTeam = {
        id: `series-${teamName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
        name: teamName,
        shortCode: teamName.slice(0, 3).toUpperCase(),
        type: 'International',
        league: 'International',
        primaryColor: '#0f766e',
        accentColor: '#5eead4',
        homeStadiumId: selectedStadium.id,
        captain: squadPlayers[0].name,
      };
      setTeams((current) => [...current.filter((team) => team.id !== internationalTeam!.id), internationalTeam!]);
    }
    setSeriesAnalysisPlayers(squadPlayers);
    setSelectedTeamId(internationalTeam.id);
    setFormat(seriesFormat);
    setOpponentName(teamName === 'India' ? 'Sri Lanka' : 'India');
    setActiveTab('ground');
  };

  const analysisKey = `${selectedTeam.id}::${selectedStadium.id}::${activeStrip.id}::${format}::${weather}::${matchTime}::${tossDecision}::${opponentName}`;

  const currentAnalysis = useMemo(() => {
    if (aiAnalysisOverride && aiAnalysisOverride.key === analysisKey) {
      return aiAnalysisOverride.result;
    }
    return buildInstantPlayingXI(
      selectedTeam.name,
      selectedTeam.captain,
      activeTeamSquad,
      effectiveStadium,
      weather,
      format,
      tossDecision,
      selectedTeam.league,
      matchTime,
      inningsOrder
    );
  }, [
    aiAnalysisOverride,
    analysisKey,
    selectedTeam.name,
    selectedTeam.captain,
    selectedTeam.league,
    activeTeamSquad,
    effectiveStadium,
    weather,
    format,
    tossDecision,
    matchTime,
    inningsOrder,
  ]);

  const handleSelectStadium = (stadium: Stadium) => {
    if (stadium.id !== selectedStadiumId) {
      setSelectedStadiumId(stadium.id);
      setSelectedStripId(null);
    }
  };

  const handleSelectStrip = (stripId: string, venue?: Stadium) => {
    if (venue && venue.id !== selectedStadiumId) {
      setSelectedStadiumId(venue.id);
    }
    setSelectedStripId(stripId);
  };

  const handleSelectTeamAndVenue = (team: Team, optionalStadium?: Stadium) => {
    setSelectedTeamId(team.id);
    if (optionalStadium) {
      if (optionalStadium.id !== selectedStadiumId) {
        setSelectedStadiumId(optionalStadium.id);
        setSelectedStripId(null);
      }
      setWeather(optionalStadium.defaultWeather);
    } else if (team.league !== 'International') {
      const home = stadiums.find((s) => s.id === team.homeStadiumId);
      if (home) {
        if (home.id !== selectedStadiumId) {
          setSelectedStadiumId(home.id);
          setSelectedStripId(null);
        }
        setWeather(home.defaultWeather);
      }
      if (format === 'Test') setFormat('T20');
    }
  };

  const handleTabChange = (nextTab: AppTab) => {
    setActiveTab(nextTab);
    if (nextTab === 'ipl' && selectedTeam.league !== 'IPL') {
      const firstIpl = teams.find((t) => t.league === 'IPL');
      if (firstIpl) {
        handleSelectTeamAndVenue(firstIpl);
        setOpponentName('Chennai Super Kings');
      }
    } else if (nextTab === 'sa20' && selectedTeam.league !== 'SA20') {
      const firstSa20 = teams.find((t) => t.league === 'SA20');
      if (firstSa20) {
        handleSelectTeamAndVenue(firstSa20);
        setOpponentName('Sunrisers Eastern Cape');
      }
    } else if (nextTab === 'squad' && selectedTeam.league !== 'International') {
      const firstIntl = teams.find((t) => t.league === 'International');
      if (firstIntl) setSelectedTeamId(firstIntl.id);
    }
  };

  const handleAddOrUpdateStadium = (stadium: Stadium, sources: GroundedSource[] = []) => {
    setStadiums((prev) => {
      const idx = prev.findIndex((s) => s.id === stadium.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = stadium;
        return next;
      }
      return [stadium, ...prev];
    });
    setSelectedStadiumId(stadium.id);
    setSelectedStripId(null);
    setWeather(stadium.defaultWeather);
    setStadiumSources(sources);
  };

  const handleSyncTeam = async (targetTeamName: string) => {
    setIsSyncingTeam(true);
    setSyncError(null);
    try {
      const res = await fetch('/api/cricket/sync-team', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ teamName: targetTeamName, format }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to sync team');

      const existing = teams.find(
        (t) =>
          t.name.toLowerCase() === targetTeamName.toLowerCase() ||
          t.shortCode.toLowerCase() === targetTeamName.toLowerCase()
      );

      const teamId =
        existing?.id ||
        (data.team?.name || targetTeamName)
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-');

      let inferredLeague: LeagueType = existing?.league || 'International';
      if (!existing) {
        const lower = (data.team?.name || targetTeamName).toLowerCase();
        if (
          /mumbai|chennai|bengaluru|bangalore|kolkata|sunrisers hyderabad|rajasthan|delhi|punjab|gujarat|lucknow/.test(
            lower
          )
        ) {
          inferredLeague = 'IPL';
        } else if (/cape town|eastern cape|durban|joburg|paarl|pretoria/.test(lower)) {
          inferredLeague = 'SA20';
        }
      }

      const newTeam: Team = {
        id: teamId,
        name: data.team?.name || existing?.name || targetTeamName,
        shortCode: data.team?.shortCode || existing?.shortCode || targetTeamName.slice(0, 3).toUpperCase(),
        type:
          existing?.type ||
          (data.team?.type === 'Franchise' || inferredLeague !== 'International'
            ? 'Franchise'
            : 'International'),
        league: inferredLeague,
        primaryColor: existing?.primaryColor || '#10B981',
        accentColor: existing?.accentColor || '#F59E0B',
        homeStadiumId: existing?.homeStadiumId || selectedStadium.id,
        captain: data.team?.captain || existing?.captain || data.players?.[0]?.name || 'Captain',
        auctionSummary: existing?.auctionSummary,
      };

      const mappedPlayers: Player[] = (data.players || []).map((p: any, idx: number) => ({
        id: `${teamId}-${p.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${idx}`,
        name: p.name,
        teamId,
        country: p.country || newTeam.name,
        jerseyNumber: Number(p.jerseyNumber) || idx + 1,
        role: p.role || 'Middle Order',
        battingStyle: p.battingStyle || 'Right-hand bat',
        bowlingStyle: p.bowlingStyle || 'Right-arm medium',
        wikiSlug: p.wikiSlug || p.name.replace(/\s+/g, '_'),
        recentForm: p.recentForm || 'Active squad player',
        strengths: Array.isArray(p.strengths) ? p.strengths : ['Consistent performer'],
        weaknesses: Array.isArray(p.weaknesses) ? p.weaknesses : ['High-variance swing'],
        phaseImpact: p.phaseImpact || { powerplay: 82, middle: 84, death: 80 },
        soilAffinity: p.soilAffinity || {
          redClay: 84,
          blackCotton: 84,
          alluvial: 86,
          clayLoam: 82,
          sandClay: 84,
        },
        weatherAffinity: p.weatherAffinity || {
          clearHot: 85,
          overcastHumid: 82,
          dewNight: 85,
          windyCoastal: 82,
        },
        stats: p.stats || {
          T20: { matches: 20, runs: 450, average: 28, strikeRate: 135, wickets: 5, economy: 7.8, bowlingAverage: 28 },
          ODI: { matches: 20, runs: 650, average: 35, strikeRate: 92, wickets: 5, economy: 5.5, bowlingAverage: 34 },
          Test: { matches: 10, runs: 500, average: 33, strikeRate: 55, wickets: 5, economy: 3.3, bowlingAverage: 32 },
        },
        lastSyncedAt: data.syncedAt,
      }));

      setTeams((prev) => {
        const idx = prev.findIndex((t) => t.id === teamId);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = newTeam;
          return next;
        }
        return [...prev, newTeam];
      });

      setPlayers((prev) => [...prev.filter((pl) => pl.teamId !== teamId), ...mappedPlayers]);
      setSelectedTeamId(teamId);
      setSyncSources(data.sources || []);
      setAiAnalysisOverride(null);
    } catch (err: any) {
      setSyncError(err?.message || 'Team sync failed');
    } finally {
      setIsSyncingTeam(false);
    }
  };

  const handleRunAiAnalysis = async () => {
    setIsAnalyzingXI(true);
    setAnalyzeError(null);
    try {
      const res = await fetch('/api/cricket/analyze-xi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          team: selectedTeam,
          opponent: opponentName,
          stadium: effectiveStadium,
          format,
          weather,
          matchTime,
          inningsOrder,
          tossDecision,
          squad: activeTeamSquad,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'AI analysis failed');
      setAiAnalysisOverride({ key: analysisKey, result: data });
    } catch (err: any) {
      setAnalyzeError(err?.message || 'Unable to run AI tactical analysis');
    } finally {
      setIsAnalyzingXI(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-transparent text-slate-100 flex flex-col selection:bg-emerald-500/30">
      <div className="fixed inset-0 -z-10 pointer-events-none overflow-hidden">
        <img
          key={selectedStadium.id}
          src={`/api/cricket/stadium-photo?name=${encodeURIComponent(selectedStadium.name)}&city=${encodeURIComponent(selectedStadium.city)}&country=${encodeURIComponent(selectedStadium.country)}`}
          alt={`${selectedStadium.name}, ${selectedStadium.city}`}
          className="w-full h-full object-cover object-center scale-[1.02]"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#05080F]/58 via-[#05080F]/45 to-[#05080F]/76" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_30%,rgba(4,7,13,0.55)_100%)]" />
      </div>

      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-[#060A12]/52 backdrop-blur-xl border-b border-white/10">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => handleTabChange('pitch')}
            className="font-display text-2xl font-extrabold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            PitchIQ
          </button>

          {/* Zone 2: Clean single-line text nav links */}
          <nav className="flex items-center gap-5 lg:gap-7 overflow-x-auto">
            {(
              [
                { id: 'pitch', label: 'Pitch Intel' },
                { id: 'ipl', label: 'IPL 2027' },
                { id: 'sa20', label: 'SA20' },
                { id: 'series', label: 'Ongoing Series' },
                { id: 'squad', label: 'Squads' },
                { id: 'ground', label: 'Ground XI' },
                { id: 'export', label: 'Export Studio' },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleTabChange(tab.id)}
                  className={`py-5 text-sm font-medium transition-colors border-b-2 whitespace-nowrap shrink-0 ${
                    active
                      ? 'text-emerald-400 border-emerald-400'
                      : 'text-slate-300 border-transparent hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="shrink-0 hidden sm:flex items-center">
            <button
              type="button"
              disabled={isSyncingTeam}
              onClick={() => handleSyncTeam(selectedTeam.name)}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 text-xs font-bold hover:bg-emerald-400 transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 shadow-lg shadow-emerald-950/30"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncingTeam ? 'animate-spin' : ''}`} />
              <span>{isSyncingTeam ? 'Syncing...' : 'Sync Live Stats'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="relative z-10 flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-7">
        {activeTab === 'pitch' && (
          <PitchIntelView
            stadiums={stadiums}
            selectedStadium={effectiveStadium}
            strips={stadiumStrips}
            activeStrip={activeStrip}
            onSelectStrip={setSelectedStripId}
            onSelectStadium={handleSelectStadium}
            onAddOrUpdateStadium={handleAddOrUpdateStadium}
            teams={teams}
            selectedTeam={selectedTeam}
            onSelectTeam={(t) => setSelectedTeamId(t.id)}
            players={players}
            format={format}
            onChangeFormat={setFormat}
            weather={weather}
            onChangeWeather={setWeather}
            matchTime={matchTime}
            onChangeMatchTime={setMatchTime}
            inningsOrder={inningsOrder}
            onChangeInningsOrder={handleInningsOrderChange}
            onInspectPlayer={setInspectedPlayer}
            onGoToGround={() => setActiveTab('ground')}
            stadiumSources={stadiumSources}
          />
        )}

        {(activeTab === 'ipl' || activeTab === 'sa20') && (
          <LeagueHubView
            league={activeTab === 'ipl' ? 'IPL' : 'SA20'}
            teams={teams}
            selectedTeam={selectedTeam}
            onSelectTeam={(t) => handleSelectTeamAndVenue(t)}
            stadiums={stadiums}
            selectedStadium={effectiveStadium}
            selectedStripId={selectedStripId}
            onSelectStrip={handleSelectStrip}
            onSelectStadium={handleSelectStadium}
            weather={weather}
            onChangeWeather={setWeather}
            matchTime={matchTime}
            onChangeMatchTime={setMatchTime}
            inningsOrder={inningsOrder}
            onChangeInningsOrder={handleInningsOrderChange}
            players={players}
            format={format}
            onSyncTeam={handleSyncTeam}
            isSyncingTeam={isSyncingTeam}
            syncSources={syncSources}
            syncError={syncError}
            onInspectPlayer={setInspectedPlayer}
            onOpenTacticalGround={(team, stadium) => {
              handleSelectTeamAndVenue(team, stadium);
              setFormat('T20');
              setActiveTab('ground');
            }}
            onOpenExportStudio={(team, stadium) => {
              handleSelectTeamAndVenue(team, stadium);
              setFormat('T20');
              setActiveTab('export');
            }}
          />
        )}

        {activeTab === 'series' && (
          <OngoingSeriesView
            players={players}
            onInspectPlayer={setInspectedPlayer}
            onAnalyzeSquad={handleAnalyzeSeriesSquad}
          />
        )}

        {activeTab === 'squad' && (
          <SquadMatrixView
            teams={teams}
            selectedTeam={selectedTeam}
            onSelectTeam={(t) => setSelectedTeamId(t.id)}
            onSyncNewTeam={handleSyncTeam}
            isSyncingTeam={isSyncingTeam}
            syncSources={syncSources}
            syncError={syncError}
            players={players}
            stadium={effectiveStadium}
            weather={weather}
            format={format}
            matchTime={matchTime}
            onChangeMatchTime={setMatchTime}
            inningsOrder={inningsOrder}
            onChangeInningsOrder={handleInningsOrderChange}
            onInspectPlayer={setInspectedPlayer}
            onGoToGround={() => setActiveTab('ground')}
          />
        )}

        {activeTab === 'ground' && (
          <TacticalGroundView
            teams={teams}
            selectedTeam={selectedTeam}
            onSelectTeam={(t) => handleSelectTeamAndVenue(t)}
            opponentName={opponentName}
            onChangeOpponent={setOpponentName}
            stadiums={stadiums}
            selectedStadium={effectiveStadium}
            strips={stadiumStrips}
            activeStrip={activeStrip}
            onSelectStrip={setSelectedStripId}
            onSelectStadium={handleSelectStadium}
            format={format}
            onChangeFormat={setFormat}
            weather={weather}
            onChangeWeather={setWeather}
            matchTime={matchTime}
            onChangeMatchTime={setMatchTime}
            inningsOrder={inningsOrder}
            tossDecision={tossDecision}
            onChangeToss={setTossDecision}
            players={activeTeamSquad}
            analysis={currentAnalysis}
            onRunAiAnalysis={handleRunAiAnalysis}
            isAnalyzing={isAnalyzingXI}
            analyzeError={analyzeError}
            onInspectPlayer={setInspectedPlayer}
            onOpenExportStudio={() => setActiveTab('export')}
          />
        )}

        {activeTab === 'export' && (
          <BroadcastExportStudio
            team={selectedTeam}
            opponentName={opponentName}
            stadium={effectiveStadium}
            format={format}
            weather={weather}
            analysis={currentAnalysis}
            players={activeTeamSquad}
          />
        )}
      </main>

      {/* Player A–Z Soil/Weather/Stats Modal */}
      <PlayerDetailModal
        player={inspectedPlayer}
        stadium={effectiveStadium}
        activeStripId={activeStrip.id}
        onSelectStrip={setSelectedStripId}
        weather={weather}
        format={format}
        matchTime={matchTime}
        inningsOrder={inningsOrder}
        teamColor={selectedTeam.primaryColor}
        onClose={() => setInspectedPlayer(null)}
      />
    </div>
  );
}
