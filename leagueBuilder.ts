import { Player, PlayerRole } from '../types/cricket';

export interface PlayerInputSpec {
  teamId: string;
  name: string;
  country: string;
  role: PlayerRole;
  bat: 'LHB' | 'RHB';
  bowl: string;
  jersey?: number;
  wikiSlug?: string;
  auctionTag?: string;
  overseas?: boolean;
  form?: string;
  sr?: number;
  avg?: number;
  runs?: number;
  wkts?: number;
  econ?: number;
  matches?: number;
  soil?: [number, number, number, number, number]; // redClay, blackCotton, alluvial, clayLoam, sandClay
  weather?: [number, number, number, number]; // clearHot, overcastHumid, dewNight, windyCoastal
}

export function makeLeaguePlayer(spec: PlayerInputSpec, idx: number): Player {
  const isSpecialistBatter =
    spec.role === 'Opener' ||
    spec.role === 'Top Order' ||
    spec.role === 'Middle Order' ||
    spec.role === 'Wicketkeeper';

  const isPace =
    !isSpecialistBatter &&
    (spec.role === 'Pace Spearhead' ||
      spec.role === 'Swing Bowler' ||
      spec.bowl.toLowerCase().includes('fast') ||
      spec.bowl.toLowerCase().includes('medium'));
  const isSpin =
    !isSpecialistBatter &&
    (spec.role === 'Wrist Spinner' ||
      spec.role === 'Finger Spinner' ||
      spec.bowl.toLowerCase().includes('break') ||
      spec.bowl.toLowerCase().includes('orthodox') ||
      spec.bowl.toLowerCase().includes('wrist'));

  const defaultSoil: [number, number, number, number, number] = isSpin
    ? [82, 94, 89, 80, 90]
    : isPace
    ? [92, 84, 89, 93, 88]
    : [91, 86, 92, 84, 88];

  const defaultWeather: [number, number, number, number] = isSpin
    ? [93, 86, 78, 87]
    : isPace
    ? [89, 93, 89, 91]
    : [91, 82, 93, 85];

  const s = spec.soil ?? defaultSoil;
  const w = spec.weather ?? defaultWeather;

  const isBowler =
    spec.role === 'Pace Spearhead' ||
    spec.role === 'Swing Bowler' ||
    spec.role === 'Wrist Spinner' ||
    spec.role === 'Finger Spinner';

  const matches = spec.matches ?? 35;
  const runs = spec.runs ?? (isBowler ? 110 : 980);
  const avg = spec.avg ?? (isBowler ? 11.4 : 31.5);
  const sr = spec.sr ?? (isBowler ? 108.0 : 144.0);
  const wkts = spec.wkts ?? (isBowler ? 42 : spec.role.includes('All-Rounder') ? 24 : 0);
  const econ = spec.econ ?? (isBowler ? 7.65 : spec.role.includes('All-Rounder') ? 8.15 : 0);

  const strengths: string[] = [];
  if (spec.role === 'Opener' || spec.role === 'Top Order') {
    strengths.push(`${spec.bat === 'LHB' ? 'Left-hand' : 'Right-hand'} powerplay boundary pressure`);
    strengths.push('Fast scoring against hard new ball');
  } else if (spec.role === 'Wicketkeeper') {
    strengths.push('Sharp glovework & high-tempo middle/death batting');
    strengths.push('Versatile spin & pace match-up scoring');
  } else if (spec.role === 'Middle Order') {
    strengths.push('Middle-overs strike rotation & death acceleration');
    strengths.push('High boundary rate against spin');
  } else if (spec.role.includes('All-Rounder')) {
    strengths.push(`Dual threat (${spec.bat} bat + ${spec.bowl})`);
    strengths.push('Flexible tactical balance for any pitch');
  } else if (isSpin) {
    strengths.push(`Deceptive ${spec.bowl} spin & middle-over control`);
    strengths.push('Extracts grip and overspin on dry soil');
  } else {
    strengths.push(`${spec.bowl} seam carry & death-over yorkers`);
    strengths.push('Attacks powerplay and death phases');
  }

  return {
    id: `${spec.teamId}-${spec.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${idx}`,
    name: spec.name,
    teamId: spec.teamId,
    country: spec.country,
    jerseyNumber: spec.jersey ?? ((idx * 7 + 9) % 99) + 1,
    role: spec.role,
    battingStyle: spec.bat === 'LHB' ? 'Left-hand bat' : 'Right-hand bat',
    bowlingStyle: spec.bowl,
    wikiSlug: spec.wikiSlug || spec.name.replace(/\s+/g, '_'),
    auctionTag: spec.auctionTag,
    overseas: spec.overseas,
    recentForm:
      spec.form ||
      `${spec.auctionTag ? `${spec.auctionTag} · ` : ''}${spec.bat === 'LHB' ? 'Left-hand' : 'Right-hand'} ${spec.role.toLowerCase()} calibrated for T20 conditions`,
    strengths,
    weaknesses: [isSpin ? 'Heavy evening dew reducing seam grip' : 'Early swing or steep bounce variation'],
    phaseImpact: {
      powerplay: spec.role === 'Opener' || spec.role === 'Swing Bowler' ? 93 : 82,
      middle: spec.role.includes('Spinner') || spec.role === 'Middle Order' ? 94 : 85,
      death: spec.role === 'Pace Spearhead' || spec.role.includes('All-Rounder') ? 93 : 82,
    },
    soilAffinity: {
      redClay: s[0],
      blackCotton: s[1],
      alluvial: s[2],
      clayLoam: s[3],
      sandClay: s[4],
    },
    weatherAffinity: {
      clearHot: w[0],
      overcastHumid: w[1],
      dewNight: w[2],
      windyCoastal: w[3],
    },
    stats: {
      T20: {
        matches,
        runs,
        average: avg,
        strikeRate: sr,
        wickets: wkts,
        economy: econ,
        bowlingAverage: wkts > 0 ? Number(((matches * 22) / Math.max(1, wkts)).toFixed(1)) : 0,
      },
      ODI: {
        matches: Math.round(matches * 0.45),
        runs: Math.round(runs * 0.7),
        average: avg,
        strikeRate: Math.round(sr * 0.68),
        wickets: Math.round(wkts * 0.55),
        economy: econ > 0 ? Number((econ * 0.7).toFixed(2)) : 0,
        bowlingAverage: wkts > 0 ? 29.5 : 0,
      },
      Test: {
        matches: Math.round(matches * 0.2),
        runs: Math.round(runs * 0.4),
        average: Number((avg * 0.95).toFixed(1)),
        strikeRate: 56.5,
        wickets: Math.round(wkts * 0.35),
        economy: econ > 0 ? 3.25 : 0,
        bowlingAverage: wkts > 0 ? 28.4 : 0,
      },
    },
  };
}
