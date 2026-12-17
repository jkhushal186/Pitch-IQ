import { useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  Sparkles,
  Video,
  UserCheck,
  Shield,
  Target,
  Sun,
  Moon,
} from 'lucide-react';
import {
  CricketFormat,
  InningsOrder,
  MatchAnalysisResult,
  MatchTime,
  PitchStrip,
  Player,
  SelectedXIPlayer,
  Stadium,
  Team,
  WeatherCondition,
} from '../types/cricket';
import { getPlayerSituationalStats } from '../utils/pitchEngine';
import { PlayerAvatar } from './PlayerAvatar';
import { TeamLogo } from './TeamLogo';

interface TacticalGroundViewProps {
  teams: Team[];
  selectedTeam: Team;
  onSelectTeam: (team: Team) => void;
  opponentName: string;
  onChangeOpponent: (opp: string) => void;
  stadiums: Stadium[];
  selectedStadium: Stadium;
  strips: PitchStrip[];
  activeStrip: PitchStrip;
  onSelectStrip: (stripId: string) => void;
  onSelectStadium: (stadium: Stadium) => void;
  format: CricketFormat;
  onChangeFormat: (fmt: CricketFormat) => void;
  weather: WeatherCondition;
  onChangeWeather: (w: WeatherCondition) => void;
  matchTime: MatchTime;
  onChangeMatchTime: (t: MatchTime) => void;
  inningsOrder: InningsOrder;
  tossDecision: 'Bat First' | 'Bowl First';
  onChangeToss: (t: 'Bat First' | 'Bowl First') => void;
  players: Player[];
  analysis: MatchAnalysisResult;
  onRunAiAnalysis: () => Promise<void>;
  isAnalyzing: boolean;
  analyzeError: string | null;
  onInspectPlayer: (player: Player) => void;
  onOpenExportStudio: () => void;
}

type TacticalPhase = 'powerplay' | 'middle' | 'death';

const SOIL_COLORS: Record<Stadium['soilType'], { base: string; crease: string; accent: string }> = {
  'Red Clay': { base: '#8B4A34', crease: '#B86A4D', accent: '#623120' },
  'Black Cotton': { base: '#433E39', crease: '#5B544C', accent: '#2A2622' },
  Alluvial: { base: '#A68D65', crease: '#C4AA7E', accent: '#7E6846' },
  'Clay-Loam': { base: '#7A8550', crease: '#97A468', accent: '#586238' },
  'Sand-Clay': { base: '#AE8D5E', crease: '#CAA878', accent: '#83673F' },
};

function getPhasePosition(
  player: SelectedXIPlayer,
  idx: number,
  phase: TacticalPhase
): { x: number; y: number; label: string } {
  if (player.designation === 'WK' || player.designation === 'C/WK' || player.role === 'Wicketkeeper') {
    return { x: 0, y: -0.24, label: 'Wicketkeeper' };
  }
  if (idx === 9 || idx === 10) {
    // Active bowler running in
    if (idx === 10) return { x: 0.04, y: 0.25, label: 'Bowler' };
  }

  if (phase === 'powerplay') {
    const ppRing = [
      { x: -0.11, y: -0.26, label: '1st Slip' },
      { x: -0.22, y: -0.21, label: '2nd Slip / Gully' },
      { x: -0.35, y: -0.08, label: 'Backward Point' },
      { x: -0.34, y: 0.16, label: 'Cover' },
      { x: -0.18, y: 0.34, label: 'Mid Off' },
      { x: 0.18, y: 0.34, label: 'Mid On' },
      { x: 0.35, y: 0.12, label: 'Midwicket' },
      { x: 0.36, y: -0.14, label: 'Square Leg' },
      { x: 0.72, y: -0.24, label: 'Deep Square Leg' },
      { x: -0.62, y: -0.58, label: 'Third Man' },
    ];
    return ppRing[idx % ppRing.length];
  }

  if (phase === 'death') {
    const deathRing = [
      { x: -0.26, y: 0.76, label: 'Long Off' },
      { x: 0.26, y: 0.76, label: 'Long On' },
      { x: 0.74, y: 0.28, label: 'Deep Midwicket' },
      { x: -0.74, y: 0.22, label: 'Deep Cover' },
      { x: 0.68, y: -0.32, label: 'Deep Backward Square' },
      { x: -0.32, y: 0.22, label: 'Extra Cover' },
      { x: 0.32, y: 0.22, label: 'Short Midwicket' },
      { x: -0.36, y: -0.14, label: 'Short Third' },
      { x: 0.34, y: -0.45, label: 'Short Fine' },
      { x: -0.14, y: 0.38, label: 'Mid Off' },
    ];
    return deathRing[idx % deathRing.length];
  }

  return {
    x: player.fieldingPosition.x,
    y: player.fieldingPosition.y,
    label: player.fieldingPosition.label,
  };
}

export function TacticalGroundView({
  teams,
  selectedTeam,
  onSelectTeam,
  opponentName,
  onChangeOpponent,
  stadiums,
  selectedStadium,
  strips,
  activeStrip,
  onSelectStrip,
  onSelectStadium,
  format,
  onChangeFormat,
  weather,
  onChangeWeather,
  matchTime,
  onChangeMatchTime,
  inningsOrder,
  tossDecision,
  onChangeToss,
  players,
  analysis,
  onRunAiAnalysis,
  isAnalyzing,
  analyzeError,
  onInspectPlayer,
  onOpenExportStudio,
}: TacticalGroundViewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<TacticalPhase>('powerplay');
  const [isPlayingAnim, setIsPlayingAnim] = useState(true);
  const [activeOrder, setActiveOrder] = useState<number>(1);
  const portraitImagesRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const currentCoordsRef = useRef<Map<string, { x: number; y: number }>>(new Map());

  // Preload HD portraits into Image objects for smooth canvas rendering
  useEffect(() => {
    analysis.playingXI.forEach((xi) => {
      if (portraitImagesRef.current.has(xi.name)) return;
      const p = players.find((pl) => pl.id === xi.playerId || pl.name === xi.name);
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = `/api/cricket/player-photo?name=${encodeURIComponent(xi.name)}${
        p?.wikiSlug ? `&wiki=${encodeURIComponent(p.wikiSlug)}` : ''
      }`;
      portraitImagesRef.current.set(xi.name, img);
    });
  }, [analysis.playingXI, players]);

  // 60fps Animated Tactical Stadium Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let time = 0;

    // Wind particles
    const particles = Array.from({ length: 28 }, (_, i) => ({
      x: (i * 97) % 720,
      y: (i * 53) % 720,
      speed: 0.5 + (i % 5) * 0.25,
      len: 14 + (i % 4) * 8,
    }));

    const render = () => {
      if (isPlayingAnim) time += 0.018;

      const dpr = window.devicePixelRatio || 1;
      const width = 680;
      const height = 640;
      if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
        canvas.width = width * dpr;
        canvas.height = height * dpr;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      const cx = width / 2;
      const cy = height / 2;
      const rx = 285;
      const ry = 262;

      ctx.fillStyle = 'rgba(6, 10, 18, 0.36)';
      ctx.fillRect(0, 0, width, height);

      // Subtle stadium tier rings
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx + 24, ry + 24, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Floodlight cones from 4 corners (stronger at Night, subtle ambient glow in Day)
      const towers = [
        [56, 56],
        [width - 56, 56],
        [56, height - 56],
        [width - 56, height - 56],
      ];
      towers.forEach(([tx, ty], idx) => {
        const basePulse = matchTime === 'Night' ? 0.065 : 0.022;
        const pulse = basePulse + Math.sin(time * 0.8 + idx) * 0.012;
        const grad = ctx.createRadialGradient(tx, ty, 4, cx, cy, 340);
        grad.addColorStop(0, `rgba(255, 250, 230, ${pulse * 2.2})`);
        grad.addColorStop(1, 'rgba(255, 250, 230, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);

        // Tower beacon dot
        ctx.fillStyle = matchTime === 'Night' ? '#FDE68A' : 'rgba(253, 230, 138, 0.35)';
        ctx.beginPath();
        ctx.arc(tx, ty, 4, 0, Math.PI * 2);
        ctx.fill();
      });

      // Outfield concentric mowed turf rings
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.clip();

      const ringCount = 9;
      for (let i = ringCount; i >= 1; i--) {
        const scale = i / ringCount;
        ctx.fillStyle = i % 2 === 0 ? '#0F3824' : '#13442C';
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx * scale, ry * scale, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Vertical mowing sheen
      for (let x = cx - rx; x < cx + rx; x += 28) {
        ctx.fillStyle = 'rgba(255,255,255,0.02)';
        ctx.fillRect(x, cy - ry, 14, ry * 2);
      }

      // Dew shimmer under night lights
      if (weather === 'Dew-Heavy Night') {
        const dewGrad = ctx.createRadialGradient(cx, cy, 40, cx, cy, rx);
        dewGrad.addColorStop(0, 'rgba(56, 189, 248, 0.04)');
        dewGrad.addColorStop(1, 'rgba(56, 189, 248, 0.12)');
        ctx.fillStyle = dewGrad;
        ctx.fillRect(0, 0, width, height);
      }

      // Wind & Swing airflow streaks
      const windAlpha = Math.min(0.28, 0.08 + selectedStadium.windSpeedKmh / 140);
      ctx.strokeStyle = `rgba(226, 232, 240, ${windAlpha})`;
      ctx.lineWidth = 1;
      particles.forEach((p) => {
        if (isPlayingAnim) {
          p.x += p.speed * (selectedStadium.windSpeedKmh / 14);
          p.y += p.speed * 0.28;
          if (p.x > width) p.x = 0;
          if (p.y > height) p.y = 0;
        }
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + p.len, p.y + p.len * 0.2);
        ctx.stroke();
      });

      ctx.restore();

      // Boundary Rope
      ctx.strokeStyle = '#F8FAFC';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx - 3, ry - 3, 0, 0, Math.PI * 2);
      ctx.stroke();

      // 30-Yard Fielding Circle
      ctx.save();
      ctx.setLineDash([6, 6]);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx * 0.48, ry * 0.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Boundary Distance Labels
      ctx.fillStyle = 'rgba(226, 232, 240, 0.78)';
      ctx.font = '600 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${selectedStadium.dimensionsMeters.straight}m`, cx, cy - ry + 18);
      ctx.fillText(`${selectedStadium.dimensionsMeters.straight}m`, cx, cy + ry - 10);
      ctx.fillText(`${selectedStadium.dimensionsMeters.square}m`, cx - rx + 24, cy + 4);
      ctx.fillText(`${selectedStadium.dimensionsMeters.square}m`, cx + rx - 24, cy + 4);

      // 22-Yard Central Pitch Strip (Soil-matched!)
      const soilTheme = SOIL_COLORS[selectedStadium.soilType];
      const pitchW = 30;
      const pitchH = 112;
      const px = cx - pitchW / 2;
      const py = cy - pitchH / 2;

      ctx.fillStyle = soilTheme.base;
      ctx.fillRect(px, py, pitchW, pitchH);

      // Subtle cracks for Black Cotton / Sand-Clay
      if (selectedStadium.turnIndex >= 62) {
        ctx.strokeStyle = soilTheme.accent;
        ctx.lineWidth = 1;
        for (let c = 0; c < 6; c++) {
          const cyCrack = py + 16 + c * 15;
          ctx.beginPath();
          ctx.moveTo(px + 4 + (c % 2) * 8, cyCrack);
          ctx.lineTo(px + 12 + (c % 3) * 5, cyCrack + 5);
          ctx.stroke();
        }
      }

      // Crease lines & stumps
      ctx.strokeStyle = '#F8FAFC';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      // Top batting crease
      ctx.moveTo(px - 6, py + 18);
      ctx.lineTo(px + pitchW + 6, py + 18);
      // Bottom bowling crease
      ctx.moveTo(px - 6, py + pitchH - 18);
      ctx.lineTo(px + pitchW + 6, py + pitchH - 18);
      ctx.stroke();

      // Animated Ball Trajectory Demonstration per Phase
      const progress = (time * 0.65) % 1;
      const startY = py + pitchH - 18;
      const endY = py + 18;
      const bounceY = phase === 'death' ? endY + 4 : phase === 'middle' ? cy - 6 : py + 38;
      const curveOffset =
        phase === 'powerplay'
          ? -10 * (selectedStadium.swingIndex / 100)
          : phase === 'middle'
          ? 12 * (selectedStadium.turnIndex / 100)
          : 2;

      ctx.save();
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx + 4, startY);
      ctx.quadraticCurveTo(cx + curveOffset * 0.4, bounceY, cx + curveOffset, endY);
      ctx.stroke();

      // Animated ball marker
      const t = progress;
      const bx =
        (1 - t) * (1 - t) * (cx + 4) +
        2 * (1 - t) * t * (cx + curveOffset * 0.4) +
        t * t * (cx + curveOffset);
      const by =
        (1 - t) * (1 - t) * startY +
        2 * (1 - t) * t * bounceY +
        t * t * endY;

      ctx.fillStyle = format === 'Test' ? '#EF4444' : '#F8FAFC';
      ctx.beginPath();
      ctx.arc(bx, by, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Draw 11 Player Tactical Tokens with Lerp Smooth Transitions
      analysis.playingXI.forEach((xi, idx) => {
        const target = getPhasePosition(xi, idx, phase);
        const prev = currentCoordsRef.current.get(xi.playerId) || { x: target.x, y: target.y };
        const nx = prev.x + (target.x - prev.x) * 0.12;
        const ny = prev.y + (target.y - prev.y) * 0.12;
        currentCoordsRef.current.set(xi.playerId, { x: nx, y: ny });

        const x = cx + nx * (rx - 22);
        const y = cy + ny * (ry - 22);
        const isSelected = xi.order === activeOrder;
        const radius = isSelected ? 19 : 15;

        // Selection ring
        if (isSelected) {
          ctx.strokeStyle = '#10B981';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(x, y, radius + 4 + Math.sin(time * 4) * 1.5, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Token Circle + Portrait
        ctx.save();
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.closePath();
        ctx.fillStyle = '#0F172A';
        ctx.fill();
        ctx.clip();

        const img = portraitImagesRef.current.get(xi.name);
        if (img && img.complete && img.naturalWidth > 0) {
          ctx.drawImage(img, x - radius, y - radius, radius * 2, radius * 2);
        } else {
          ctx.fillStyle = selectedTeam.primaryColor || '#1D4ED8';
          ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
          ctx.fillStyle = '#FFFFFF';
          ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const init = xi.name
            .split(' ')
            .slice(0, 2)
            .map((w) => w[0])
            .join('');
          ctx.fillText(init, x, y);
        }
        ctx.restore();

        // Border stroke around token
        ctx.strokeStyle = isSelected ? '#10B981' : xi.designation ? '#F59E0B' : '#CBD5E1';
        ctx.lineWidth = isSelected ? 2 : 1.5;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.stroke();

        // Player Name Label below token
        const lastName = xi.name.split(' ').slice(-1)[0];
        const tag = xi.designation ? ` (${xi.designation})` : '';
        const text = `${lastName}${tag}`;
        ctx.font = '600 10px "Plus Jakarta Sans", sans-serif';
        const tw = ctx.measureText(text).width;

        ctx.fillStyle = 'rgba(9, 13, 20, 0.85)';
        ctx.fillRect(x - tw / 2 - 4, y + radius + 3, tw + 8, 14);
        ctx.fillStyle = isSelected ? '#34D399' : '#E2E8F0';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(text, x, y + radius + 5);
      });

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [analysis.playingXI, activeOrder, format, isPlayingAnim, matchTime, phase, selectedStadium, selectedTeam.primaryColor, weather]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = 680 / rect.width;
    const scaleY = 640 / rect.height;
    const clickX = (e.clientX - rect.left) * scaleX;
    const clickY = (e.clientY - rect.top) * scaleY;

    const cx = 340;
    const cy = 320;
    const rx = 285 - 22;
    const ry = 262 - 22;

    let closestOrder: number | null = null;
    let closestDist = 32;

    analysis.playingXI.forEach((xi) => {
      const coord = currentCoordsRef.current.get(xi.playerId);
      if (!coord) return;
      const px = cx + coord.x * rx;
      const py = cy + coord.y * ry;
      const dist = Math.hypot(clickX - px, clickY - py);
      if (dist < closestDist) {
        closestDist = dist;
        closestOrder = xi.order;
      }
    });

    if (closestOrder !== null) {
      setActiveOrder(closestOrder);
    }
  };

  const activePlayerXI =
    analysis.playingXI.find((x) => x.order === activeOrder) || analysis.playingXI[0];
  const activeFullPlayer = players.find(
    (p) => p.id === activePlayerXI?.playerId || p.name === activePlayerXI?.name
  );

  return (
    <div className="space-y-6">
      <div className="p-5 rounded-2xl bg-[#090F1A]/48 backdrop-blur-xl border border-white/12 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div>
            <label className="block text-[11px] text-slate-300 mb-1">Team</label>
            <select
              value={selectedTeam.id}
              onChange={(e) => {
                const t = teams.find((tm) => tm.id === e.target.value);
                if (t) onSelectTeam(t);
              }}
              className="w-full bg-black/35 border border-white/12 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-400"
            >
              {(['International', 'IPL', 'SA20'] as const).map((leagueName) => {
                const group = teams.filter((t) => t.league === leagueName);
                if (group.length === 0) return null;
                return (
                  <optgroup key={leagueName} label={`${leagueName} Teams`} className="bg-[#090F1A]">
                    {group.map((t) => (
                      <option key={t.id} value={t.id} className="bg-[#090F1A]">
                        {t.name} ({t.shortCode})
                      </option>
                    ))}
                  </optgroup>
                );
              })}
            </select>
          </div>

          <div>
            <label className="block text-[11px] text-slate-300 mb-1">Opponent</label>
            <input
              type="text"
              value={opponentName}
              onChange={(e) => onChangeOpponent(e.target.value)}
              placeholder="e.g. Australia"
              className="w-full bg-black/35 border border-white/12 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-400"
            />
          </div>

          <div>
            <label className="block text-[11px] text-slate-300 mb-1">Stadium</label>
            <select
              value={selectedStadium.id}
              onChange={(e) => {
                const s = stadiums.find((st) => st.id === e.target.value);
                if (s) {
                  onSelectStadium(s);
                  onChangeWeather(s.defaultWeather);
                }
              }}
              className="w-full bg-black/35 border border-white/12 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-400"
            >
              {stadiums.map((s) => (
                <option key={s.id} value={s.id} className="bg-[#090F1A]">
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] text-amber-300 mb-1">Pitch Strip ({strips.length})</label>
            <select
              value={activeStrip.id}
              onChange={(e) => onSelectStrip(e.target.value)}
              className="w-full bg-black/35 border border-amber-400/40 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
            >
              {strips.map((strip) => (
                <option key={strip.id} value={strip.id} className="bg-[#090F1A]">
                  {strip.name} ({strip.soilType})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] text-slate-300 mb-1">Format & Toss</label>
            <div className="flex gap-1.5">
              <select
                value={format}
                onChange={(e) => onChangeFormat(e.target.value as CricketFormat)}
                className="w-1/2 bg-black/35 border border-white/12 rounded-lg px-2 py-2 text-xs text-white focus:outline-none focus:border-emerald-400"
              >
                <option value="T20" className="bg-[#090F1A]">T20</option>
                <option value="ODI" className="bg-[#090F1A]">ODI</option>
                <option value="Test" className="bg-[#090F1A]">Test</option>
              </select>
              <select
                value={tossDecision}
                onChange={(e) => onChangeToss(e.target.value as 'Bat First' | 'Bowl First')}
                className="w-1/2 bg-black/35 border border-white/12 rounded-lg px-2 py-2 text-xs text-white focus:outline-none focus:border-emerald-400"
              >
                <option value="Bat First" className="bg-[#090F1A]">Bat First</option>
                <option value="Bowl First" className="bg-[#090F1A]">Bowl First</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] text-slate-300 mb-1">Weather & Match Time</label>
            <div className="flex gap-1.5">
              <select
                value={weather}
                onChange={(e) => onChangeWeather(e.target.value as WeatherCondition)}
                className="w-3/5 bg-black/35 border border-white/12 rounded-lg px-2 py-2 text-xs text-white focus:outline-none focus:border-emerald-400"
              >
                {(['Clear & Hot', 'Overcast & Humid', 'Dew-Heavy Night', 'Windy Coastal', 'Cool Crisp'] as WeatherCondition[]).map(
                  (w) => (
                    <option key={w} value={w} className="bg-[#090F1A]">
                      {w}
                    </option>
                  )
                )}
              </select>
              <button
                type="button"
                onClick={() => onChangeMatchTime(matchTime === 'Day' ? 'Night' : 'Day')}
                className={`w-2/5 rounded-lg border px-2 py-2 text-xs font-semibold flex items-center justify-center gap-1 transition-colors ${
                  matchTime === 'Day'
                    ? 'bg-amber-400/20 border-amber-400/65 text-amber-200'
                    : 'bg-sky-500/20 border-sky-400/65 text-sky-200'
                }`}
                title="Toggle Day / Night match conditions"
              >
                {matchTime === 'Day' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                <span>{matchTime}</span>
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-white/10">
          <div className="flex items-center gap-3.5 min-w-0">
            <TeamLogo team={selectedTeam} size="md" />
            <div className="min-w-0">
              <h2 className="font-display text-2xl font-bold text-white truncate">
                {analysis.headline}
              </h2>
              <p className="text-xs text-slate-300 mt-0.5">{analysis.pitchVerdict}</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onRunAiAnalysis}
              disabled={isAnalyzing}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-black/35 border border-emerald-400/50 text-emerald-300 text-xs font-semibold hover:bg-emerald-500/20 transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              <Sparkles className={`w-3.5 h-3.5 ${isAnalyzing ? 'animate-spin' : ''}`} />
              <span>{isAnalyzing ? 'Analyzing Matchups...' : 'AI Deep Select XI'}</span>
            </button>

            <button
              type="button"
              onClick={onOpenExportStudio}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 text-xs font-bold hover:bg-emerald-400 transition-colors whitespace-nowrap shrink-0"
            >
              <Video className="w-3.5 h-3.5" />
              <span>Export Video + Voice</span>
            </button>
          </div>
        </div>

        {analyzeError && (
          <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/35 text-xs text-red-200">
            {analyzeError}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-4">
          <div className="rounded-2xl border border-white/12 bg-[#060B12]/48 backdrop-blur-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1 p-1 rounded-xl bg-black/35 border border-white/12">
                {(
                  [
                    { id: 'powerplay', label: 'Powerplay Ring' },
                    { id: 'middle', label: 'Middle Overs' },
                    { id: 'death', label: 'Death Spread' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setPhase(item.id)}
                    className={`px-3 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                      phase === item.id
                        ? 'bg-emerald-500 text-slate-950 font-semibold'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 text-xs text-slate-300">
                <div className="flex items-center gap-1 p-0.5 rounded-lg bg-black/35 border border-white/12">
                  {strips.map((strip) => (
                    <button
                      key={strip.id}
                      type="button"
                      title={`${strip.name} (${strip.soilType})`}
                      onClick={() => onSelectStrip(strip.id)}
                      className={`px-2 py-1 text-[10px] font-mono rounded-md transition-colors whitespace-nowrap ${
                        strip.id === activeStrip.id
                          ? 'bg-amber-400 text-slate-950 font-bold'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Strip {strip.stripNumber}
                    </button>
                  ))}
                </div>
                <span className="font-mono tabular-nums hidden sm:inline">
                  {activeStrip.soilType}
                </span>
                <button
                  type="button"
                  onClick={() => setIsPlayingAnim((v) => !v)}
                  className="p-1.5 rounded-lg bg-black/35 border border-white/12 text-slate-200 hover:text-white"
                  aria-label={isPlayingAnim ? 'Pause ground animation' : 'Play ground animation'}
                >
                  {isPlayingAnim ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            <div className="relative flex items-center justify-center p-2">
              <canvas
                ref={canvasRef}
                onClick={handleCanvasClick}
                className="w-full max-w-[680px] aspect-[680/640] cursor-pointer"
              />
            </div>

            {activePlayerXI && (
              <div className="p-4 border-t border-white/10 bg-black/28 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <PlayerAvatar
                    name={activePlayerXI.name}
                    wikiSlug={activeFullPlayer?.wikiSlug}
                    jerseyNumber={activeFullPlayer?.jerseyNumber}
                    accentColor={selectedTeam.primaryColor}
                    size="md"
                  />
                  <div>
                    <div className="text-[11px] text-slate-300 flex items-center gap-2">
                      <span className="font-mono text-emerald-400 font-semibold">
                        #{activePlayerXI.order}
                      </span>
                      <span>{activePlayerXI.role}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-amber-400">
                        {getPhasePosition(activePlayerXI, activePlayerXI.order - 1, phase).label}
                      </span>
                    </div>
                    <div className="font-display text-xl font-bold text-white">
                      {activePlayerXI.name}
                      {activePlayerXI.designation ? ` (${activePlayerXI.designation})` : ''}
                    </div>
                    <p className="text-xs text-slate-200 mt-0.5">{activePlayerXI.reasoning}</p>
                    {activeFullPlayer && (() => {
                      const sit = getPlayerSituationalStats(activeFullPlayer, format);
                      const activeDayNight = matchTime === 'Day' ? sit.day : sit.night;
                      const activeInnings = inningsOrder === 'Batting 1st' ? sit.battingFirst : sit.battingSecond;
                      const isBowler =
                        activeFullPlayer.role === 'Pace Spearhead' ||
                        activeFullPlayer.role === 'Swing Bowler' ||
                        activeFullPlayer.role === 'Wrist Spinner' ||
                        activeFullPlayer.role === 'Finger Spinner';
                      return (
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono tabular-nums text-slate-300">
                          <span className="text-emerald-300">
                            {matchTime}:{' '}
                            {isBowler
                              ? `${activeDayNight.economy.toFixed(2)} Econ · Avg ${activeDayNight.average.toFixed(1)}`
                              : `Avg ${activeDayNight.average.toFixed(1)} · SR ${activeDayNight.strikeRate.toFixed(1)}`}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="text-amber-300">
                            {inningsOrder}:{' '}
                            {isBowler
                              ? `${activeInnings.economy.toFixed(2)} Econ · Avg ${activeInnings.average.toFixed(1)}`
                              : `Avg ${activeInnings.average.toFixed(1)} · SR ${activeInnings.strikeRate.toFixed(1)}`}
                          </span>
                        </div>
                      );
                    })()}
                  </div>
                </div>

                {activeFullPlayer && (
                  <button
                    type="button"
                    onClick={() => onInspectPlayer(activeFullPlayer)}
                    className="px-3 py-1.5 rounded-lg bg-black/35 border border-white/15 text-xs font-medium text-white hover:border-emerald-400 transition-colors whitespace-nowrap shrink-0"
                  >
                    Full A–Z Profile
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-4 rounded-2xl bg-[#090F1A]/48 backdrop-blur-xl border border-white/12">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-400 mb-1.5">
                <Target className="w-3.5 h-3.5" />
                <span>Powerplay Plan</span>
              </div>
              <p className="text-xs text-slate-200 leading-relaxed">{analysis.phasePlan.powerplay}</p>
            </div>
            <div className="p-4 rounded-2xl bg-[#090F1A]/48 backdrop-blur-xl border border-white/12">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-400 mb-1.5">
                <Shield className="w-3.5 h-3.5" />
                <span>Middle Overs</span>
              </div>
              <p className="text-xs text-slate-200 leading-relaxed">{analysis.phasePlan.middle}</p>
            </div>
            <div className="p-4 rounded-2xl bg-[#090F1A]/48 backdrop-blur-xl border border-white/12">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-400 mb-1.5">
                <UserCheck className="w-3.5 h-3.5" />
                <span>Death Strategy</span>
              </div>
              <p className="text-xs text-slate-200 leading-relaxed">{analysis.phasePlan.death}</p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-white/12 bg-[#090F1A]/48 backdrop-blur-xl overflow-hidden">
          <div className="p-4 border-b border-white/10 flex items-center justify-between gap-4">
            <div>
              <h3 className="font-display text-2xl font-bold text-white">
                Optimal Playing XI
              </h3>
              <div className="text-xs text-slate-300 mt-0.5 flex flex-wrap items-center gap-x-2">
                <span>
                  Toss: <span className="text-emerald-400 font-semibold">{analysis.recommendedToss}</span>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Par <span className="font-mono tabular-nums text-white">{analysis.expectedParScore}</span>
                </span>
                {analysis.maxOverseas !== undefined && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums text-amber-300">
                      Overseas {analysis.overseasCount ?? 0}/{analysis.maxOverseas}
                    </span>
                  </>
                )}
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="text-[11px] text-slate-400">Pace / Spin Split</div>
              <div className="font-mono text-xs font-semibold text-white tabular-nums">
                {analysis.bowlingSplit.paceOvers}ov / {analysis.bowlingSplit.spinOvers}ov
              </div>
            </div>
          </div>

          <div className="divide-y divide-white/8">
            {analysis.playingXI.map((xi) => {
              const fullPlayer = players.find(
                (p) => p.id === xi.playerId || p.name === xi.name
              );
              const isSelected = xi.order === activeOrder;
              return (
                <button
                  key={`${xi.order}-${xi.name}`}
                  type="button"
                  onClick={() => setActiveOrder(xi.order)}
                  className={`w-full text-left px-4 py-2.5 flex items-center justify-between gap-3 transition-colors ${
                    isSelected ? 'bg-emerald-500/18' : 'hover:bg-white/6'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono text-xs text-slate-400 w-4 tabular-nums shrink-0">
                      {xi.order}
                    </span>
                    <PlayerAvatar
                      name={xi.name}
                      wikiSlug={fullPlayer?.wikiSlug}
                      jerseyNumber={fullPlayer?.jerseyNumber}
                      accentColor={selectedTeam.primaryColor}
                      size="xs"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white truncate flex items-center gap-1.5">
                        <span>{xi.name}</span>
                        {xi.designation && (
                          <span className="text-[10px] font-mono text-amber-400">
                            {xi.designation}
                          </span>
                        )}
                        {fullPlayer?.overseas && (
                          <span className="text-[10px] font-mono text-sky-300">OS</span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {xi.role} · {xi.keyMatchup}
                      </div>
                    </div>
                  </div>

                  <div className="font-mono text-xs font-semibold text-emerald-400 tabular-nums shrink-0">
                    {xi.pitchFitScore}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="p-4 border-t border-white/10 bg-black/28 space-y-2">
            <div className="text-xs text-slate-200">
              <span className="text-amber-400 font-semibold">12th Man / Impact Sub: </span>
              {analysis.twelfthMan?.name || 'Impact Sub'} —{' '}
              <span className="text-slate-300">{analysis.twelfthMan?.reason || ''}</span>
            </div>
            <div className="text-xs text-slate-300">
              <span className="text-white font-medium">Toss Verdict: </span>
              {analysis.tossReasoning}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
