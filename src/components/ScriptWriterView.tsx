import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  Copy,
  Download,
  Loader2,
  Mic,
  Save,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { AI_COMBO_MODES, getAiComboById } from '../data/aiCombos';
import { formatDurationLabel } from '../data/productionConfig';
import { generateScriptApi, generateVoiceoverApi } from '../services/studioApi';
import type {
  AiComboMode,
  Project,
  ScriptData,
  VoiceName,
  VoiceoverData,
  VoiceProvider,
} from '../types/studio';

interface ScriptWriterViewProps {
  project: Project;
  outputLanguage: 'id' | 'en';
  onChangeComboMode: (mode: AiComboMode) => void;
  onSaveScript: (script: ScriptData) => void;
  onSaveVoiceover: (voiceover: VoiceoverData) => void;
  onRecordAiGeneration: (activityMessage: string) => void;
  onNextStep: () => void;
}

const TONE_OPTIONS = [
  'Dramatis & Epik',
  'Dokumenter Sinematik',
  'Puitis & Misterius',
  'Energik & Cepat (Shorts)',
  'Inspiratif & Emosional',
];

const VOICE_OPTIONS: Array<{ id: VoiceName; label: string }> = [
  { id: 'Kore', label: 'Kore — Narator Jernih & Profesional' },
  { id: 'Puck', label: 'Puck — Host Energik & Santai' },
  { id: 'Charon', label: 'Charon — Suara Dalam & Dramatis' },
  { id: 'Fenrir', label: 'Fenrir — Tegas & Epik (Trailer)' },
  { id: 'Zephyr', label: 'Zephyr — Hangat & Presenter Brand' },
];

const VOICE_STYLES = [
  'Narator sinematik yang jelas dan penuh emosi',
  'Host video pendek cepat, energik, dan antusias',
  'Presenter brand ambassador ramah dan meyakinkan',
  'Gaya dokumenter tenang dan berwibawa',
];

export function ScriptWriterView({
  project,
  outputLanguage,
  onChangeComboMode,
  onSaveScript,
  onSaveVoiceover,
  onRecordAiGeneration,
  onNextStep,
}: ScriptWriterViewProps) {
  const [draft, setDraft] = useState<ScriptData>(project.script);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [savedToast, setSavedToast] = useState(false);
  const [copied, setCopied] = useState(false);

  // Voiceover Studio state
  const [voiceProvider, setVoiceProvider] = useState<VoiceProvider>(
    project.voiceover?.provider ?? 'google-tts'
  );
  const [voiceName, setVoiceName] = useState<VoiceName>(project.voiceover?.voiceName ?? 'Kore');
  const [voiceStyle, setVoiceStyle] = useState<string>(
    project.voiceover?.style ?? VOICE_STYLES[0]
  );
  const [voiceLoading, setVoiceLoading] = useState(false);
  const [voiceError, setVoiceError] = useState('');

  useEffect(() => {
    setDraft(project.script);
  }, [project.id, project.script]);

  const activeCombo = getAiComboById(project.comboMode);

  const wordCount = draft.fullScript
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  const estSeconds = Math.max(0, Math.round((wordCount / 135) * 60));

  const handleGenerate = async () => {
    setLoading(true);
    setError('');
    try {
      const result = await generateScriptApi({
        title: project.title,
        synopsis: project.description,
        platform: project.platform,
        durationSec: project.durationSec,
        tone: draft.tone || 'Dramatis & Epik',
        language: outputLanguage,
        comboMode: project.comboMode ?? 'viral-video',
        audienceRating: project.audienceRating,
        contentTheme: project.contentTheme,
        characterLock: project.characterLock,
      });
      const updated: ScriptData = {
        ...result,
        tone: draft.tone || 'Dramatis & Epik',
      };
      setDraft(updated);
      onSaveScript(updated);
      onRecordAiGeneration(`Naskah AI (${activeCombo.shortTitle}) selesai ditulis untuk "${project.title}"`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghasilkan naskah.');
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateVoiceover = async () => {
    const cleanScript = draft.fullScript
      .replace(/\[[^\]]*\]/g, '')
      .replace(/\s+/g, ' ')
      .trim();

    if (!cleanScript) {
      setVoiceError('Tulis atau generate naskah voiceover terlebih dahulu sebelum membuat audio.');
      return;
    }

    setVoiceLoading(true);
    setVoiceError('');
    try {
      const res = await generateVoiceoverApi({
        text: cleanScript.slice(0, 2900),
        voiceName,
        style: voiceStyle,
        provider: voiceProvider,
      });
      const nextVoiceover: VoiceoverData = {
        audioDataUrl: res.audioDataUrl,
        voiceName: res.voiceName,
        provider: res.provider,
        style: voiceStyle,
        createdAt: new Date().toISOString(),
      };
      onSaveVoiceover(nextVoiceover);
      onRecordAiGeneration(
        `Voiceover AI (${res.provider === 'elevenlabs' ? 'ElevenLabs' : 'Google Gemini TTS'} · ${res.voiceName}) selesai dirender untuk "${project.title}"`
      );
    } catch (err) {
      setVoiceError(
        err instanceof Error ? err.message : 'Gagal menghasilkan suara narasi AI.'
      );
    } finally {
      setVoiceLoading(false);
    }
  };

  const handleDownloadVoiceover = () => {
    if (!project.voiceover?.audioDataUrl) return;
    const isMp3 = project.voiceover.audioDataUrl.startsWith('data:audio/mpeg');
    const ext = isMp3 ? 'mp3' : 'wav';
    const a = document.createElement('a');
    a.href = project.voiceover.audioDataUrl;
    a.download = `${project.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-voiceover.${ext}`;
    a.click();
  };

  const handleSave = () => {
    onSaveScript(draft);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 1800);
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(draft.fullScript).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="text-xs font-medium text-sky-400">
            Tahap 02 · Naskah & Suara AI · {project.title}
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold text-white">
            Script Writer & AI Voiceover
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Susun naskah sesuai mode AI Combo lalu ubah langsung menjadi audio narasi natural yang
            otomatis tersinkron di Video Preview & Export.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Pilih mode AI Combo"
            value={project.comboMode ?? 'viral-video'}
            onChange={(e) => onChangeComboMode(e.target.value as AiComboMode)}
            className="rounded-xl border border-sky-400/25 bg-[#0B1427] px-3.5 py-2.5 text-xs font-semibold text-sky-200 focus:border-sky-400 focus:outline-none"
          >
            {AI_COMBO_MODES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.shortTitle}
              </option>
            ))}
          </select>

          <select
            aria-label="Pilih nada naskah"
            value={draft.tone || 'Dramatis & Epik'}
            onChange={(e) => setDraft({ ...draft, tone: e.target.value })}
            className="rounded-xl border border-sky-400/20 bg-[#0B1427] px-3.5 py-2.5 text-xs font-medium text-slate-200 focus:border-sky-400 focus:outline-none"
          >
            {TONE_OPTIONS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleGenerate}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-sky-400 to-blue-600 px-4 py-2.5 text-xs font-semibold text-white shadow-[0_6px_22px_rgba(14,165,233,0.34)] transition hover:brightness-110 disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Menulis Naskah...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                <span>Generate Naskah AI</span>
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

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Left: Structured Beats */}
        <div className="xl:col-span-5 space-y-4">
          <div className="rounded-2xl border border-sky-400/14 bg-[#0B1427] p-5 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-sky-300 mb-1.5">
                01. Hook Pembuka (0–5 detik)
              </label>
              <textarea
                rows={2}
                value={draft.hook}
                onChange={(e) => setDraft({ ...draft, hook: e.target.value })}
                placeholder="Kalimat pertama yang langsung menahan perhatian penonton..."
                className="w-full rounded-xl border border-sky-400/16 bg-[#071022] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none resize-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-sky-300 mb-1.5">
                02. Isi & Pembangunan Konflik
              </label>
              <textarea
                rows={4}
                value={draft.body}
                onChange={(e) => setDraft({ ...draft, body: e.target.value })}
                placeholder="Alur inti cerita dan detail penting..."
                className="w-full rounded-xl border border-sky-400/16 bg-[#071022] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none resize-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-sky-300 mb-1.5">
                03. Klimaks Emosional
              </label>
              <textarea
                rows={2}
                value={draft.climax}
                onChange={(e) => setDraft({ ...draft, climax: e.target.value })}
                placeholder="Puncak ketegangan atau momen bersejarah..."
                className="w-full rounded-xl border border-sky-400/16 bg-[#071022] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none resize-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-sky-300 mb-1.5">
                04. Penutup & Call-to-Action
              </label>
              <textarea
                rows={2}
                value={draft.cta}
                onChange={(e) => setDraft({ ...draft, cta: e.target.value })}
                placeholder="Ajakan komentar, refleksi, atau follow..."
                className="w-full rounded-xl border border-sky-400/16 bg-[#071022] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none resize-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Catatan Intonasi & Musik Latar
              </label>
              <input
                type="text"
                value={draft.pacingNote}
                onChange={(e) => setDraft({ ...draft, pacingNote: e.target.value })}
                placeholder="Contoh: Orkestra pelan masuk di detik ke-10..."
                className="w-full rounded-xl border border-sky-400/16 bg-[#071022] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Right: Master Voiceover Script Editor */}
        <div className="xl:col-span-7 flex flex-col rounded-2xl border border-sky-400/16 bg-[#0B1427] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-sky-400/10">
            <div>
              <h2 className="font-display text-base font-bold text-white">
                Master Voiceover Script
              </h2>
              <div className="mt-0.5 text-xs text-slate-400 font-mono tabular-nums">
                {wordCount} kata · Estimasi baca ~{estSeconds}s / target{' '}
                {formatDurationLabel(project.durationSec)}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/20 bg-[#071022] px-3 py-2 text-xs font-semibold text-slate-200 hover:border-sky-400/40 cursor-pointer whitespace-nowrap"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Salin</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500/20 border border-sky-400/35 px-3.5 py-2 text-xs font-semibold text-sky-100 hover:bg-sky-500/30 cursor-pointer whitespace-nowrap"
              >
                {savedToast ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Tersimpan</span>
                  </>
                ) : (
                  <>
                    <Save className="h-3.5 w-3.5" />
                    <span>Simpan Naskah</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <textarea
            value={draft.fullScript}
            onChange={(e) => setDraft({ ...draft, fullScript: e.target.value })}
            rows={13}
            placeholder="Naskah voiceover lengkap dengan timestamp akan muncul di sini..."
            className="mt-4 flex-1 w-full rounded-xl border border-sky-400/14 bg-[#071022] p-4 text-sm leading-7 text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none resize-y"
          />

          <div className="mt-4 pt-4 border-t border-sky-400/10 flex items-center justify-between gap-3">
            <span className="text-xs text-slate-400">
              Simpan naskah lalu pecah otomatis menjadi adegan visual di Storyboard Studio.
            </span>
            <button
              type="button"
              onClick={() => {
                onSaveScript(draft);
                onNextStep();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-400 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Lanjut ke Storyboard</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* AI Voiceover Studio Panel (Google Gemini TTS + Optional ElevenLabs) */}
      <section className="rounded-2xl border border-emerald-400/22 bg-[#0B152A] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-sky-400/12 pb-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/18 text-emerald-400 border border-emerald-400/25">
              <Mic className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-white">
                AI Voiceover Studio (Suara Narator Natural)
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Ubah naskah di atas menjadi suara narasi bahasa Indonesia/Inggris yang natural
                dengan Google Gemini TTS (langsung aktif) atau ElevenLabs (opsional).
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleGenerateVoiceover}
            disabled={voiceLoading}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 px-4 py-2.5 text-xs font-semibold text-white shadow-[0_6px_22px_rgba(16,185,129,0.28)] hover:brightness-110 disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
          >
            {voiceLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Merender Suara AI...</span>
              </>
            ) : (
              <>
                <Volume2 className="h-4 w-4" />
                <span>Generate Suara Narasi AI</span>
              </>
            )}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Engine Suara AI
            </label>
            <select
              value={voiceProvider}
              onChange={(e) => setVoiceProvider(e.target.value as VoiceProvider)}
              className="w-full rounded-xl border border-sky-400/20 bg-[#071022] px-3.5 py-2.5 text-xs text-white focus:border-sky-400 focus:outline-none"
            >
              <option value="google-tts">Google Gemini TTS (Langsung Aktif · WAV)</option>
              <option value="elevenlabs">ElevenLabs Multilingual v2 (Opsional · MP3)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Karakter Suara Narator
            </label>
            <select
              value={voiceName}
              onChange={(e) => setVoiceName(e.target.value as VoiceName)}
              className="w-full rounded-xl border border-sky-400/20 bg-[#071022] px-3.5 py-2.5 text-xs text-white focus:border-sky-400 focus:outline-none"
            >
              {VOICE_OPTIONS.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Gaya Intonasi
            </label>
            <select
              value={voiceStyle}
              onChange={(e) => setVoiceStyle(e.target.value)}
              className="w-full rounded-xl border border-sky-400/20 bg-[#071022] px-3.5 py-2.5 text-xs text-white focus:border-sky-400 focus:outline-none"
            >
              {VOICE_STYLES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        </div>

        {voiceError && (
          <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-950/35 px-4 py-3 text-xs text-rose-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span>{voiceError}</span>
          </div>
        )}

        {project.voiceover?.audioDataUrl ? (
          <div className="rounded-xl border border-emerald-400/25 bg-emerald-950/15 p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex-1 min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold text-emerald-300">
                  Voiceover AI Tersambung ke Video Preview
                </span>
                <span className="font-mono text-[11px] text-slate-400">
                  {project.voiceover.provider === 'elevenlabs'
                    ? 'ElevenLabs'
                    : 'Google Gemini TTS'}{' '}
                  · {project.voiceover.voiceName}
                </span>
              </div>
              <audio
                controls
                src={project.voiceover.audioDataUrl}
                className="h-9 w-full max-w-xl"
              />
            </div>

            <button
              type="button"
              onClick={handleDownloadVoiceover}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Unduh Audio</span>
            </button>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-sky-400/18 bg-[#071022]/70 px-4 py-3 text-xs text-slate-400">
            Audio narasi yang Anda buat di sini akan otomatis diputar dan digabungkan ke dalam file
            video final (`.webm`) saat Anda merender di menu{' '}
            <strong className="text-sky-300">Video Prompt</strong> atau{' '}
            <strong className="text-sky-300">Publishing Studio</strong>.
          </div>
        )}
      </section>
    </div>
  );
}

