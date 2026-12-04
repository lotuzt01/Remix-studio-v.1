import { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clapperboard,
  Clock,
  Cloud,
  FileText,
  Image as ImageIcon,
  LayoutGrid,
  Lightbulb,
  Loader2,
  Mic,
  Rocket,
  Sparkles,
  Wand2,
  Zap,
} from 'lucide-react';
import { AI_COMBO_MODES, getAiComboById } from '../data/aiCombos';
import {
  buildCharacterLockDirective,
  CONTENT_THEME_PRESETS,
  formatDurationLabel,
  normalizeCharacterLock,
  type ContentThemePreset,
} from '../data/productionConfig';
import { findVisualStyleModel, normalizeVideoFx } from '../data/visualStyles';
import {
  adaptConceptApi,
  generateCloudflareImageApi,
  generateIdeasApi,
  generateImagePromptsApi,
  generatePublishKitApi,
  generateScriptApi,
  generateStoryboardApi,
  generateVideoPromptsApi,
  generateVoiceoverApi,
  translateSubtitlesApi,
} from '../services/studioApi';
import type {
  AiComboMode,
  AudienceRating,
  CharacterLockConfig,
  ConceptAdaptationResult,
  ImagePromptItem,
  PlatformTarget,
  Project,
  StoryboardScene,
  StudioSection,
  StudioSettings,
  SubtitleLanguageCode,
  VideoFxSettings,
  VoiceName,
  VoiceProvider,
} from '../types/studio';
import { PreProductionConfigPanel } from './PreProductionConfigPanel';
import { SceneMediaPreview } from './SceneMediaPreview';
import { VideoPreviewStudio } from './VideoPreviewStudio';
import { VisualStyleSelector } from './VisualStyleSelector';

interface AutoPilotViewProps {
  activeProject: Project;
  settings: StudioSettings;
  onUpsertProject: (project: Project, isNew?: boolean) => void;
  onUpdateVideoFx?: (fx: VideoFxSettings) => void;
  onUpdateSubtitleConfig?: (
    subtitleLanguage: SubtitleLanguageCode,
    translatedSubtitles?: Record<string, Record<number, string>>
  ) => void;
  onRecordAiGeneration: (activityMessage: string) => void;
  onNavigate: (section: StudioSection) => void;
}

type StageStatus = 'pending' | 'running' | 'done' | 'skipped' | 'error';

interface PipelineStage {
  id: string;
  label: string;
  detail: string;
  status: StageStatus;
}

const INITIAL_STAGES: PipelineStage[] = [
  { id: 'idea', label: '01. Konsep & Penyesuaian AI', detail: 'Menunggu perintah', status: 'pending' },
  { id: 'script', label: '02. Master Naskah AI', detail: 'Menunggu perintah', status: 'pending' },
  { id: 'voice', label: '03. Generator Voiceover AI', detail: 'Menunggu perintah', status: 'pending' },
  { id: 'storyboard', label: '04. HUD Storyboard Adegan', detail: 'Menunggu perintah', status: 'pending' },
  { id: 'image', label: '05. Image Prompt & Render Visual', detail: 'Menunggu perintah', status: 'pending' },
  { id: 'video', label: '06. Video Motion Prompts', detail: 'Menunggu perintah', status: 'pending' },
  { id: 'publish', label: '07. Subtitle, SEO & Render Video', detail: 'Menunggu perintah', status: 'pending' },
];

const QUICK_PROMPTS = [
  'Petualangan Bima & Kelinci Pintar di Planet Pelangi (Cerita Anak 5 Menit)',
  'Rahasia strategi kopi kekinian yang omzetnya tembus 100 juta per bulan',
  'Sejarah Lengkap Kerajaan Majapahit dalam Dokumenter 30 Menit',
  'Review produk parfum mewah beraroma hujan malam di Tokyo',
];

export function AutoPilotView({
  activeProject,
  settings,
  onUpsertProject,
  onUpdateVideoFx,
  onUpdateSubtitleConfig,
  onRecordAiGeneration,
  onNavigate,
}: AutoPilotViewProps) {
  const [topic, setTopic] = useState('');
  const [contentTheme, setContentTheme] = useState<string>(
    activeProject.contentTheme ?? CONTENT_THEME_PRESETS[1].label
  );
  const [audienceRating, setAudienceRating] = useState<AudienceRating>(
    activeProject.audienceRating ?? 'teen'
  );
  const [comboMode, setComboMode] = useState<AiComboMode>(activeProject.comboMode ?? 'viral-video');
  const [visualStyle, setVisualStyle] = useState<string>(activeProject.visualStyle);
  const [platform, setPlatform] = useState<PlatformTarget>(settings.defaultPlatform);
  const [durationSec, setDurationSec] = useState<number>(Math.max(60, activeProject.durationSec));
  const [sceneCount, setSceneCount] = useState<number>(4);
  const [subtitleLanguage, setSubtitleLanguage] = useState<SubtitleLanguageCode>(
    activeProject.subtitleLanguage ?? (settings.outputLanguage === 'en' ? 'en' : 'id')
  );
  const [characterLock, setCharacterLock] = useState<CharacterLockConfig>(() =>
    normalizeCharacterLock(activeProject.characterLock)
  );
  const [voiceProvider, setVoiceProvider] = useState<VoiceProvider>('google-tts');
  const [voiceName, setVoiceName] = useState<VoiceName>('Kore');
  const [autoRenderImages, setAutoRenderImages] = useState<boolean>(true);
  const [autoRenderVideo, setAutoRenderVideo] = useState<boolean>(true);
  const [autoFxAudio, setAutoFxAudio] = useState<boolean>(true);

  const [adaptedDraft, setAdaptedDraft] = useState<ConceptAdaptationResult | null>(null);
  const [adapting, setAdapting] = useState(false);

  const [running, setRunning] = useState(false);
  const [stages, setStages] = useState<PipelineStage[]>(INITIAL_STAGES);
  const [error, setError] = useState('');
  const [completedProject, setCompletedProject] = useState<Project | null>(null);
  const [autoExportKey, setAutoExportKey] = useState<number>(0);

  const updateStage = (id: string, status: StageStatus, detail: string) => {
    setStages((prev) => prev.map((s) => (s.id === id ? { ...s, status, detail } : s)));
  };

  const handleSelectThemePreset = (preset: ContentThemePreset) => {
    setContentTheme(preset.label);
    setAudienceRating(preset.defaultAudience);
    setPlatform(preset.defaultPlatform);
    setDurationSec(preset.defaultDurationSec);
    setVisualStyle(findVisualStyleModel(preset.defaultVisualStyleId).promptValue);
    if (preset.defaultDurationSec >= 600) {
      setSceneCount(8);
    } else if (preset.defaultDurationSec >= 180) {
      setSceneCount(6);
    }
  };

  const handleQuickAdaptConcept = async () => {
    const cleanTopic = topic.trim();
    if (!cleanTopic) {
      setError('Masukkan ide awal terlebih dahulu untuk disesuaikan otomatis oleh AI.');
      return;
    }
    setAdapting(true);
    setError('');
    try {
      const styleModel = findVisualStyleModel(visualStyle);
      const res = await adaptConceptApi({
        rawIdea: cleanTopic,
        conceptType: contentTheme,
        preferredStyle: styleModel.label,
        platform,
        language: settings.outputLanguage,
        comboMode,
        audienceRating,
        durationSec,
      });
      setAdaptedDraft(res);
      const recModel = findVisualStyleModel(
        res.recommendedVisualStyleId || res.recommendedVisualStyleLabel
      );
      setVisualStyle(recModel.promptValue);
      if (res.recommendedDurationSec >= 60 && res.recommendedDurationSec <= 3600) {
        setDurationSec(res.recommendedDurationSec);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyesuaikan konsep otomatis AI.');
    } finally {
      setAdapting(false);
    }
  };

  const handleRunAutoPilot = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTopic = topic.trim();
    if (!cleanTopic) {
      setError('Masukkan ide, topik, atau nama produk untuk memulai produksi otomatis.');
      return;
    }

    const comboDef = getAiComboById(comboMode);
    const chosenStyleModel = findVisualStyleModel(visualStyle);
    const aspectRatio: '9:16' | '16:9' | '1:1' =
      adaptedDraft?.recommendedAspectRatio ||
      (platform === 'YouTube 16:9' || durationSec >= 180
        ? '16:9'
        : comboMode === 'visual-carousel'
          ? '1:1'
          : '9:16');
    const charLockDirective = buildCharacterLockDirective(characterLock);

    setRunning(true);
    setError('');
    setCompletedProject(null);
    setStages(INITIAL_STAGES);

    try {
      // STAGE 1: Idea Concept
      updateStage('idea', 'running', 'Menyesuaikan konsep, tema, audiens & hook 3 detik...');
      let chosenTitle = adaptedDraft?.refinedTitle || cleanTopic.slice(0, 64);
      let chosenHook = adaptedDraft?.hook || cleanTopic;
      let chosenSynopsis = adaptedDraft?.synopsis || cleanTopic;
      let chosenTone = adaptedDraft?.recommendedTone || comboDef.defaultTone;
      let chosenMood = settings.googleImageLighting;

      if (!adaptedDraft) {
        const ideas = await generateIdeasApi({
          topic: cleanTopic,
          platform,
          durationSec,
          style: chosenStyleModel.promptValue,
          language: settings.outputLanguage,
          comboMode,
          audienceRating,
          contentTheme,
        });
        const firstIdea = ideas[0];
        if (firstIdea) {
          chosenTitle = firstIdea.title;
          chosenHook = firstIdea.hook;
          chosenSynopsis = firstIdea.synopsis;
          chosenMood = firstIdea.visualMood || chosenMood;
        }
      }
      updateStage(
        'idea',
        'done',
        `${chosenStyleModel.label} · ${formatDurationLabel(durationSec)}: "${chosenTitle}"`
      );

      const initialVideoFx: VideoFxSettings = normalizeVideoFx({
        ...activeProject.videoFx,
        colorFilter: autoFxAudio
          ? adaptedDraft?.recommendedColorFilter || chosenStyleModel.recommendedFilter
          : 'none',
        bgmPreset: autoFxAudio
          ? adaptedDraft?.recommendedBgmPreset || chosenStyleModel.recommendedBgm
          : 'none',
        transitionSfx: autoFxAudio
          ? adaptedDraft?.recommendedTransitionSfx || chosenStyleModel.recommendedSfx
          : 'none',
      });

      const nowLabel = `Hari ini, ${String(new Date().getHours()).padStart(2, '0')}:${String(
        new Date().getMinutes()
      ).padStart(2, '0')}`;
      let workingProject: Project = {
        id: `proj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: chosenTitle,
        description: chosenSynopsis,
        status: 'In Progress',
        platform,
        durationSec,
        visualStyle: chosenStyleModel.promptValue,
        aspectRatio,
        comboMode,
        audienceRating,
        contentTheme,
        subtitleLanguage,
        characterLock,
        videoFx: initialVideoFx,
        accentGradient: 'from-sky-600/30 via-blue-950/60 to-slate-950',
        updatedAt: nowLabel,
        createdAt: new Date().toISOString().slice(0, 10),
        script: {
          hook: chosenHook,
          body: chosenSynopsis,
          climax: '',
          cta: '',
          fullScript: `${chosenHook}\n\n${chosenSynopsis}`,
          pacingNote: chosenMood,
          tone: chosenTone,
        },
        storyboard: [],
        imagePrompts: [],
        videoPrompts: [],
        publishKit: {
          titleOptions: [chosenTitle],
          selectedTitle: chosenTitle,
          description: chosenSynopsis,
          hashtags: [],
          pinnedComment: '',
          thumbnailHeadline: '',
          bestUploadTip: '',
          checklist: {
            scriptApproved: false,
            storyboardLocked: false,
            imagePromptsReady: false,
            videoPromptsReady: false,
            voiceoverRecorded: false,
            captionsVerified: false,
          },
        },
      };
      onUpsertProject(workingProject, true);

      // STAGE 2: Script Writer
      updateStage(
        'script',
        'running',
        `Menulis master naskah (${formatDurationLabel(durationSec)})...`
      );
      const scriptRes = await generateScriptApi({
        title: chosenTitle,
        synopsis: chosenSynopsis,
        platform,
        durationSec,
        tone: chosenTone,
        language: settings.outputLanguage,
        comboMode,
        audienceRating,
        contentTheme,
        characterLock,
      });
      workingProject = {
        ...workingProject,
        script: { ...scriptRes, tone: chosenTone },
        publishKit: {
          ...workingProject.publishKit,
          checklist: { ...workingProject.publishKit.checklist, scriptApproved: true },
        },
      };
      onUpsertProject(workingProject);
      updateStage('script', 'done', 'Naskah voiceover lengkap selesai ditulis');

      // STAGE 3: Voiceover AI
      updateStage('voice', 'running', `Merender suara narator ${voiceName}...`);
      try {
        const cleanVoText = workingProject.script.fullScript
          .replace(/\[[^\]]*\]/g, '')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 2600);
        const voRes = await generateVoiceoverApi({
          text: cleanVoText,
          voiceName,
          style: chosenTone,
          provider: voiceProvider,
        });
        workingProject = {
          ...workingProject,
          voiceover: {
            audioDataUrl: voRes.audioDataUrl,
            voiceName: voRes.voiceName,
            provider: voRes.provider,
            style: chosenTone,
            createdAt: new Date().toISOString(),
          },
          publishKit: {
            ...workingProject.publishKit,
            checklist: { ...workingProject.publishKit.checklist, voiceoverRecorded: true },
          },
        };
        onUpsertProject(workingProject);
        updateStage(
          'voice',
          'done',
          `Audio narasi siap (${voRes.provider === 'elevenlabs' ? 'ElevenLabs' : 'Gemini TTS'} · ${voRes.voiceName})`
        );
      } catch (voErr) {
        updateStage(
          'voice',
          'skipped',
          voErr instanceof Error
            ? `Dilewati sementara: ${voErr.message.slice(0, 90)}`
            : 'Audio narasi dilewati (bisa dirender ulang di Voice Studio)'
        );
      }

      // STAGE 4: Storyboard Studio
      updateStage('storyboard', 'running', `Memecah naskah menjadi ${sceneCount} adegan HUD...`);
      const rawScenes = await generateStoryboardApi({
        title: workingProject.title,
        script: workingProject.script.fullScript,
        durationSec,
        visualStyle: workingProject.visualStyle,
        sceneCount,
        language: settings.outputLanguage,
        audienceRating,
        characterLock,
      });
      const scenes: StoryboardScene[] = rawScenes.map((s, idx) => ({
        ...s,
        id: `sc-${Date.now()}-${idx}`,
        sceneNumber: idx + 1,
      }));
      workingProject = {
        ...workingProject,
        storyboard: scenes,
        publishKit: {
          ...workingProject.publishKit,
          checklist: { ...workingProject.publishKit.checklist, storyboardLocked: true },
        },
      };
      onUpsertProject(workingProject);
      updateStage('storyboard', 'done', `${scenes.length} adegan HUD storyboard tersusun`);

      // STAGE 5: Image Prompts + Cloudflare Workers AI
      updateStage('image', 'running', `Menyusun Image Prompt (${chosenStyleModel.label})...`);
      const prompts = await generateImagePromptsApi({
        title: workingProject.title,
        visualStyle: workingProject.visualStyle,
        aspectRatio,
        lightingPreset: settings.googleImageLighting,
        targetEngine: settings.googleImageEngine,
        audienceRating,
        characterLock,
        scenes: scenes.map((s) => ({
          sceneNumber: s.sceneNumber,
          title: s.title,
          shotType: s.shotType,
          visualAction: s.visualAction,
        })),
      });

      const renderedPrompts: ImagePromptItem[] = [...prompts];
      let renderedSuccess = 0;

      if (autoRenderImages) {
        for (let i = 0; i < renderedPrompts.length; i++) {
          const item = renderedPrompts[i];
          updateStage(
            'image',
            'running',
            `Merender visual Scene ${i + 1}/${renderedPrompts.length} (${chosenStyleModel.shortTag})...`
          );
          try {
            const fullPrompt = [chosenStyleModel.promptValue, charLockDirective, item.prompt]
              .filter(Boolean)
              .join(' ');
            const imgRes = await generateCloudflareImageApi({
              prompt: fullPrompt,
              negativePrompt: item.negativePrompt || chosenStyleModel.negativeHint,
              model: settings.cloudflareImageModel,
              aspectRatio,
            });
            renderedPrompts[i] = { ...item, generatedImageUrl: imgRes.imageDataUrl };
            renderedSuccess += 1;
            if (renderedSuccess === 1) {
              workingProject = { ...workingProject, thumbnailUrl: imgRes.imageDataUrl };
            }
            workingProject = { ...workingProject, imagePrompts: [...renderedPrompts] };
            onUpsertProject(workingProject);
          } catch {
            break;
          }
        }
      }

      workingProject = {
        ...workingProject,
        imagePrompts: renderedPrompts,
        publishKit: {
          ...workingProject.publishKit,
          checklist: { ...workingProject.publishKit.checklist, imagePromptsReady: true },
        },
      };
      onUpsertProject(workingProject);
      updateStage(
        'image',
        'done',
        renderedSuccess > 0
          ? `${renderedPrompts.length} prompt & ${renderedSuccess} gambar (${chosenStyleModel.label}) selesai`
          : `${renderedPrompts.length} Image Prompt (${chosenStyleModel.label}) siap`
      );

      // STAGE 6: Video Motion Prompts
      updateStage('video', 'running', 'Menyusun arahan kamera & transisi Video Prompt...');
      const videoPrompts = await generateVideoPromptsApi({
        title: workingProject.title,
        targetEngine: settings.googleVideoEngine,
        motionLevel: settings.googleVideoMotion,
        clipDuration: settings.googleVideoClipDuration,
        audienceRating,
        characterLock,
        scenes: scenes.map((s) => ({
          sceneNumber: s.sceneNumber,
          title: s.title,
          durationSec: s.durationSec,
          cameraMovement: s.cameraMovement,
          visualAction: `${s.visualAction} [Style: ${chosenStyleModel.label}]`,
          imagePrompt: renderedPrompts.find((p) => p.sceneNumber === s.sceneNumber)?.prompt,
        })),
      });
      workingProject = {
        ...workingProject,
        videoPrompts: videoPrompts.map((v) => ({ ...v, targetEngine: settings.googleVideoEngine })),
        publishKit: {
          ...workingProject.publishKit,
          checklist: { ...workingProject.publishKit.checklist, videoPromptsReady: true },
        },
      };
      onUpsertProject(workingProject);
      updateStage('video', 'done', `${videoPrompts.length} klip motion prompt siap`);

      // STAGE 7: Auto-Translate Subtitles (if needed) + Publishing SEO Kit + Video Render
      updateStage('publish', 'running', 'Menyiapkan subtitle bahasa pilihan & paket SEO...');
      if (subtitleLanguage !== settings.outputLanguage && scenes.length > 0) {
        try {
          const transRes = await translateSubtitlesApi({
            targetLanguage: subtitleLanguage,
            lines: scenes.map((s) => ({
              sceneNumber: s.sceneNumber,
              text: s.narration || s.visualAction || s.title,
            })),
          });
          const langMap: Record<number, string> = {};
          for (const t of transRes.translations) {
            langMap[t.sceneNumber] = t.translatedText;
          }
          workingProject = {
            ...workingProject,
            translatedSubtitles: {
              ...(workingProject.translatedSubtitles ?? {}),
              [subtitleLanguage]: langMap,
            },
          };
          onUpsertProject(workingProject);
        } catch {
          // Proceed gracefully if translation fails
        }
      }

      const pubRes = await generatePublishKitApi({
        title: workingProject.title,
        synopsis: workingProject.description,
        platform,
        script: workingProject.script.fullScript,
        language: settings.outputLanguage,
      });
      workingProject = {
        ...workingProject,
        publishKit: {
          ...workingProject.publishKit,
          ...pubRes,
          selectedTitle: pubRes.titleOptions?.[0] || workingProject.title,
          checklist: { ...workingProject.publishKit.checklist, captionsVerified: true },
        },
      };
      onUpsertProject(workingProject);
      setCompletedProject(workingProject);
      onRecordAiGeneration(
        `Auto-Pilot Studio (${chosenStyleModel.label} · ${formatDurationLabel(durationSec)}) menyelesaikan "${workingProject.title}"`
      );
      updateStage(
        'publish',
        'done',
        autoRenderVideo
          ? `Subtitle (${subtitleLanguage.toUpperCase()}) & SEO siap — merender video final (.webm)...`
          : 'Seluruh paket produksi & preview video siap'
      );

      if (autoRenderVideo) {
        setAutoExportKey((k) => k + 1);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Terjadi gangguan di tengah alur otomatis. Anda tetap bisa melanjutkan dari tahap terakhir.'
      );
    } finally {
      setRunning(false);
    }
  };

  const completedStagesCount = stages.filter((s) => s.status === 'done').length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="text-xs font-medium text-sky-400">
            End-to-End Automation · 1-Klik Serba Otomatis
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold text-white">
            Auto-Pilot Studio (Ide Hingga Hasil Akhir)
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Atur tema konten, kategori Anak-Anak/Dewasa, durasi 1 menit–1 jam, kunci karakter,
            bahasa subtitle, dan model visual (2D/3D/Anime/Clay/Cinema/Realistis) sebelum render
            otomatis.
          </p>
        </div>

        <span className="font-mono text-xs text-sky-300 tabular-nums shrink-0">
          {completedStagesCount}/7 tahap selesai
        </span>
      </div>

      {/* Main Command Center Form */}
      <form
        onSubmit={handleRunAutoPilot}
        className="rounded-2xl border border-sky-400/22 bg-[#0B1427] p-5 sm:p-6 space-y-5"
      >
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-end">
          <div className="lg:col-span-9">
            <label className="block text-xs font-semibold text-slate-300 mb-2">
              1. Masukkan Ide Awal, Cerita, atau Produk Konten Anda
            </label>
            <input
              type="text"
              value={topic}
              onChange={(e) => {
                setTopic(e.target.value);
                setAdaptedDraft(null);
              }}
              disabled={running}
              placeholder="Contoh: Petualangan Bima di Pulau Ajaib — dongeng edukasi anak 5 menit..."
              className="w-full rounded-xl border border-sky-400/25 bg-[#071022] px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none disabled:opacity-60"
            />
          </div>

          <div className="lg:col-span-3">
            <button
              type="button"
              disabled={running || adapting}
              onClick={handleQuickAdaptConcept}
              title="Biarkan AI menyesuaikan judul, hook, gaya visual & efek otomatis sebelum generate"
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3.5 py-3 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              {adapting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Wand2 className="h-4 w-4" />
              )}
              <span>Editor Konsep Otomatis AI</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-400">
          <span className="text-slate-500">Contoh cepat:</span>
          {QUICK_PROMPTS.map((item) => (
            <button
              key={item}
              type="button"
              disabled={running}
              onClick={() => {
                setTopic(item);
                setAdaptedDraft(null);
              }}
              className="text-sky-400/90 hover:text-sky-300 hover:underline cursor-pointer text-left"
            >
              {item}
            </button>
          ))}
        </div>

        {/* Inline Editable AI-Adapted Concept Draft */}
        {adaptedDraft && (
          <div className="rounded-xl border border-emerald-400/30 bg-emerald-950/15 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-emerald-300">
                Penyesuaian Konsep Otomatis AI Aktif ({adaptedDraft.detectedCategory})
              </span>
              <span className="font-mono text-[11px] text-sky-300">
                FX: {adaptedDraft.recommendedColorFilter} · {adaptedDraft.recommendedBgmPreset} ·{' '}
                {adaptedDraft.recommendedTransitionSfx}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <input
                type="text"
                value={adaptedDraft.refinedTitle}
                onChange={(e) =>
                  setAdaptedDraft({ ...adaptedDraft, refinedTitle: e.target.value })
                }
                aria-label="Judul disesuaikan AI"
                className="rounded-lg border border-sky-400/20 bg-[#071022] px-3 py-2 text-xs font-semibold text-white focus:border-sky-400 focus:outline-none"
              />
              <input
                type="text"
                value={adaptedDraft.hook}
                onChange={(e) => setAdaptedDraft({ ...adaptedDraft, hook: e.target.value })}
                aria-label="Hook 3 detik disesuaikan AI"
                className="rounded-lg border border-sky-400/20 bg-[#071022] px-3 py-2 text-xs text-slate-200 focus:border-sky-400 focus:outline-none"
              />
            </div>
            <p className="text-[11px] text-slate-300">{adaptedDraft.aiNotes}</p>
          </div>
        )}

        {/* 2. Pre-Production Panel (Themes, Kids/Adult, 1min-1hour Duration, Subtitle Lang, Character Lock) */}
        <PreProductionConfigPanel
          contentTheme={contentTheme}
          onSelectThemePreset={handleSelectThemePreset}
          audienceRating={audienceRating}
          onChangeAudience={setAudienceRating}
          durationSec={durationSec}
          onChangeDurationSec={setDurationSec}
          subtitleLanguage={subtitleLanguage}
          onChangeSubtitleLanguage={setSubtitleLanguage}
          characterLock={characterLock}
          onChangeCharacterLock={setCharacterLock}
          disabled={running}
        />

        {/* 3. Visual Style Selector */}
        <VisualStyleSelector
          value={visualStyle}
          compact
          disabled={running}
          label="3. Pilih Model Gaya Gambar & Video Sebelum Generate (2D, 3D, Anime, Clay, Cinema, Realistis, dll.)"
          onChange={(model) => setVisualStyle(model.promptValue)}
        />

        {/* 4. Mode + Platform + Scene Count + Voice */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-5">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Mode AI Combo
            </label>
            <select
              value={comboMode}
              disabled={running}
              onChange={(e) => setComboMode(e.target.value as AiComboMode)}
              className="w-full rounded-xl border border-sky-400/20 bg-[#071022] px-3 py-2.5 text-xs text-white focus:border-sky-400 focus:outline-none"
            >
              {AI_COMBO_MODES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.shortTitle}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">Platform</label>
            <select
              value={platform}
              disabled={running}
              onChange={(e) => setPlatform(e.target.value as PlatformTarget)}
              className="w-full rounded-xl border border-sky-400/20 bg-[#071022] px-3 py-2.5 text-xs text-white focus:border-sky-400 focus:outline-none"
            >
              <option value="YouTube Shorts">YouTube Shorts</option>
              <option value="TikTok">TikTok</option>
              <option value="Instagram Reels">Instagram Reels</option>
              <option value="YouTube 16:9">YouTube 16:9 (Long-Form)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Jumlah Adegan / Babak
            </label>
            <select
              value={sceneCount}
              disabled={running}
              onChange={(e) => setSceneCount(Number(e.target.value))}
              className="w-full rounded-xl border border-sky-400/20 bg-[#071022] px-3 py-2.5 font-mono text-xs text-white focus:border-sky-400 focus:outline-none"
            >
              <option value={3}>3 Adegan</option>
              <option value={4}>4 Adegan</option>
              <option value={5}>5 Adegan</option>
              <option value={6}>6 Adegan</option>
              <option value={8}>8 Adegan (Long)</option>
              <option value={10}>10 Babak (Long)</option>
              <option value={12}>12 Babak (1 Jam)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Engine Suara AI
            </label>
            <select
              value={voiceProvider}
              disabled={running}
              onChange={(e) => setVoiceProvider(e.target.value as VoiceProvider)}
              className="w-full rounded-xl border border-sky-400/20 bg-[#071022] px-3 py-2.5 text-xs text-white focus:border-sky-400 focus:outline-none"
            >
              <option value="google-tts">Google Gemini TTS</option>
              <option value="elevenlabs">ElevenLabs (Opsional)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Suara Narator
            </label>
            <select
              value={voiceName}
              disabled={running}
              onChange={(e) => setVoiceName(e.target.value as VoiceName)}
              className="w-full rounded-xl border border-sky-400/20 bg-[#071022] px-3 py-2.5 text-xs text-white focus:border-sky-400 focus:outline-none"
            >
              <option value="Kore">Kore (Jernih)</option>
              <option value="Puck">Puck (Energik)</option>
              <option value="Charon">Charon (Dramatis)</option>
              <option value="Fenrir">Fenrir (Epik)</option>
              <option value="Zephyr">Zephyr (Presenter)</option>
            </select>
          </div>
        </div>

        {/* Automation Toggles + Launch CTA */}
        <div className="flex flex-col gap-4 border-t border-sky-400/12 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={autoRenderImages}
                disabled={running}
                onChange={(e) => setAutoRenderImages(e.target.checked)}
                className="h-4 w-4 rounded accent-sky-400"
              />
              <span>Auto-Render Gambar (Cloudflare AI)</span>
            </label>

            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={autoFxAudio}
                disabled={running}
                onChange={(e) => setAutoFxAudio(e.target.checked)}
                className="h-4 w-4 rounded accent-cyan-400"
              />
              <span>Auto Efek Visual + BGM & SFX</span>
            </label>

            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={autoRenderVideo}
                disabled={running}
                onChange={(e) => setAutoRenderVideo(e.target.checked)}
                className="h-4 w-4 rounded accent-emerald-400"
              />
              <span>Auto-Render Video Final (.webm)</span>
            </label>
          </div>

          <button
            type="submit"
            disabled={running}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-400 via-blue-500 to-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-[0_8px_28px_rgba(14,165,233,0.4)] hover:brightness-110 disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
          >
            {running ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Menjalankan Produksi Otomatis...</span>
              </>
            ) : (
              <>
                <Zap className="h-4 w-4" />
                <span>Jalankan Produksi Serba Otomatis</span>
              </>
            )}
          </button>
        </div>

        {error && (
          <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-950/35 px-4 py-3 text-sm text-rose-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
        )}
      </form>

      {/* Live HUD Pipeline Monitor */}
      <section className="rounded-2xl border border-sky-400/18 bg-[#091224] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sky-400/10 pb-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-sky-400" />
            <h2 className="font-display text-sm font-bold text-white">
              HUD Pipeline Monitor (Real-Time)
            </h2>
          </div>
          <span className="font-mono text-xs text-slate-400 tabular-nums">
            {running
              ? 'PROSES OTOMATIS BERJALAN'
              : completedProject
                ? 'PRODUKSI SELESAI'
                : 'SIAP DIJALANKAN'}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
          {stages.map((stage) => {
            const StageIcon =
              stage.id === 'idea'
                ? Lightbulb
                : stage.id === 'script'
                  ? FileText
                  : stage.id === 'voice'
                    ? Mic
                    : stage.id === 'storyboard'
                      ? LayoutGrid
                      : stage.id === 'image'
                        ? ImageIcon
                        : stage.id === 'video'
                          ? Clapperboard
                          : Rocket;

            return (
              <div
                key={stage.id}
                className={`rounded-xl border p-3.5 transition ${
                  stage.status === 'running'
                    ? 'border-sky-400/70 bg-sky-500/12'
                    : stage.status === 'done'
                      ? 'border-emerald-400/35 bg-emerald-950/15'
                      : stage.status === 'skipped'
                        ? 'border-amber-400/30 bg-amber-950/15'
                        : 'border-sky-400/10 bg-[#0B1427]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <StageIcon
                      className={`h-4 w-4 shrink-0 ${
                        stage.status === 'done'
                          ? 'text-emerald-400'
                          : stage.status === 'running'
                            ? 'text-sky-300'
                            : stage.status === 'skipped'
                              ? 'text-amber-300'
                              : 'text-slate-500'
                      }`}
                    />
                    <span className="text-xs font-bold text-white truncate">{stage.label}</span>
                  </div>
                  {stage.status === 'running' && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-400 shrink-0" />
                  )}
                  {stage.status === 'done' && (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                  )}
                  {stage.status === 'pending' && (
                    <Clock className="h-3.5 w-3.5 text-slate-600 shrink-0" />
                  )}
                </div>
                <p className="mt-2 text-[11px] leading-relaxed text-slate-300 line-clamp-2">
                  {stage.detail}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Final Output Preview, Per-Scene Gallery & Direct Studio Shortcuts */}
      {completedProject && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-400/30 bg-emerald-950/15 px-5 py-4">
            <div>
              <div className="text-xs font-semibold text-emerald-300">
                Produksi Otomatis Selesai — Siap Preview, Ganti Bahasa Subtitle & Unduh
              </div>
              <div className="mt-0.5 font-display text-base font-bold text-white">
                {completedProject.title}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigate('storyboard')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/30 bg-[#0B1427] px-3 py-2 text-xs font-semibold text-sky-200 hover:bg-sky-500/15 cursor-pointer"
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                <span>HUD Storyboard</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('voice-studio')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/30 bg-[#0B1427] px-3 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/15 cursor-pointer"
              >
                <Mic className="h-3.5 w-3.5" />
                <span>Voice Studio</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('image-prompt')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/30 bg-[#0B1427] px-3 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/15 cursor-pointer"
              >
                <Cloud className="h-3.5 w-3.5" />
                <span>Image Studio</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('publish')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-400 cursor-pointer"
              >
                <span>Kirim Telegram / Publish</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {activeProject.storyboard.length > 0 && (
            <section className="rounded-2xl border border-sky-400/18 bg-[#0B1427] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-bold text-white">
                  Preview Gambar & Video Per Adegan ({activeProject.storyboard.length} Scene)
                </h2>
                <span className="font-mono text-xs text-sky-300">
                  Model: {findVisualStyleModel(activeProject.visualStyle).label}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {activeProject.storyboard.map((sc) => {
                  const matchedImg = activeProject.imagePrompts.find(
                    (p) => p.sceneNumber === sc.sceneNumber
                  );
                  const activeSubLang = activeProject.subtitleLanguage ?? 'id';
                  const subLine =
                    activeProject.translatedSubtitles?.[activeSubLang]?.[sc.sceneNumber] ||
                    sc.narration;
                  return (
                    <div
                      key={sc.id}
                      className="rounded-xl border border-sky-400/14 bg-[#071022] p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono font-bold text-sky-400">
                          Scene {String(sc.sceneNumber).padStart(2, '0')}
                        </span>
                        <span className="font-mono text-slate-400">{sc.durationSec}s</span>
                      </div>
                      <div className="text-xs font-semibold text-white truncate">{sc.title}</div>
                      <SceneMediaPreview
                        sceneNumber={sc.sceneNumber}
                        title={sc.title}
                        imageSrc={matchedImg?.generatedImageUrl || activeProject.thumbnailUrl}
                        cameraMovement={sc.cameraMovement}
                        narration={subLine}
                        durationSec={sc.durationSec}
                        aspectRatio={activeProject.aspectRatio}
                        videoFx={activeProject.videoFx}
                        defaultMode="motion"
                      />
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          <VideoPreviewStudio
            project={activeProject}
            autoExportKey={autoExportKey}
            onUpdateVideoFx={onUpdateVideoFx}
            onUpdateSubtitleConfig={onUpdateSubtitleConfig}
          />
        </div>
      )}
    </div>
  );
}
