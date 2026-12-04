import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  Clapperboard,
  Copy,
  Film,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { findVisualStyleModel } from '../data/visualStyles';
import { generateVideoPromptsApi } from '../services/studioApi';
import type {
  CharacterLockConfig,
  GoogleVideoEngine,
  Project,
  StudioSettings,
  SubtitleLanguageCode,
  VideoFxSettings,
  VideoPromptItem,
} from '../types/studio';
import { CharacterLockPanel } from './CharacterLockPanel';
import { SceneMediaPreview } from './SceneMediaPreview';
import { VideoPreviewStudio } from './VideoPreviewStudio';
import { VisualStyleSelector } from './VisualStyleSelector';

interface VideoPromptViewProps {
  project: Project;
  settings: StudioSettings;
  onUpdateVideoPrompts: (prompts: VideoPromptItem[]) => void;
  onUpdateVisualStyle?: (style: string) => void;
  onUpdateCharacterLock?: (lock: CharacterLockConfig) => void;
  onUpdateVideoFx?: (fx: VideoFxSettings) => void;
  onUpdateSubtitleConfig?: (
    subtitleLanguage: SubtitleLanguageCode,
    translatedSubtitles?: Record<string, Record<number, string>>
  ) => void;
  onRecordAiGeneration: (activityMessage: string) => void;
  onNextStep: () => void;
}

const TARGET_ENGINES: GoogleVideoEngine[] = [
  'Google Veo',
  'Google Flow (Veo)',
  'Google AI Video',
];

const MOTION_LEVELS: Array<StudioSettings['googleVideoMotion']> = [
  'Subtle Cinematic',
  'Medium Cinematic',
  'High Action Dynamic',
];

export function VideoPromptView({
  project,
  settings,
  onUpdateVideoPrompts,
  onUpdateVisualStyle,
  onUpdateCharacterLock,
  onUpdateVideoFx,
  onUpdateSubtitleConfig,
  onRecordAiGeneration,
  onNextStep,
}: VideoPromptViewProps) {
  const [targetEngine, setTargetEngine] = useState<GoogleVideoEngine>(settings.googleVideoEngine);
  const [motionLevel, setMotionLevel] = useState<StudioSettings['googleVideoMotion']>(
    settings.googleVideoMotion
  );
  const [clipDuration, setClipDuration] = useState<StudioSettings['googleVideoClipDuration']>(
    settings.googleVideoClipDuration
  );
  const [visualStyle, setVisualStyle] = useState<string>(project.visualStyle);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copiedKey, setCopiedKey] = useState<number | 'all' | null>(null);
  const [autoExportKey, setAutoExportKey] = useState<number>(0);

  useEffect(() => {
    setVisualStyle(project.visualStyle);
  }, [project.id, project.visualStyle]);

  useEffect(() => {
    setTargetEngine(settings.googleVideoEngine);
    setMotionLevel(settings.googleVideoMotion);
    setClipDuration(settings.googleVideoClipDuration);
  }, [settings.googleVideoEngine, settings.googleVideoMotion, settings.googleVideoClipDuration]);

  const activeStyleModel = findVisualStyleModel(visualStyle);

  const handleGenerate = async (andRenderVideo = false) => {
    const scenesInput =
      project.storyboard.length > 0
        ? project.storyboard.map((s) => {
            const imgPrompt = project.imagePrompts.find(
              (img) => img.sceneNumber === s.sceneNumber
            );
            return {
              sceneNumber: s.sceneNumber,
              title: s.title,
              durationSec: s.durationSec,
              cameraMovement: s.cameraMovement,
              visualAction: `${s.visualAction} [Style: ${activeStyleModel.label}]`,
              imagePrompt: imgPrompt?.prompt,
            };
          })
        : [
            {
              sceneNumber: 1,
              title: project.title,
              durationSec: 6,
              cameraMovement: 'Slow Push In',
              visualAction: `${project.description} [Style: ${activeStyleModel.label}]`,
            },
          ];

    setLoading(true);
    setError('');
    try {
      const results = await generateVideoPromptsApi({
        title: project.title,
        targetEngine,
        motionLevel,
        clipDuration,
        scenes: scenesInput,
        audienceRating: project.audienceRating,
        characterLock: project.characterLock,
      });
      const enriched = results.map((r) => ({ ...r, targetEngine }));
      onUpdateVideoPrompts(enriched);
      onRecordAiGeneration(
        `Video Studio (${activeStyleModel.label} · ${targetEngine} · ${enriched.length} adegan) siap diproses`
      );
      if (andRenderVideo) {
        setAutoExportKey((k) => k + 1);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat Video Prompt.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async (key: number | 'all', text: string) => {
    await navigator.clipboard.writeText(text).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1600);
  };

  const handleEdit = (sceneNumber: number, value: string) => {
    onUpdateVideoPrompts(
      project.videoPrompts.map((v) =>
        v.sceneNumber === sceneNumber ? { ...v, videoPrompt: value } : v
      )
    );
  };

  const copyAllText = project.videoPrompts
    .map(
      (v) =>
        `=== Scene ${v.sceneNumber} (${activeStyleModel.label} · ${targetEngine} · ${v.recommendedDuration}) ===\nMotion Prompt: ${v.videoPrompt}\nCamera: ${v.cameraDirective}\nTransition: ${v.transitionNote}`
    )
    .join('\n\n');

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="text-xs font-medium text-sky-400">
            Tahap 05 · Generator Video Studio · {project.title}
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold text-white">
            Generator Video Studio & FX Otomatis
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Pilih model gaya video (2D, 3D, Anime, Clay, Cinema, Realistis), atur efek visual,
            BGM/SFX, dan logo watermark custom, lalu pratinjau tiap adegan sebelum merender video
            final.
          </p>
        </div>

        <button
          type="button"
          onClick={onNextStep}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-400 hover:text-sky-300 cursor-pointer whitespace-nowrap"
        >
          <span>Lanjut ke Publishing Studio</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Visual Model & Motion Configuration Card */}
      <div className="rounded-2xl border border-sky-400/16 bg-[#0B1427] p-5 space-y-5">
        <VisualStyleSelector
          value={visualStyle}
          compact
          label="Model Gaya Video Sebelum Generate (2D, 3D, Anime, Clay, Cinema, Realistis, dll.)"
          onChange={(model) => {
            setVisualStyle(model.promptValue);
            onUpdateVisualStyle?.(model.promptValue);
          }}
        />

        <CharacterLockPanel
          value={project.characterLock}
          onChange={(lock) => onUpdateCharacterLock?.(lock)}
          compact
        />

        <div className="grid grid-cols-1 gap-4 md:grid-cols-4 items-end border-t border-sky-400/12 pt-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Generator Video Google AI
            </label>
            <select
              value={targetEngine}
              onChange={(e) => setTargetEngine(e.target.value as GoogleVideoEngine)}
              className="w-full rounded-xl border border-sky-400/20 bg-[#071022] px-3.5 py-2.5 text-xs text-white focus:border-sky-400 focus:outline-none"
            >
              {TARGET_ENGINES.map((engine) => (
                <option key={engine} value={engine}>
                  {engine}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Intensitas Gerakan
            </label>
            <select
              value={motionLevel}
              onChange={(e) =>
                setMotionLevel(e.target.value as StudioSettings['googleVideoMotion'])
              }
              className="w-full rounded-xl border border-sky-400/20 bg-[#071022] px-3.5 py-2.5 text-xs text-white focus:border-sky-400 focus:outline-none"
            >
              {MOTION_LEVELS.map((level) => (
                <option key={level} value={level}>
                  {level}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Durasi Klip Target
            </label>
            <select
              value={clipDuration}
              onChange={(e) =>
                setClipDuration(e.target.value as StudioSettings['googleVideoClipDuration'])
              }
              className="w-full rounded-xl border border-sky-400/20 bg-[#071022] px-3.5 py-2.5 text-xs font-mono text-white focus:border-sky-400 focus:outline-none"
            >
              <option value="5s">5 detik</option>
              <option value="8s">8 detik</option>
              <option value="10s">10 detik</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleGenerate(false)}
              disabled={loading}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-sky-400 to-blue-600 px-3.5 py-2.5 text-xs font-semibold text-white shadow-[0_6px_22px_rgba(14,165,233,0.34)] transition hover:brightness-110 disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Menyusun...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>Prompt Video</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleGenerate(true)}
              disabled={loading}
              title="Susun motion prompt lalu otomatis render file video final"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3 py-2.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              <Film className="h-4 w-4" />
              <span>Otomatis Render</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-950/35 px-4 py-3 text-sm text-rose-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* Live Video Preview, Visual/Audio FX, Custom Watermark & Final Exporter */}
      <VideoPreviewStudio
        project={project}
        autoExportKey={autoExportKey}
        onUpdateVideoFx={onUpdateVideoFx}
        onUpdateSubtitleConfig={onUpdateSubtitleConfig}
      />

      {/* Per-Scene Video Clips & Motion Prompts */}
      {project.videoPrompts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-sky-400/18 bg-[#091224] px-6 py-14 text-center">
          <Clapperboard className="mx-auto h-9 w-9 text-sky-400/70" />
          <h3 className="mt-3 font-display text-base font-semibold text-white">
            Belum Ada Video Prompt
          </h3>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-400">
            Klik &ldquo;Prompt Video&rdquo; untuk menghasilkan arahan animasi gerak subjek, lintasan
            kamera, transisi, dan pratinjau klip per adegan.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono text-slate-400 tabular-nums">
              {project.videoPrompts.length} klip animasi siap di-preview & dirender
            </span>
            <button
              type="button"
              onClick={() => handleCopy('all', copyAllText)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/25 bg-[#0B1427] px-3.5 py-2 text-xs font-semibold text-sky-200 hover:bg-sky-500/15 cursor-pointer"
            >
              {copiedKey === 'all' ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  <span>Semua Tersalin</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Salin Semua Video Prompt</span>
                </>
              )}
            </button>
          </div>

          {project.videoPrompts.map((item) => {
            const matchedScene = project.storyboard.find(
              (s) => s.sceneNumber === item.sceneNumber
            );
            const matchedImg = project.imagePrompts.find(
              (p) => p.sceneNumber === item.sceneNumber
            );
            return (
              <div
                key={item.sceneNumber}
                className="rounded-2xl border border-sky-400/16 bg-[#0C162B] p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="rounded-lg bg-cyan-500/15 px-2.5 py-1 font-mono text-xs font-bold text-cyan-300 tabular-nums">
                      Clip {String(item.sceneNumber).padStart(2, '0')}
                    </span>
                    <h3 className="font-display text-sm font-bold text-white">
                      {matchedScene?.title || `Adegan ${item.sceneNumber}`}
                    </h3>
                    <span className="text-xs text-slate-400 font-mono">
                      · {item.recommendedDuration}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleCopy(item.sceneNumber, item.videoPrompt)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/25 bg-sky-500/10 px-3 py-1.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/20 cursor-pointer"
                  >
                    {copiedKey === item.sceneNumber ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                        <span>Tersalin</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Salin Motion Prompt</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start">
                  <div className="lg:col-span-8 space-y-3">
                    <textarea
                      rows={4}
                      value={item.videoPrompt}
                      onChange={(e) => handleEdit(item.sceneNumber, e.target.value)}
                      className="w-full rounded-xl border border-sky-400/14 bg-[#071022] p-3.5 font-mono text-xs leading-relaxed text-slate-100 focus:border-sky-400 focus:outline-none resize-y"
                    />

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
                      <div className="flex items-start gap-2 rounded-lg border border-sky-400/10 bg-[#071022] px-3 py-2 text-slate-300">
                        <Film className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-400" />
                        <div>
                          <span className="text-slate-400">Arahan Kamera: </span>
                          {item.cameraDirective}
                        </div>
                      </div>
                      <div className="rounded-lg border border-sky-400/10 bg-[#071022] px-3 py-2 text-slate-300">
                        <span className="text-slate-400">Transisi: </span>
                        {item.transitionNote}
                      </div>
                    </div>
                  </div>

                  {/* Per-Scene Live Animated Clip Preview */}
                  <div className="lg:col-span-4">
                    <SceneMediaPreview
                      sceneNumber={item.sceneNumber}
                      title={matchedScene?.title || `Adegan ${item.sceneNumber}`}
                      imageSrc={matchedImg?.generatedImageUrl || project.thumbnailUrl}
                      cameraMovement={item.cameraDirective || matchedScene?.cameraMovement || 'Slow Push In'}
                      narration={matchedScene?.narration || ''}
                      durationSec={matchedScene?.durationSec || 5}
                      aspectRatio={project.aspectRatio}
                      videoFx={project.videoFx}
                      defaultMode="motion"
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
