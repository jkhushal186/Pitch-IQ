import { useMemo, useState } from 'react';
import { CalendarDays, ChevronRight, ExternalLink, Search, Users } from 'lucide-react';
import { Player } from './cricket';
import { PlayerAvatar } from './PlayerAvatar';

type SeriesFormat = 'ODI' | 'T20' | 'Test';
type Squad = { team: string; players: string[]; captain?: string; viceCaptain?: string; availabilityNote?: string };
type SeriesInfo = {
  id: string;
  title: string;
  subtitle: string;
  start: string;
  end: string;
  formats: SeriesFormat[];
  squads: Partial<Record<SeriesFormat, Squad[]>>;
  source: string;
  sourceLabel: string;
  additionalSources?: { url: string; label: string }[];
};

const SERIES: SeriesInfo[] = [
  {
    id: 'india-sri-lanka-2026',
    title: 'India vs Sri Lanka',
    subtitle: 'India · 3 ODIs + 3 T20Is',
    start: '2026-12-13',
    end: '2026-12-27',
    formats: ['ODI', 'T20'],
    source: 'https://www.icc-cricket.com/news/india-announce-white-ball-squads-for-sri-lanka-series',
    sourceLabel: 'India squad announcement',
    additionalSources: [{ url: 'https://www.icc-cricket.com/news/sri-lanka-name-white-ball-squads-for-india-tour', label: 'Sri Lanka squad announcement' }],
    squads: {
      ODI: [
        { team: 'India', captain: 'Shubman Gill', viceCaptain: 'KL Rahul', players: ['Shubman Gill', 'Rohit Sharma', 'Virat Kohli', 'Shreyas Iyer', 'KL Rahul', 'Ishan Kishan', 'Ruturaj Gaikwad', 'Washington Sundar', 'Ravindra Jadeja', 'Nitish Kumar Reddy', 'Kuldeep Yadav', 'Jasprit Bumrah', 'Arshdeep Singh', 'Gurnoor Brar', 'Mohammed Siraj'] },
        { team: 'Sri Lanka', captain: 'Kusal Mendis', players: ['Kusal Mendis', 'Pathum Nissanka', 'Avishka Fernando', 'Pavan Rathnayake', 'Kamindu Mendis', 'Janith Liyanage', 'Sonal Dinusha', 'Dasun Shanaka', 'Wanindu Hasaranga', 'Dunith Wellalage', 'Maheesh Theekshana', 'Dushmantha Chameera', 'Asitha Fernando', 'Dilshan Madushanka', 'Eshan Malinga'] },
      ],
      T20: [
        { team: 'India', captain: 'Shreyas Iyer', viceCaptain: 'Tilak Varma', players: ['Shreyas Iyer', 'Abhishek Sharma', 'Vaibhav Sooryavanshi', 'Tilak Varma', 'Axar Patel', 'Shahbaz Ahmed', 'Naman Dhir', 'Shivam Dube', 'Ishan Kishan', 'Prabhsimran Singh', 'Varun Chakaravarthy', 'Arshdeep Singh', 'Prince Yadav', 'Mohammed Siraj', 'Gurnoor Brar'] },
        { team: 'Sri Lanka', captain: 'Kusal Mendis', players: ['Kusal Mendis', 'Pathum Nissanka', 'Lahiru Udara', 'Sineth Jayawardena', 'Kamindu Mendis', 'Chamindu Wickramasinghe', 'Dasun Shanaka', 'Janith Liyanage', 'Vijayakanth Viyaskanth', 'Tharindu Rathnayake', 'Maheesh Theekshana', 'Dushmantha Chameera', 'Binura Fernando', 'Nuwan Thushara', 'Eshan Malinga'] },
      ],
    },
  },
  {
    id: 'australia-new-zealand-2026',
    title: 'Australia vs New Zealand',
    subtitle: 'ICC World Test Championship · 4 Tests',
    start: '2026-12-09',
    end: '2027-01-08',
    formats: ['Test'],
    source: 'https://www.icc-cricket.com/tournaments/world-test-championship/news/injury-forces-australia-to-call-up-two-spinners-for-adelaide-test',
    sourceLabel: 'ICC squad update',
    squads: {
      Test: [
        { team: 'Australia', captain: 'Steve Smith', availabilityNote: 'Adelaide Test update: Steve Smith is stand-in captain. Pat Cummins (shoulder) and Josh Hazlewood (back) are unavailable; Corey Rocchiccioli is out for the series. Brendan Doggett has been added as cover. Check the confirmed match XI for final selection.', players: ['Pat Cummins', 'Scott Boland', 'Alex Carey', 'Jack Clayton', 'Cameron Green', 'Josh Hazlewood', 'Travis Head', 'Josh Inglis', 'Matthew Kuhnemann', 'Michael Neser', 'Matthew Renshaw', 'Steve Smith', 'Mitchell Starc', 'Mitchell Swepson', 'Jake Weatherald', 'Brendan Doggett'] },
        { team: 'New Zealand', captain: 'Tom Latham', availabilityNote: 'Adelaide Test update: Will O’Rourke is ruled out for the series; Matt Henry and Kyle Jamieson are unavailable for this Test. Ajaz Patel has joined the squad. Check the confirmed match XI for final selection.', players: ['Tom Latham', 'Tom Blundell', 'Devon Conway', 'Jacob Duffy', 'Matt Fisher', 'Dean Foxcroft', 'Matt Henry', 'Kyle Jamieson', 'Daryl Mitchell', 'Henry Nicholls', 'Will O’Rourke', 'Ajaz Patel', 'Glenn Phillips', 'Michael Rae', 'Rachin Ravindra', 'Nathan Smith', 'Will Young'] },
      ],
    },
  },
];

interface OngoingSeriesViewProps {
  players: Player[];
  onInspectPlayer: (player: Player) => void;
  onAnalyzeSquad: (teamName: string, format: SeriesFormat, squadPlayers: Player[]) => void;
}

const normalize = (value: string) => value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, '').replace(/[^a-z0-9]/g, '');

export function OngoingSeriesView({ players, onInspectPlayer, onAnalyzeSquad }: OngoingSeriesViewProps) {
  const today = new Date();
  const ongoingSeries = useMemo(
    () => SERIES.filter((series) => today >= new Date(series.start + 'T00:00:00') && today <= new Date(series.end + 'T23:59:59')),
    []
  );
  const [seriesId, setSeriesId] = useState(ongoingSeries[0]?.id || SERIES[0].id);
  const activeSeries = SERIES.find((series) => series.id === seriesId) || ongoingSeries[0] || SERIES[0];
  const [format, setFormat] = useState<SeriesFormat>(activeSeries.formats[0]);
  const [teamIndex, setTeamIndex] = useState(0);
  const [search, setSearch] = useState('');
  const squads = activeSeries.squads[format] || [];
  const activeSquad = squads[teamIndex] || squads[0];
  const playerLookup = useMemo(() => new Map(players.map((player) => [normalize(player.name), player])), [players]);
  const visibleNames = (activeSquad?.players || []).filter((name) => name.toLowerCase().includes(search.toLowerCase()));
  const matchedCount = (activeSquad?.players || []).filter((name) => playerLookup.has(normalize(name))).length;

  const selectSeries = (id: string) => {
    const next = SERIES.find((series) => series.id === id) || SERIES[0];
    setSeriesId(id);
    setFormat(next.formats[0]);
    setTeamIndex(0);
    setSearch('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-emerald-400">Live international calendar</p>
          <h1 className="mt-2 text-3xl font-black tracking-tight text-white">Ongoing Series</h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-400">Choose a listed live series, switch format and inspect published squad information.</p>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-400"><CalendarDays size={15} /> {ongoingSeries.length} series in progress</div>
      </div>

      {ongoingSeries.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-8 text-center">
          <p className="text-lg font-semibold text-white">No series currently listed as in progress</p>
          <p className="mt-2 text-sm text-slate-400">The series calendar will show a series here while its scheduled dates are active.</p>
        </div>
      ) : (
        <>
          <div className="grid gap-3 md:grid-cols-2">
            {ongoingSeries.map((series) => {
              const selected = series.id === activeSeries.id;
              return (
                <button key={series.id} onClick={() => selectSeries(series.id)} className={`rounded-2xl border p-4 text-left transition-all ${selected ? 'border-emerald-400/60 bg-emerald-400/10' : 'border-slate-800 bg-slate-900/70 hover:border-slate-600'}`}>
                  <div className="flex items-center justify-between gap-3">
                    <span className="rounded-full bg-emerald-400/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-300">In progress</span>
                    <ChevronRight size={16} className={selected ? 'text-emerald-300' : 'text-slate-500'} />
                  </div>
                  <h2 className="mt-3 text-lg font-bold text-white">{series.title}</h2>
                  <p className="mt-1 text-xs text-slate-400">{series.subtitle}</p>
                  <p className="mt-3 text-xs text-slate-500">{new Date(series.start + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} – {new Date(series.end + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
                </button>
              );
            })}
          </div>

          <section className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/60">
            <div className="border-b border-slate-800 p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div><h2 className="text-xl font-bold text-white">{activeSeries.title}</h2><p className="mt-1 text-xs text-slate-400">{activeSeries.subtitle}</p></div>
                <div className="flex flex-wrap gap-3"><a href={activeSeries.source} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs text-emerald-300 hover:text-emerald-200">{activeSeries.sourceLabel}<ExternalLink size={13} /></a>{activeSeries.additionalSources?.map((source) => <a key={source.url} href={source.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs text-emerald-300 hover:text-emerald-200">{source.label}<ExternalLink size={13} /></a>)}</div>
              </div>
              <div className="mt-5 flex flex-wrap gap-2">
                {activeSeries.formats.map((item) => <button key={item} onClick={() => { setFormat(item); setTeamIndex(0); setSearch(''); }} className={`rounded-lg px-4 py-2 text-xs font-bold ${format === item ? 'bg-emerald-400 text-slate-950' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`}>{item === 'T20' ? 'T20I' : item}</button>)}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-4 py-3 sm:px-5">
              <div className="flex flex-wrap gap-2">
                {squads.map((squad, index) => <button key={squad.team} onClick={() => setTeamIndex(index)} className={`rounded-lg px-3 py-2 text-xs font-semibold ${teamIndex === index ? 'bg-slate-100 text-slate-950' : 'bg-slate-800 text-slate-300'}`}>{squad.team}</button>)}
              </div>
              <div className="flex flex-col items-end gap-1 text-xs text-slate-400"><span><Users size={14} className="inline mr-1" />{activeSquad?.players.length || 0} selected squad members</span>{activeSquad?.captain && <span className="text-slate-300">C: {activeSquad.captain}{activeSquad.viceCaptain ? ` · VC: ${activeSquad.viceCaptain}` : ""}</span>}</div>
            </div>

            <div className="p-4 sm:p-5">
              {activeSquad?.availabilityNote && <p className="mb-4 rounded-xl border border-amber-400/20 bg-amber-400/5 p-3 text-xs leading-relaxed text-amber-200">{activeSquad.availabilityNote}</p>}\n              <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div><h3 className="font-bold text-white">{activeSquad?.team} · {format === 'T20' ? 'T20I' : format} squad</h3><p className="mt-1 text-xs text-slate-400">{matchedCount} of {activeSquad?.players.length || 0} players have an existing PitchIQ profile.</p></div>
                <div className="relative w-full sm:max-w-xs"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search selected squad" className="w-full rounded-lg border border-slate-700 bg-slate-950 py-2.5 pl-9 pr-3 text-sm text-white outline-none focus:border-emerald-400" /></div>
              </div>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-400/20 bg-emerald-400/5 p-3">
                <div>
                  <p className="text-sm font-bold text-white">Analyze this series squad</p>
                  <p className="mt-1 text-xs text-slate-400">Open the full PitchIQ match analysis using available profiles from this selected squad.</p>
                </div>
                <button
                  type="button"
                  disabled={!activeSquad || matchedCount === 0}
                  onClick={() => activeSquad && onAnalyzeSquad(activeSquad.team, format, activeSquad.players.map((name) => playerLookup.get(normalize(name))).filter((player): player is Player => Boolean(player)))}
                  className="rounded-lg bg-emerald-400 px-4 py-2.5 text-xs font-black text-slate-950 transition-colors hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Analyze {activeSquad?.team || 'Squad'} <ChevronRight size={14} className="ml-1 inline" />
                </button>
              </div>
              <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {visibleNames.map((name) => {
                  const player = playerLookup.get(normalize(name));
                  return (
                    <button key={name} disabled={!player} onClick={() => player && onInspectPlayer(player)} className={`flex items-center gap-3 rounded-xl border p-3 text-left transition-colors ${player ? 'border-slate-800 bg-slate-950/70 hover:border-emerald-400/60' : 'cursor-not-allowed border-slate-800/60 bg-slate-950/30 opacity-60'}`}>
                      {player ? <PlayerAvatar name={player.name} wikiSlug={player.wikiSlug} jerseyNumber={player.jerseyNumber} size="sm" /> : <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-800 text-xs font-bold text-slate-400">{name.split(' ').map(part => part[0]).join('').slice(0, 2)}</span>}
                      <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold text-white">{name}</span><span className="mt-0.5 block text-[10px] text-slate-500">{player ? 'Open player analysis' : 'Player profile not in database yet'}</span></span>
                      {player && <ChevronRight size={15} className="text-emerald-400" />}
                    </button>
                  );
                })}
              </div>
              {visibleNames.length === 0 && <p className="py-8 text-center text-sm text-slate-500">No squad players match your search.</p>}
            </div>
          </section>
        </>
      )}
      <p className="text-[11px] leading-relaxed text-slate-500">Squad lists are based on the linked official announcements and updates. Player analysis opens only where a matching PitchIQ player profile exists; missing player profiles are not filled with invented statistics.</p>
    </div>
  );
}
