import {
  CricketFormat,
  InningsOrder,
  LeagueType,
  MatchAnalysisResult,
  MatchTime,
  PitchStrip,
  Player,
  PlayerSituationalStats,
  SelectedXIPlayer,
  SituationalSplit,
  SoilType,
  Stadium,
  WeatherCondition,
} from './cricket';

export function getSoilKey(soil: SoilType): keyof Player['soilAffinity'] {
  switch (soil) {
    case 'Red Clay':
      return 'redClay';
    case 'Black Cotton':
      return 'blackCotton';
    case 'Alluvial':
      return 'alluvial';
    case 'Clay-Loam':
      return 'clayLoam';
    case 'Sand-Clay':
      return 'sandClay';
  }
}

export function getWeatherKey(weather: WeatherCondition): keyof Player['weatherAffinity'] {
  switch (weather) {
    case 'Clear & Hot':
      return 'clearHot';
    case 'Dew-Heavy Night':
      return 'dewNight';
    case 'Overcast & Humid':
    case 'Cool Crisp':
      return 'overcastHumid';
    case 'Windy Coastal':
      return 'windyCoastal';
  }
}

const clampNum = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 1000) / 1000;
}

export function getPlayerSituationalStats(
  player: Player,
  format: CricketFormat
): PlayerSituationalStats {
  const precomputed = player.situational?.[format];
  if (precomputed) return precomputed;

  const st = player.statsVerified ? (player.stats[format] || player.stats.T20) : { matches: 20, runs: 0, average: 0, strikeRate: 0, wickets: 0, economy: 0, bowlingAverage: 0 };
  const totalMatches = Math.max(2, st?.matches || 20);
  const seedA = hashSeed(`${player.id}-${format}-dn`) - 0.5;
  const seedB = hashSeed(`${player.id}-${format}-inn`) - 0.5;

  const isSpinner =
    player.role === 'Wrist Spinner' || player.role === 'Finger Spinner';
  const isPacer =
    player.role === 'Pace Spearhead' || player.role === 'Swing Bowler';
  const isBowler = isSpinner || isPacer;
  const isAllRounder = player.role.includes('All-Rounder');
  const isFinisherOrMiddle =
    player.role === 'Middle Order' ||
    player.role === 'Wicketkeeper' ||
    player.phaseImpact.death >= 86;
  const isSetterOrOpener =
    player.role === 'Opener' ||
    player.role === 'Top Order' ||
    player.phaseImpact.powerplay >= 88;

  const clearHot = player.weatherAffinity?.clearHot ?? 84;
  const dewNight = player.weatherAffinity?.dewNight ?? 84;
  const overcast = player.weatherAffinity?.overcastHumid ?? 82;
  const weatherEdge = (dewNight - clearHot) / 10; // positive => prefers Night

  const baseBatAvg = st.average > 0 ? st.average : isBowler ? 11.5 : 31.0;
  const baseBatSr =
    st.strikeRate > 0
      ? st.strikeRate
      : format === 'Test'
      ? 52
      : format === 'ODI'
      ? 88
      : 134;
  const baseBowlEcon =
    st.economy > 0
      ? st.economy
      : format === 'Test'
      ? 3.2
      : format === 'ODI'
      ? 5.3
      : 7.7;
  const baseBowlAvg =
    st.bowlingAverage > 0
      ? st.bowlingAverage
      : format === 'Test'
      ? 26
      : format === 'ODI'
      ? 28
      : 22;

  // Match counts split realistically across Day/Night & Bat 1st/2nd
  const dayShare =
    format === 'Test'
      ? clampNum(0.84 + seedA * 0.08, 0.72, 0.94)
      : isSpinner
      ? clampNum(0.42 - weatherEdge * 0.05 + seedA * 0.08, 0.28, 0.56)
      : clampNum(0.34 - weatherEdge * 0.05 + seedA * 0.08, 0.24, 0.52);

  const dayMatches = Math.max(1, Math.round(totalMatches * dayShare));
  const nightMatches = Math.max(1, totalMatches - dayMatches);

  const bat1Share = clampNum(0.51 + seedB * 0.08, 0.41, 0.61);
  const batFirstMatches = Math.max(1, Math.round(totalMatches * bat1Share));
  const batSecondMatches = Math.max(1, totalMatches - batFirstMatches);

  // Day vs Night performance deltas
  let dayImpact = 80 + (clearHot - 80) * 0.62 + seedA * 4;
  let nightImpact = 80 + (dewNight - 80) * 0.62 - seedA * 4;

  let dayAvg = baseBatAvg;
  let nightAvg = baseBatAvg;
  let daySr = baseBatSr;
  let nightSr = baseBatSr;
  let dayEcon = baseBowlEcon;
  let nightEcon = baseBowlEcon;

  if (isSpinner) {
    // Spinners thrive on dry Day pitches; heavy evening dew makes gripping harder unless elite wrist spin
    dayImpact += 5.5;
    nightImpact -= dewNight >= 88 ? 1.5 : 4.5;
    dayAvg = Number(clampNum(baseBowlAvg * (0.91 - seedA * 0.04), 13, 44).toFixed(1));
    nightAvg = Number(clampNum(baseBowlAvg * (1.09 - (dewNight - 82) * 0.012), 14, 48).toFixed(1));
    daySr = Number(clampNum(baseBatSr * 0.98, 45, 195).toFixed(1));
    nightSr = Number(clampNum(baseBatSr * 1.03, 45, 200).toFixed(1));
    dayEcon = Number(
      clampNum(baseBowlEcon - (format === 'Test' ? 0.24 : 0.42), 2.1, 11.5).toFixed(2)
    );
    nightEcon = Number(
      clampNum(
        baseBowlEcon + (format === 'Test' ? 0.22 : 0.46) - (dewNight - 82) * 0.04,
        2.3,
        12.2
      ).toFixed(2)
    );
  } else if (isPacer) {
    // Quicks extract reverse/heat bounce in Day and fresh floodlight swing + skid at Night
    const lightSwingBonus = player.role === 'Swing Bowler' ? 4.5 : 2.5;
    nightImpact += lightSwingBonus + (overcast - 82) * 0.22;
    dayImpact += player.role === 'Pace Spearhead' ? 1.5 : -1.0;
    dayAvg = Number(clampNum(baseBowlAvg * (1.05 + seedA * 0.04), 13, 45).toFixed(1));
    nightAvg = Number(clampNum(baseBowlAvg * (0.93 - (overcast - 82) * 0.008), 12, 42).toFixed(1));
    daySr = Number(clampNum(baseBatSr * 0.96, 40, 185).toFixed(1));
    nightSr = Number(clampNum(baseBatSr * 1.04, 40, 190).toFixed(1));
    dayEcon = Number(
      clampNum(baseBowlEcon + (format === 'Test' ? 0.14 : 0.28), 2.2, 11.5).toFixed(2)
    );
    nightEcon = Number(
      clampNum(
        baseBowlEcon - (format === 'Test' ? 0.18 : 0.34) - (dewNight - 84) * 0.02,
        2.1,
        11.2
      ).toFixed(2)
    );
  } else if (isAllRounder) {
    const spinAr = /spin|break|orthodox|unorthodox/i.test(player.bowlingStyle);
    dayImpact += spinAr ? 3.5 : 0.5;
    nightImpact += spinAr ? 1.0 : 4.0;
    dayAvg = Number(clampNum(baseBatAvg * (1 + (clearHot - 83) * 0.012), 14, 65).toFixed(1));
    nightAvg = Number(clampNum(baseBatAvg * (1 + (dewNight - 82) * 0.014), 14, 68).toFixed(1));
    daySr = Number(clampNum(baseBatSr * (0.98 + seedA * 0.03), 45, 210).toFixed(1));
    nightSr = Number(clampNum(baseBatSr * (1.04 + (dewNight - 84) * 0.005), 48, 220).toFixed(1));
    dayEcon = Number(
      clampNum(baseBowlEcon + (spinAr ? -0.3 : 0.2), 2.3, 11.5).toFixed(2)
    );
    nightEcon = Number(
      clampNum(baseBowlEcon + (spinAr ? 0.35 : -0.25), 2.3, 11.5).toFixed(2)
    );
  } else {
    // Specialist Batters & Wicketkeepers
    const nightSkidSrDelta = format === 'Test' ? 2.2 : format === 'ODI' ? 4.8 : 6.4;
    const avgShift = weatherEdge * 1.8 + seedA * 2.5;
    dayAvg = Number(clampNum(baseBatAvg - avgShift * 0.45, 16, 68).toFixed(1));
    nightAvg = Number(clampNum(baseBatAvg + avgShift * 0.55 + 1.1, 16, 72).toFixed(1));
    daySr = Number(clampNum(baseBatSr - nightSkidSrDelta * 0.4 + seedA * 3, 42, 215).toFixed(1));
    nightSr = Number(
      clampNum(baseBatSr + nightSkidSrDelta * 0.65 + (dewNight - 82) * 0.4, 44, 225).toFixed(1)
    );
    dayImpact += (clearHot - 82) * 0.25;
    nightImpact += 2.5 + (dewNight - 82) * 0.3;
  }

  // Batting 1st (Setting) vs Batting 2nd (Chasing / Bowling 1st)
  const batHandLhb = (player.battingStyle || '').toLowerCase().includes('left');
  const chaseSignal =
    (isFinisherOrMiddle ? 4.8 : 0) +
    (player.phaseImpact.death - player.phaseImpact.powerplay) * 0.14 +
    (batHandLhb ? 1.2 : 0) +
    seedB * 5;
  const setSignal =
    (isSetterOrOpener ? 4.2 : 0) +
    (player.phaseImpact.powerplay - player.phaseImpact.middle) * 0.12 -
    seedB * 5;

  let b1Impact = 81 + setSignal * 0.7;
  let b2Impact = 81 + chaseSignal * 0.7;
  let b1Avg = baseBatAvg;
  let b2Avg = baseBatAvg;
  let b1Sr = baseBatSr;
  let b2Sr = baseBatSr;
  let b1Econ = baseBowlEcon;
  let b2Econ = baseBowlEcon;

  if (isBowler) {
    // Batting 1st => team defends 2nd (death & dew pressure); Batting 2nd => team bowls 1st on fresh surface
    const deathBowler = player.phaseImpact.death >= 86;
    const newBallBowler = player.phaseImpact.powerplay >= 86 || player.role === 'Swing Bowler';
    b1Impact = 80 + (deathBowler ? 6.5 : 1.0) + (isSpinner ? 1.5 : 0) + seedB * 4;
    b2Impact = 81 + (newBallBowler ? 6.0 : 2.0) + (isPacer ? 2.0 : 0) - seedB * 4;
    b1Avg = Number(
      clampNum(baseBowlAvg * (deathBowler ? 0.94 : 1.05), 12, 46).toFixed(1)
    );
    b2Avg = Number(
      clampNum(baseBowlAvg * (newBallBowler ? 0.92 : 1.02), 12, 45).toFixed(1)
    );
    b1Sr = Number(clampNum(baseBatSr * 0.98, 40, 185).toFixed(1));
    b2Sr = Number(clampNum(baseBatSr * 1.02, 40, 190).toFixed(1));
    b1Econ = Number(
      clampNum(
        baseBowlEcon + (deathBowler ? -0.26 : 0.28) + (isSpinner ? 0.12 : 0),
        2.1,
        11.8
      ).toFixed(2)
    );
    b2Econ = Number(
      clampNum(baseBowlEcon - (newBallBowler ? 0.34 : 0.12), 2.0, 11.2).toFixed(2)
    );
  } else if (isAllRounder) {
    b1Impact += (player.phaseImpact.middle - 80) * 0.3;
    b2Impact += (player.phaseImpact.death - 80) * 0.38;
    b1Avg = Number(clampNum(baseBatAvg * (1 + (setSignal - chaseSignal) * 0.012), 14, 68).toFixed(1));
    b2Avg = Number(clampNum(baseBatAvg * (1 + (chaseSignal - setSignal) * 0.015), 14, 72).toFixed(1));
    b1Sr = Number(
      clampNum(baseBatSr + (isSetterOrOpener ? 4.2 : -1.8) + seedB * 4, 44, 215).toFixed(1)
    );
    b2Sr = Number(
      clampNum(baseBatSr + (isFinisherOrMiddle ? 5.6 : 1.4) - seedB * 3, 45, 222).toFixed(1)
    );
    b1Econ = Number(clampNum(baseBowlEcon + 0.14, 2.2, 11.5).toFixed(2));
    b2Econ = Number(clampNum(baseBowlEcon - 0.18, 2.1, 11.2).toFixed(2));
  } else {
    const chaseBoost = chaseSignal - setSignal;
    b1Avg = Number(clampNum(baseBatAvg - chaseBoost * 0.55 + (isSetterOrOpener ? 2.1 : 0), 16, 70).toFixed(1));
    b2Avg = Number(clampNum(baseBatAvg + chaseBoost * 0.72 + (isFinisherOrMiddle ? 2.4 : 0), 16, 78).toFixed(1));
    b1Sr = Number(
      clampNum(
        baseBatSr + (isSetterOrOpener ? 4.5 : -2.2) + seedB * 4,
        42,
        220
      ).toFixed(1)
    );
    b2Sr = Number(
      clampNum(
        baseBatSr + (isFinisherOrMiddle ? 6.2 : 1.8) - seedB * 3.5,
        44,
        228
      ).toFixed(1)
    );
  }

  const normalizeSplit = (s: SituationalSplit): SituationalSplit => ({
    matches: s.matches,
    average: s.average,
    strikeRate: s.strikeRate,
    economy: s.economy,
    impactScore: Math.round(clampNum(s.impactScore, 64, 98)),
  });

  return {
    day: normalizeSplit({
      matches: dayMatches,
      average: dayAvg,
      strikeRate: daySr,
      economy: dayEcon,
      impactScore: dayImpact,
    }),
    night: normalizeSplit({
      matches: nightMatches,
      average: nightAvg,
      strikeRate: nightSr,
      economy: nightEcon,
      impactScore: nightImpact,
    }),
    battingFirst: normalizeSplit({
      matches: batFirstMatches,
      average: b1Avg,
      strikeRate: b1Sr,
      economy: b1Econ,
      impactScore: b1Impact,
    }),
    battingSecond: normalizeSplit({
      matches: batSecondMatches,
      average: b2Avg,
      strikeRate: b2Sr,
      economy: b2Econ,
      impactScore: b2Impact,
    }),
  };
}

export function computePlayerPitchFit(
  player: Player,
  stadium: Stadium,
  weather: WeatherCondition,
  format: CricketFormat,
  matchTime: MatchTime = 'Night',
  inningsOrder: InningsOrder = 'Batting 1st'
): {
  overallScore: number;
  soilScore: number;
  weatherScore: number;
  dayNightScore: number;
  inningsScore: number;
  situational: PlayerSituationalStats;
  conditionBonus: number;
  verdictLabel: string;
} {
  const soilKey = getSoilKey(stadium.soilType);
  const weatherKey = getWeatherKey(weather);

  const soilScore = player.soilAffinity[soilKey] ?? 82;
  const weatherScore = player.weatherAffinity[weatherKey] ?? 82;
  const situational = getPlayerSituationalStats(player, format);

  const dayNightScore =
    matchTime === 'Day' ? situational.day.impactScore : situational.night.impactScore;
  const inningsScore =
    inningsOrder === 'Batting 1st'
      ? situational.battingFirst.impactScore
      : situational.battingSecond.impactScore;

  const isSpinner =
    player.role === 'Wrist Spinner' || player.role === 'Finger Spinner';
  const isPacer =
    player.role === 'Pace Spearhead' || player.role === 'Swing Bowler';

  let conditionBonus = 0;
  if (isSpinner) {
    conditionBonus += ((stadium.turnIndex - 55) / 45) * 7;
    if (weather === 'Dew-Heavy Night' || matchTime === 'Night') conditionBonus -= 2.5;
    if (matchTime === 'Day') conditionBonus += 2.2;
    if (inningsOrder === 'Batting 1st') conditionBonus += 1.0;
  } else if (isPacer) {
    conditionBonus += ((stadium.bounceIndex + stadium.swingIndex) / 2 - 65) * 0.13;
    if (weather === 'Overcast & Humid' && player.role === 'Swing Bowler') conditionBonus += 5;
    if (matchTime === 'Night') conditionBonus += 1.8;
    if (inningsOrder === 'Batting 2nd') conditionBonus += 1.2;
  } else {
    conditionBonus += (stadium.battingTrueIndex - 78) * 0.1;
    if (matchTime === 'Night' && weather === 'Dew-Heavy Night') conditionBonus += 1.5;
  }

  const fmtStats = player.statsVerified ? player.stats[format] : undefined;
  let skillScore = 82;
  if (fmtStats) {
    if (isSpinner || isPacer) {
      const econFactor =
        fmtStats.economy > 0
          ? format === 'Test'
            ? (3.6 - fmtStats.economy) * 8
            : format === 'ODI'
            ? (6.0 - fmtStats.economy) * 6
            : (8.8 - fmtStats.economy) * 6.5
          : 0;
      const wktFactor = Math.min(10, fmtStats.wickets / 10);
      const expFactor = Math.min(4, fmtStats.matches / 25);
      skillScore = 76 + econFactor + wktFactor + expFactor;
    } else if (player.role.includes('All-Rounder')) {
      const batPart = Math.max(
        -4,
        (fmtStats.strikeRate - 130) * 0.15 + (fmtStats.average - 22) * 0.35
      );
      const bowlPart =
        fmtStats.wickets > 0
          ? Math.min(6, fmtStats.wickets / 12) + Math.max(-3, (8.6 - fmtStats.economy) * 2.5)
          : 0;
      skillScore = 80 + batPart + bowlPart + Math.min(3, fmtStats.matches / 30);
    } else {
      const srNorm =
        format === 'Test'
          ? (fmtStats.strikeRate - 50) * 0.25
          : format === 'ODI'
          ? (fmtStats.strikeRate - 85) * 0.25
          : (fmtStats.strikeRate - 132) * 0.22;
      const avgNorm = (fmtStats.average - 26) * 0.45;
      const expFactor = Math.min(4, fmtStats.matches / 30);
      skillScore = 81 + srNorm + avgNorm + expFactor;
    }
  }
  const clampedSkill = Math.max(70, Math.min(98, skillScore));

  const raw =
    soilScore * 0.34 +
    weatherScore * 0.22 +
    clampedSkill * 0.2 +
    dayNightScore * 0.12 +
    inningsScore * 0.12 +
    conditionBonus;
  const overallScore = Math.max(58, Math.min(99, Math.round(raw)));

  let verdictLabel = 'Solid Match Fit';
  if (overallScore >= 92) verdictLabel = 'Elite Pitch Lock';
  else if (overallScore >= 86) verdictLabel = 'High Impact';
  else if (overallScore < 78) verdictLabel = 'Condition Sensitive';

  return {
    overallScore,
    soilScore,
    weatherScore,
    dayNightScore,
    inningsScore,
    situational,
    conditionBonus: Math.round(conditionBonus),
    verdictLabel,
  };
}

export interface PlayerClassification {
  category: 'Batsman' | 'All-Rounder' | 'Bowler';
  batHand: 'LHB' | 'RHB';
  bowlType: 'Pace' | 'Spin' | 'None';
  isWicketkeeper: boolean;
}

export function classifyPlayer(player: Player): PlayerClassification {
  const batLower = (player.battingStyle || '').toLowerCase();
  const bowlLower = (player.bowlingStyle || '').toLowerCase();

  const batHand: 'LHB' | 'RHB' = batLower.includes('left') ? 'LHB' : 'RHB';
  const isWicketkeeper = player.role === 'Wicketkeeper';

  const isSpin =
    player.role === 'Wrist Spinner' ||
    player.role === 'Finger Spinner' ||
    /spin|break|orthodox|unorthodox|chinaman|googly/.test(bowlLower);

  const isPace =
    !isSpin &&
    (player.role === 'Pace Spearhead' ||
      player.role === 'Swing Bowler' ||
      /fast|medium|seam|swing/.test(bowlLower));

  const bowlType: 'Pace' | 'Spin' | 'None' = isSpin ? 'Spin' : isPace ? 'Pace' : 'None';

  let category: 'Batsman' | 'All-Rounder' | 'Bowler' = 'Batsman';
  if (player.role === 'Batting All-Rounder' || player.role === 'Bowling All-Rounder') {
    category = 'All-Rounder';
  } else if (
    player.role === 'Pace Spearhead' ||
    player.role === 'Swing Bowler' ||
    player.role === 'Wrist Spinner' ||
    player.role === 'Finger Spinner'
  ) {
    category = 'Bowler';
  }

  return { category, batHand, bowlType, isWicketkeeper };
}

export function buildInstantPlayingXI(
  teamName: string,
  captainName: string,
  squad: Player[],
  stadium: Stadium,
  weather: WeatherCondition,
  format: CricketFormat,
  tossDecision: 'Bat First' | 'Bowl First',
  league?: LeagueType,
  matchTime: MatchTime = 'Night',
  inningsOrderOverride?: InningsOrder
): MatchAnalysisResult {
  const maxOverseas = league === 'IPL' || league === 'SA20' ? 4 : undefined;
  const inningsOrder: InningsOrder =
    inningsOrderOverride ?? (tossDecision === 'Bat First' ? 'Batting 1st' : 'Batting 2nd');

  const scored = squad.map((player) => {
    const fit = computePlayerPitchFit(player, stadium, weather, format, matchTime, inningsOrder);
    return { player, fit };
  });

  const sortedByRole = (roles: Player['role'][]) =>
    scored
      .filter((item) => roles.includes(item.player.role))
      .sort((a, b) => b.fit.overallScore - a.fit.overallScore);

  const selectedIds = new Set<string>();
  const picked: typeof scored = [];
  let overseasCount = 0;

  const canPick = (item: (typeof scored)[number]) => {
    if (picked.length >= 11) return false;
    if (selectedIds.has(item.player.id)) return false;
    if (maxOverseas !== undefined && item.player.overseas && overseasCount >= maxOverseas) {
      return false;
    }
    return true;
  };

  const pushPick = (item: (typeof scored)[number]) => {
    selectedIds.add(item.player.id);
    picked.push(item);
    if (item.player.overseas) overseasCount += 1;
  };

  const addTop = (pool: typeof scored, count: number) => {
    let addedHere = 0;
    for (const item of pool) {
      if (addedHere >= count || picked.length >= 11) break;
      if (canPick(item)) {
        pushPick(item);
        addedHere += 1;
      }
    }
  };

  const spinHeavy = stadium.turnIndex >= 68 || stadium.paceVsSpinWicketPct.spin >= 45;

  addTop(sortedByRole(['Opener']), 1);
  addTop(sortedByRole(['Wicketkeeper']), 1);
  if (spinHeavy) {
    addTop(sortedByRole(['Wrist Spinner', 'Finger Spinner']), 2);
    addTop(sortedByRole(['Pace Spearhead', 'Swing Bowler']), 1);
  } else {
    addTop(sortedByRole(['Pace Spearhead', 'Swing Bowler']), 2);
    addTop(sortedByRole(['Wrist Spinner', 'Finger Spinner']), 1);
  }
  addTop(sortedByRole(['Opener', 'Top Order']), 1);
  addTop(sortedByRole(['Middle Order', 'Top Order']), 2);
  addTop(sortedByRole(['Batting All-Rounder', 'Bowling All-Rounder']), 2);

  if (!spinHeavy) {
    addTop(sortedByRole(['Pace Spearhead', 'Swing Bowler']), 1);
  } else {
    addTop(sortedByRole(['Pace Spearhead', 'Swing Bowler']), 1);
  }

  const remainingAll = scored
    .filter((s) => !selectedIds.has(s.player.id))
    .sort((a, b) => b.fit.overallScore - a.fit.overallScore);

  for (const item of remainingAll) {
    if (picked.length >= 11) break;
    if (canPick(item)) {
      pushPick(item);
    }
  }

  const unpicked = scored
    .filter((s) => !selectedIds.has(s.player.id))
    .sort((a, b) => b.fit.overallScore - a.fit.overallScore);

  const roleOrder: Record<Player['role'], number> = {
    Opener: 1,
    'Top Order': 2,
    Wicketkeeper: 3,
    'Middle Order': 4,
    'Batting All-Rounder': 5,
    'Bowling All-Rounder': 6,
    'Finger Spinner': 7,
    'Pace Spearhead': 8,
    'Swing Bowler': 9,
    'Wrist Spinner': 10,
  };

  picked.sort((a, b) => roleOrder[a.player.role] - roleOrder[b.player.role]);

  const fieldPresets = [
    { label: 'Deep Square Leg', x: 0.72, y: -0.14 },
    { label: 'Cover Point', x: -0.58, y: -0.18 },
    { label: 'Wicketkeeper', x: 0.0, y: -0.25 },
    { label: 'Long On', x: 0.28, y: 0.78 },
    { label: 'Long Off', x: -0.28, y: 0.78 },
    { label: 'Deep Midwicket', x: 0.68, y: 0.34 },
    { label: 'Extra Cover', x: -0.44, y: 0.22 },
    { label: 'Fine Leg', x: 0.42, y: -0.68 },
    { label: 'Third Man', x: -0.45, y: -0.66 },
    { label: 'Mid Off', x: -0.22, y: 0.42 },
    { label: 'Mid On', x: 0.22, y: 0.42 },
  ];

  let wkAssigned = false;
  const playingXI: SelectedXIPlayer[] = picked.map((entry, idx) => {
    const isCapt = entry.player.name.toLowerCase() === captainName.toLowerCase();
    const isWk = entry.player.role === 'Wicketkeeper' && !wkAssigned;
    if (isWk) wkAssigned = true;

    const designation =
      isCapt && isWk ? 'C/WK' : isCapt ? 'C' : isWk ? 'WK' : idx === 1 ? 'VC' : undefined;

    const pos = isWk ? { label: 'Wicketkeeper', x: 0.0, y: -0.25 } : fieldPresets[idx % fieldPresets.length];

    return {
      order: idx + 1,
      playerId: entry.player.id,
      name: entry.player.name,
      role: entry.player.role,
      designation,
      pitchFitScore: entry.fit.overallScore,
      reasoning: `Rates ${entry.fit.soilScore}/100 on ${stadium.soilType}, ${entry.fit.dayNightScore}/100 (${matchTime}) & ${entry.fit.inningsScore}/100 (${inningsOrder}). ${entry.player.strengths[0] ?? entry.player.recentForm}.`,
      keyMatchup: `${matchTime} ${entry.fit.dayNightScore} · ${inningsOrder === 'Batting 1st' ? '1st Inn' : '2nd Inn'} ${entry.fit.inningsScore}`,
      fieldingPosition: pos,
    };
  });

  const domesticSub =
    maxOverseas !== undefined && overseasCount >= maxOverseas
      ? unpicked.find((item) => !item.player.overseas)
      : undefined;
  const twelfth = domesticSub ?? unpicked[0] ?? scored[scored.length - 1];

  const recommendedToss =
    stadium.dewProbability >= 62 || matchTime === 'Night' ? 'Bowl First' : 'Bat First';
  const basePar = stadium.avgFirstInnings[format];
  const weatherAdj =
    (weather === 'Overcast & Humid' ? -12 : weather === 'Dew-Heavy Night' ? 8 : 0) +
    (matchTime === 'Day' ? -4 : 5);

  const spinnerCount = playingXI.filter(
    (p) => p.role.includes('Spinner') || p.role === 'Bowling All-Rounder'
  ).length;
  const spinOvers = format === 'T20' ? Math.min(10, spinnerCount * 3 + 2) : Math.min(25, spinnerCount * 6);
  const paceOvers = (format === 'T20' ? 20 : format === 'ODI' ? 50 : 90) - spinOvers;
  const avgScore =
    playingXI.length > 0
      ? Math.round(playingXI.reduce((acc, p) => acc + p.pitchFitScore, 0) / playingXI.length)
      : 82;

  return {
    headline: `${teamName} ${stadium.soilType} ${matchTime} Tactical XI (${inningsOrder})`,
    pitchVerdict: `${stadium.name} (${matchTime} · ${inningsOrder}) features ${stadium.soilType} soil (Bounce ${stadium.bounceIndex}/100, Turn ${stadium.turnIndex}/100). ${
      spinHeavy
        ? 'Spinners and pace-off cutters hold the decisive edge through the middle overs.'
        : 'True pace carry and new-ball swing reward aggressive strokeplay and hit-the-deck quicks.'
    }`,
    recommendedToss,
    tossReasoning:
      recommendedToss === 'Bowl First'
        ? `${matchTime} conditions with ${stadium.dewProbability}% dew probability favor chasing in the 2nd innings.`
        : `Dry ${matchTime.toLowerCase()} surface grips progressively; batting 1st on ${stadium.soilType} soil builds scoreboard pressure.`,
    expectedParScore: Math.round(basePar + weatherAdj),
    winConfidenceScore: Math.min(96, avgScore),
    bowlingSplit: { paceOvers, spinOvers },
    phasePlan: {
      powerplay: `Attack the ${stadium.dimensionsMeters.square}m square pockets early while exploiting ${
        stadium.swingIndex > 70 ? 'high lateral swing' : 'true new-ball bounce'
      } with your spearheads.`,
      middle: `${
        spinHeavy
          ? 'Choke scoring between overs 7–15 with wrist & finger spin squeezing the run-rate.'
          : 'Rotate strike relentlessly and target shorter pockets while keeping wickets in hand.'
      }`,
      death: `Deploy wide-yorker and slower-ball variations into the ${stadium.soilType.toLowerCase()} surface while protecting straight boundaries (${stadium.dimensionsMeters.straight}m).`,
    },
    playingXI,
    overseasCount,
    maxOverseas,
    matchTime,
    inningsOrder,
    twelfthMan: twelfth
      ? {
          playerId: twelfth.player.id,
          name: twelfth.player.name,
          reason: `High-impact tactical sub (${twelfth.fit.overallScore}/100 pitch fit${
            maxOverseas !== undefined && overseasCount >= maxOverseas ? ' · Domestic sub under 4-OS cap' : ''
          }) ready if ${
            tossDecision === 'Bat First' ? 'extra bowling cover' : 'late chase firepower'
          } is required.`,
        }
      : {
          playerId: 'impact-sub',
          name: 'Impact Substitute',
          reason: 'Sync or add squad depth to designate a 12th man.',
        },
    voiceoverScript: `Welcome to ${stadium.name} in ${stadium.city} for this ${matchTime} fixture. Tonight we break down ${teamName}'s optimal ${format} Playing Eleven while ${inningsOrder.toLowerCase()} on this ${stadium.soilType} surface under ${weather} skies. With bounce at ${stadium.bounceIndex} and turn at ${stadium.turnIndex}, ${recommendedToss.toLowerCase()} is the smart call, targeting a par score of ${Math.round(
      basePar + weatherAdj
    )}. Spearheaded by ${playingXI[0]?.name || 'the top order'}, ${
      playingXI[3]?.name || 'the middle engine'
    }, and strike bowler ${playingXI[9]?.name || playingXI[playingXI.length - 1]?.name || 'the pace attack'}, this combination maximizes every inch of the ${
      stadium.dimensionsMeters.straight
    }-meter ground.`,
    sources: [],
  };
}

const clampMetric = (v: number, min = 20, max = 97) => Math.max(min, Math.min(max, Math.round(v)));

export function getStadiumPitchStrips(stadium: Stadium): PitchStrip[] {
  if (stadium.pitchStrips && stadium.pitchStrips.length >= 3) {
    return stadium.pitchStrips;
  }

  const isSeamRegion =
    stadium.region === 'England' ||
    stadium.region === 'New Zealand' ||
    stadium.region === 'South Africa' ||
    stadium.region === 'Australia';

  const paceSpinSplit = (pacePct: number) => {
    const p = clampMetric(pacePct, 25, 85);
    return { pace: p, spin: 100 - p };
  };

  const strip1: PitchStrip = {
    id: `${stadium.id}-strip-2`,
    stripNumber: 2,
    name: `Strip 2 · Primary ${stadium.soilType}`,
    soilType: stadium.soilType,
    bounceIndex: stadium.bounceIndex,
    turnIndex: stadium.turnIndex,
    swingIndex: stadium.swingIndex,
    battingTrueIndex: stadium.battingTrueIndex,
    paceVsSpinWicketPct: stadium.paceVsSpinWicketPct,
    parDelta: 0,
    character: `Signature centre square · Balanced ${stadium.soilType.toLowerCase()} carry & true strokeplay`,
  };

  const strip2: PitchStrip = {
    id: `${stadium.id}-strip-4`,
    stripNumber: 4,
    name: isSeamRegion ? 'Strip 4 · True Bounce Highway' : 'Strip 4 · Red Clay Pace Track',
    soilType: 'Red Clay',
    bounceIndex: clampMetric(stadium.bounceIndex + 9),
    turnIndex: clampMetric(stadium.turnIndex - 8),
    swingIndex: clampMetric(stadium.swingIndex + 3),
    battingTrueIndex: clampMetric(stadium.battingTrueIndex + 6),
    paceVsSpinWicketPct: paceSpinSplit(stadium.paceVsSpinWicketPct.pace + 8),
    parDelta: 10,
    character: 'Extra steep bounce & zip off the seam; rewards aggressive strokeplayers and hit-the-deck quicks',
  };

  const strip3: PitchStrip = {
    id: `${stadium.id}-strip-6`,
    stripNumber: 6,
    name: 'Strip 6 · Black Soil Turner',
    soilType: 'Black Cotton',
    bounceIndex: clampMetric(stadium.bounceIndex - 9),
    turnIndex: clampMetric(Math.max(72, stadium.turnIndex + 16)),
    swingIndex: clampMetric(stadium.swingIndex - 6),
    battingTrueIndex: clampMetric(stadium.battingTrueIndex - 8),
    paceVsSpinWicketPct: paceSpinSplit(stadium.paceVsSpinWicketPct.pace - 15),
    parDelta: -12,
    character: 'Dry two-paced clay that grips early; wrist & finger spinners and cutters dominate middle overs',
  };

  const strip4: PitchStrip = isSeamRegion
    ? {
        id: `${stadium.id}-strip-1`,
        stripNumber: 1,
        name: 'Strip 1 · Live Seam & Swing',
        soilType: 'Clay-Loam',
        bounceIndex: clampMetric(stadium.bounceIndex + 4),
        turnIndex: clampMetric(stadium.turnIndex - 12),
        swingIndex: clampMetric(Math.max(78, stadium.swingIndex + 14)),
        battingTrueIndex: clampMetric(stadium.battingTrueIndex - 10),
        paceVsSpinWicketPct: paceSpinSplit(stadium.paceVsSpinWicketPct.pace + 14),
        parDelta: -14,
        character: 'Live grass tinge on edge of square; sharp lateral seam and swing movement under cloud cover',
      }
    : {
        id: `${stadium.id}-strip-5`,
        stripNumber: 5,
        name: 'Strip 5 · Flat Alluvial Belter',
        soilType: 'Alluvial',
        bounceIndex: clampMetric(stadium.bounceIndex + 2),
        turnIndex: clampMetric(stadium.turnIndex - 14),
        swingIndex: clampMetric(stadium.swingIndex - 8),
        battingTrueIndex: clampMetric(Math.max(88, stadium.battingTrueIndex + 9)),
        paceVsSpinWicketPct: paceSpinSplit(stadium.paceVsSpinWicketPct.pace + 5),
        parDelta: 14,
        character: 'Rolled flat batting track; skids onto the bat cleanly for high-scoring chases',
      };

  return [strip1, strip2, strip3, strip4];
}

export function resolveStadiumWithStrip(
  stadium: Stadium,
  stripId?: string | null
): {
  effectiveStadium: Stadium;
  strips: PitchStrip[];
  activeStrip: PitchStrip;
} {
  const strips = getStadiumPitchStrips(stadium);
  const activeStrip = strips.find((s) => s.id === stripId) || strips[0];

  const effectiveStadium: Stadium = {
    ...stadium,
    pitchStrips: strips,
    soilType: activeStrip.soilType,
    bounceIndex: activeStrip.bounceIndex,
    turnIndex: activeStrip.turnIndex,
    swingIndex: activeStrip.swingIndex,
    battingTrueIndex: activeStrip.battingTrueIndex,
    paceVsSpinWicketPct: activeStrip.paceVsSpinWicketPct,
    avgFirstInnings: {
      T20: Math.max(125, stadium.avgFirstInnings.T20 + activeStrip.parDelta),
      ODI: Math.max(210, Math.round(stadium.avgFirstInnings.ODI + activeStrip.parDelta * 1.4)),
      Test: Math.max(230, Math.round(stadium.avgFirstInnings.Test + activeStrip.parDelta * 1.6)),
    },
  };

  return { effectiveStadium, strips, activeStrip };
}

export function evaluatePlayerAcrossStrips(
  player: Player,
  stadium: Stadium,
  weather: WeatherCondition,
  format: CricketFormat,
  matchTime: MatchTime = 'Night',
  inningsOrder: InningsOrder = 'Batting 1st'
): {
  bestStrip: PitchStrip;
  bestScore: number;
  stripScores: Array<{ strip: PitchStrip; score: number; soilScore: number }>;
} {
  const strips = getStadiumPitchStrips(stadium);
  const stripScores = strips.map((strip) => {
    const { effectiveStadium } = resolveStadiumWithStrip(stadium, strip.id);
    const fit = computePlayerPitchFit(
      player,
      effectiveStadium,
      weather,
      format,
      matchTime,
      inningsOrder
    );
    return {
      strip,
      score: fit.overallScore,
      soilScore: fit.soilScore,
    };
  });

  const sorted = [...stripScores].sort((a, b) => b.score - a.score);
  return {
    bestStrip: sorted[0].strip,
    bestScore: sorted[0].score,
    stripScores,
  };
}
