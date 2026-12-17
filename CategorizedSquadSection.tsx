import { useMemo, useState } from 'react';
import { CricketFormat, InningsOrder, MatchTime, Player, Stadium, Team, WeatherCondition } from './cricket';
import { classifyPlayer, computePlayerPitchFit } from './pitchEngine';
import { PlayerAvatar } from './PlayerAvatar';

interface CategorizedSquadSectionProps {
  team: Team;
  players: Player[];
  stadium: Stadium;
  weather: WeatherCondition;
  format: CricketFormat;
  matchTime?: MatchTime;
  inningsOrder?: InningsOrder;
  showAuctionTags?: boolean;
  onInspectPlayer: (player: Player) => void;
}

type BatHandFilter = 'All' | 'LHB' | 'RHB';
type AllRounderFilter = 'All' | 'Pace' | 'Spin';
type BowlerFilter = 'All' | 'Pace' | 'Spin';

export function CategorizedSquadSection({
  team,
  players,
  stadium,
  weather,
  format,
  matchTime = 'Night',
  inningsOrder = 'Batting 1st',
  showAuctionTags = false,
  onInspectPlayer,
}: CategorizedSquadSectionProps) {
  const [batHandFilter, setBatHandFilter] = useState<BatHandFilter>('All');
  const [arFilter, setArFilter] = useState<AllRounderFilter>('All');
  const [bowlerFilter, setBowlerFilter] = useState<BowlerFilter>('All');

  const formatEligiblePlayers = useMemo(
    () => team.league === 'International'
      ? players.filter((p) => !p.retiredFormats?.includes(format))
      : players,
    [players, team.league, format]
  );

  const grouped = useMemo(() => {
    const batsmen: Player[] = [];
    const allRounders: Player[] = [];
    const bowlers: Player[] = [];

    formatEligiblePlayers.forEach((p) => {
      const cls = classifyPlayer(p);
      if (cls.category === 'Batsman') batsmen.push(p);
      else if (cls.category === 'All-Rounder') allRounders.push(p);
      else bowlers.push(p);
    });

    const sortByFit = (list: Player[]) =>
      [...list].sort(
        (a, b) =>
          computePlayerPitchFit(b, stadium, weather, format, matchTime, inningsOrder).overallScore -
          computePlayerPitchFit(a, stadium, weather, format, matchTime, inningsOrder).overallScore
      );

    return {
      batsmen: sortByFit(batsmen),
      allRounders: sortByFit(allRounders),
      bowlers: sortByFit(bowlers),
    };
  }, [formatEligiblePlayers, stadium, weather, format, matchTime, inningsOrder]);

  const lhbCount = grouped.batsmen.filter((p) => classifyPlayer(p).batHand === 'LHB').length;
  const rhbCount = grouped.batsmen.filter((p) => classifyPlayer(p).batHand === 'RHB').length;

  const paceCount = grouped.bowlers.filter((p) => classifyPlayer(p).bowlType === 'Pace').length;
  const spinCount = grouped.bowlers.filter((p) => classifyPlayer(p).bowlType === 'Spin').length;

  const arPaceCount = grouped.allRounders.filter((p) => classifyPlayer(p).bowlType === 'Pace').length;
  const arSpinCount = grouped.allRounders.filter((p) => classifyPlayer(p).bowlType === 'Spin').length;

  const visibleBatsmen = grouped.batsmen.filter((p) => {
    if (batHandFilter === 'All') return true;
    return classifyPlayer(p).batHand === batHandFilter;
  });

  const visibleAllRounders = grouped.allRounders.filter((p) => {
    if (arFilter === 'All') return true;
    return classifyPlayer(p).bowlType === arFilter;
  });

  const visibleBowlers = grouped.bowlers.filter((p) => {
    if (bowlerFilter === 'All') return true;
    return classifyPlayer(p).bowlType === bowlerFilter;
  });

  const renderCard = (player: Player, mode: 'Batsman' | 'All-Rounder' | 'Bowler') => {
    const cls = classifyPlayer(player);
    const fit = computePlayerPitchFit(player, stadium, weather, format, matchTime, inningsOrder);
    const sit = fit.situational;
    const st = player.stats[format];
    const isBowlerFocus = mode === 'Bowler' || (mode === 'All-Rounder' && st.wickets > st.matches * 0.45);

    const specLabel =
      mode === 'Bowler'
        ? `${cls.bowlType} · ${player.bowlingStyle}`
        : mode === 'All-Rounder'
        ? `${cls.batHand} · ${cls.bowlType}`
        : `${cls.batHand === 'LHB' ? 'Left-Hand' : 'Right-Hand'}${cls.isWicketkeeper ? ' · WK' : ''}`;

    return (
      <button
        key={player.id}
        type="button"
        onClick={() => onInspectPlayer(player)}
        className="text-left p-4 rounded-2xl bg-[#090F1A]/45 backdrop-blur-xl border border-white/12 hover:border-emerald-400/55 hover:bg-[#0D1626]/65 transition-all flex flex-col justify-between gap-3.5 group"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <PlayerAvatar
              name={player.name}
              wikiSlug={player.wikiSlug}
              jerseyNumber={player.jerseyNumber}
              accentColor={team.primaryColor}
              size="md"
            />
            <div className="min-w-0">
              <div className="text-[11px] text-slate-300 truncate flex items-center gap-1.5">
                <span className={cls.batHand === 'LHB' ? 'text-amber-400 font-semibold' : 'text-sky-400 font-semibold'}>
                  {cls.batHand}
                </span>
                {cls.bowlType !== 'None' && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className={cls.bowlType === 'Spin' ? 'text-emerald-400 font-semibold' : 'text-slate-200 font-semibold'}>
                      {cls.bowlType}
                    </span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span className="text-slate-300">{player.role}</span>
                {player.overseas && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-amber-300 font-mono">OS</span>
                  </>
                )}
              </div>

              <h3 className="font-display text-xl font-bold text-white truncate group-hover:text-emerald-400 transition-colors mt-0.5">
                {player.name}
              </h3>

              <div className="text-[11px] truncate">
                {showAuctionTags && player.auctionTag ? (
                  <span
                    className={
                      player.auctionTag.includes('Auction')
                        ? 'text-amber-300 font-semibold'
                        : player.auctionTag.includes('Traded')
                        ? 'text-emerald-300 font-semibold'
                        : 'text-slate-400'
                    }
                  >
                    {player.auctionTag} · <span className="text-slate-400 font-normal">{specLabel}</span>
                  </span>
                ) : (
                  <span className="text-slate-400">{specLabel} · {player.country}</span>
                )}
              </div>
            </div>
          </div>

          <div className="text-right shrink-0">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Fit</div>
            <div className="font-mono text-2xl font-bold text-emerald-400 tabular-nums leading-none mt-0.5">
              {fit.overallScore}
            </div>
          </div>
        </div>

        <div className="pt-2.5 border-t border-white/10 grid grid-cols-3 gap-2 text-[11px]">
          <div>
            <div className="text-slate-400">{stadium.soilType}</div>
            <div className="font-mono text-slate-100 tabular-nums font-semibold mt-0.5">
              {fit.soilScore}/100
            </div>
          </div>
          <div>
            <div className="text-slate-400">
              {isBowlerFocus ? `${format} Wkts` : `${format} Runs`}
            </div>
            <div className="font-mono text-slate-100 tabular-nums font-semibold mt-0.5">
              {isBowlerFocus ? st.wickets : st.runs.toLocaleString()}
            </div>
          </div>
          <div className="text-right">
            <div className="text-slate-400">{isBowlerFocus ? 'Econ' : 'SR'}</div>
            <div className="font-mono text-slate-100 tabular-nums font-semibold mt-0.5">
              {isBowlerFocus
                ? st.economy
                  ? st.economy.toFixed(2)
                  : '—'
                : st.strikeRate
                ? st.strikeRate.toFixed(1)
                : '—'}
            </div>
          </div>
        </div>

        <div className="pt-2 border-t border-white/10 grid grid-cols-2 gap-2 text-[10px] font-mono tabular-nums">
          <div className="rounded-lg bg-black/28 px-2 py-1.5 border border-white/8 space-y-0.5">
            <div className="text-slate-400 font-sans uppercase tracking-wider text-[9px]">
              Day vs Night ({format})
            </div>
            <div className="flex items-center justify-between">
              <span className={matchTime === 'Day' ? 'text-amber-300 font-bold' : 'text-slate-300'}>
                Day {isBowlerFocus ? `${sit.day.economy.toFixed(2)}E` : `${sit.day.average.toFixed(1)} · ${sit.day.strikeRate.toFixed(0)}`}
              </span>
              <span className={matchTime === 'Night' ? 'text-sky-300 font-bold' : 'text-slate-300'}>
                Night {isBowlerFocus ? `${sit.night.economy.toFixed(2)}E` : `${sit.night.average.toFixed(1)} · ${sit.night.strikeRate.toFixed(0)}`}
              </span>
            </div>
          </div>
          <div className="rounded-lg bg-black/28 px-2 py-1.5 border border-white/8 space-y-0.5">
            <div className="text-slate-400 font-sans uppercase tracking-wider text-[9px]">
              Bat 1st vs Bat 2nd
            </div>
            <div className="flex items-center justify-between">
              <span className={inningsOrder === 'Batting 1st' ? 'text-emerald-300 font-bold' : 'text-slate-300'}>
                1st {isBowlerFocus ? `${sit.battingFirst.economy.toFixed(2)}E` : `${sit.battingFirst.average.toFixed(1)} · ${sit.battingFirst.strikeRate.toFixed(0)}`}
              </span>
              <span className={inningsOrder === 'Batting 2nd' ? 'text-amber-300 font-bold' : 'text-slate-300'}>
                2nd {isBowlerFocus ? `${sit.battingSecond.economy.toFixed(2)}E` : `${sit.battingSecond.average.toFixed(1)} · ${sit.battingSecond.strikeRate.toFixed(0)}`}
              </span>
            </div>
          </div>
        </div>
      </button>
    );
  };

  return (
    <div className="space-y-8">
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/12">
          <div>
            <h3 className="font-display text-2xl font-bold text-white">
              Batsmen & Wicketkeepers
            </h3>
            <p className="text-xs text-slate-300">
              Batting stance ·{' '}
              <span className="text-amber-400 font-mono tabular-nums">{lhbCount} Left-Hand (LHB)</span> ·{' '}
              <span className="text-sky-400 font-mono tabular-nums">{rhbCount} Right-Hand (RHB)</span>
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-black/35 backdrop-blur-md border border-white/12 shrink-0">
            {(
              [
                { id: 'All', label: `All (${grouped.batsmen.length})` },
                { id: 'LHB', label: `Left-Hand (${lhbCount})` },
                { id: 'RHB', label: `Right-Hand (${rhbCount})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setBatHandFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  batHandFilter === tab.id
                    ? 'bg-emerald-500 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {visibleBatsmen.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {visibleBatsmen.map((p) => renderCard(p, 'Batsman'))}
          </div>
        ) : (
          <div className="p-6 rounded-2xl bg-[#090F1A]/45 backdrop-blur-xl border border-white/12 text-xs text-slate-300">
            No {batHandFilter === 'LHB' ? 'left-hand' : 'right-hand'} batsmen listed in this squad.
          </div>
        )}
      </section>

      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/12">
          <div>
            <h3 className="font-display text-2xl font-bold text-white">All-Rounders</h3>
            <p className="text-xs text-slate-300">
              Dual-skill matchwinners ·{' '}
              <span className="text-slate-100 font-mono tabular-nums">{arPaceCount} Pace AR</span> ·{' '}
              <span className="text-emerald-400 font-mono tabular-nums">{arSpinCount} Spin AR</span>
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-black/35 backdrop-blur-md border border-white/12 shrink-0">
            {(
              [
                { id: 'All', label: `All (${grouped.allRounders.length})` },
                { id: 'Pace', label: `Pace AR (${arPaceCount})` },
                { id: 'Spin', label: `Spin AR (${arSpinCount})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setArFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  arFilter === tab.id
                    ? 'bg-emerald-500 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {visibleAllRounders.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {visibleAllRounders.map((p) => renderCard(p, 'All-Rounder'))}
          </div>
        ) : (
          <div className="p-6 rounded-2xl bg-[#090F1A]/45 backdrop-blur-xl border border-white/12 text-xs text-slate-300">
            No {arFilter.toLowerCase()} all-rounders in this filter.
          </div>
        )}
      </section>

      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/12">
          <div>
            <h3 className="font-display text-2xl font-bold text-white">Specialist Bowlers</h3>
            <p className="text-xs text-slate-300">
              Attack type ·{' '}
              <span className="text-slate-100 font-mono tabular-nums">{paceCount} Pace Bowlers</span> ·{' '}
              <span className="text-emerald-400 font-mono tabular-nums">{spinCount} Spinners</span>
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-black/35 backdrop-blur-md border border-white/12 shrink-0">
            {(
              [
                { id: 'All', label: `All (${grouped.bowlers.length})` },
                { id: 'Pace', label: `Pace (${paceCount})` },
                { id: 'Spin', label: `Spin (${spinCount})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setBowlerFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  bowlerFilter === tab.id
                    ? 'bg-emerald-500 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {visibleBowlers.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {visibleBowlers.map((p) => renderCard(p, 'Bowler'))}
          </div>
        ) : (
          <div className="p-6 rounded-2xl bg-[#090F1A]/45 backdrop-blur-xl border border-white/12 text-xs text-slate-300">
            No {bowlerFilter.toLowerCase()} bowlers listed in this filter.
          </div>
        )}
      </section>
    </div>
  );
}
