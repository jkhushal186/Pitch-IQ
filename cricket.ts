export type CricketFormat = 'T20' | 'ODI' | 'Test';

export type LeagueType = 'International' | 'IPL' | 'SA20';

export type SoilType =
  | 'Red Clay'
  | 'Black Cotton'
  | 'Alluvial'
  | 'Clay-Loam'
  | 'Sand-Clay';

export type WeatherCondition =
  | 'Clear & Hot'
  | 'Overcast & Humid'
  | 'Dew-Heavy Night'
  | 'Windy Coastal'
  | 'Cool Crisp';

export type PlayerRole =
  | 'Opener'
  | 'Top Order'
  | 'Middle Order'
  | 'Wicketkeeper'
  | 'Batting All-Rounder'
  | 'Bowling All-Rounder'
  | 'Pace Spearhead'
  | 'Swing Bowler'
  | 'Wrist Spinner'
  | 'Finger Spinner';

export interface SoilAffinity {
  redClay: number; // 0-100
  blackCotton: number;
  alluvial: number;
  clayLoam: number;
  sandClay: number;
}

export interface WeatherAffinity {
  clearHot: number; // 0-100
  overcastHumid: number;
  dewNight: number;
  windyCoastal: number;
}

export interface FormatStats {
  matches: number;
  runs: number;
  average: number;
  strikeRate: number;
  wickets: number;
  economy: number;
  bowlingAverage: number;
}

export type MatchTime = 'Day' | 'Night';
export type InningsOrder = 'Batting 1st' | 'Batting 2nd';

export interface SituationalSplit {
  matches: number;
  average: number;
  strikeRate: number;
  economy: number;
  impactScore: number;
}

export interface PlayerSituationalStats {
  day: SituationalSplit;
  night: SituationalSplit;
  battingFirst: SituationalSplit;
  battingSecond: SituationalSplit;
}

export interface Player {
  id: string;
  name: string;
  teamId: string;
  country: string;
  jerseyNumber: number;
  role: PlayerRole;
  battingStyle: string;
  bowlingStyle: string;
  wikiSlug?: string;
  auctionTag?: string;
  overseas?: boolean;
  recentForm: string;
  strengths: string[];
  weaknesses: string[];
  phaseImpact: {
    powerplay: number; // 0-100
    middle: number;
    death: number;
  };
  soilAffinity: SoilAffinity;
  weatherAffinity: WeatherAffinity;
  stats: Record<CricketFormat, FormatStats>;
  /** True only when career figures have a traceable official/stat-provider source. */
  statsVerified?: boolean;
  /** Formats the player has officially retired from at international level. */
  retiredFormats?: CricketFormat[];
  situational?: Partial<Record<CricketFormat, PlayerSituationalStats>>;
  lastSyncedAt?: string;
}

export interface PitchStrip {
  id: string;
  stripNumber: number;
  name: string;
  soilType: SoilType;
  bounceIndex: number;
  turnIndex: number;
  swingIndex: number;
  battingTrueIndex: number;
  paceVsSpinWicketPct: {
    pace: number;
    spin: number;
  };
  parDelta: number;
  character: string;
}

export interface Stadium {
  id: string;
  name: string;
  city: string;
  country: string;
  region:
    | 'India'
    | 'Australia'
    | 'England'
    | 'South Africa'
    | 'New Zealand'
    | 'Pakistan'
    | 'Sri Lanka'
    | 'West Indies'
    | 'UAE'
    | 'Bangladesh';
  capacity: number;
  soilType: SoilType;
  soilDescription: string;
  defaultWeather: WeatherCondition;
  bounceIndex: number; // 0-100
  turnIndex: number; // 0-100
  swingIndex: number; // 0-100
  battingTrueIndex: number; // 0-100
  dewProbability: number; // 0-100
  windSpeedKmh: number;
  avgFirstInnings: Record<CricketFormat, number>;
  paceVsSpinWicketPct: {
    pace: number;
    spin: number;
  };
  dimensionsMeters: {
    straight: number;
    square: number;
  };
  curatorNotes: string;
  pitchStrips?: PitchStrip[];
  lastSyncedAt?: string;
}

export interface Team {
  id: string;
  name: string;
  shortCode: string;
  type: 'International' | 'Franchise';
  league: LeagueType;
  primaryColor: string;
  accentColor: string;
  homeStadiumId: string;
  captain: string;
  captainByFormat?: Partial<Record<CricketFormat, string>>;
  viceCaptainByFormat?: Partial<Record<CricketFormat, string>>;
  auctionSummary?: string;
}

export interface GroundedSource {
  url: string;
  title?: string;
}

export interface SelectedXIPlayer {
  order: number;
  playerId: string;
  name: string;
  role: string;
  designation?: 'C' | 'VC' | 'WK' | 'C/WK' | '12th';
  pitchFitScore: number;
  reasoning: string;
  keyMatchup: string;
  fieldingPosition: {
    label: string;
    x: number; // normalized -1 to 1 on oval
    y: number; // normalized -1 to 1 on oval
  };
}

export interface MatchAnalysisResult {
  headline: string;
  pitchVerdict: string;
  recommendedToss: 'Bat First' | 'Bowl First';
  tossReasoning: string;
  expectedParScore: number;
  winConfidenceScore: number;
  bowlingSplit: {
    paceOvers: number;
    spinOvers: number;
  };
  phasePlan: {
    powerplay: string;
    middle: string;
    death: string;
  };
  playingXI: SelectedXIPlayer[];
  overseasCount?: number;
  maxOverseas?: number;
  matchTime?: MatchTime;
  inningsOrder?: InningsOrder;
  twelfthMan: {
    playerId: string;
    name: string;
    reason: string;
  };
  voiceoverScript: string;
  sources: GroundedSource[];
}
