import { useEffect, useRef, useState } from 'react';
import {
  Mic,
  Play,
  Square,
  Download,
  Share2,
  Copy,
  Check,
  Film,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  CricketFormat,
  MatchAnalysisResult,
  Player,
  Stadium,
  Team,
  WeatherCondition,
} from '../types/cricket';

interface BroadcastExportStudioProps {
  team: Team;
  opponentName: string;
  stadium: Stadium;
  format: CricketFormat;
  weather: WeatherCondition;
  analysis: MatchAnalysisResult;
  players: Player[];
}

type AspectMode = '9:16' | '16:9';

const VOICE_OPTIONS = [
  { id: 'Fenrir', label: 'Fenrir · Deep Broadcast Baritone' },
  { id: 'Kore', label: 'Kore · Crisp Studio Analyst' },
  { id: 'Puck', label: 'Puck · High-Energy Commentator' },
  { id: 'Charon', label: 'Charon · Veteran Tactician' },
];

const STUDIO_BG_IMG = '/src/assets/images/broadcast_studio_backdrop_1797519521520.jpg';
const STADIUM_HERO_IMG = '/src/assets/images/stadium_floodlights_hero_1797519520955.jpg';

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer as ArrayBuffer;
}

export function BroadcastExportStudio({
  team,
  opponentName,
  stadium,
  format,
  weather,
  analysis,
  players,
}: BroadcastExportStudioProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [aspect, setAspect] = useState<AspectMode>('9:16');
  const [voice, setVoice] = useState('Fenrir');
  const [script, setScript] = useState(analysis.voiceoverScript);
  const [audioBase64, setAudioBase64] = useState<string | null>(null);
  const [audioDurationSec, setAudioDurationSec] = useState<number>(20);
  const [isGeneratingVoice, setIsGeneratingVoice] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const [isPreviewing, setIsPreviewing] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordProgress, setRecordProgress] = useState(0);
  const [exportedUrl, setExportedUrl] = useState<string | null>(null);
  const [exportedBlob, setExportedBlob] = useState<Blob | null>(null);
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [includeBgBed, setIncludeBgBed] = useState(true);

  const portraitsRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const bgImgRef = useRef<HTMLImageElement | null>(null);
  const animProgressRef = useRef<number>(0);
  const audioLevelRef = useRef<number>(0);
  const stopPlaybackRef = useRef<(() => void) | null>(null);

  // Sync default script when Playing XI changes
  useEffect(() => {
    setScript(analysis.voiceoverScript);
    setAudioBase64(null);
    setExportedUrl(null);
    setExportedBlob(null);
  }, [analysis.voiceoverScript]);

  // Preload stadium backdrop & player HD portraits (same-origin so canvas stays untainted)
  useEffect(() => {
    const bg = new Image();
    bg.src = STADIUM_HERO_IMG;
    bgImgRef.current = bg;

    analysis.playingXI.forEach((xi) => {
      if (portraitsRef.current.has(xi.name)) return;
      const p = players.find((pl) => pl.id === xi.playerId || pl.name === xi.name);
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = `/api/cricket/player-photo?name=${encodeURIComponent(xi.name)}${
        p?.wikiSlug ? `&wiki=${encodeURIComponent(p.wikiSlug)}` : ''
      }`;
      portraitsRef.current.set(xi.name, img);
    });
  }, [analysis.playingXI, players]);

  // Generate AI Voiceover via Gemini 3.8 TTS
  const handleGenerateVoiceover = async () => {
    if (!script.trim()) return;
    setIsGeneratingVoice(true);
    setVoiceError(null);
    try {
      const res = await fetch('/api/cricket/voiceover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          script: script.trim(),
          voice,
          style: 'Crisp, energetic international cricket broadcast anchor',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Voiceover generation failed');
      setAudioBase64(data.audioBase64);

      // Measure actual WAV duration
      const audioBuf = base64ToArrayBuffer(data.audioBase64);
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const tempCtx = new AudioCtx();
      const decoded = await tempCtx.decodeAudioData(audioBuf);
      setAudioDurationSec(Math.max(16, Math.ceil(decoded.duration + 1.5)));
      await tempCtx.close();
    } catch (err: any) {
      setVoiceError(err?.message || 'Unable to generate voiceover');
    } finally {
      setIsGeneratingVoice(false);
    }
  };

  // Draw single frame at normalized progress t in [0, 1]
  const drawBroadcastFrame = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    t: number,
    audioAmp: number
  ) => {
    const isPortrait = aspect === '9:16';

    // 1. Deep Obsidian Canvas
    ctx.fillStyle = '#070B12';
    ctx.fillRect(0, 0, w, h);

    // Subtle stadium image backdrop with pan zoom
    const bg = bgImgRef.current;
    if (bg && bg.complete && bg.naturalWidth > 0) {
      ctx.save();
      ctx.globalAlpha = 0.22;
      const scale = 1.05 + t * 0.08;
      const dw = w * scale;
      const dh = h * scale;
      const imgAspect = bg.naturalWidth / bg.naturalHeight;
      const boxAspect = dw / dh;
      let rw = dw;
      let rh = dh;
      if (imgAspect > boxAspect) {
        rw = dh * imgAspect;
      } else {
        rh = dw / imgAspect;
      }
      ctx.drawImage(bg, (w - rw) / 2, (h - rh) / 2, rw, rh);
      ctx.restore();
    }

    // Contrast gradient scrim
    const scrim = ctx.createLinearGradient(0, 0, 0, h);
    scrim.addColorStop(0, 'rgba(7, 11, 18, 0.78)');
    scrim.addColorStop(0.5, 'rgba(7, 11, 18, 0.65)');
    scrim.addColorStop(1, 'rgba(7, 11, 18, 0.94)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, w, h);

    // Top Broadcast Header Strip
    ctx.fillStyle = team.primaryColor || '#10B981';
    ctx.fillRect(0, 0, w, 6);

    ctx.fillStyle = '#10B981';
    ctx.font = `700 ${isPortrait ? 18 : 16}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'left';
    ctx.fillText('PITCHIQ BROADCAST', 40, 48);

    ctx.fillStyle = '#94A3B8';
    ctx.textAlign = 'right';
    ctx.fillText(`${format} · ${stadium.soilType.toUpperCase()}`, w - 40, 48);

    // Scene Routing
    if (t < 0.16) {
      // SCENE 1: Matchup & Stadium Intro
      const st = Math.min(1, t / 0.12);
      const slideY = (1 - st) * 30;
      ctx.save();
      ctx.globalAlpha = st;

      ctx.fillStyle = '#F59E0B';
      ctx.font = `700 ${isPortrait ? 24 : 22}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.fillText(`${stadium.city.toUpperCase()} · ${stadium.country.toUpperCase()}`, w / 2, h * 0.28 + slideY);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = `800 ${isPortrait ? 64 : 68}px "Barlow Condensed", sans-serif`;
      ctx.fillText(team.name.toUpperCase(), w / 2, h * 0.37 + slideY);

      ctx.fillStyle = '#10B981';
      ctx.font = `700 ${isPortrait ? 32 : 30}px "Barlow Condensed", sans-serif`;
      ctx.fillText(`VS  ${(opponentName || 'WORLD XI').toUpperCase()}`, w / 2, h * 0.44 + slideY);

      ctx.fillStyle = '#CBD5E1';
      ctx.font = `500 ${isPortrait ? 22 : 20}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(stadium.name, w / 2, h * 0.53 + slideY);
      ctx.fillStyle = '#94A3B8';
      ctx.fillText(`${stadium.soilType} Pitch · ${weather}`, w / 2, h * 0.58 + slideY);

      ctx.restore();
    } else if (t < 0.34) {
      // SCENE 2: Animated Tactical Oval & Pitch Telemetry
      const st = Math.min(1, (t - 0.16) / 0.1);
      const cx = isPortrait ? w / 2 : w * 0.32;
      const cy = isPortrait ? h * 0.35 : h * 0.5;
      const rx = isPortrait ? 220 : 210;
      const ry = isPortrait ? 190 : 185;

      // Turf oval
      ctx.save();
      ctx.globalAlpha = st;
      ctx.fillStyle = '#113F29';
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#F8FAFC';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx * 0.5, ry * 0.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Pitch strip
      ctx.fillStyle = stadium.soilType === 'Black Cotton' ? '#433E39' : '#8B4A34';
      ctx.fillRect(cx - 14, cy - 52, 28, 104);

      // Animated field dots
      analysis.playingXI.forEach((xi) => {
        const px = cx + xi.fieldingPosition.x * (rx - 22);
        const py = cy + xi.fieldingPosition.y * (ry - 22);
        ctx.fillStyle = xi.designation ? '#F59E0B' : '#10B981';
        ctx.beginPath();
        ctx.arc(px, py, 7, 0, Math.PI * 2);
        ctx.fill();
      });

      // Pitch Bars Block
      const bx = isPortrait ? 60 : w * 0.58;
      const by = isPortrait ? h * 0.61 : h * 0.27;
      const bw = isPortrait ? w - 120 : w * 0.36;

      ctx.fillStyle = '#FFFFFF';
      ctx.font = `700 32px "Barlow Condensed", sans-serif`;
      ctx.textAlign = 'left';
      ctx.fillText(`PITCH REPORT · ${stadium.soilType.toUpperCase()}`, bx, by);

      const bars = [
        { label: 'Bounce & Carry', val: stadium.bounceIndex, col: '#10B981' },
        { label: 'Spin & Turn', val: stadium.turnIndex, col: '#F59E0B' },
        { label: 'Lateral Swing', val: stadium.swingIndex, col: '#38BDF8' },
        { label: 'Dew Probability', val: stadium.dewProbability, col: '#A78BFA' },
      ];

      bars.forEach((b, idx) => {
        const yOff = by + 48 + idx * 54;
        ctx.fillStyle = '#CBD5E1';
        ctx.font = `500 18px "Plus Jakarta Sans", sans-serif`;
        ctx.textAlign = 'left';
        ctx.fillText(b.label, bx, yOff);
        ctx.font = `600 18px "JetBrains Mono", monospace`;
        ctx.textAlign = 'right';
        ctx.fillText(`${b.val}/100`, bx + bw, yOff);

        ctx.fillStyle = '#1E293B';
        ctx.fillRect(bx, yOff + 10, bw, 10);
        ctx.fillStyle = b.col;
        ctx.fillRect(bx, yOff + 10, bw * (b.val / 100) * st, 10);
      });

      ctx.fillStyle = '#10B981';
      ctx.font = `700 22px "Barlow Condensed", sans-serif`;
      ctx.textAlign = 'left';
      ctx.fillText(
        `TOSS CALL: ${analysis.recommendedToss.toUpperCase()}  ·  PAR: ${analysis.expectedParScore}`,
        bx,
        by + 286
      );

      ctx.restore();
    } else if (t < 0.86) {
      // SCENE 3: Playing XI Animated Card Roster Reveal
      const localT = (t - 0.34) / 0.52;
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `800 ${isPortrait ? 42 : 38}px "Barlow Condensed", sans-serif`;
      ctx.textAlign = 'left';
      ctx.fillText(`${team.name.toUpperCase()} OPTIMAL PLAYING XI`, 40, 106);

      ctx.fillStyle = '#94A3B8';
      ctx.font = `500 16px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(`${stadium.name} · ${stadium.soilType} · ${format}`, 40, 134);

      const cols = isPortrait ? 1 : 2;
      const startY = 164;
      const cardH = isPortrait ? 84 : 82;
      const gapY = isPortrait ? 10 : 12;
      const cardW = isPortrait ? w - 80 : (w - 104) / 2;

      analysis.playingXI.forEach((xi, idx) => {
        const revealThreshold = idx / 12.5;
        if (localT < revealThreshold) return;
        const alpha = Math.min(1, (localT - revealThreshold) * 10);

        const colIdx = isPortrait ? 0 : idx >= 6 ? 1 : 0;
        const rowIdx = isPortrait ? idx : idx >= 6 ? idx - 6 : idx;

        const x = 40 + colIdx * (cardW + 24) + (1 - alpha) * 24;
        const y = startY + rowIdx * (cardH + gapY);

        ctx.save();
        ctx.globalAlpha = alpha;

        // Card Surface
        ctx.fillStyle = 'rgba(16, 22, 34, 0.92)';
        ctx.strokeStyle = xi.designation ? 'rgba(245, 158, 11, 0.65)' : 'rgba(51, 65, 85, 0.8)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(x, y, cardW, cardH, 10);
        ctx.fill();
        ctx.stroke();

        // Batting Order Number
        ctx.fillStyle = '#10B981';
        ctx.font = `700 20px "JetBrains Mono", monospace`;
        ctx.textAlign = 'left';
        ctx.fillText(String(xi.order).padStart(2, '0'), x + 16, y + cardH / 2 + 7);

        // Portrait Avatar
        const avRadius = 26;
        const avX = x + 76;
        const avY = y + cardH / 2;
        ctx.save();
        ctx.beginPath();
        ctx.arc(avX, avY, avRadius, 0, Math.PI * 2);
        ctx.clip();
        const img = portraitsRef.current.get(xi.name);
        if (img && img.complete && img.naturalWidth > 0) {
          ctx.drawImage(img, avX - avRadius, avY - avRadius, avRadius * 2, avRadius * 2);
        } else {
          ctx.fillStyle = team.primaryColor || '#1D4ED8';
          ctx.fillRect(avX - avRadius, avY - avRadius, avRadius * 2, avRadius * 2);
          ctx.fillStyle = '#FFFFFF';
          ctx.font = '700 16px "Plus Jakarta Sans", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(
            xi.name
              .split(' ')
              .slice(0, 2)
              .map((s) => s[0])
              .join(''),
            avX,
            avY
          );
        }
        ctx.restore();

        // Name & Role
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `700 22px "Barlow Condensed", sans-serif`;
        ctx.textAlign = 'left';
        ctx.fillText(
          `${xi.name}${xi.designation ? ` (${xi.designation})` : ''}`,
          x + 116,
          y + 34
        );

        ctx.fillStyle = '#94A3B8';
        ctx.font = `400 14px "Plus Jakarta Sans", sans-serif`;
        ctx.fillText(xi.role, x + 116, y + 58);

        // Fit Score
        ctx.fillStyle = '#10B981';
        ctx.font = `700 20px "JetBrains Mono", monospace`;
        ctx.textAlign = 'right';
        ctx.fillText(`${xi.pitchFitScore}`, x + cardW - 18, y + cardH / 2 + 7);

        ctx.restore();
      });
    } else {
      // SCENE 4: Closing Strategy & Win Confidence
      const st = Math.min(1, (t - 0.86) / 0.08);
      ctx.save();
      ctx.globalAlpha = st;
      ctx.textAlign = 'center';

      ctx.fillStyle = '#F59E0B';
      ctx.font = `700 22px "JetBrains Mono", monospace`;
      ctx.fillText('MATCHDAY VERDICT', w / 2, h * 0.3);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = `800 ${isPortrait ? 52 : 56}px "Barlow Condensed", sans-serif`;
      ctx.fillText(`${analysis.winConfidenceScore}% CONDITION FIT`, w / 2, h * 0.4);

      ctx.fillStyle = '#CBD5E1';
      ctx.font = `500 20px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(
        `Bowling Split: ${analysis.bowlingSplit.paceOvers} Pace Overs · ${analysis.bowlingSplit.spinOvers} Spin Overs`,
        w / 2,
        h * 0.5
      );

      ctx.fillStyle = '#10B981';
      ctx.font = `600 20px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(`12th Man: ${analysis.twelfthMan.name}`, w / 2, h * 0.58);

      ctx.fillStyle = '#94A3B8';
      ctx.font = `400 16px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(`Recommended Toss: ${analysis.recommendedToss} · Par ${analysis.expectedParScore}`, w / 2, h * 0.65);
      ctx.restore();
    }

    // Bottom Broadcast Lower-Third & Live Audio Waveform
    ctx.fillStyle = 'rgba(11, 17, 27, 0.92)';
    ctx.fillRect(0, h - 74, w, 74);
    ctx.fillStyle = 'rgba(16, 185, 129, 0.35)';
    ctx.fillRect(0, h - 74, w, 2);

    ctx.fillStyle = '#E2E8F0';
    ctx.font = `600 14px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillText(
      `${team.shortCode} vs ${opponentName || 'OPP'} · ${stadium.name}`,
      40,
      h - 32
    );

    // Animated Voice Waveform Bars on right of lower third
    const barCount = 16;
    const baseWaveX = w - 40 - barCount * 8;
    for (let i = 0; i < barCount; i++) {
      const waveH =
        6 +
        Math.abs(Math.sin(t * 60 + i * 0.7)) * (10 + audioAmp * 26);
      ctx.fillStyle = i % 3 === 0 ? '#F59E0B' : '#10B981';
      ctx.fillRect(baseWaveX + i * 8, h - 38 - waveH / 2, 4, waveH);
    }
  };

  // Draw idle preview frame whenever parameters change
  useEffect(() => {
    if (isPreviewing || isRecording) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = aspect === '9:16' ? 720 : 1280;
    const h = aspect === '9:16' ? 1280 : 720;
    canvas.width = w;
    canvas.height = h;
    drawBroadcastFrame(ctx, w, h, 0.52, 0.25);
  }, [aspect, stadium, team, opponentName, format, weather, analysis, isPreviewing, isRecording]);

  const stopActivePlayback = () => {
    if (stopPlaybackRef.current) {
      stopPlaybackRef.current();
      stopPlaybackRef.current = null;
    }
    setIsPreviewing(false);
    setIsRecording(false);
  };

  const runBroadcastSequence = async (recordVideo: boolean) => {
    stopActivePlayback();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = aspect === '9:16' ? 720 : 1280;
    const h = aspect === '9:16' ? 1280 : 720;
    canvas.width = w;
    canvas.height = h;

    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    const audioCtx = new AudioCtx();
    const destNode = audioCtx.createMediaStreamDestination();

    let analyser: AnalyserNode | null = null;
    let voiceSource: AudioBufferSourceNode | null = null;
    let bedOsc: OscillatorNode | null = null;
    let bedGain: GainNode | null = null;

    let durationMs = audioDurationSec * 1000;

    if (audioBase64) {
      const audioBuf = base64ToArrayBuffer(audioBase64);
      const audioBuffer = await audioCtx.decodeAudioData(audioBuf);
      durationMs = Math.max(16000, Math.ceil((audioBuffer.duration + 1.5) * 1000));

      voiceSource = audioCtx.createBufferSource();
      voiceSource.buffer = audioBuffer;

      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 64;

      voiceSource.connect(analyser);
      analyser.connect(audioCtx.destination);
      analyser.connect(destNode);
    }

    // Optional subtle stadium ambient pad
    if (includeBgBed) {
      bedOsc = audioCtx.createOscillator();
      bedGain = audioCtx.createGain();
      bedOsc.type = 'sine';
      bedOsc.frequency.value = 110;
      bedGain.gain.value = audioBase64 ? 0.025 : 0.04;
      bedOsc.connect(bedGain);
      bedGain.connect(audioCtx.destination);
      bedGain.connect(destNode);
    }

    let recorder: MediaRecorder | null = null;
    const chunks: Blob[] = [];

    if (recordVideo) {
      setIsRecording(true);
      setRecordProgress(0);
      setExportedUrl(null);
      setExportedBlob(null);

      const videoStream = canvas.captureStream(30);
      const combinedStream = new MediaStream([
        ...videoStream.getVideoTracks(),
        ...destNode.stream.getAudioTracks(),
      ]);

      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
        ? 'video/webm;codecs=vp9,opus'
        : 'video/webm';

      recorder = new MediaRecorder(combinedStream, {
        mimeType,
        videoBitsPerSecond: 4_000_000,
      });

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };

      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        setExportedBlob(blob);
        setExportedUrl(url);
        setIsRecording(false);
        setRecordProgress(100);
      };

      recorder.start(200);
    } else {
      setIsPreviewing(true);
    }

    if (voiceSource) voiceSource.start(audioCtx.currentTime + 0.15);
    if (bedOsc) bedOsc.start();

    const startPerf = performance.now();
    let rafId = 0;
    const freqData = analyser ? new Uint8Array(analyser.frequencyBinCount) : null;

    const cleanup = () => {
      cancelAnimationFrame(rafId);
      try {
        voiceSource?.stop();
      } catch {}
      try {
        bedOsc?.stop();
      } catch {}
      if (recorder && recorder.state !== 'inactive') {
        recorder.stop();
      }
      audioCtx.close().catch(() => {});
      setIsPreviewing(false);
    };

    stopPlaybackRef.current = cleanup;

    const tick = (now: number) => {
      const elapsed = now - startPerf;
      const t = Math.min(1, elapsed / durationMs);
      animProgressRef.current = t;

      let amp = 0.35;
      if (analyser && freqData) {
        analyser.getByteFrequencyData(freqData);
        const avg = freqData.reduce((a, b) => a + b, 0) / freqData.length;
        amp = Math.min(1, avg / 140);
      }
      audioLevelRef.current = amp;

      drawBroadcastFrame(ctx, w, h, t, amp);
      if (recordVideo) {
        setRecordProgress(Math.round(t * 100));
      }

      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        cleanup();
      }
    };

    rafId = requestAnimationFrame(tick);
  };

  const socialCaption = `${team.name} Optimal ${format} Playing XI at ${stadium.name} (${stadium.soilType} Pitch)\n\nToss Call: ${analysis.recommendedToss} | Par Score: ${analysis.expectedParScore}\nXI: ${analysis.playingXI
    .map((p) => `${p.order}. ${p.name}${p.designation ? ` (${p.designation})` : ''}`)
    .join(', ')}\n\n#CricketAnalytics #PlayingXI #${team.shortCode}`;

  const handleCopyCaption = async () => {
    await navigator.clipboard.writeText(socialCaption);
    setCopiedCaption(true);
    setTimeout(() => setCopiedCaption(false), 2000);
  };

  const handleShareVideo = async () => {
    if (!exportedBlob) return;
    const file = new File(
      [exportedBlob],
      `${team.shortCode}_PlayingXI_${stadium.city}.webm`,
      { type: 'video/webm' }
    );
    if (navigator.share && navigator.canShare?.({ files: [file] })) {
      await navigator.share({
        title: `${team.name} Playing XI — ${stadium.name}`,
        text: socialCaption,
        files: [file],
      });
    } else if (exportedUrl) {
      const a = document.createElement('a');
      a.href = exportedUrl;
      a.download = `${team.shortCode}_PlayingXI_${stadium.city}.webm`;
      a.click();
    }
  };

  return (
    <div className="space-y-6">
      <div className="relative rounded-2xl overflow-hidden border border-white/12 bg-[#090F1A]/48 backdrop-blur-xl p-6">
        <img
          src={STUDIO_BG_IMG}
          alt="Broadcast Studio Backdrop"
          className="absolute inset-0 w-full h-full object-cover opacity-20"
        />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="text-xs text-emerald-400 font-semibold">
              Animated Video + AI Voiceover Export
            </div>
            <h2 className="font-display text-3xl font-bold text-white mt-0.5">
              Broadcast Match Preview Studio
            </h2>
            <p className="text-xs text-slate-200 mt-1 max-w-2xl">
              Render a 30fps animated Playing XI broadcast package with HD portraits, soil telemetry graphics, and AI commentary voiceover ready for Reels, Shorts, and X.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-black/35 border border-white/12 shrink-0">
            {(
              [
                { id: '9:16', label: '9:16 Reel / Shorts' },
                { id: '16:9', label: '16:9 Widescreen' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setAspect(opt.id)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  aspect === opt.id
                    ? 'bg-emerald-500 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 space-y-4">
          <div className="p-5 rounded-2xl bg-[#090F1A]/48 backdrop-blur-xl border border-white/12 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <Mic className="w-4 h-4 text-emerald-400" />
                <span>AI Anchor Voiceover</span>
              </h3>
              {audioBase64 && (
                <span className="font-mono text-[11px] text-emerald-400 tabular-nums">
                  WAV Ready · {audioDurationSec}s
                </span>
              )}
            </div>

            <div>
              <label className="block text-[11px] text-slate-300 mb-1">Anchor Voice</label>
              <select
                value={voice}
                onChange={(e) => setVoice(e.target.value)}
                className="w-full bg-black/35 border border-white/12 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-400"
              >
                {VOICE_OPTIONS.map((v) => (
                  <option key={v.id} value={v.id} className="bg-[#090F1A]">
                    {v.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] text-slate-300 mb-1">
                Broadcast Script (Editable)
              </label>
              <textarea
                rows={5}
                value={script}
                onChange={(e) => setScript(e.target.value)}
                className="w-full bg-black/35 border border-white/12 rounded-lg p-3 text-xs text-slate-100 leading-relaxed focus:outline-none focus:border-emerald-400"
              />
            </div>

            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setIncludeBgBed((v) => !v)}
                className="flex items-center gap-1.5 text-xs text-slate-200 hover:text-white"
              >
                {includeBgBed ? (
                  <Volume2 className="w-4 h-4 text-emerald-400" />
                ) : (
                  <VolumeX className="w-4 h-4 text-slate-400" />
                )}
                <span>Ambient Studio Pulse</span>
              </button>

              <button
                type="button"
                onClick={handleGenerateVoiceover}
                disabled={isGeneratingVoice}
                className="px-4 py-2 rounded-lg bg-black/35 border border-emerald-400/50 text-emerald-300 text-xs font-semibold hover:bg-emerald-500/20 transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                {isGeneratingVoice ? 'Generating Voice...' : 'Generate AI Voice'}
              </button>
            </div>

            {voiceError && (
              <div className="p-2.5 rounded-xl bg-red-500/15 border border-red-500/35 text-xs text-red-200">
                {voiceError}
              </div>
            )}

            {audioBase64 && (
              <audio
                controls
                src={`data:audio/wav;base64,${audioBase64}`}
                className="w-full h-9"
              />
            )}
          </div>

          <div className="p-5 rounded-2xl bg-[#090F1A]/48 backdrop-blur-xl border border-white/12 space-y-4">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Film className="w-4 h-4 text-amber-400" />
              <span>Render & Share Video</span>
            </h3>

            <div className="flex flex-wrap gap-2.5">
              {!isPreviewing && !isRecording ? (
                <button
                  type="button"
                  onClick={() => runBroadcastSequence(false)}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-black/35 border border-white/15 text-xs font-semibold text-white hover:border-white/35 transition-colors whitespace-nowrap"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Preview Animation</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopActivePlayback}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-red-500/20 border border-red-500/50 text-xs font-semibold text-red-200 whitespace-nowrap"
                >
                  <Square className="w-3.5 h-3.5" />
                  <span>Stop</span>
                </button>
              )}

              <button
                type="button"
                disabled={isRecording}
                onClick={() => runBroadcastSequence(true)}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-500 text-slate-950 text-xs font-bold hover:bg-emerald-400 transition-colors whitespace-nowrap disabled:opacity-60"
              >
                <Download className="w-3.5 h-3.5" />
                <span>
                  {isRecording ? `Rendering ${recordProgress}%` : 'Export Video (.webm)'}
                </span>
              </button>
            </div>

            {isRecording && (
              <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-emerald-500 transition-all duration-150"
                  style={{ width: `${recordProgress}%` }}
                />
              </div>
            )}

            {exportedUrl && (
              <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-400/40 space-y-2.5">
                <div className="text-xs font-semibold text-emerald-300">
                  Animated Broadcast Video Ready!
                </div>
                <div className="flex flex-wrap gap-2">
                  <a
                    href={exportedUrl}
                    download={`${team.shortCode}_PlayingXI_${stadium.city}.webm`}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-emerald-500 text-slate-950 text-xs font-bold hover:bg-emerald-400"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download .webm</span>
                  </a>
                  <button
                    type="button"
                    onClick={handleShareVideo}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-black/35 border border-white/15 text-xs font-semibold text-white hover:border-emerald-400"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>Share Post</span>
                  </button>
                </div>
              </div>
            )}

            <div className="pt-3 border-t border-white/10 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-slate-300">Social Post Caption</span>
                <button
                  type="button"
                  onClick={handleCopyCaption}
                  className="flex items-center gap-1 text-[11px] text-emerald-400 hover:text-emerald-300"
                >
                  {copiedCaption ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedCaption ? 'Copied' : 'Copy Caption'}</span>
                </button>
              </div>
              <pre className="p-2.5 rounded-lg bg-black/35 border border-white/10 text-[11px] text-slate-200 whitespace-pre-wrap font-sans leading-relaxed">
                {socialCaption}
              </pre>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 rounded-2xl border border-white/12 bg-[#060B12]/48 backdrop-blur-xl p-4 flex flex-col items-center justify-center">
          <canvas
            ref={canvasRef}
            className={`rounded-xl border border-white/12 shadow-2xl ${
              aspect === '9:16'
                ? 'w-full max-w-[380px] aspect-[9/16]'
                : 'w-full aspect-video'
            }`}
          />
        </div>
      </div>
    </div>
  );
}
