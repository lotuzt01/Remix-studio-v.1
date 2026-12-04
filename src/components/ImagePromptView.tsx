import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  Cloud,
  Copy,
  Download,
  Image as ImageIcon,
  Loader2,
  Sparkles,
  Star,
  Upload,
} from 'lucide-react';
import { buildCharacterLockDirective } from '../data/productionConfig';
import { findVisualStyleModel } from '../data/visualStyles';
import { generateCloudflareImageApi, generateImagePromptsApi } from '../services/studioApi';
import type {
  CharacterLockConfig,
  CloudflareImageModel,
  GoogleImageEngine,
  ImagePromptItem,
  Project,
  StudioSettings,
} from '../types/studio';
import { CharacterLockPanel } from './CharacterLockPanel';
import { SceneMediaPreview } from './SceneMediaPreview';
import { VisualStyleSelector } from './VisualStyleSelector';

interface ImagePromptViewProps {
  project: Project;
  settings: StudioSettings;
  onUpdateImagePrompts: (prompts: ImagePromptItem[]) => void;
  onUpdateVisualStyle?: (style: string) => void;
  onUpdateCharacterLock?: (lock: CharacterLockConfig) => void;
  onSetProjectThumbnail: (dataUrl: string) => void;
  onRecordAiGeneration: (activityMessage: string) => void;
  onNextStep: () => void;
}

const GOOGLE_IMAGE_ENGINES: GoogleImageEngine[] = [
  'Google Imagen 3',
  'Google Gemini Image',
  'Google Whisk / ImageFX',
];

const LIGHTING_PRESETS = [
  'Dramatic Cinematic Rim Lighting',
  'Golden Hour Warm Volumetric',
  'Moody Midnight Neon & Mist',
  'Bright Pixar Studio Soft Light',
];

export function ImagePromptView({
  project,
  settings,
  onUpdateImagePrompts,
  onUpdateVisualStyle,
  onUpdateCharacterLock,
  onSetProjectThumbnail,
  onRecordAiGeneration,
  onNextStep,
}: ImagePromptViewProps) {
  const [targetEngine, setTargetEngine] = useState<GoogleImageEngine>(settings.googleImageEngine);
  const [cfModel, setCfModel] = useState<CloudflareImageModel>(settings.cloudflareImageModel);
  const [visualStyle, setVisualStyle] = useState(project.visualStyle);
  const [aspectRatio, setAspectRatio] = useState<'9:16' | '16:9' | '1:1' | '4:3'>(
    settings.googleImageAspectRatio || project.aspectRatio
  );
  const [lightingPreset, setLightingPreset] = useState(
    settings.googleImageLighting || LIGHTING_PRESETS[0]
  );
  const [loading, setLoading] = useState(false);
  const [renderingScene, setRenderingScene] = useState<number | null>(null);
  const [batchStatus, setBatchStatus] = useState<string>('');
  const [error, setError] = useState('');
  const [copiedScene, setCopiedScene] = useState<number | 'all' | null>(null);
  const [coverSavedScene, setCoverSavedScene] = useState<number | null>(null);

  useEffect(() => {
    setVisualStyle(project.visualStyle);
  }, [project.id, project.visualStyle]);

  useEffect(() => {
    setTargetEngine(settings.googleImageEngine);
    setCfModel(settings.cloudflareImageModel);
    setAspectRatio(settings.googleImageAspectRatio);
    setLightingPreset(settings.googleImageLighting);
  }, [
    settings.googleImageEngine,
    settings.cloudflareImageModel,
    settings.googleImageAspectRatio,
    settings.googleImageLighting,
  ]);

  const activeStyleModel = findVisualStyleModel(visualStyle);

  const handleRenderCloudflare = async (item: ImagePromptItem) => {
    if (!item.prompt.trim()) return;
    setRenderingScene(item.sceneNumber);
    setError('');
    try {
      const charDirective = buildCharacterLockDirective(project.characterLock);
      const baseStyled = item.prompt.toLowerCase().includes(activeStyleModel.shortTag.toLowerCase())
        ? item.prompt
        : `${activeStyleModel.promptValue}. ${item.prompt}`;
      const styledPrompt = charDirective ? `${charDirective} ${baseStyled}` : baseStyled;
      const result = await generateCloudflareImageApi({
        prompt: styledPrompt,
        negativePrompt: item.negativePrompt || activeStyleModel.negativeHint,
        model: cfModel,
        aspectRatio,
      });
      onUpdateImagePrompts(
        project.imagePrompts.map((p) =>
          p.sceneNumber === item.sceneNumber
            ? { ...p, generatedImageUrl: result.imageDataUrl }
            : p
        )
      );
      onRecordAiGeneration(
        `Gambar Scene ${String(item.sceneNumber).padStart(2, '0')} (${activeStyleModel.label}) dirender via Cloudflare AI`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal merender gambar via Cloudflare Workers AI.'
      );
    } finally {
      setRenderingScene(null);
    }
  };

  const handleRenderAllCloudflare = async () => {
    if (project.imagePrompts.length === 0) return;
    setError('');
    const working = [...project.imagePrompts];
    let renderedCount = 0;

    for (let i = 0; i < working.length; i++) {
      const item = working[i];
      if (!item.prompt.trim() || item.generatedImageUrl) continue;
      setRenderingScene(item.sceneNumber);
      setBatchStatus(`Merender otomatis ${i + 1}/${working.length}...`);
      try {
        const charDirective = buildCharacterLockDirective(project.characterLock);
        const baseStyled = item.prompt.toLowerCase().includes(activeStyleModel.shortTag.toLowerCase())
          ? item.prompt
          : `${activeStyleModel.promptValue}. ${item.prompt}`;
        const styledPrompt = charDirective ? `${charDirective} ${baseStyled}` : baseStyled;
        const result = await generateCloudflareImageApi({
          prompt: styledPrompt,
          negativePrompt: item.negativePrompt || activeStyleModel.negativeHint,
          model: cfModel,
          aspectRatio,
        });
        working[i] = { ...item, generatedImageUrl: result.imageDataUrl };
        renderedCount += 1;
        onUpdateImagePrompts([...working]);
        if (renderedCount === 1 && !project.thumbnailUrl) {
          onSetProjectThumbnail(result.imageDataUrl);
        }
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Batch render terhenti saat menghubungi Cloudflare Workers AI.'
        );
        break;
      }
    }

    setRenderingScene(null);
    setBatchStatus('');
    if (renderedCount > 0) {
      onRecordAiGeneration(
        `Batch render ${renderedCount} gambar visual (${activeStyleModel.label}) selesai`
      );
    }
  };

  const handleDownloadImage = (sceneNumber: number, dataUrl: string) => {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${project.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-scene-${sceneNumber}.png`;
    a.click();
  };

  const handleSetCover = (sceneNumber: number, dataUrl: string) => {
    onSetProjectThumbnail(dataUrl);
    setCoverSavedScene(sceneNumber);
    setTimeout(() => setCoverSavedScene(null), 1800);
  };

  const handleUploadSceneImage = (sceneNumber: number, file?: File) => {
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl.startsWith('data:image/')) return;
      onUpdateImagePrompts(
        project.imagePrompts.map((p) =>
          p.sceneNumber === sceneNumber ? { ...p, generatedImageUrl: dataUrl } : p
        )
      );
    };
    reader.readAsDataURL(file);
  };

  const handleGenerate = async () => {
    const scenesInput =
      project.storyboard.length > 0
        ? project.storyboard.map((s) => ({
            sceneNumber: s.sceneNumber,
            title: s.title,
            shotType: s.shotType,
            visualAction: s.visualAction,
          }))
        : [
            {
              sceneNumber: 1,
              title: project.title,
              shotType: 'Hero Medium Close-Up',
              visualAction: project.description,
            },
          ];

    setLoading(true);
    setError('');
    try {
      const prompts = await generateImagePromptsApi({
        title: project.title,
        visualStyle,
        aspectRatio,
        lightingPreset,
        targetEngine,
        scenes: scenesInput,
        audienceRating: project.audienceRating,
        characterLock: project.characterLock,
      });
      // Preserve previously rendered images if scene numbers match
      const merged = prompts.map((p) => {
        const existing = project.imagePrompts.find((old) => old.sceneNumber === p.sceneNumber);
        return existing?.generatedImageUrl ? { ...p, generatedImageUrl: existing.generatedImageUrl } : p;
      });
      onUpdateImagePrompts(merged);
      onRecordAiGeneration(
        `Image Prompt ${activeStyleModel.label} (${prompts.length} adegan) dibuat untuk "${project.title}"`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat Image Prompt.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async (key: number | 'all', text: string) => {
    await navigator.clipboard.writeText(text).catch(() => {});
    setCopiedScene(key);
    setTimeout(() => setCopiedScene(null), 1600);
  };

  const handleEditPrompt = (
    sceneNumber: number,
    field: 'prompt' | 'negativePrompt',
    value: string
  ) => {
    onUpdateImagePrompts(
      project.imagePrompts.map((p) =>
        p.sceneNumber === sceneNumber ? { ...p, [field]: value } : p
      )
    );
  };

  const copyAllText = project.imagePrompts
    .map(
      (p) =>
        `=== Scene ${p.sceneNumber} (${activeStyleModel.label} · ${targetEngine}) ===\nPrompt: ${p.prompt}\nNegative: ${p.negativePrompt}\nLens: ${p.cameraLens}`
    )
    .join('\n\n');

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="text-xs font-medium text-sky-400">
            Tahap 04 · Generator Image Studio · {project.title}
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold text-white">
            Generator Image Studio & Preview Adegan
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Pilih model gaya visual (2D, 3D, Anime, Clay, Cinema, Realistis, dll.) sebelum generate,
            lalu render gambar AI dan pratinjau animasi tiap adegan secara langsung.
          </p>
        </div>

        <button
          type="button"
          onClick={onNextStep}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-400 hover:text-sky-300 cursor-pointer whitespace-nowrap"
        >
          <span>Lanjut ke Video Studio</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Style Model Picker & Engine Config Bar */}
      <div className="rounded-2xl border border-sky-400/16 bg-[#0B1427] p-5 space-y-5">
        <VisualStyleSelector
          value={visualStyle}
          compact
          label="Pilih Model Gaya Gambar Sebelum Generate (2D, 3D, Anime, Clay, Cinema, Realistis, dll.)"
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

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-5 items-end border-t border-sky-400/12 pt-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Generator Google AI
            </label>
            <select
              value={targetEngine}
              onChange={(e) => setTargetEngine(e.target.value as GoogleImageEngine)}
              className="w-full rounded-xl border border-sky-400/20 bg-[#071022] px-3.5 py-2.5 text-xs text-white focus:border-sky-400 focus:outline-none"
            >
              {GOOGLE_IMAGE_ENGINES.map((engine) => (
                <option key={engine} value={engine}>
                  {engine}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Prompt Gaya Kustom
            </label>
            <input
              type="text"
              value={visualStyle}
              onChange={(e) => {
                setVisualStyle(e.target.value);
                onUpdateVisualStyle?.(e.target.value);
              }}
              className="w-full rounded-xl border border-sky-400/20 bg-[#071022] px-3.5 py-2.5 text-xs text-white focus:border-sky-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Pencahayaan
            </label>
            <select
              value={lightingPreset}
              onChange={(e) => setLightingPreset(e.target.value)}
              className="w-full rounded-xl border border-sky-400/20 bg-[#071022] px-3.5 py-2.5 text-xs text-white focus:border-sky-400 focus:outline-none"
            >
              {LIGHTING_PRESETS.map((preset) => (
                <option key={preset} value={preset}>
                  {preset}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Rasio Aspek
            </label>
            <div className="grid grid-cols-4 gap-1 rounded-xl border border-sky-400/20 bg-[#071022] p-1">
              {(['9:16', '16:9', '1:1', '4:3'] as const).map((ratio) => (
                <button
                  key={ratio}
                  type="button"
                  onClick={() => setAspectRatio(ratio)}
                  className={`rounded-lg py-1.5 font-mono text-[11px] font-semibold transition cursor-pointer ${
                    aspectRatio === ratio
                      ? 'bg-sky-500 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {ratio}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={handleGenerate}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-400 to-blue-600 px-4 py-2.5 text-xs font-semibold text-white shadow-[0_6px_22px_rgba(14,165,233,0.34)] transition hover:brightness-110 disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Menyusun Prompt...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                <span>Generate Semua Adegan</span>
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
      </div>

      {/* Generated Image Prompts & Per-Scene Interactive Image/Video Preview */}
      {project.imagePrompts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-sky-400/18 bg-[#091224] px-6 py-14 text-center">
          <ImageIcon className="mx-auto h-9 w-9 text-sky-400/70" />
          <h3 className="mt-3 font-display text-base font-semibold text-white">
            Belum Ada Image Prompt
          </h3>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-400">
            Pilih model gaya visual (2D/3D/Anime/Clay/Cinema/Realistis) di atas lalu klik
            &ldquo;Generate Semua Adegan&rdquo;.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs font-mono text-slate-400 tabular-nums">
                {project.imagePrompts.length} Adegan · Model {activeStyleModel.label}
              </span>
              <select
                aria-label="Model Cloudflare Workers AI"
                value={cfModel}
                onChange={(e) => setCfModel(e.target.value as CloudflareImageModel)}
                className="rounded-xl border border-sky-400/20 bg-[#0B1427] px-3 py-1.5 text-xs text-slate-200 focus:border-sky-400 focus:outline-none"
              >
                <option value="@cf/black-forest-labs/flux-1-schnell">
                  Cloudflare: FLUX.1 Schnell
                </option>
                <option value="@cf/stabilityai/stable-diffusion-xl-base-1.0">
                  Cloudflare: SDXL Base 1.0
                </option>
                <option value="@cf/bytedance/stable-diffusion-xl-lightning">
                  Cloudflare: SDXL Lightning
                </option>
                <option value="@cf/lykon/dreamshaper-8-lcm">
                  Cloudflare: DreamShaper 8 LCM
                </option>
              </select>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleRenderAllCloudflare}
                disabled={renderingScene !== null}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 px-3.5 py-2 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                {batchStatus ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>{batchStatus}</span>
                  </>
                ) : (
                  <>
                    <Cloud className="h-3.5 w-3.5" />
                    <span>Render Semua Adegan Otomatis</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => handleCopy('all', copyAllText)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/25 bg-[#0B1427] px-3.5 py-2 text-xs font-semibold text-sky-200 hover:bg-sky-500/15 cursor-pointer"
              >
                {copiedScene === 'all' ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Semua Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Salin Semua Prompt</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {project.imagePrompts.map((item) => {
            const matchedScene = project.storyboard.find(
              (s) => s.sceneNumber === item.sceneNumber
            );
            const isRendering = renderingScene === item.sceneNumber;
            return (
              <div
                key={item.sceneNumber}
                className="rounded-2xl border border-sky-400/16 bg-[#0C162B] p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="rounded-lg bg-sky-500/18 px-2.5 py-1 font-mono text-xs font-bold text-sky-300 tabular-nums">
                      Scene {String(item.sceneNumber).padStart(2, '0')}
                    </span>
                    <h3 className="font-display text-sm font-bold text-white">
                      {matchedScene?.title || `Adegan ${item.sceneNumber}`}
                    </h3>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleRenderCloudflare(item)}
                      disabled={isRendering || renderingScene !== null}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-amber-500/90 to-orange-600/90 px-3 py-1.5 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-60 cursor-pointer whitespace-nowrap"
                    >
                      {isRendering ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>Merender...</span>
                        </>
                      ) : (
                        <>
                          <Cloud className="h-3.5 w-3.5" />
                          <span>
                            {item.generatedImageUrl ? 'Render Ulang AI' : 'Render Cloudflare AI'}
                          </span>
                        </>
                      )}
                    </button>

                    <label className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/25 bg-[#071022] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-sky-400/50 cursor-pointer whitespace-nowrap">
                      <Upload className="h-3.5 w-3.5 text-sky-400" />
                      <span>Unggah Gambar</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          handleUploadSceneImage(item.sceneNumber, e.target.files?.[0]);
                          e.target.value = '';
                        }}
                      />
                    </label>

                    <button
                      type="button"
                      onClick={() => handleCopy(item.sceneNumber, item.prompt)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/25 bg-sky-500/10 px-3 py-1.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/20 cursor-pointer"
                    >
                      {copiedScene === item.sceneNumber ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                          <span>Tersalin</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>Salin Prompt</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start">
                  <div className="lg:col-span-8 space-y-3">
                    <textarea
                      rows={4}
                      value={item.prompt}
                      onChange={(e) => handleEditPrompt(item.sceneNumber, 'prompt', e.target.value)}
                      className="w-full rounded-xl border border-sky-400/14 bg-[#071022] p-3.5 font-mono text-xs leading-relaxed text-slate-100 focus:border-sky-400 focus:outline-none resize-y"
                    />

                    <div className="grid grid-cols-1 gap-3 md:grid-cols-3 text-xs">
                      <div className="md:col-span-2">
                        <span className="text-slate-400 font-semibold">Negative Prompt: </span>
                        <input
                          type="text"
                          value={item.negativePrompt}
                          onChange={(e) =>
                            handleEditPrompt(item.sceneNumber, 'negativePrompt', e.target.value)
                          }
                          className="mt-1 w-full rounded-lg border border-sky-400/12 bg-[#071022] px-3 py-1.5 font-mono text-xs text-slate-300 focus:border-sky-400 focus:outline-none"
                        />
                      </div>
                      <div className="rounded-lg border border-sky-400/12 bg-[#071022] px-3 py-2 text-slate-300 space-y-1">
                        <div>
                          <span className="text-slate-400">Lens:</span> {item.cameraLens}
                        </div>
                        <div>
                          <span className="text-slate-400">Palette:</span> {item.colorPalette}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Per-Scene Interactive Image + Animated Video Clip Preview */}
                  <div className="lg:col-span-4 space-y-2.5">
                    <SceneMediaPreview
                      sceneNumber={item.sceneNumber}
                      title={matchedScene?.title || `Adegan ${item.sceneNumber}`}
                      imageSrc={item.generatedImageUrl || project.thumbnailUrl}
                      cameraMovement={matchedScene?.cameraMovement || 'Slow Push In'}
                      narration={matchedScene?.narration || ''}
                      durationSec={matchedScene?.durationSec || 5}
                      aspectRatio={aspectRatio}
                      videoFx={project.videoFx}
                      defaultMode={item.generatedImageUrl ? 'image' : 'motion'}
                    />

                    {item.generatedImageUrl && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            handleDownloadImage(item.sceneNumber, item.generatedImageUrl!)
                          }
                          className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-sky-400/25 bg-[#071022] px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-sky-400/50 cursor-pointer"
                        >
                          <Download className="h-3.5 w-3.5 text-sky-400" />
                          <span>Unduh PNG</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSetCover(item.sceneNumber, item.generatedImageUrl!)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-amber-400/30 bg-amber-500/12 px-2.5 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/20 cursor-pointer"
                        >
                          {coverSavedScene === item.sceneNumber ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-400" />
                              <span>Cover Dipasang</span>
                            </>
                          ) : (
                            <>
                              <Star className="h-3.5 w-3.5" />
                              <span>Jadikan Cover</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}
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
