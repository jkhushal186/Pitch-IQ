import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { getPlayerSituationalStats } from './src/utils/pitchEngine';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

// Shared server-side Gemini client
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

// Dedicated v1beta audio client for Gemini 3.8 TTS
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

// In-memory cache for proxied HD player portraits
const photoCache = new Map<string, { buffer: Buffer; contentType: string; expiresAt: number }>();
const PHOTO_TTL_MS = 1000 * 60 * 60 * 6; // 6 hours

function formatApiError(err: any): { status: number; message: string } {
  const rawStatus = Number(err?.status) || 500;
  const rawMsg = String(err?.message || 'Unexpected server error');
  if (rawStatus === 429 || rawMsg.includes('429') || rawMsg.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message:
        'Live Gemini Search quota reached for this minute. Pre-loaded post-auction squads and instant Pitch Engine remain active—retry live sync shortly or enable billing in Settings > Secrets.',
    };
  }
  if (rawStatus === 403 || rawStatus === 400 && rawMsg.includes('API_KEY_INVALID')) {
    return {
      status: rawStatus,
      message: 'Please check your GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  const singleLine = rawMsg.replace(/\s+/g, ' ').trim();
  return {
    status: rawStatus >= 400 && rawStatus < 600 ? rawStatus : 500,
    message: singleLine.slice(0, 220),
  };
}

function extractUrlCitations(interaction: any): Array<{ url: string; title?: string }> {
  const sources: Array<{ url: string; title?: string }> = [];
  const seen = new Set<string>();
  for (const step of interaction.steps ?? []) {
    if (step.type === 'model_output') {
      for (const block of step.content ?? []) {
        if (block.type === 'text') {
          for (const ann of block.annotations ?? []) {
            if (ann.type === 'url_citation' && ann.url && !seen.has(ann.url)) {
              seen.add(ann.url);
              sources.push({ url: ann.url, title: ann.title });
            }
          }
        }
      }
    }
  }
  return sources;
}

function safeParseJson<T>(raw: string | undefined): T {
  if (!raw) {
    throw new Error('Empty response from Gemini model');
  }
  const cleaned = raw
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const startIdx = cleaned.indexOf('{');
    const startArr = cleaned.indexOf('[');
    const first =
      startIdx === -1 ? startArr : startArr === -1 ? startIdx : Math.min(startIdx, startArr);
    if (first === -1) throw new Error('Model response did not contain valid JSON');
    const endObj = cleaned.lastIndexOf('}');
    const endArr = cleaned.lastIndexOf(']');
    const last = Math.max(endObj, endArr);
    return JSON.parse(cleaned.slice(first, last + 1)) as T;
  }
}

async function fetchWikiImageUrl(playerName: string, wikiSlug?: string): Promise<string | null> {
  const headers = {
    'User-Agent': 'PitchIQCricketAnalytics/1.0 (https://pitchiq.local)',
    Accept: 'application/json',
  };

  const candidates: string[] = [];
  if (wikiSlug) candidates.push(wikiSlug);
  candidates.push(playerName.trim().replace(/\s+/g, '_'));

  for (const slug of candidates) {
    try {
      const res = await fetch(
        `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(slug)}`,
        { headers }
      );
      if (res.ok) {
        const data: any = await res.json();
        const url = data?.originalimage?.source || data?.thumbnail?.source;
        if (url && typeof url === 'string') {
          return url;
        }
      }
    } catch {
      // continue to search fallback
    }
  }

  try {
    const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
      `${playerName} cricketer`
    )}&format=json&srlimit=3`;
    const searchRes = await fetch(searchUrl, { headers });
    if (searchRes.ok) {
      const searchData: any = await searchRes.json();
      const firstTitle = searchData?.query?.search?.[0]?.title;
      if (firstTitle) {
        const summaryRes = await fetch(
          `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
            firstTitle.replace(/\s+/g, '_')
          )}`,
          { headers }
        );
        if (summaryRes.ok) {
          const summary: any = await summaryRes.json();
          return summary?.originalimage?.source || summary?.thumbnail?.source || null;
        }
      }
    }
  } catch {
    return null;
  }
  return null;
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  // 1. Proxied HD Cricketer Portrait Endpoint
  app.get('/api/cricket/player-photo', async (req, res) => {
    const name = String(req.query.name || '').trim();
    const wiki = String(req.query.wiki || '').trim();

    if (!name) {
      res.status(400).json({ error: 'Player name is required' });
      return;
    }

    const cacheKey = `${name.toLowerCase()}::${wiki.toLowerCase()}`;
    const cached = photoCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.setHeader('Content-Type', cached.contentType);
      res.setHeader('Cache-Control', 'public, max-age=21600');
      res.send(cached.buffer);
      return;
    }

    try {
      const imageUrl = await fetchWikiImageUrl(name, wiki || undefined);
      if (!imageUrl) {
        res.status(404).json({ error: 'Portrait not found' });
        return;
      }

      const imgRes = await fetch(imageUrl, {
        headers: {
          'User-Agent': 'PitchIQCricketAnalytics/1.0 (https://pitchiq.local)',
        },
      });
      if (!imgRes.ok) {
        res.status(404).json({ error: 'Unable to fetch portrait bytes' });
        return;
      }

      const contentType = imgRes.headers.get('content-type') || 'image/jpeg';
      const arrayBuf = await imgRes.arrayBuffer();
      const buffer = Buffer.from(arrayBuf);

      photoCache.set(cacheKey, {
        buffer,
        contentType,
        expiresAt: Date.now() + PHOTO_TTL_MS,
      });

      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=21600');
      res.send(buffer);
    } catch (err: any) {
      const parsed = formatApiError(err);
      res.status(parsed.status).json({ error: parsed.message });
    }
  });

  app.get('/api/cricket/team-logo', async (req, res) => {
    const name = String(req.query.name || '').trim();
    const code = String(req.query.code || '').trim().toUpperCase();

    if (!name && !code) {
      res.status(400).json({ error: 'Team name or code is required' });
      return;
    }

    const cacheKey = `team-logo::${code}::${name.toLowerCase()}`;
    const cached = photoCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.setHeader('Content-Type', cached.contentType);
      res.setHeader('Cache-Control', 'public, max-age=21600');
      res.send(cached.buffer);
      return;
    }

    try {
      const queryTerm = name.includes('cricket') ? name : `${name} cricket team`;
      const imageUrl = await fetchWikiImageUrl(queryTerm, name.replace(/\s+/g, '_'));
      if (!imageUrl) {
        res.status(404).json({ error: 'Team logo not found' });
        return;
      }

      const imgRes = await fetch(imageUrl, {
        headers: {
          'User-Agent': 'PitchIQCricketAnalytics/1.0 (https://pitchiq.local)',
        },
      });
      if (!imgRes.ok) {
        res.status(404).json({ error: 'Unable to fetch team logo bytes' });
        return;
      }

      const contentType = imgRes.headers.get('content-type') || 'image/png';
      const arrayBuf = await imgRes.arrayBuffer();
      const buffer = Buffer.from(arrayBuf);

      photoCache.set(cacheKey, {
        buffer,
        contentType,
        expiresAt: Date.now() + PHOTO_TTL_MS,
      });

      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=21600');
      res.send(buffer);
    } catch (err: any) {
      const parsed = formatApiError(err);
      res.status(parsed.status).json({ error: parsed.message });
    }
  });

  // 2. Real-Time Team & Player Stats Sync via Google Search Grounding
  app.post('/api/cricket/sync-team', async (req, res) => {
    try {
      const { teamName, format = 'T20' } = req.body ?? {};
      if (!teamName || typeof teamName !== 'string') {
        res.status(400).json({ error: 'teamName is required' });
        return;
      }

      const prompt = `Search for the latest current ${format} squad (including Dec 2026 IPL 2027 auction or SA20 Season 5 squads if applicable) and official career statistics for "${teamName}".
Return strictly raw JSON without markdown fences:
{
  "team": {
    "name": "${teamName}",
    "shortCode": "3-letter code",
    "type": "International" or "Franchise",
    "captain": "Captain full name"
  },
  "players": [
    {
      "name": "Full Player Name",
      "country": "Country",
      "jerseyNumber": 18,
      "role": "Opener" | "Top Order" | "Middle Order" | "Wicketkeeper" | "Batting All-Rounder" | "Bowling All-Rounder" | "Pace Spearhead" | "Swing Bowler" | "Wrist Spinner" | "Finger Spinner",
      "battingStyle": "Right-hand bat" | "Left-hand bat",
      "bowlingStyle": "Right-arm fast" | "Left-arm orthodox" | "Right-arm legbreak" | "Does not bowl",
      "wikiSlug": "Wikipedia_Slug",
      "auctionTag": "Retained" or "Auction Buy",
      "recentForm": "Short 1-line summary of latest 2026 form",
      "strengths": ["2 short tactical strengths"],
      "weaknesses": ["1-2 short tactical vulnerabilities"],
      "phaseImpact": { "powerplay": 85, "middle": 88, "death": 80 },
      "soilAffinity": { "redClay": 84, "blackCotton": 88, "alluvial": 92, "clayLoam": 79, "sandClay": 85 },
      "weatherAffinity": { "clearHot": 90, "overcastHumid": 78, "dewNight": 87, "windyCoastal": 81 },
      "stats": {
        "T20": { "matches": 120, "runs": 4100, "average": 45.5, "strikeRate": 139.2, "wickets": 4, "economy": 8.1, "bowlingAverage": 45.0 },
        "ODI": { "matches": 100, "runs": 3500, "average": 42.0, "strikeRate": 91.0, "wickets": 2, "economy": 5.9, "bowlingAverage": 60.0 },
        "Test": { "matches": 40, "runs": 2500, "average": 41.0, "strikeRate": 56.0, "wickets": 0, "economy": 0, "bowlingAverage": 0 }
      }
    }
  ]
}
Include 14 active squad players balanced across batsmen, all-rounders, pace bowlers, and spinners.`;

      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: prompt,
        tools: [{ type: 'google_search' }],
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      const parsed = safeParseJson<{ team: any; players: any[] }>(interaction.output_text);
      const sources = extractUrlCitations(interaction);

      res.json({
        ...parsed,
        syncedAt: new Date().toISOString(),
        sources,
      });
    } catch (err: any) {
      const parsed = formatApiError(err);
      console.error(`sync-team [${parsed.status}]: ${parsed.message}`);
      res.status(parsed.status).json({ error: parsed.message });
    }
  });

  // 3. Real-Time Global Stadium, Soil & Weather Sync via Google Search Grounding
  app.post('/api/cricket/sync-stadium', async (req, res) => {
    try {
      const { query } = req.body ?? {};
      if (!query || typeof query !== 'string') {
        res.status(400).json({ error: 'Stadium query is required' });
        return;
      }

      const prompt = `Search for real-world cricket stadium pitch soil composition (Red Clay, Black Cotton, Alluvial, Clay-Loam, Sand-Clay), weather, dimensions, and average scores for "${query}".
Return strictly raw JSON:
{
  "name": "Official Stadium Name",
  "city": "City",
  "country": "Country",
  "region": "India" | "Australia" | "England" | "South Africa" | "New Zealand" | "Pakistan" | "Sri Lanka" | "West Indies" | "UAE" | "Bangladesh",
  "capacity": 50000,
  "soilType": "Red Clay" | "Black Cotton" | "Alluvial" | "Clay-Loam" | "Sand-Clay",
  "soilDescription": "Concise 2-sentence explanation of soil clay behavior.",
  "defaultWeather": "Clear & Hot" | "Overcast & Humid" | "Dew-Heavy Night" | "Windy Coastal" | "Cool Crisp",
  "bounceIndex": 78,
  "turnIndex": 64,
  "swingIndex": 60,
  "battingTrueIndex": 82,
  "dewProbability": 55,
  "windSpeedKmh": 16,
  "avgFirstInnings": { "T20": 182, "ODI": 295, "Test": 370 },
  "paceVsSpinWicketPct": { "pace": 65, "spin": 35 },
  "dimensionsMeters": { "straight": 74, "square": 68 },
  "curatorNotes": "Concise 2-sentence pitch curator report."
}`;

      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: prompt,
        tools: [{ type: 'google_search' }],
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      const stadium = safeParseJson<any>(interaction.output_text);
      const sources = extractUrlCitations(interaction);

      res.json({
        stadium: {
          ...stadium,
          id: stadium.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
          lastSyncedAt: new Date().toISOString(),
        },
        sources,
      });
    } catch (err: any) {
      const parsed = formatApiError(err);
      console.error(`sync-stadium [${parsed.status}]: ${parsed.message}`);
      res.status(parsed.status).json({ error: parsed.message });
    }
  });

  // 4. AI Playing XI Tactical Matchup Engine
  app.post('/api/cricket/analyze-xi', async (req, res) => {
    try {
      const {
        team,
        opponent,
        stadium,
        format = 'T20',
        weather,
        matchTime = 'Night',
        inningsOrder,
        tossDecision,
        squad,
        voiceLanguage = 'English',
      } = req.body ?? {};

      const resolvedInnings =
        inningsOrder || (tossDecision === 'Bat First' ? 'Batting 1st' : 'Batting 2nd');

      if (!team || !stadium || !Array.isArray(squad) || squad.length < 1) {
        res.status(400).json({ error: 'Valid team, stadium, and squad required' });
        return;
      }

      const compactSquad = squad.slice(0, 26).map((p: any) => {
        const sit = getPlayerSituationalStats(p, format);
        return {
          id: p.id,
          name: p.name,
          role: p.role,
          overseas: Boolean(p.overseas),
          bat: p.battingStyle,
          bowl: p.bowlingStyle,
          soil: p.soilAffinity,
          weather: p.weatherAffinity,
          stats: p.stats?.[format] ?? p.stats?.T20,
          dayNight: {
            day: { avg: sit.day.average, sr: sit.day.strikeRate, econ: sit.day.economy, impact: sit.day.impactScore },
            night: { avg: sit.night.average, sr: sit.night.strikeRate, econ: sit.night.economy, impact: sit.night.impactScore },
          },
          innings: {
            batFirst: { avg: sit.battingFirst.average, sr: sit.battingFirst.strikeRate, econ: sit.battingFirst.economy, impact: sit.battingFirst.impactScore },
            batSecond: { avg: sit.battingSecond.average, sr: sit.battingSecond.strikeRate, econ: sit.battingSecond.economy, impact: sit.battingSecond.impactScore },
          },
        };
      });

      const isIPL = team.league === 'IPL';
      const straightDim = stadium.dimensionsMeters?.straight ?? 72;
      const squareDim = stadium.dimensionsMeters?.square ?? 66;
      const iplRuleNote = isIPL
        ? '\nCRITICAL IPL RULE: You MUST pick AT MOST 3 overseas ("overseas": true) players in the 11-player Playing XI (minimum 8 domestic Indian players), and if 3 overseas players are in the XI, designate an Indian domestic player as twelfthMan.'
        : '';

      const prompt = `Select the optimal Playing XI (11 players in batting order 1-11 + 1 twelfth man) for ${team.name} vs ${opponent || 'Opposition'} in ${format} at ${stadium.name} (${stadium.city}).
Conditions: MatchTime=${matchTime}, Innings=${resolvedInnings}, Soil=${stadium.soilType} (Bounce=${stadium.bounceIndex}, Turn=${stadium.turnIndex}, Swing=${stadium.swingIndex}), Weather=${weather} (Dew=${stadium.dewProbability}%), Toss=${tossDecision}, Dimensions=${straightDim}m straight / ${squareDim}m square.${iplRuleNote}
You MUST weigh each player's Day vs Night stats and Batting 1st vs Batting 2nd stats alongside soil & weather when ranking and writing tactical reasoning.
Squad: ${JSON.stringify(compactSquad)}

Return strictly JSON:
{
  "headline": "Sharp 6-10 word tactical headline mentioning ${matchTime} & ${resolvedInnings}",
  "pitchVerdict": "2-sentence summary of soil, ${matchTime} conditions, and ${resolvedInnings} impact",
  "recommendedToss": "Bat First" | "Bowl First",
  "tossReasoning": "1-2 sentence explanation",
  "expectedParScore": 188,
  "winConfidenceScore": 84,
  "bowlingSplit": { "paceOvers": 12, "spinOvers": 8 },
  "phasePlan": {
    "powerplay": "1-2 sentence powerplay plan",
    "middle": "1-2 sentence middle-overs plan",
    "death": "1-2 sentence death-overs plan"
  },
  "playingXI": [
    {
      "order": 1,
      "playerId": "exact id from squad",
      "name": "exact name",
      "role": "player role",
      "designation": "C" | "VC" | "WK" | "C/WK" | null,
      "pitchFitScore": 94,
      "reasoning": "Specific 1-2 sentence reason tied to ${stadium.soilType}, ${weather}, ${matchTime}, and ${resolvedInnings}",
      "keyMatchup": "Short ${matchTime} / ${resolvedInnings} matchup insight",
      "fieldingPosition": { "label": "Cover Point", "x": -0.52, "y": -0.18 }
    }
  ],
  "twelfthMan": {
    "playerId": "exact id from squad",
    "name": "exact name",
    "reason": "Why they serve as tactical sub"
  },
  "voiceoverScript": "Energetic 55-70 word ${voiceLanguage} sports broadcast anchor script"
}`;

      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: prompt,
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
        },
        store: false,
      });

      const analysis = safeParseJson<any>(interaction.output_text);
      analysis.matchTime = matchTime;
      analysis.inningsOrder = resolvedInnings;

      // Server-side enforcement of max 3 overseas rule for IPL
      let playingXI: any[] = Array.isArray(analysis.playingXI) ? analysis.playingXI : [];
      const squadMap = new Map<string, any>(squad.map((p: any) => [p.id, p]));
      const nameMap = new Map<string, any>(squad.map((p: any) => [String(p.name).toLowerCase(), p]));

      const isPlayerOverseas = (xi: any) => {
        const match = squadMap.get(xi.playerId) || nameMap.get(String(xi.name).toLowerCase());
        return Boolean(match?.overseas);
      };

      if (isIPL) {
        let osSeen = 0;
        const usedIds = new Set<string>();
        const compliantXI: any[] = [];
        for (const xi of playingXI) {
          const full = squadMap.get(xi.playerId) || nameMap.get(String(xi.name).toLowerCase());
          const id = full?.id || xi.playerId;
          if (full?.overseas) {
            if (osSeen >= 3) continue;
            osSeen += 1;
          }
          usedIds.add(id);
          compliantXI.push(xi);
        }
        if (compliantXI.length < 11) {
          const domesticPool = squad.filter((p: any) => !p.overseas && !usedIds.has(p.id));
          for (const dom of domesticPool) {
            if (compliantXI.length >= 11) break;
            usedIds.add(dom.id);
            compliantXI.push({
              order: compliantXI.length + 1,
              playerId: dom.id,
              name: dom.name,
              role: dom.role,
              designation: null,
              pitchFitScore: 84,
              reasoning: `Selected under the 3-overseas IPL Playing XI cap for balanced ${stadium.soilType} coverage.`,
              keyMatchup: dom.recentForm || 'Domestic matchwinner',
              fieldingPosition: { label: 'Deep Midwicket', x: 0.62, y: 0.28 },
            });
          }
        }
        playingXI = compliantXI.slice(0, 11).map((p, idx) => ({ ...p, order: idx + 1 }));
      }

      const finalOverseasCount = playingXI.filter(isPlayerOverseas).length;

      res.json({
        ...analysis,
        playingXI,
        overseasCount: finalOverseasCount,
        maxOverseas: isIPL ? 3 : undefined,
        sources: extractUrlCitations(interaction),
      });
    } catch (err: any) {
      const parsed = formatApiError(err);
      console.error(`analyze-xi [${parsed.status}]: ${parsed.message}`);
      res.status(parsed.status).json({ error: parsed.message });
    }
  });

  // 5. Gemini 3.8 TTS Broadcast Voiceover Endpoint
  app.post('/api/cricket/voiceover', async (req, res) => {
    try {
      const { script, voice = 'Fenrir', style = 'Energetic, authoritative international cricket broadcaster' } =
        req.body ?? {};

      if (!script || typeof script !== 'string') {
        res.status(400).json({ error: 'script is required' });
        return;
      }

      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.8-flash-lite-tts',
        input: [
          {
            type: 'text',
            text: script,
            annotations: [
              {
                type: 'speech_metadata',
                style,
              },
            ],
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [
            {
              language: 'en-US',
              voice,
            },
          ],
        },
        store: false,
      });

      const audio = interaction.output_audio;
      if (!audio?.data) {
        res.status(502).json({ error: 'TTS model returned no audio output' });
        return;
      }

      res.json({
        audioBase64: audio.data,
        mimeType: audio.mime_type || 'audio/wav',
      });
    } catch (err: any) {
      const parsed = formatApiError(err);
      console.error(`voiceover [${parsed.status}]: ${parsed.message}`);
      res.status(parsed.status).json({ error: parsed.message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PitchIQ server running on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Server failed to start:', err?.message || err);
  process.exit(1);
});
