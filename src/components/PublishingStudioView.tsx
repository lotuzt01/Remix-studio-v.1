import { useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Loader2,
  Rocket,
  Send,
  Sparkles,
  Webhook,
} from 'lucide-react';
import { getAiComboById } from '../data/aiCombos';
import { dispatchAutomationApi, generatePublishKitApi } from '../services/studioApi';
import type {
  Project,
  PublishKit,
  SubtitleLanguageCode,
  VideoFxSettings,
} from '../types/studio';
import { ProjectThumbnail } from './ProjectThumbnail';
import { VideoPreviewStudio } from './VideoPreviewStudio';

interface PublishingStudioViewProps {
  project: Project;
  outputLanguage: 'id' | 'en';
  onUpdatePublishKit: (kit: PublishKit) => void;
  onUpdateVideoFx?: (fx: VideoFxSettings) => void;
  onUpdateSubtitleConfig?: (
    subtitleLanguage: SubtitleLanguageCode,
    translatedSubtitles?: Record<string, Record<number, string>>
  ) => void;
  onMarkPublished: () => void;
  onRecordAiGeneration: (activityMessage: string) => void;
}

const CHECKLIST_LABELS: Array<{ key: keyof PublishKit['checklist']; label: string }> = [
  { key: 'scriptApproved', label: 'Naskah voiceover final disetujui' },
  { key: 'storyboardLocked', label: 'Urutan adegan & durasi storyboard terkunci' },
  { key: 'imagePromptsReady', label: 'Semua Image Prompt karakter sudah siap' },
  { key: 'videoPromptsReady', label: 'Semua Video Prompt gerak kamera sudah siap' },
  { key: 'voiceoverRecorded', label: 'Audio narasi & SFX telah direkam / dirender' },
  { key: 'captionsVerified', label: 'Subtitle dan judul thumbnail telah diverifikasi' },
];

export function PublishingStudioView({
  project,
  outputLanguage,
  onUpdatePublishKit,
  onUpdateVideoFx,
  onUpdateSubtitleConfig,
  onMarkPublished,
  onRecordAiGeneration,
}: PublishingStudioViewProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copiedBlock, setCopiedBlock] = useState<string | null>(null);
  const [dispatching, setDispatching] = useState<'telegram' | 'make' | null>(null);
  const [dispatchStatus, setDispatchStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  const kit = project.publishKit;
  const activeCombo = getAiComboById(project.comboMode);
  const doneChecklistCount = Object.values(kit.checklist).filter(Boolean).length;
  const checklistPct = Math.round((doneChecklistCount / CHECKLIST_LABELS.length) * 100);

  const handleGenerate = async () => {
    setLoading(true);
    setError('');
    try {
      const result = await generatePublishKitApi({
        title: project.title,
        synopsis: project.description,
        platform: project.platform,
        script: project.script.fullScript,
        language: outputLanguage,
      });
      onUpdatePublishKit({
        ...kit,
        ...result,
        selectedTitle: result.titleOptions?.[0] || project.title,
      });
      onRecordAiGeneration(`Paket publikasi SEO selesai dibuat untuk "${project.title}"`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyusun paket publikasi.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text).catch(() => {});
    setCopiedBlock(id);
    setTimeout(() => setCopiedBlock(null), 1600);
  };

  const toggleChecklist = (key: keyof PublishKit['checklist']) => {
    onUpdatePublishKit({
      ...kit,
      checklist: {
        ...kit.checklist,
        [key]: !kit.checklist[key],
      },
    });
  };

  const handleExportMarkdown = () => {
    const md = [
      `# ${project.title}`,
      `Platform: ${project.platform} | Durasi: ${project.durationSec}s | Gaya: ${project.visualStyle}`,
      '',
      `## Judul Publikasi`,
      kit.selectedTitle || project.title,
      '',
      `## Deskripsi`,
      kit.description,
      '',
      `## Hashtags`,
      kit.hashtags.join(' '),
      '',
      `## Naskah Voiceover`,
      project.script.fullScript || '-',
      '',
      `## Storyboard (${project.storyboard.length} Adegan)`,
      ...project.storyboard.map(
        (s) =>
          `### Adegan ${s.sceneNumber}: ${s.title} (${s.durationSec}s)\n- Shot: ${s.shotType} | Kamera: ${s.cameraMovement}\n- Visual: ${s.visualAction}\n- VO: ${s.narration}\n- Audio: ${s.audioCue}`
      ),
      '',
      `## Image Prompts`,
      ...project.imagePrompts.map(
        (p) => `### Scene ${p.sceneNumber}\n${p.prompt}\nNegative: ${p.negativePrompt}`
      ),
      '',
      `## Video Prompts`,
      ...project.videoPrompts.map(
        (v) =>
          `### Clip ${v.sceneNumber} (${v.recommendedDuration})\n${v.videoPrompt}\nCamera: ${v.cameraDirective}`
      ),
    ].join('\n');

    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-production-pack.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const buildAutomationPayload = () => ({
    title: kit.selectedTitle || project.title,
    comboMode: project.comboMode ?? ('viral-video' as const),
    platform: project.platform,
    durationSec: project.durationSec,
    description: kit.description || project.description,
    hashtags: kit.hashtags,
    script: project.script.fullScript,
    sceneCount: project.storyboard.length,
    hasVoiceover: Boolean(project.voiceover?.audioDataUrl),
    hasRenderedImages: project.imagePrompts.filter((p) => Boolean(p.generatedImageUrl)).length,
  });

  const handleDispatch = async (target: 'telegram' | 'make') => {
    setDispatching(target);
    setDispatchStatus(null);
    try {
      const res = await dispatchAutomationApi({
        target,
        payload: buildAutomationPayload(),
      });
      setDispatchStatus({ type: 'ok', text: res.message });
      onRecordAiGeneration(
        `Paket "${project.title}" dikirim ke ${target === 'telegram' ? 'Telegram Bot' : 'Make.com Webhook'}`
      );
    } catch (err) {
      setDispatchStatus({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal mengirim ke layanan otomatisasi.',
      });
    } finally {
      setDispatching(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="text-xs font-medium text-sky-400">
            Tahap 06 · Publikasi · {project.title}
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold text-white">Publishing Studio</h1>
          <p className="mt-1 text-sm text-slate-400">
            Optimalkan judul, deskripsi SEO, hashtag, teks thumbnail, dan ekspor paket produksi
            siap unggah.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportMarkdown}
            className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/25 bg-[#0B1427] px-3.5 py-2.5 text-xs font-semibold text-slate-200 hover:border-sky-400/50 cursor-pointer whitespace-nowrap"
          >
            <Download className="h-4 w-4 text-sky-400" />
            <span>Ekspor Paket (.md)</span>
          </button>

          <button
            type="button"
            onClick={handleGenerate}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-sky-400 to-blue-600 px-4 py-2.5 text-xs font-semibold text-white shadow-[0_6px_22px_rgba(14,165,233,0.34)] transition hover:brightness-110 disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Menyusun SEO Kit...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                <span>Generate Paket Publikasi AI</span>
              </>
            )}
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-950/35 px-4 py-3 text-sm text-rose-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {/* Final Video Preview & Download Before Upload */}
      <VideoPreviewStudio
        project={project}
        onUpdateVideoFx={onUpdateVideoFx}
        onUpdateSubtitleConfig={onUpdateSubtitleConfig}
      />

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Left: Metadata & Copyable SEO Kit */}
        <div className="xl:col-span-7 space-y-5">
          <div className="rounded-2xl border border-sky-400/16 bg-[#0B1427] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-white">Judul & Variasi CTR</h2>
              <button
                type="button"
                onClick={() => handleCopy('title', kit.selectedTitle || project.title)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-400 hover:text-sky-300 cursor-pointer"
              >
                {copiedBlock === 'title' ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Salin Judul</span>
                  </>
                )}
              </button>
            </div>

            <input
              type="text"
              value={kit.selectedTitle}
              onChange={(e) => onUpdatePublishKit({ ...kit, selectedTitle: e.target.value })}
              className="w-full rounded-xl border border-sky-400/20 bg-[#071022] px-4 py-2.5 text-sm font-semibold text-white focus:border-sky-400 focus:outline-none"
            />

            {kit.titleOptions.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-medium text-slate-400">
                  Klik salah satu opsi judul dari AI:
                </div>
                <div className="space-y-1.5">
                  {kit.titleOptions.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => onUpdatePublishKit({ ...kit, selectedTitle: opt })}
                      className={`block w-full rounded-lg border px-3 py-2 text-left text-xs transition cursor-pointer ${
                        kit.selectedTitle === opt
                          ? 'border-sky-400/50 bg-sky-500/15 text-sky-100'
                          : 'border-sky-400/10 bg-[#071022] text-slate-300 hover:border-sky-400/30'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-slate-300">
                  Deskripsi Unggahan ({project.platform})
                </label>
                <button
                  type="button"
                  onClick={() =>
                    handleCopy('desc', `${kit.description}\n\n${kit.hashtags.join(' ')}`)
                  }
                  className="inline-flex items-center gap-1 text-xs font-semibold text-sky-400 hover:text-sky-300 cursor-pointer"
                >
                  {copiedBlock === 'desc' ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                      <span>Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Salin Deskripsi + Hashtag</span>
                    </>
                  )}
                </button>
              </div>
              <textarea
                rows={5}
                value={kit.description}
                onChange={(e) => onUpdatePublishKit({ ...kit, description: e.target.value })}
                className="w-full rounded-xl border border-sky-400/16 bg-[#071022] p-3.5 text-sm leading-relaxed text-slate-100 focus:border-sky-400 focus:outline-none resize-y"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Hashtags (pisahkan dengan spasi)
              </label>
              <input
                type="text"
                value={kit.hashtags.join(' ')}
                onChange={(e) =>
                  onUpdatePublishKit({
                    ...kit,
                    hashtags: e.target.value
                      .split(/\s+/)
                      .map((t) => t.trim())
                      .filter(Boolean),
                  })
                }
                className="w-full rounded-xl border border-sky-400/16 bg-[#071022] px-3.5 py-2 font-mono text-xs text-sky-300 focus:border-sky-400 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Pinned Comment Hook
                </label>
                <textarea
                  rows={2}
                  value={kit.pinnedComment}
                  onChange={(e) =>
                    onUpdatePublishKit({ ...kit, pinnedComment: e.target.value })
                  }
                  className="w-full rounded-xl border border-sky-400/16 bg-[#071022] p-3 text-xs text-slate-200 focus:border-sky-400 focus:outline-none resize-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Strategi Waktu Unggah
                </label>
                <div className="rounded-xl border border-sky-400/12 bg-[#071022] p-3 text-xs leading-relaxed text-slate-300 min-h-[66px]">
                  {kit.bestUploadTip || 'Generate paket publikasi AI untuk rekomendasi jadwal rilis.'}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Thumbnail Mock Preview & Pre-Publish Checklist */}
        <div className="xl:col-span-5 space-y-5">
          {/* Thumbnail Headline Preview */}
          <div className="rounded-2xl border border-sky-400/16 bg-[#0B1427] p-5 space-y-3">
            <h2 className="font-display text-base font-bold text-white">Preview Hook Thumbnail</h2>
            <div className="relative h-48 overflow-hidden rounded-xl border border-sky-400/20 bg-slate-900">
              <ProjectThumbnail
                src={project.thumbnailUrl}
                alt={project.title}
                title={project.title}
                accentGradient={project.accentGradient}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent"
              />
              <div className="absolute bottom-3 left-3 right-3">
                <div className="font-display text-xl font-extrabold tracking-tight text-amber-300 drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
                  {kit.thumbnailHeadline || project.title}
                </div>
                <div className="mt-0.5 text-xs text-slate-200 line-clamp-1">
                  {kit.selectedTitle || project.title}
                </div>
              </div>
            </div>
            <input
              type="text"
              value={kit.thumbnailHeadline}
              onChange={(e) =>
                onUpdatePublishKit({ ...kit, thumbnailHeadline: e.target.value })
              }
              placeholder="Teks singkat maksimal 4 kata..."
              className="w-full rounded-xl border border-sky-400/16 bg-[#071022] px-3.5 py-2 text-xs font-semibold text-white focus:border-sky-400 focus:outline-none"
            />
          </div>

          {/* Pre-Publish Checklist */}
          <div className="rounded-2xl border border-sky-400/16 bg-[#0B1427] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-white">Pre-Publish Checklist</h2>
              <span className="font-mono text-xs font-semibold text-sky-400 tabular-nums">
                {checklistPct}% siap
              </span>
            </div>

            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-sky-400 to-emerald-400 transition-all duration-200"
                style={{ width: `${checklistPct}%` }}
              />
            </div>

            <div className="space-y-2">
              {CHECKLIST_LABELS.map((item) => {
                const checked = kit.checklist[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => toggleChecklist(item.key)}
                    className={`flex w-full items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left text-xs transition cursor-pointer ${
                      checked
                        ? 'border-emerald-400/30 bg-emerald-500/10 text-emerald-100'
                        : 'border-sky-400/12 bg-[#071022] text-slate-300 hover:border-sky-400/30'
                    }`}
                  >
                    <CheckCircle2
                      className={`h-4 w-4 shrink-0 ${
                        checked ? 'text-emerald-400' : 'text-slate-600'
                      }`}
                    />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={onMarkPublished}
              className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 px-4 py-3 text-sm font-semibold text-white shadow-[0_6px_22px_rgba(16,185,129,0.28)] transition hover:brightness-110 cursor-pointer"
            >
              <Rocket className="h-4 w-4" />
              <span>
                {project.status === 'Published'
                  ? 'Proyek Sudah Ditandai Published'
                  : 'Tandai Siap & Published'}
              </span>
            </button>
          </div>

          {/* Automation Dispatch: Telegram Bot & Make.com Webhook */}
          <div className="rounded-2xl border border-sky-400/20 bg-[#0B1427] p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-bold text-white">
                  Otomatisasi Agensi (Telegram & Make.com)
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  Kirim ringkasan paket produksi ({activeCombo.shortTitle}) langsung ke Bot Telegram
                  atau skenario Custom Webhook Make.com Anda.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                disabled={dispatching !== null}
                onClick={() => handleDispatch('telegram')}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-sky-400/35 bg-sky-500/15 px-3.5 py-2.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/25 disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                {dispatching === 'telegram' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
                <span>Kirim ke Telegram Bot</span>
              </button>

              <button
                type="button"
                disabled={dispatching !== null}
                onClick={() => handleDispatch('make')}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-violet-400/35 bg-violet-500/15 px-3.5 py-2.5 text-xs font-semibold text-violet-200 hover:bg-violet-500/25 disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                {dispatching === 'make' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Webhook className="h-3.5 w-3.5" />
                )}
                <span>Kirim ke Make.com</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() =>
                handleCopy('make-json', JSON.stringify(buildAutomationPayload(), null, 2))
              }
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-sky-400/16 bg-[#071022] px-3.5 py-2 text-xs font-medium text-slate-300 hover:border-sky-400/40 cursor-pointer"
            >
              {copiedBlock === 'make-json' ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  <span>Payload JSON Make.com Tersalin</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 text-sky-400" />
                  <span>Salin Payload JSON untuk Make.com</span>
                </>
              )}
            </button>

            {dispatchStatus && (
              <div
                className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                  dispatchStatus.type === 'ok'
                    ? 'border-emerald-400/30 bg-emerald-950/30 text-emerald-200'
                    : 'border-rose-500/30 bg-rose-950/35 text-rose-200'
                }`}
              >
                {dispatchStatus.text}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
