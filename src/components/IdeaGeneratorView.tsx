import { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Lightbulb,
  Loader2,
  Plus,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { AI_COMBO_MODES } from '../data/aiCombos';
import {
  AUDIENCE_OPTIONS,
  CONTENT_THEME_PRESETS,
  formatDurationLabel,
  normalizeCharacterLock,
  type ContentThemePreset,
} from '../data/productionConfig';
import { findVisualStyleModel, normalizeVideoFx } from '../data/visualStyles';
import { adaptConceptApi, generateIdeasApi } from '../services/studioApi';
import type {
  AiComboMode,
  AudienceRating,
  CharacterLockConfig,
  ConceptAdaptationResult,
  IdeaConcept,
  PlatformTarget,
  Project,
  SubtitleLanguageCode,
  VideoFxSettings,
} from '../types/studio';
import { PreProductionConfigPanel } from './PreProductionConfigPanel';
import { VisualStyleSelector } from './VisualStyleSelector';

interface IdeaGeneratorViewProps {
  activeProject: Project;
  outputLanguage: 'id' | 'en';
  onChangeComboMode: (mode: AiComboMode) => void;
  onCreateProjectFromIdea: (
    idea: IdeaConcept,
    meta: {
      platform: PlatformTarget;
      durationSec: number;
      visualStyle: string;
      aspectRatio?: '9:16' | '16:9' | '1:1';
      comboMode?: AiComboMode;
      tone?: string;
      videoFx?: VideoFxSettings;
      audienceRating?: AudienceRating;
      contentTheme?: string;
      subtitleLanguage?: SubtitleLanguageCode;
      characterLock?: CharacterLockConfig;
    }
  ) => void;
  onApplyIdeaToActive: (
    idea: IdeaConcept,
    meta?: {
      comboMode?: AiComboMode;
      visualStyle?: string;
      durationSec?: number;
      aspectRatio?: '9:16' | '16:9' | '1:1';
      tone?: string;
      videoFx?: VideoFxSettings;
      audienceRating?: AudienceRating;
      contentTheme?: string;
      subtitleLanguage?: SubtitleLanguageCode;
      characterLock?: CharacterLockConfig;
    }
  ) => void;
  onRecordAiGeneration: (activityMessage: string) => void;
}

const TOPIC_SUGGESTIONS = [
  'Petualangan Raka & Kucing Ajaib di Hutan Pelangi (Dongeng Anak)',
  'Momen bersejarah Final Piala Dunia 1998',
  'Sejarah Jalur Rempah Nusantara dalam Dokumenter 15 Menit',
  'Misteri ilmuwan Nikola Tesla dan listrik nirkabel',
];

export function IdeaGeneratorView({
  activeProject,
  outputLanguage,
  onChangeComboMode,
  onCreateProjectFromIdea,
  onApplyIdeaToActive,
  onRecordAiGeneration,
}: IdeaGeneratorViewProps) {
  const [comboMode, setComboMode] = useState<AiComboMode>(
    activeProject.comboMode ?? 'viral-video'
  );
  const [topic, setTopic] = useState(activeProject.title);
  const [contentTheme, setContentTheme] = useState<string>(
    activeProject.contentTheme ?? CONTENT_THEME_PRESETS[1].label
  );
  const [audienceRating, setAudienceRating] = useState<AudienceRating>(
    activeProject.audienceRating ?? 'teen'
  );
  const [platform, setPlatform] = useState<PlatformTarget>(activeProject.platform);
  const [durationSec, setDurationSec] = useState<number>(Math.max(60, activeProject.durationSec));
  const [visualStyle, setVisualStyle] = useState<string>(activeProject.visualStyle);
  const [subtitleLanguage, setSubtitleLanguage] = useState<SubtitleLanguageCode>(
    activeProject.subtitleLanguage ?? (outputLanguage === 'en' ? 'en' : 'id')
  );
  const [characterLock, setCharacterLock] = useState<CharacterLockConfig>(() =>
    normalizeCharacterLock(activeProject.characterLock)
  );

  const [adaptedConcept, setAdaptedConcept] = useState<ConceptAdaptationResult | null>(null);
  const [adapting, setAdapting] = useState(false);

  const [ideas, setIdeas] = useState<IdeaConcept[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSelectCombo = (mode: AiComboMode) => {
    setComboMode(mode);
    onChangeComboMode(mode);
    const def = AI_COMBO_MODES.find((c) => c.id === mode);
    if (def) {
      setPlatform(def.defaultPlatform);
      setVisualStyle(def.defaultVisualStyle);
    }
  };

  const handleSelectThemePreset = (preset: ContentThemePreset) => {
    setContentTheme(preset.label);
    setAudienceRating(preset.defaultAudience);
    setPlatform(preset.defaultPlatform);
    setDurationSec(preset.defaultDurationSec);
    const styleModel = findVisualStyleModel(preset.defaultVisualStyleId);
    setVisualStyle(styleModel.promptValue);
  };

  const handleAutoAdaptConcept = async () => {
    if (!topic.trim()) {
      setError('Masukkan ide awal atau topik singkat untuk disesuaikan otomatis oleh AI.');
      return;
    }
    setAdapting(true);
    setError('');
    try {
      const styleModel = findVisualStyleModel(visualStyle);
      const result = await adaptConceptApi({
        rawIdea: topic.trim(),
        conceptType: contentTheme,
        preferredStyle: styleModel.label,
        platform,
        language: outputLanguage,
        comboMode,
        audienceRating,
        durationSec,
      });
      setAdaptedConcept(result);
      const matchedModel = findVisualStyleModel(
        result.recommendedVisualStyleId || result.recommendedVisualStyleLabel
      );
      setVisualStyle(matchedModel.promptValue);
      if (result.recommendedDurationSec >= 60 && result.recommendedDurationSec <= 3600) {
        setDurationSec(result.recommendedDurationSec);
      }
      onRecordAiGeneration(
        `Editor Otomatis AI menyesuaikan konsep "${result.refinedTitle}" (${matchedModel.label})`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal menyesuaikan konsep awal secara otomatis.'
      );
    } finally {
      setAdapting(false);
    }
  };

  const handleGenerate = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!topic.trim()) {
      setError('Masukkan topik atau tokoh cerita terlebih dahulu.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const results = await generateIdeasApi({
        topic: topic.trim(),
        platform,
        durationSec,
        style: visualStyle,
        language: outputLanguage,
        comboMode,
        audienceRating,
        contentTheme,
      });
      setIdeas(results);
      onRecordAiGeneration(
        `Menghasilkan ${results.length} ide (${findVisualStyleModel(visualStyle).label} · ${formatDurationLabel(durationSec)}) untuk "${topic.trim()}"`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghasilkan ide cerita.');
    } finally {
      setLoading(false);
    }
  };

  const buildFxFromAdapted = (c: ConceptAdaptationResult): VideoFxSettings => {
    return normalizeVideoFx({
      ...activeProject.videoFx,
      colorFilter: c.recommendedColorFilter || 'cinema-teal-orange',
      bgmPreset: c.recommendedBgmPreset || 'cinematic-pad',
      transitionSfx: c.recommendedTransitionSfx || 'whoosh',
    });
  };

  const buildFxFromSelectedStyle = (): VideoFxSettings => {
    const model = findVisualStyleModel(visualStyle);
    return normalizeVideoFx({
      ...activeProject.videoFx,
      colorFilter: model.recommendedFilter,
      bgmPreset: model.recommendedBgm,
      transitionSfx: model.recommendedSfx,
    });
  };

  const activeAudienceLabel =
    AUDIENCE_OPTIONS.find((a) => a.id === audienceRating)?.label ?? 'Umum';

  return (
    <div className="space-y-6">
      <div>
        <div className="text-xs font-medium text-sky-400">
          Tahap 01 · Ide Cerita, Tema, Audiens & Penguncian Karakter
        </div>
        <h1 className="mt-1 font-display text-2xl font-bold text-white">
          Idea Generator & Editor Konsep Otomatis AI
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Atur tema video, kategori Anak-Anak/Dewasa, durasi 1 menit–1 jam, bahasa subtitle, kunci
          karakter, serta model visual (2D/3D/Anime/Clay/Cinema/Realistis) sebelum generate.
        </p>
      </div>

      {/* Main Input & Pre-Production Setup Card */}
      <form
        onSubmit={handleGenerate}
        className="rounded-2xl border border-sky-400/16 bg-[#0B1427] p-5 sm:p-6 space-y-5"
      >
        {/* 3 AI Combo Mode Selector */}
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-2">
            Pilih Duet AI Combo (Fokus Produksi)
          </label>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {AI_COMBO_MODES.map((combo) => {
              const active = comboMode === combo.id;
              return (
                <button
                  key={combo.id}
                  type="button"
                  onClick={() => handleSelectCombo(combo.id)}
                  className={`rounded-xl border px-3.5 py-3 text-left transition cursor-pointer ${
                    active
                      ? 'border-sky-400/65 bg-sky-500/14'
                      : 'border-sky-400/14 bg-[#071022] hover:border-sky-400/35'
                  }`}
                >
                  <div className="font-mono text-[11px] text-sky-400">{combo.shortTitle}</div>
                  <div className="mt-0.5 text-xs font-bold text-white">{combo.title}</div>
                  <div className="mt-1 text-[11px] text-slate-400">{combo.bestFor}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Raw Initial Idea Input + Platform */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="lg:col-span-9">
            <label className="block text-xs font-semibold text-slate-300 mb-2">
              Ide Awal, Tema, Tokoh, atau Produk
            </label>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Contoh: Petualangan Raka di Negeri Awan — edukasi sains untuk anak..."
              className="w-full rounded-xl border border-sky-400/20 bg-[#071022] px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
            />
          </div>

          <div className="lg:col-span-3">
            <label className="block text-xs font-semibold text-slate-300 mb-2">
              Platform Target
            </label>
            <select
              value={platform}
              onChange={(e) => setPlatform(e.target.value as PlatformTarget)}
              className="w-full rounded-xl border border-sky-400/20 bg-[#071022] px-3.5 py-3 text-sm text-white focus:border-sky-400 focus:outline-none"
            >
              <option value="YouTube Shorts">YouTube Shorts</option>
              <option value="TikTok">TikTok</option>
              <option value="Instagram Reels">Instagram Reels</option>
              <option value="YouTube 16:9">YouTube 16:9 (Long-Form)</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-400">
          <span className="text-slate-500">Inspirasi cepat:</span>
          {TOPIC_SUGGESTIONS.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setTopic(item)}
              className="text-sky-400/90 hover:text-sky-300 hover:underline cursor-pointer text-left"
            >
              {item}
            </button>
          ))}
        </div>

        {/* Full Pre-Production Panel (Theme Presets, Kids/Teen/Adult, 1min-1hour Duration, Subtitle Lang, Character Lock) */}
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
        />

        {/* Visual Model Picker BEFORE Generate */}
        <VisualStyleSelector
          value={visualStyle}
          onChange={(model) => setVisualStyle(model.promptValue)}
          label="Pilih Model Gaya Gambar & Video Sebelum Generate"
        />

        {error && (
          <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-950/35 px-4 py-3 text-sm text-rose-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-sky-400/10 pt-4">
          <button
            type="button"
            onClick={handleAutoAdaptConcept}
            disabled={adapting || loading}
            className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-2.5 text-sm font-semibold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            {adapting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Menyesuaikan Konsep AI...</span>
              </>
            ) : (
              <>
                <Wand2 className="h-4 w-4" />
                <span>Editor Otomatis Konsep AI</span>
              </>
            )}
          </button>

          <button
            type="submit"
            disabled={loading || adapting}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-sky-400 to-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-[0_6px_24px_rgba(14,165,233,0.34)] transition hover:brightness-110 disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Menyusun 4 Variasi Ide...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                <span>Generate 4 Ide Cerita AI</span>
              </>
            )}
          </button>
        </div>
      </form>

      {/* AI Auto-Adapted Concept Editor Panel */}
      {adaptedConcept && (
        <section className="rounded-2xl border border-emerald-400/35 bg-[#0A1829] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-emerald-400/15 pb-3.5">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
                <CheckCircle2 className="h-4 w-4" />
                <span>Draft Konsep Hasil Penyesuaian Otomatis AI (Siap Edit)</span>
              </div>
              <p className="mt-1 text-xs text-slate-300">{adaptedConcept.aiNotes}</p>
            </div>
            <div className="text-xs font-mono text-sky-300 tabular-nums">
              {adaptedConcept.detectedCategory} · {activeAudienceLabel} ·{' '}
              {formatDurationLabel(durationSec)}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Judul Konsep Matang
              </label>
              <input
                type="text"
                value={adaptedConcept.refinedTitle}
                onChange={(e) =>
                  setAdaptedConcept({ ...adaptedConcept, refinedTitle: e.target.value })
                }
                className="w-full rounded-xl border border-sky-400/20 bg-[#071022] px-3.5 py-2.5 text-sm font-semibold text-white focus:border-sky-400 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Jenis Konten Terdeteksi
                </label>
                <input
                  type="text"
                  value={adaptedConcept.detectedCategory}
                  onChange={(e) =>
                    setAdaptedConcept({ ...adaptedConcept, detectedCategory: e.target.value })
                  }
                  className="w-full rounded-xl border border-sky-400/20 bg-[#071022] px-3.5 py-2.5 text-xs text-sky-200 focus:border-sky-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Target Audiens
                </label>
                <input
                  type="text"
                  value={adaptedConcept.targetAudience}
                  onChange={(e) =>
                    setAdaptedConcept({ ...adaptedConcept, targetAudience: e.target.value })
                  }
                  className="w-full rounded-xl border border-sky-400/20 bg-[#071022] px-3.5 py-2.5 text-xs text-slate-200 focus:border-sky-400 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Hook 3 Detik Pertama (Disesuaikan AI)
              </label>
              <textarea
                rows={2}
                value={adaptedConcept.hook}
                onChange={(e) => setAdaptedConcept({ ...adaptedConcept, hook: e.target.value })}
                className="w-full rounded-xl border border-sky-400/20 bg-[#071022] p-3 text-sm text-white focus:border-sky-400 focus:outline-none resize-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Sinopsis & Struktur Awal
              </label>
              <textarea
                rows={2}
                value={adaptedConcept.synopsis}
                onChange={(e) => setAdaptedConcept({ ...adaptedConcept, synopsis: e.target.value })}
                className="w-full rounded-xl border border-sky-400/20 bg-[#071022] p-3 text-sm text-slate-200 focus:border-sky-400 focus:outline-none resize-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-400/14 bg-[#071022] px-4 py-3 text-xs text-slate-300">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span>
                Model Visual:{' '}
                <strong className="text-sky-300">
                  {findVisualStyleModel(visualStyle).label}
                </strong>
              </span>
              <span>
                Audiens: <strong className="text-emerald-300">{activeAudienceLabel}</strong>
              </span>
              <span>
                Subtitle: <strong className="text-white uppercase">{subtitleLanguage}</strong>
              </span>
              {characterLock.enabled && (
                <span className="text-amber-300 font-semibold">
                  Karakter Terkunci: {characterLock.characterName || 'Aktif'}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  onCreateProjectFromIdea(
                    {
                      title: adaptedConcept.refinedTitle,
                      hook: adaptedConcept.hook,
                      synopsis: adaptedConcept.synopsis,
                      angle: `${adaptedConcept.detectedCategory} · ${adaptedConcept.targetAudience}`,
                      visualMood: adaptedConcept.recommendedTone,
                    },
                    {
                      platform,
                      durationSec,
                      visualStyle,
                      aspectRatio: adaptedConcept.recommendedAspectRatio,
                      comboMode,
                      tone: adaptedConcept.recommendedTone,
                      videoFx: buildFxFromAdapted(adaptedConcept),
                      audienceRating,
                      contentTheme,
                      subtitleLanguage,
                      characterLock,
                    }
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-400 cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Buat Proyek & Terapkan Semua</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  onApplyIdeaToActive(
                    {
                      title: adaptedConcept.refinedTitle,
                      hook: adaptedConcept.hook,
                      synopsis: adaptedConcept.synopsis,
                      angle: adaptedConcept.detectedCategory,
                      visualMood: adaptedConcept.recommendedTone,
                    },
                    {
                      comboMode,
                      visualStyle,
                      durationSec,
                      aspectRatio: adaptedConcept.recommendedAspectRatio,
                      tone: adaptedConcept.recommendedTone,
                      videoFx: buildFxFromAdapted(adaptedConcept),
                      audienceRating,
                      contentTheme,
                      subtitleLanguage,
                      characterLock,
                    }
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/35 bg-sky-500/15 px-3.5 py-2 text-xs font-semibold text-sky-200 hover:bg-sky-500/25 cursor-pointer whitespace-nowrap"
              >
                <span>Terapkan ke Proyek Aktif</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </section>
      )}

      {/* 4-Idea Variations Grid */}
      {ideas.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {ideas.map((idea, index) => (
            <div
              key={`${idea.title}-${index}`}
              className="flex flex-col justify-between rounded-2xl border border-sky-400/18 bg-[#0C162B] p-5"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span className="font-mono text-sky-400">Konsep 0{index + 1}</span>
                  <span>
                    {activeAudienceLabel} · {formatDurationLabel(durationSec)} ·{' '}
                    {findVisualStyleModel(visualStyle).shortTag}
                  </span>
                </div>
                <h3 className="font-display text-lg font-bold text-white">{idea.title}</h3>

                <div className="rounded-xl bg-[#071022] border border-sky-400/10 p-3.5">
                  <div className="text-[11px] font-semibold text-sky-400">Hook 3 Detik Pertama</div>
                  <p className="mt-1 text-sm text-slate-200 italic">&ldquo;{idea.hook}&rdquo;</p>
                </div>

                <p className="text-sm leading-relaxed text-slate-300">{idea.synopsis}</p>

                <div className="space-y-1 text-xs text-slate-400 pt-1">
                  <div>
                    <span className="font-semibold text-slate-200">Sudut Unik:</span> {idea.angle}
                  </div>
                  <div>
                    <span className="font-semibold text-slate-200">Visual Mood:</span>{' '}
                    {idea.visualMood}
                  </div>
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-sky-400/10 flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    onCreateProjectFromIdea(idea, {
                      platform,
                      durationSec,
                      visualStyle,
                      comboMode,
                      videoFx: buildFxFromSelectedStyle(),
                      audienceRating,
                      contentTheme,
                      subtitleLanguage,
                      characterLock,
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-400 transition cursor-pointer whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Jadikan Proyek Baru</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onApplyIdeaToActive(idea, {
                      comboMode,
                      visualStyle,
                      durationSec,
                      videoFx: buildFxFromSelectedStyle(),
                      audienceRating,
                      contentTheme,
                      subtitleLanguage,
                      characterLock,
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/30 bg-sky-500/10 px-3.5 py-2 text-xs font-semibold text-sky-200 hover:bg-sky-500/20 transition cursor-pointer whitespace-nowrap"
                >
                  <span>Terapkan ke Proyek Aktif</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        !adaptedConcept && (
          <div className="rounded-2xl border border-dashed border-sky-400/18 bg-[#091224] px-6 py-12 text-center">
            <Lightbulb className="mx-auto h-9 w-9 text-sky-400/70" />
            <h3 className="mt-3 font-display text-base font-semibold text-white">
              Siap Menyesuaikan Konsep Awal dengan AI?
            </h3>
            <p className="mx-auto mt-1 max-w-lg text-sm text-slate-400">
              Pilih tema video, kategori Anak-Anak/Dewasa, durasi (1 menit–1 jam), bahasa subtitle,
              dan penguncian karakter di atas sebelum menekan Generate atau Editor Otomatis AI.
            </p>
          </div>
        )
      )}
    </div>
  );
}
