import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Film,
  Globe,
  Image as ImageIcon,
  Layers,
  Loader2,
  Music,
  Pause,
  Play,
  RotateCcw,
  Sliders,
  Sparkles,
  Stamp,
  Subtitles,
  Trash2,
  Upload,
  Video,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  AUDIENCE_OPTIONS,
  formatDurationLabel,
  getSubtitleLanguageOption,
  SUBTITLE_LANGUAGES,
} from '../data/productionConfig';
import { normalizeVideoFx } from '../data/visualStyles';
import {
  LiveAudioFxController,
  scheduleBgmTrack,
  scheduleTransitionSfx,
} from '../services/audioFxEngine';
import {
  applyPostVisualEffects,
  drawCoverWithMotionAndFx,
  drawCustomWatermark,
} from '../services/canvasFxRenderer';
import { translateSubtitlesApi } from '../services/studioApi';
import type {
  BgmPreset,
  Project,
  SubtitleLanguageCode,
  TransitionSfxPreset,
  VideoFxSettings,
  VideoTransitionStyle,
  VisualColorFilter,
  WatermarkPosition,
} from '../types/studio';

interface VideoPreviewStudioProps {
  project: Project;
  autoExportKey?: number;
  onUpdateVideoFx?: (fx: VideoFxSettings) => void;
  onUpdateSubtitleConfig?: (
    subtitleLanguage: SubtitleLanguageCode,
    translatedSubtitles?: Record<string, Record<number, string>>
  ) => void;
}

interface TimelineClip {
  sceneNumber: number;
  title: string;
  durationSec: number;
  startSec: number;
  endSec: number;
  cameraMovement: string;
  narration: string;
  imageSrc?: string;
}

const COLOR_FILTERS: Array<{ id: VisualColorFilter; label: string }> = [
  { id: 'none', label: 'Original' },
  { id: 'cinema-teal-orange', label: 'Cinema Teal & Orange' },
  { id: 'warm-golden', label: 'Golden Hour Warm' },
  { id: 'vivid-pop', label: 'Vivid Color Pop' },
  { id: 'dreamy-pastel', label: 'Dreamy Anime Glow' },
  { id: 'cyber-cool', label: 'Cyber Neon Cool' },
  { id: 'vintage-retro', label: 'Vintage 35mm' },
  { id: 'noir-bw', label: 'Cinema Noir B&W' },
];

const TRANSITION_STYLES: Array<{ id: VideoTransitionStyle; label: string }> = [
  { id: 'crossfade', label: 'Crossfade Halus' },
  { id: 'zoom-blur', label: 'Zoom Punch' },
  { id: 'slide-left', label: 'Slide Geser' },
  { id: 'flash-white', label: 'Flash Cahaya' },
  { id: 'glitch-cut', label: 'Glitch Cut' },
];

const BGM_PRESETS: Array<{ id: BgmPreset; label: string; desc: string }> = [
  { id: 'none', label: 'Tanpa Musik BGM', desc: 'Hanya suara narasi' },
  { id: 'cinematic-pad', label: 'Cinematic Pad', desc: 'Atmosfer film epik lembut' },
  { id: 'upbeat-pulse', label: 'Upbeat Pulse', desc: 'Cepat & viral TikTok/Reels' },
  { id: 'lo-fi-chill', label: 'Lo-Fi Chill', desc: 'Santai untuk edukasi/review' },
  { id: 'epic-tension', label: 'Epic Tension', desc: 'Dramatis & misteri mendalam' },
  { id: 'ambient-nature', label: 'Ambient Calm', desc: 'Tenang & dokumenter halus' },
];

const SFX_PRESETS: Array<{ id: TransitionSfxPreset; label: string }> = [
  { id: 'none', label: 'Tanpa SFX' },
  { id: 'whoosh', label: 'Whoosh Transisi' },
  { id: 'cinematic-boom', label: 'Cinema Boom' },
  { id: 'camera-shutter', label: 'Camera Shutter' },
  { id: 'pop-chime', label: 'Pop Chime' },
];

const WATERMARK_POSITIONS: Array<{ id: WatermarkPosition; label: string }> = [
  { id: 'top-left', label: 'Kiri Atas' },
  { id: 'top-right', label: 'Kanan Atas' },
  { id: 'bottom-left', label: 'Kiri Bawah' },
  { id: 'bottom-right', label: 'Kanan Bawah' },
  { id: 'center', label: 'Tengah' },
];

function getCanvasResolution(aspectRatio: Project['aspectRatio']): { width: number; height: number } {
  if (aspectRatio === '16:9') return { width: 960, height: 540 };
  if (aspectRatio === '1:1') return { width: 720, height: 720 };
  return { width: 540, height: 960 };
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];
  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines.slice(0, 4);
}

export function VideoPreviewStudio({
  project,
  autoExportKey,
  onUpdateVideoFx,
  onUpdateSubtitleConfig,
}: VideoPreviewStudioProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const loadedImagesRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const watermarkLogoImgRef = useRef<HTMLImageElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastFrameRef = useRef<number>(0);
  const spokenSceneRef = useRef<number | null>(null);
  const lastSfxSceneRef = useRef<number | null>(null);
  const voiceAudioRef = useRef<HTMLAudioElement | null>(null);
  const audioFxCtrlRef = useRef<LiveAudioFxController | null>(null);
  const lastAutoExportKeyRef = useRef<number>(autoExportKey ?? 0);

  const hasAiVoiceover = Boolean(project.voiceover?.audioDataUrl);

  const [localFx, setLocalFx] = useState<VideoFxSettings>(() => normalizeVideoFx(project.videoFx));
  const [subtitleLang, setSubtitleLang] = useState<SubtitleLanguageCode>(
    project.subtitleLanguage ?? 'id'
  );
  const [localTranslations, setLocalTranslations] = useState<
    Record<string, Record<number, string>>
  >(() => project.translatedSubtitles ?? {});
  const [translatingSubs, setTranslatingSubs] = useState(false);
  const [subTranslateError, setSubTranslateError] = useState('');
  const [activeTab, setActiveTab] = useState<'timeline' | 'visual-fx' | 'audio-fx' | 'watermark'>(
    'timeline'
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [showSubtitles, setShowSubtitles] = useState(true);
  const [voicePreview, setVoicePreview] = useState<boolean>(hasAiVoiceover);
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportedVideoUrl, setExportedVideoUrl] = useState<string | null>(null);
  const [exportError, setExportError] = useState('');
  const [logoLoadedTick, setLogoLoadedTick] = useState(0);

  // Sync local FX & subtitle state when switching active project or receiving external updates
  useEffect(() => {
    setLocalFx(normalizeVideoFx(project.videoFx));
    setSubtitleLang(project.subtitleLanguage ?? 'id');
    setLocalTranslations(project.translatedSubtitles ?? {});
  }, [project.id, project.videoFx, project.subtitleLanguage, project.translatedSubtitles]);

  const updateFx = useCallback(
    (updater: (prev: VideoFxSettings) => VideoFxSettings) => {
      setLocalFx((prev) => {
        const next = updater(prev);
        onUpdateVideoFx?.(next);
        return next;
      });
    },
    [onUpdateVideoFx]
  );

  useEffect(() => {
    if (hasAiVoiceover) {
      setVoicePreview(true);
    }
  }, [hasAiVoiceover]);

  // Dispose Web Audio controller on unmount
  useEffect(() => {
    audioFxCtrlRef.current = new LiveAudioFxController();
    return () => {
      audioFxCtrlRef.current?.dispose();
      audioFxCtrlRef.current = null;
    };
  }, []);

  // Load watermark custom logo image into memory
  useEffect(() => {
    const logoUrl = localFx.watermark.logoDataUrl;
    if (!logoUrl) {
      watermarkLogoImgRef.current = null;
      setLogoLoadedTick((t) => t + 1);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      watermarkLogoImgRef.current = img;
      setLogoLoadedTick((t) => t + 1);
    };
    img.src = logoUrl;
  }, [localFx.watermark.logoDataUrl]);

  const { width: canvasW, height: canvasH } = useMemo(
    () => getCanvasResolution(project.aspectRatio),
    [project.aspectRatio]
  );

  const clips: TimelineClip[] = useMemo(() => {
    const rawScenes =
      project.storyboard.length > 0
        ? project.storyboard
        : [
            {
              id: 'fallback-1',
              sceneNumber: 1,
              title: project.title,
              durationSec: Math.min(Math.max(project.durationSec, 5), 10),
              shotType: 'Hero Shot',
              cameraMovement: 'Slow Push In',
              visualAction: project.description,
              narration: project.script.hook || project.description,
              audioCue: '',
            },
          ];

    let cursor = 0;
    return rawScenes.map((scene) => {
      const matchedPrompt = project.imagePrompts.find(
        (p) => p.sceneNumber === scene.sceneNumber
      );
      const translatedLine = localTranslations[subtitleLang]?.[scene.sceneNumber];
      const dur = Math.min(Math.max(Number(scene.durationSec) || 5, 3), 12);
      const clip: TimelineClip = {
        sceneNumber: scene.sceneNumber,
        title: scene.title,
        durationSec: dur,
        startSec: cursor,
        endSec: cursor + dur,
        cameraMovement: scene.cameraMovement || 'Slow Push In',
        narration: translatedLine || scene.narration || scene.visualAction || '',
        imageSrc: matchedPrompt?.generatedImageUrl || project.thumbnailUrl,
      };
      cursor += dur;
      return clip;
    });
  }, [project, subtitleLang, localTranslations]);

  const handleChangeSubtitleLanguage = (nextLang: SubtitleLanguageCode) => {
    setSubtitleLang(nextLang);
    setSubTranslateError('');
    onUpdateSubtitleConfig?.(nextLang, localTranslations);
  };

  const handleTranslateSubtitles = async () => {
    const sourceLines =
      project.storyboard.length > 0
        ? project.storyboard.map((s) => ({
            sceneNumber: s.sceneNumber,
            text: s.narration || s.visualAction || s.title,
          }))
        : [{ sceneNumber: 1, text: project.script.hook || project.description || project.title }];

    setTranslatingSubs(true);
    setSubTranslateError('');
    try {
      const res = await translateSubtitlesApi({
        targetLanguage: subtitleLang,
        lines: sourceLines,
      });
      const langMap: Record<number, string> = {};
      for (const item of res.translations) {
        langMap[item.sceneNumber] = item.translatedText;
      }
      const merged = {
        ...localTranslations,
        [subtitleLang]: langMap,
      };
      setLocalTranslations(merged);
      onUpdateSubtitleConfig?.(subtitleLang, merged);
    } catch (err) {
      setSubTranslateError(
        err instanceof Error ? err.message : 'Gagal menerjemahkan subtitle otomatis.'
      );
    } finally {
      setTranslatingSubs(false);
    }
  };

  const totalDuration = useMemo(
    () => Math.max(1, clips.reduce((acc, c) => acc + c.durationSec, 0)),
    [clips]
  );

  const activeClip = useMemo(() => {
    return (
      clips.find((c) => currentTime >= c.startSec && currentTime < c.endSec) ??
      clips[clips.length - 1]
    );
  }, [clips, currentTime]);

  useEffect(() => {
    const uniqueUrls = Array.from(
      new Set(clips.map((c) => c.imageSrc).filter((u): u is string => Boolean(u)))
    );
    uniqueUrls.forEach((url) => {
      if (loadedImagesRef.current.has(url)) return;
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        loadedImagesRef.current.set(url, img);
        setLogoLoadedTick((t) => t + 1);
      };
      img.src = url;
    });
  }, [clips]);

  useEffect(() => {
    return () => {
      if (exportedVideoUrl) URL.revokeObjectURL(exportedVideoUrl);
    };
  }, [exportedVideoUrl]);

  const renderFrame = useCallback(
    (tSec: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const cw = canvas.width;
      const ch = canvas.height;

      const bgGrad = ctx.createLinearGradient(0, 0, cw, ch);
      bgGrad.addColorStop(0, '#071022');
      bgGrad.addColorStop(1, '#040814');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, cw, ch);

      const clampedT = Math.min(Math.max(tSec, 0), totalDuration - 0.001);
      const clipIndex = Math.max(
        0,
        clips.findIndex((c) => clampedT >= c.startSec && clampedT < c.endSec)
      );
      const clip = clips[clipIndex] ?? clips[0];
      const localT = clampedT - clip.startSec;
      const progress = Math.min(Math.max(localT / Math.max(0.1, clip.durationSec), 0), 1);

      const transWindow = 0.5;
      const inTransition = clipIndex > 0 && localT < transWindow;
      const transRatio = inTransition ? localT / transWindow : 1;

      const img = clip.imageSrc ? loadedImagesRef.current.get(clip.imageSrc) : undefined;

      // Render previous clip underneath during transitions
      if (inTransition) {
        const prevClip = clips[clipIndex - 1];
        const prevImg = prevClip.imageSrc
          ? loadedImagesRef.current.get(prevClip.imageSrc)
          : undefined;
        if (prevImg && prevImg.complete && prevImg.naturalWidth > 0) {
          const prevOffsetX =
            localFx.transitionStyle === 'slide-left' ? -transRatio * cw : 0;
          drawCoverWithMotionAndFx(ctx, prevImg, cw, ch, 1, prevClip.cameraMovement, 1, {
            motionSpeed: localFx.motionSpeed,
            colorFilter: localFx.colorFilter,
            extraOffsetX: prevOffsetX,
          });
        }
      }

      // Compute incoming clip transform & opacity based on transitionStyle
      let incomingAlpha = 1;
      let extraScale = 1;
      let extraOffsetX = 0;

      if (inTransition) {
        if (localFx.transitionStyle === 'crossfade') {
          incomingAlpha = transRatio;
        } else if (localFx.transitionStyle === 'zoom-blur') {
          incomingAlpha = transRatio;
          extraScale = 1.24 - transRatio * 0.24;
        } else if (localFx.transitionStyle === 'slide-left') {
          incomingAlpha = 1;
          extraOffsetX = (1 - transRatio) * cw;
        } else if (localFx.transitionStyle === 'flash-white') {
          incomingAlpha = transRatio;
        } else if (localFx.transitionStyle === 'glitch-cut') {
          incomingAlpha = 1;
          extraOffsetX = Math.sin(transRatio * 34) * (1 - transRatio) * 28;
        }
      }

      if (img && img.complete && img.naturalWidth > 0) {
        drawCoverWithMotionAndFx(ctx, img, cw, ch, progress, clip.cameraMovement, incomingAlpha, {
          motionSpeed: localFx.motionSpeed,
          colorFilter: localFx.colorFilter,
          extraScale,
          extraOffsetX,
        });
      } else {
        ctx.save();
        ctx.globalAlpha = incomingAlpha;
        const rad = ctx.createRadialGradient(cw * 0.5, ch * 0.4, 20, cw * 0.5, ch * 0.5, cw * 0.9);
        rad.addColorStop(0, 'rgba(14, 165, 233, 0.28)');
        rad.addColorStop(1, 'rgba(6, 11, 24, 0.95)');
        ctx.fillStyle = rad;
        ctx.fillRect(0, 0, cw, ch);

        ctx.fillStyle = '#38BDF8';
        ctx.font = `600 ${Math.round(cw * 0.036)}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.fillText(`SCENE ${String(clip.sceneNumber).padStart(2, '0')}`, cw / 2, ch * 0.42);

        ctx.fillStyle = '#F8FAFC';
        ctx.font = `700 ${Math.round(cw * 0.056)}px "Plus Jakarta Sans", sans-serif`;
        const titleLines = wrapTextLines(ctx, clip.title, cw * 0.8);
        titleLines.forEach((line, i) => {
          ctx.fillText(line, cw / 2, ch * 0.49 + i * Math.round(cw * 0.072));
        });
        ctx.restore();
      }

      // Flash-white or Glitch visual accent during transitions
      if (inTransition && localFx.transitionStyle === 'flash-white') {
        const flashAlpha = Math.sin(transRatio * Math.PI) * 0.65;
        ctx.save();
        ctx.fillStyle = `rgba(255, 255, 255, ${flashAlpha.toFixed(3)})`;
        ctx.fillRect(0, 0, cw, ch);
        ctx.restore();
      } else if (inTransition && localFx.transitionStyle === 'glitch-cut') {
        ctx.save();
        ctx.fillStyle = 'rgba(56, 189, 248, 0.2)';
        ctx.fillRect(0, ch * ((transRatio * 3) % 0.8), cw, 12);
        ctx.fillStyle = 'rgba(244, 63, 94, 0.18)';
        ctx.fillRect(0, ch * ((transRatio * 5 + 0.25) % 0.85), cw, 8);
        ctx.restore();
      }

      // Apply post visual effects (color tint, light leak, vignette, grain, cinema bars)
      applyPostVisualEffects(ctx, cw, ch, clampedT, localFx);

      // Subtle bottom scrim for subtitle contrast
      const scrim = ctx.createLinearGradient(0, ch * 0.52, 0, ch);
      scrim.addColorStop(0, 'rgba(4, 8, 20, 0)');
      scrim.addColorStop(0.6, 'rgba(4, 8, 20, 0.52)');
      scrim.addColorStop(1, 'rgba(4, 8, 20, 0.88)');
      ctx.fillStyle = scrim;
      ctx.fillRect(0, ch * 0.52, cw, ch * 0.48);

      // Top scene counter bar (offset below cinema bars if enabled)
      const topBarY = localFx.cinemaBars ? Math.round(ch * 0.095) : 14;
      ctx.save();
      ctx.fillStyle = 'rgba(6, 11, 24, 0.62)';
      ctx.fillRect(16, topBarY, cw - 32, 30);
      ctx.fillStyle = '#38BDF8';
      ctx.font = '600 12px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(
        `SCENE ${String(clip.sceneNumber).padStart(2, '0')}/${String(clips.length).padStart(2, '0')} · ${clip.cameraMovement}`,
        26,
        topBarY + 19
      );
      ctx.restore();

      // Burnt-in cinematic subtitles (supports 10 languages including Arabic RTL)
      if (showSubtitles && clip.narration.trim()) {
        const subOpt = getSubtitleLanguageOption(subtitleLang);
        const fontSize = Math.max(18, Math.round(cw * 0.042));
        ctx.save();
        if (subOpt.rtl && 'direction' in ctx) {
          ctx.direction = 'rtl';
        }
        ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
        ctx.textAlign = 'center';
        const lines = wrapTextLines(ctx, clip.narration, cw * 0.84);
        const lineHeight = fontSize * 1.35;
        const bottomMargin = localFx.cinemaBars ? Math.round(ch * 0.12) + 22 : 44;
        const startY = ch - bottomMargin - (lines.length - 1) * lineHeight;

        lines.forEach((line, idx) => {
          const y = startY + idx * lineHeight;
          ctx.lineWidth = 5;
          ctx.strokeStyle = 'rgba(2, 6, 23, 0.92)';
          ctx.strokeText(line, cw / 2, y);
          ctx.fillStyle = '#F8FAFC';
          ctx.fillText(line, cw / 2, y);
        });
        ctx.restore();
      }

      // Custom Logo / Text Watermark overlay
      drawCustomWatermark(
        ctx,
        cw,
        ch,
        localFx.watermark,
        watermarkLogoImgRef.current,
        localFx.cinemaBars
      );
    },
    [clips, showSubtitles, totalDuration, localFx, subtitleLang]
  );

  useEffect(() => {
    renderFrame(currentTime);
  }, [currentTime, renderFrame, canvasW, canvasH, logoLoadedTick]);

  // Live BGM & Transition SFX during preview playback
  useEffect(() => {
    const ctrl = audioFxCtrlRef.current;
    if (!ctrl) return;
    if (isPlaying && !isExporting && localFx.bgmPreset !== 'none' && localFx.bgmVolume > 0) {
      ctrl.startBgm(localFx.bgmPreset, localFx.bgmVolume);
    } else {
      ctrl.stopBgm();
    }
    return () => {
      ctrl.stopBgm();
    };
  }, [isPlaying, isExporting, localFx.bgmPreset, localFx.bgmVolume]);

  useEffect(() => {
    if (!isPlaying || isExporting || !activeClip) {
      lastSfxSceneRef.current = null;
      return;
    }
    if (
      lastSfxSceneRef.current !== null &&
      lastSfxSceneRef.current !== activeClip.sceneNumber &&
      localFx.transitionSfx !== 'none' &&
      localFx.sfxVolume > 0
    ) {
      audioFxCtrlRef.current?.triggerSfx(localFx.transitionSfx, localFx.sfxVolume);
    }
    lastSfxSceneRef.current = activeClip.sceneNumber;
  }, [activeClip, isPlaying, isExporting, localFx.transitionSfx, localFx.sfxVolume]);

  // Sync AI voiceover or browser speech preview
  useEffect(() => {
    const audioEl = voiceAudioRef.current;

    if (hasAiVoiceover && audioEl) {
      if (isPlaying && voicePreview && !isExporting) {
        if (Math.abs(audioEl.currentTime - currentTime) > 0.6) {
          audioEl.currentTime = Math.min(currentTime, audioEl.duration || currentTime);
        }
        if (audioEl.paused) {
          audioEl.play().catch(() => {});
        }
      } else if (!audioEl.paused) {
        audioEl.pause();
      }
      return;
    }

    if (!isPlaying || !voicePreview || isExporting) {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      spokenSceneRef.current = null;
      return;
    }

    if (
      activeClip &&
      spokenSceneRef.current !== activeClip.sceneNumber &&
      activeClip.narration.trim() &&
      typeof window !== 'undefined' &&
      'speechSynthesis' in window
    ) {
      spokenSceneRef.current = activeClip.sceneNumber;
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(activeClip.narration);
      utter.lang = 'id-ID';
      utter.rate = 1.05;
      window.speechSynthesis.speak(utter);
    }
  }, [activeClip, currentTime, hasAiVoiceover, isPlaying, voicePreview, isExporting]);

  // Playback RAF loop
  useEffect(() => {
    if (!isPlaying || isExporting) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      return;
    }

    lastFrameRef.current = performance.now();
    const tick = (now: number) => {
      const dt = Math.min((now - lastFrameRef.current) / 1000, 0.1);
      lastFrameRef.current = now;
      setCurrentTime((prev) => {
        const next = prev + dt;
        if (next >= totalDuration) {
          setIsPlaying(false);
          return 0;
        }
        return next;
      });
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isPlaying, isExporting, totalDuration]);

  const handleUploadWatermarkLogo = (file?: File) => {
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl.startsWith('data:image/')) return;
      updateFx((prev) => ({
        ...prev,
        watermark: {
          ...prev.watermark,
          enabled: true,
          mode: prev.watermark.mode === 'text' ? 'both' : prev.watermark.mode,
          logoDataUrl: dataUrl,
        },
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleExportVideo = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (typeof MediaRecorder === 'undefined' || !canvas.captureStream) {
      setExportError('Browser Anda belum mendukung perekaman video Canvas MediaRecorder.');
      return;
    }

    setExportError('');
    setIsPlaying(false);
    audioFxCtrlRef.current?.stopBgm();
    setIsExporting(true);
    setExportProgress(0);
    if (exportedVideoUrl) {
      URL.revokeObjectURL(exportedVideoUrl);
      setExportedVideoUrl(null);
    }

    let audioCtx: AudioContext | null = null;
    let audioSource: AudioBufferSourceNode | null = null;
    let bgmNodes: OscillatorNode[] = [];

    try {
      const videoStream = canvas.captureStream(30);
      const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];

      const needsAudioMix =
        Boolean(project.voiceover?.audioDataUrl) ||
        (localFx.bgmPreset !== 'none' && localFx.bgmVolume > 0) ||
        (localFx.transitionSfx !== 'none' && localFx.sfxVolume > 0 && clips.length > 1);

      if (needsAudioMix) {
        try {
          audioCtx = new AudioContext();
          const dest = audioCtx.createMediaStreamDestination();
          const baseStart = audioCtx.currentTime + 0.05;

          // 1. Mix AI Voiceover track if present
          if (project.voiceover?.audioDataUrl) {
            const resp = await fetch(project.voiceover.audioDataUrl);
            const arrayBuf = await resp.arrayBuffer();
            const decoded = await audioCtx.decodeAudioData(arrayBuf);
            audioSource = audioCtx.createBufferSource();
            audioSource.buffer = decoded;
            audioSource.connect(dest);
            audioSource.start(baseStart);
          }

          // 2. Mix Procedural AI BGM track
          if (localFx.bgmPreset !== 'none' && localFx.bgmVolume > 0) {
            bgmNodes = scheduleBgmTrack(
              audioCtx,
              dest,
              localFx.bgmPreset,
              baseStart,
              totalDuration,
              localFx.bgmVolume
            );
          }

          // 3. Mix Procedural Transition SFX on every scene cut
          if (localFx.transitionSfx !== 'none' && localFx.sfxVolume > 0) {
            for (let i = 1; i < clips.length; i++) {
              scheduleTransitionSfx(
                audioCtx,
                dest,
                localFx.transitionSfx,
                baseStart + clips[i].startSec,
                localFx.sfxVolume
              );
            }
          }

          const audioTrack = dest.stream.getAudioTracks()[0];
          if (audioTrack) {
            tracks.push(audioTrack);
          }
        } catch {
          // Proceed with video-only export if audio context fails
        }
      }

      const combinedStream = new MediaStream(tracks);
      const hasAudioTrack = tracks.some((t) => t.kind === 'audio');

      const mimeCandidates = hasAudioTrack
        ? ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
        : ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
      const mimeType =
        mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || 'video/webm';

      const recorder = new MediaRecorder(combinedStream, {
        mimeType,
        videoBitsPerSecond: 4_800_000,
      });
      const chunks: BlobPart[] = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };

      const completed = new Promise<Blob>((resolve, reject) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
        recorder.onerror = () => reject(new Error('Gagal merekam video final.'));
      });

      recorder.start(200);

      const startPerf = performance.now();
      await new Promise<void>((resolve) => {
        const step = (now: number) => {
          const elapsed = (now - startPerf) / 1000;
          if (elapsed >= totalDuration) {
            renderFrame(totalDuration - 0.01);
            setCurrentTime(totalDuration);
            setExportProgress(100);
            resolve();
            return;
          }
          renderFrame(elapsed);
          setCurrentTime(elapsed);
          setExportProgress(Math.min(99, Math.round((elapsed / totalDuration) * 100)));
          requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });

      if (audioSource) {
        try {
          audioSource.stop();
        } catch {
          // ignore
        }
      }
      for (const n of bgmNodes) {
        try {
          n.stop();
        } catch {
          // ignore
        }
      }

      recorder.stop();
      const blob = await completed;
      const url = URL.createObjectURL(blob);
      setExportedVideoUrl(url);
      setCurrentTime(0);
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'Terjadi kesalahan saat merender video final.'
      );
    } finally {
      if (audioCtx) {
        audioCtx.close().catch(() => {});
      }
      setIsExporting(false);
    }
  };

  useEffect(() => {
    if (
      autoExportKey &&
      autoExportKey > 0 &&
      autoExportKey !== lastAutoExportKeyRef.current &&
      !isExporting
    ) {
      lastAutoExportKeyRef.current = autoExportKey;
      const timer = setTimeout(() => {
        void handleExportVideo();
      }, 650);
      return () => clearTimeout(timer);
    }
  }, [autoExportKey, isExporting]);

  const handleDownloadFinal = () => {
    if (!exportedVideoUrl) return;
    const a = document.createElement('a');
    a.href = exportedVideoUrl;
    a.download = `${project.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-final.webm`;
    a.click();
  };

  const renderedImagesCount = project.imagePrompts.filter((p) => Boolean(p.generatedImageUrl)).length;

  return (
    <section className="rounded-2xl border border-sky-400/22 bg-[#0B152A] p-5 sm:p-6 space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-sky-400/12 pb-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-500/18 text-sky-400 border border-sky-400/25">
            <Video className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-white">
              Preview, FX Visual/Suara, Watermark & Render Video Final
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Terapkan filter sinematik, transisi, musik BGM/SFX otomatis, serta logo watermark
              custom sebelum merender video final (`.webm`).
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleExportVideo}
          disabled={isExporting}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 px-4 py-2.5 text-xs font-semibold text-white shadow-[0_6px_22px_rgba(16,185,129,0.28)] hover:brightness-110 disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
        >
          {isExporting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Merender Video ({exportProgress}%)...</span>
            </>
          ) : (
            <>
              <Film className="h-4 w-4" />
              <span>Render Video Final (.webm)</span>
            </>
          )}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left: Live Canvas Video Preview */}
        <div className="lg:col-span-5 flex flex-col items-center">
          <div
            className={`relative w-full overflow-hidden rounded-2xl border border-sky-400/25 bg-[#040814] shadow-2xl ${
              project.aspectRatio === '9:16' ? 'max-w-[290px]' : 'max-w-full'
            }`}
          >
            <canvas
              ref={canvasRef}
              width={canvasW}
              height={canvasH}
              className="block h-auto w-full"
            />
            {project.voiceover?.audioDataUrl && (
              <audio ref={voiceAudioRef} src={project.voiceover.audioDataUrl} preload="auto" />
            )}
          </div>

          {/* Playback Controls */}
          <div className="mt-4 w-full max-w-md space-y-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={isExporting}
                onClick={() => setIsPlaying((p) => !p)}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-500 text-white hover:bg-sky-400 disabled:opacity-50 cursor-pointer"
                aria-label={isPlaying ? 'Pause preview' : 'Play preview'}
              >
                {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              </button>

              <button
                type="button"
                disabled={isExporting}
                onClick={() => {
                  setIsPlaying(false);
                  setCurrentTime(0);
                  if (voiceAudioRef.current) {
                    voiceAudioRef.current.pause();
                    voiceAudioRef.current.currentTime = 0;
                  }
                }}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-sky-400/20 bg-[#071022] text-slate-300 hover:text-white cursor-pointer"
                aria-label="Ulangi dari awal"
              >
                <RotateCcw className="h-4 w-4" />
              </button>

              <input
                type="range"
                min={0}
                max={totalDuration}
                step={0.1}
                disabled={isExporting}
                value={Math.min(currentTime, totalDuration)}
                onChange={(e) => {
                  const nextT = Number(e.target.value);
                  setCurrentTime(nextT);
                  if (voiceAudioRef.current) {
                    voiceAudioRef.current.currentTime = nextT;
                  }
                }}
                aria-label="Timeline video"
                className="flex-1 accent-sky-400 cursor-pointer"
              />

              <span className="font-mono text-xs text-slate-300 tabular-nums shrink-0">
                {currentTime.toFixed(1)}s / {totalDuration}s
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setShowSubtitles((s) => !s)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer transition ${
                  showSubtitles
                    ? 'border-sky-400/40 bg-sky-500/15 text-sky-200'
                    : 'border-sky-400/15 bg-[#071022] text-slate-400'
                }`}
              >
                <Subtitles className="h-3.5 w-3.5" />
                <span>Subtitle: {showSubtitles ? 'Aktif' : 'Nonaktif'}</span>
              </button>

              <button
                type="button"
                onClick={() => setVoicePreview((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer transition ${
                  voicePreview
                    ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                    : 'border-sky-400/15 bg-[#071022] text-slate-400'
                }`}
              >
                {voicePreview ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
                <span>
                  {hasAiVoiceover
                    ? `Voiceover AI (${project.voiceover?.voiceName}): ${voicePreview ? 'Aktif' : 'Mati'}`
                    : `Suara Preview: ${voicePreview ? 'Aktif' : 'Mati'}`}
                </span>
              </button>
            </div>

            {/* Subtitle Display Language Selector + AI Auto-Translate */}
            <div className="rounded-xl border border-sky-400/16 bg-[#071022] p-2.5 space-y-2">
              <div className="flex items-center gap-2">
                <Globe className="h-3.5 w-3.5 shrink-0 text-sky-400" />
                <select
                  aria-label="Pilih bahasa subtitle tampilan"
                  value={subtitleLang}
                  onChange={(e) =>
                    handleChangeSubtitleLanguage(e.target.value as SubtitleLanguageCode)
                  }
                  className="flex-1 min-w-0 rounded-lg border border-sky-400/20 bg-[#0B1427] px-2.5 py-1.5 text-xs text-white focus:border-sky-400 focus:outline-none"
                >
                  {SUBTITLE_LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      Subtitle: {l.label} ({l.nativeLabel})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={translatingSubs || isExporting}
                  onClick={handleTranslateSubtitles}
                  className="inline-flex items-center gap-1 rounded-lg bg-sky-500/20 border border-sky-400/35 px-2.5 py-1.5 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/30 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  {translatingSubs ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Sparkles className="h-3 w-3" />
                  )}
                  <span>{translatingSubs ? 'Menerjemahkan...' : 'Terjemahkan AI'}</span>
                </button>
              </div>
              {subTranslateError && (
                <div className="text-[11px] text-rose-300">{subTranslateError}</div>
              )}
              {localTranslations[subtitleLang] && (
                <div className="text-[11px] text-emerald-300">
                  Subtitle {getSubtitleLanguageOption(subtitleLang).label} aktif pada preview &
                  ekspor video.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right: Tabbed Studio FX Rack + Timeline + Final Video Export */}
        <div className="lg:col-span-7 space-y-4">
          {/* Segmented Control Tabs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 rounded-xl border border-sky-400/16 bg-[#071022] p-1">
            {[
              { id: 'timeline' as const, label: 'Timeline', icon: Layers },
              { id: 'visual-fx' as const, label: 'Efek Visual', icon: Sliders },
              { id: 'audio-fx' as const, label: 'Audio & SFX', icon: Music },
              { id: 'watermark' as const, label: 'Watermark', icon: Stamp },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-sky-500 text-white shadow-sm'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* TAB 1: TIMELINE */}
          {activeTab === 'timeline' && (
            <div className="rounded-xl border border-sky-400/14 bg-[#071022] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-white">Timeline Adegan ({clips.length} klip)</span>
                <span className="font-mono text-slate-400 tabular-nums">
                  Target {formatDurationLabel(project.durationSec)} ·{' '}
                  {AUDIENCE_OPTIONS.find((a) => a.id === project.audienceRating)?.label ?? 'Umum'}{' '}
                  · {renderedImagesCount} visual · {project.characterLock?.enabled ? 'Karakter Terkunci' : 'Bebas'}
                </span>
              </div>

              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {clips.map((clip) => {
                  const isActive = activeClip?.sceneNumber === clip.sceneNumber;
                  return (
                    <button
                      key={clip.sceneNumber}
                      type="button"
                      disabled={isExporting}
                      onClick={() => setCurrentTime(clip.startSec)}
                      className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3 py-2 text-left transition cursor-pointer ${
                        isActive
                          ? 'border-sky-400/50 bg-sky-500/14'
                          : 'border-sky-400/10 bg-[#0B1427] hover:border-sky-400/30'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {clip.imageSrc ? (
                          <img
                            src={clip.imageSrc}
                            alt={`Scene ${clip.sceneNumber}`}
                            referrerPolicy="no-referrer"
                            className="h-10 w-10 shrink-0 rounded-lg object-cover border border-sky-400/20"
                          />
                        ) : (
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-sky-500/12 border border-sky-400/15 font-mono text-[11px] text-sky-300">
                            S{String(clip.sceneNumber).padStart(2, '0')}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-xs font-semibold text-white">
                            <span className="font-mono text-sky-400 tabular-nums">
                              {String(clip.sceneNumber).padStart(2, '0')}
                            </span>
                            <span className="truncate">{clip.title}</span>
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-400 truncate">
                            Gerak: {clip.cameraMovement}
                          </div>
                        </div>
                      </div>
                      <span className="font-mono text-xs text-slate-300 tabular-nums shrink-0">
                        {clip.durationSec}s
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 2: VISUAL FX */}
          {activeTab === 'visual-fx' && (
            <div className="rounded-xl border border-sky-400/14 bg-[#071022] p-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-2">
                  Filter Warna Sinematik (Color Grade)
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {COLOR_FILTERS.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => updateFx((prev) => ({ ...prev, colorFilter: f.id }))}
                      className={`rounded-lg border px-2.5 py-2 text-xs font-medium text-left transition cursor-pointer ${
                        localFx.colorFilter === f.id
                          ? 'border-sky-400 bg-sky-500/18 text-white'
                          : 'border-sky-400/12 bg-[#0B1427] text-slate-300 hover:border-sky-400/35'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Transisi Antar Adegan
                  </label>
                  <select
                    value={localFx.transitionStyle}
                    onChange={(e) =>
                      updateFx((prev) => ({
                        ...prev,
                        transitionStyle: e.target.value as VideoTransitionStyle,
                      }))
                    }
                    className="w-full rounded-xl border border-sky-400/20 bg-[#0B1427] px-3 py-2 text-xs text-white focus:border-sky-400 focus:outline-none"
                  >
                    {TRANSITION_STYLES.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Kecepatan Gerak Kamera
                  </label>
                  <div className="grid grid-cols-3 gap-1 rounded-xl border border-sky-400/20 bg-[#0B1427] p-1">
                    {(['calm', 'normal', 'dynamic'] as const).map((sp) => (
                      <button
                        key={sp}
                        type="button"
                        onClick={() => updateFx((prev) => ({ ...prev, motionSpeed: sp }))}
                        className={`rounded-lg py-1.5 text-xs font-semibold capitalize transition cursor-pointer ${
                          localFx.motionSpeed === sp
                            ? 'bg-sky-500 text-white'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {sp === 'calm' ? 'Halus' : sp === 'normal' ? 'Normal' : 'Dinamis'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-semibold text-slate-300">Intensitas Vignette</span>
                  <span className="font-mono text-sky-300 tabular-nums">{localFx.vignette}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={localFx.vignette}
                  onChange={(e) =>
                    updateFx((prev) => ({ ...prev, vignette: Number(e.target.value) }))
                  }
                  className="w-full accent-sky-400 cursor-pointer"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                {[
                  { key: 'filmGrain' as const, label: 'Film Grain 35mm' },
                  { key: 'lightLeak' as const, label: 'Cinematic Light Leak' },
                  { key: 'cinemaBars' as const, label: 'Letterbox 2.35:1' },
                ].map((toggle) => {
                  const active = localFx[toggle.key];
                  return (
                    <button
                      key={toggle.key}
                      type="button"
                      onClick={() =>
                        updateFx((prev) => ({ ...prev, [toggle.key]: !prev[toggle.key] }))
                      }
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                        active
                          ? 'border-sky-400/50 bg-sky-500/18 text-sky-100'
                          : 'border-sky-400/14 bg-[#0B1427] text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>{toggle.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 3: AUDIO & SFX */}
          {activeTab === 'audio-fx' && (
            <div className="rounded-xl border border-sky-400/14 bg-[#071022] p-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-2">
                  Musik Latar Otomatis (BGM Sintesis AI — Ikut Ter-Render ke Video)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {BGM_PRESETS.map((bgm) => (
                    <button
                      key={bgm.id}
                      type="button"
                      onClick={() => updateFx((prev) => ({ ...prev, bgmPreset: bgm.id }))}
                      className={`rounded-lg border px-3 py-2 text-left transition cursor-pointer ${
                        localFx.bgmPreset === bgm.id
                          ? 'border-emerald-400/60 bg-emerald-500/14 text-white'
                          : 'border-sky-400/12 bg-[#0B1427] text-slate-300 hover:border-sky-400/35'
                      }`}
                    >
                      <div className="text-xs font-bold">{bgm.label}</div>
                      <div className="text-[11px] text-slate-400">{bgm.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Efek Suara Transisi Adegan (SFX)
                  </label>
                  <select
                    value={localFx.transitionSfx}
                    onChange={(e) =>
                      updateFx((prev) => ({
                        ...prev,
                        transitionSfx: e.target.value as TransitionSfxPreset,
                      }))
                    }
                    className="w-full rounded-xl border border-sky-400/20 bg-[#0B1427] px-3 py-2 text-xs text-white focus:border-sky-400 focus:outline-none"
                  >
                    {SFX_PRESETS.map((sfx) => (
                      <option key={sfx.id} value={sfx.id}>
                        {sfx.label}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  disabled={localFx.transitionSfx === 'none'}
                  onClick={() =>
                    audioFxCtrlRef.current?.triggerSfx(localFx.transitionSfx, localFx.sfxVolume)
                  }
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-sky-400/30 bg-sky-500/14 px-3 py-2 text-xs font-semibold text-sky-200 hover:bg-sky-500/25 disabled:opacity-40 cursor-pointer"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  <span>Tes Bunyi SFX</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-semibold text-slate-300">Volume BGM</span>
                    <span className="font-mono text-emerald-300 tabular-nums">
                      {localFx.bgmVolume}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={localFx.bgmVolume}
                    onChange={(e) =>
                      updateFx((prev) => ({ ...prev, bgmVolume: Number(e.target.value) }))
                    }
                    className="w-full accent-emerald-400 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-semibold text-slate-300">Volume SFX Transisi</span>
                    <span className="font-mono text-sky-300 tabular-nums">
                      {localFx.sfxVolume}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={localFx.sfxVolume}
                    onChange={(e) =>
                      updateFx((prev) => ({ ...prev, sfxVolume: Number(e.target.value) }))
                    }
                    className="w-full accent-sky-400 cursor-pointer"
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: CUSTOM LOGO WATERMARK */}
          {activeTab === 'watermark' && (
            <div className="rounded-xl border border-sky-400/14 bg-[#071022] p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-white cursor-pointer">
                  <input
                    type="checkbox"
                    checked={localFx.watermark.enabled}
                    onChange={(e) =>
                      updateFx((prev) => ({
                        ...prev,
                        watermark: { ...prev.watermark, enabled: e.target.checked },
                      }))
                    }
                    className="h-4 w-4 rounded accent-sky-400"
                  />
                  <span>Aktifkan Logo Watermark Custom pada Video</span>
                </label>

                <div className="inline-flex rounded-lg border border-sky-400/20 bg-[#0B1427] p-0.5 text-[11px]">
                  {(
                    [
                      { id: 'text', label: 'Teks' },
                      { id: 'image', label: 'Logo' },
                      { id: 'both', label: 'Logo + Teks' },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() =>
                        updateFx((prev) => ({
                          ...prev,
                          watermark: { ...prev.watermark, enabled: true, mode: m.id },
                        }))
                      }
                      className={`rounded-md px-2.5 py-1 font-semibold cursor-pointer ${
                        localFx.watermark.mode === m.id
                          ? 'bg-sky-500 text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Teks Watermark Manual (Brand / Akun)
                  </label>
                  <input
                    type="text"
                    value={localFx.watermark.text}
                    onChange={(e) =>
                      updateFx((prev) => ({
                        ...prev,
                        watermark: {
                          ...prev.watermark,
                          enabled: true,
                          text: e.target.value,
                        },
                      }))
                    }
                    placeholder="Contoh: @StudioKreatifID"
                    className="w-full rounded-xl border border-sky-400/20 bg-[#0B1427] px-3 py-2 text-xs text-white focus:border-sky-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Unggah Logo Custom (PNG Transparan / JPG / SVG)
                  </label>
                  <div className="flex items-center gap-2">
                    <label className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-sky-400/30 bg-sky-500/12 px-3 py-2 text-xs font-semibold text-sky-200 hover:bg-sky-500/20 cursor-pointer">
                      <Upload className="h-3.5 w-3.5" />
                      <span>
                        {localFx.watermark.logoDataUrl ? 'Ganti Logo' : 'Upload Logo PNG'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          handleUploadWatermarkLogo(e.target.files?.[0]);
                          e.target.value = '';
                        }}
                      />
                    </label>
                    {localFx.watermark.logoDataUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          updateFx((prev) => ({
                            ...prev,
                            watermark: { ...prev.watermark, logoDataUrl: undefined },
                          }))
                        }
                        aria-label="Hapus logo watermark"
                        className="flex h-8 w-8 items-center justify-center rounded-xl border border-rose-500/30 bg-rose-950/30 text-rose-300 hover:text-rose-200 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {localFx.watermark.logoDataUrl && (
                <div className="flex items-center gap-3 rounded-xl border border-sky-400/15 bg-[#0B1427] px-3 py-2">
                  <img
                    src={localFx.watermark.logoDataUrl}
                    alt="Preview logo watermark"
                    className="h-8 w-8 rounded object-contain bg-slate-950 p-1"
                  />
                  <span className="text-xs text-slate-300">
                    Logo custom aktif dan otomatis dirender pada setiap adegan & ekspor video final.
                  </span>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Posisi Watermark
                </label>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                  {WATERMARK_POSITIONS.map((pos) => (
                    <button
                      key={pos.id}
                      type="button"
                      onClick={() =>
                        updateFx((prev) => ({
                          ...prev,
                          watermark: { ...prev.watermark, position: pos.id },
                        }))
                      }
                      className={`rounded-lg border py-1.5 text-[11px] font-semibold transition cursor-pointer ${
                        localFx.watermark.position === pos.id
                          ? 'border-sky-400 bg-sky-500/18 text-white'
                          : 'border-sky-400/12 bg-[#0B1427] text-slate-400 hover:text-white'
                      }`}
                    >
                      {pos.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-semibold text-slate-300">Opasitas</span>
                    <span className="font-mono text-sky-300 tabular-nums">
                      {localFx.watermark.opacity}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={15}
                    max={100}
                    value={localFx.watermark.opacity}
                    onChange={(e) =>
                      updateFx((prev) => ({
                        ...prev,
                        watermark: { ...prev.watermark, opacity: Number(e.target.value) },
                      }))
                    }
                    className="w-full accent-sky-400 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-semibold text-slate-300">Ukuran Watermark</span>
                    <span className="font-mono text-sky-300 tabular-nums">
                      {localFx.watermark.scale}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={50}
                    max={180}
                    value={localFx.watermark.scale}
                    onChange={(e) =>
                      updateFx((prev) => ({
                        ...prev,
                        watermark: { ...prev.watermark, scale: Number(e.target.value) },
                      }))
                    }
                    className="w-full accent-sky-400 cursor-pointer"
                  />
                </div>
              </div>
            </div>
          )}

          {exportError && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-950/35 px-4 py-3 text-xs text-rose-200">
              {exportError}
            </div>
          )}

          {/* Final Exported Video Player + Download */}
          {exportedVideoUrl ? (
            <div className="rounded-xl border border-emerald-400/30 bg-emerald-950/15 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Video Final (dengan FX, Audio & Watermark) Siap Diunduh</span>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadFinal}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-400 cursor-pointer whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download Video Final (.webm)</span>
                </button>
              </div>
              <video
                src={exportedVideoUrl}
                controls
                className="max-h-72 w-full rounded-xl border border-emerald-400/20 bg-black"
              />
            </div>
          ) : (
            <div className="flex items-start gap-2.5 rounded-xl border border-dashed border-sky-400/18 bg-[#071022]/70 px-4 py-3.5 text-xs leading-relaxed text-slate-400">
              <ImageIcon className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
              <span>
                Seluruh pengaturan <strong className="text-slate-200">Efek Visual</strong>,{' '}
                <strong className="text-emerald-300">Musik BGM & SFX Transisi</strong>, serta{' '}
                <strong className="text-sky-300">Logo Watermark Custom</strong> di atas otomatis
                terpasang saat preview dan langsung direkam ke dalam file video final (`.webm`).
              </span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
