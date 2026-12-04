import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  AudioLines,
  CheckCircle2,
  Download,
  Loader2,
  Mic,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { generateVoiceoverApi } from '../services/studioApi';
import type { Project, VoiceName, VoiceoverData, VoiceProvider } from '../types/studio';

interface VoiceStudioViewProps {
  project: Project;
  onSaveVoiceover: (voiceover: VoiceoverData) => void;
  onRecordAiGeneration: (activityMessage: string) => void;
  onNextStep: () => void;
}

const VOICE_PERSONAS: Array<{
  id: VoiceName;
  name: string;
  role: string;
  desc: string;
}> = [
  {
    id: 'Kore',
    name: 'Kore',
    role: 'Narator Utama',
    desc: 'Artikulasi jernih, seimbang, cocok untuk storytelling & edukasi.',
  },
  {
    id: 'Puck',
    name: 'Puck',
    role: 'Host Shorts / TikTok',
    desc: 'Tempo dinamis, santai, dan kuat menahan perhatian di 3 detik pertama.',
  },
  {
    id: 'Charon',
    name: 'Charon',
    role: 'Dokumenter & Misteri',
    desc: 'Timbre suara dalam, dramatis, dan berwibawa untuk film pendek.',
  },
  {
    id: 'Fenrir',
    name: 'Fenrir',
    role: 'Trailer & Epik',
    desc: 'Tegas, penuh intensitas, ideal untuk narasi sejarah & aksi.',
  },
  {
    id: 'Zephyr',
    name: 'Zephyr',
    role: 'Presenter Brand',
    desc: 'Hangat, ramah, dan natural untuk review produk & avatar presenter.',
  },
];

const STYLE_PRESETS = [
  'Narator sinematik yang jelas, hangat, dan penuh emosi',
  'Host TikTok/Reels cepat, antusias, dan energik',
  'Presenter brand ambassador profesional dan meyakinkan',
  'Dokumenter tenang, dalam, dan dramatis',
];

function stripStageDirections(raw: string): string {
  return raw
    .replace(/\[[^\]]*\]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function VoiceStudioView({
  project,
  onSaveVoiceover,
  onRecordAiGeneration,
  onNextStep,
}: VoiceStudioViewProps) {
  const [provider, setProvider] = useState<VoiceProvider>(
    project.voiceover?.provider ?? 'google-tts'
  );
  const [voiceName, setVoiceName] = useState<VoiceName>(project.voiceover?.voiceName ?? 'Kore');
  const [style, setStyle] = useState<string>(project.voiceover?.style ?? STYLE_PRESETS[0]);
  const [scriptText, setScriptText] = useState<string>(() =>
    stripStageDirections(project.script.fullScript || project.description)
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setScriptText(stripStageDirections(project.script.fullScript || project.description));
  }, [project.id, project.script.fullScript, project.description]);

  const handleGenerate = async () => {
    const clean = scriptText.trim();
    if (!clean) {
      setError('Masukkan teks narasi terlebih dahulu sebelum merender suara AI.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await generateVoiceoverApi({
        text: clean.slice(0, 2900),
        voiceName,
        style,
        provider,
      });
      const nextVoice: VoiceoverData = {
        audioDataUrl: res.audioDataUrl,
        voiceName: res.voiceName,
        provider: res.provider,
        style,
        createdAt: new Date().toISOString(),
      };
      onSaveVoiceover(nextVoice);
      onRecordAiGeneration(
        `Voice Studio merender narasi ${res.voiceName} (${
          res.provider === 'elevenlabs' ? 'ElevenLabs' : 'Google Gemini TTS'
        }) untuk "${project.title}"`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghasilkan audio voiceover AI.');
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = () => {
    if (!project.voiceover?.audioDataUrl) return;
    const isMp3 = project.voiceover.audioDataUrl.startsWith('data:audio/mpeg');
    const ext = isMp3 ? 'mp3' : 'wav';
    const a = document.createElement('a');
    a.href = project.voiceover.audioDataUrl;
    a.download = `${project.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-voiceover.${ext}`;
    a.click();
  };

  const charCount = scriptText.length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="text-xs font-medium text-emerald-400">
            AI Audio Production · {project.title}
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold text-white">
            Generator Voice Studio
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Studio suara narator AI khusus — pilih karakter suara, atur intonasi, render audio
            natural, dan sinkronkan otomatis ke Video Final.
          </p>
        </div>

        <button
          type="button"
          onClick={onNextStep}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-400 hover:text-sky-300 cursor-pointer whitespace-nowrap"
        >
          <span>Lanjut ke HUD Storyboard</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Voice Persona Deck */}
      <section className="rounded-2xl border border-sky-400/16 bg-[#0B1427] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-white">
            <Mic className="h-4 w-4 text-emerald-400" />
            <span>Pilih Karakter Suara Narator</span>
          </div>

          <select
            aria-label="Pilih engine suara AI"
            value={provider}
            onChange={(e) => setProvider(e.target.value as VoiceProvider)}
            className="rounded-xl border border-sky-400/20 bg-[#071022] px-3.5 py-2 text-xs font-medium text-sky-200 focus:border-sky-400 focus:outline-none"
          >
            <option value="google-tts">Google Gemini TTS (Langsung Aktif · WAV)</option>
            <option value="elevenlabs">ElevenLabs Multilingual v2 (Opsional · MP3)</option>
          </select>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {VOICE_PERSONAS.map((persona) => {
            const active = voiceName === persona.id;
            return (
              <button
                key={persona.id}
                type="button"
                onClick={() => setVoiceName(persona.id)}
                className={`rounded-xl border p-3.5 text-left transition cursor-pointer ${
                  active
                    ? 'border-emerald-400/65 bg-emerald-500/12 shadow-[0_0_20px_rgba(16,185,129,0.12)]'
                    : 'border-sky-400/14 bg-[#071022] hover:border-sky-400/35'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-display text-sm font-bold text-white">{persona.name}</span>
                  <Volume2
                    className={`h-3.5 w-3.5 ${active ? 'text-emerald-400' : 'text-slate-500'}`}
                  />
                </div>
                <div className="mt-0.5 font-mono text-[11px] text-sky-400">{persona.role}</div>
                <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">{persona.desc}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Main Script-to-Voice Console */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="xl:col-span-8 rounded-2xl border border-sky-400/16 bg-[#0B1427] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-white">Teks Narasi Voiceover</h2>
              <div className="font-mono text-xs text-slate-400 tabular-nums">
                {charCount} / 2900 karakter
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setScriptText(
                    stripStageDirections(project.script.fullScript || project.description)
                  )
                }
                className="rounded-lg border border-sky-400/20 bg-[#071022] px-3 py-1.5 text-xs font-medium text-sky-300 hover:border-sky-400/50 cursor-pointer"
              >
                Muat Master Script
              </button>
              {project.storyboard.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setScriptText(
                      project.storyboard
                        .map((s) => s.narration)
                        .filter(Boolean)
                        .join(' ')
                    )
                  }
                  className="rounded-lg border border-sky-400/20 bg-[#071022] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-400/50 cursor-pointer"
                >
                  Gabung Narasi Storyboard
                </button>
              )}
            </div>
          </div>

          <textarea
            rows={8}
            value={scriptText}
            onChange={(e) => setScriptText(e.target.value)}
            placeholder="Ketik atau muat naskah yang ingin diubah menjadi suara narator AI..."
            className="w-full rounded-xl border border-sky-400/16 bg-[#071022] p-4 text-sm leading-7 text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none resize-y"
          />

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <select
              aria-label="Pilih gaya intonasi"
              value={style}
              onChange={(e) => setStyle(e.target.value)}
              className="rounded-xl border border-sky-400/20 bg-[#071022] px-3.5 py-2.5 text-xs text-slate-200 focus:border-sky-400 focus:outline-none"
            >
              {STYLE_PRESETS.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleGenerate}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 px-5 py-2.5 text-xs font-semibold text-white shadow-[0_6px_22px_rgba(16,185,129,0.3)] hover:brightness-110 disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Merender Suara AI...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>Generate Audio Voiceover AI</span>
                </>
              )}
            </button>
          </div>

          {error && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-950/35 px-4 py-3 text-xs text-rose-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{error}</span>
            </div>
          )}
        </div>

        {/* Right: Master Output Deck & Scene Audition */}
        <div className="xl:col-span-4 space-y-4">
          <div className="rounded-2xl border border-emerald-400/22 bg-[#0B152A] p-5 space-y-4">
            <div className="flex items-center gap-2">
              <AudioLines className="h-5 w-5 text-emerald-400" />
              <h2 className="font-display text-base font-bold text-white">Master Audio Output</h2>
            </div>

            {project.voiceover?.audioDataUrl ? (
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs text-emerald-300 font-semibold">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Otomatis Tersinkron ke Video Studio</span>
                </div>
                <div className="font-mono text-[11px] text-slate-400">
                  Engine:{' '}
                  {project.voiceover.provider === 'elevenlabs'
                    ? 'ElevenLabs'
                    : 'Google Gemini TTS'}{' '}
                  · Suara: {project.voiceover.voiceName}
                </div>
                <audio controls src={project.voiceover.audioDataUrl} className="w-full h-10" />
                <button
                  type="button"
                  onClick={handleDownload}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-4 py-2.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 cursor-pointer"
                >
                  <Download className="h-4 w-4" />
                  <span>Unduh File Audio Final</span>
                </button>
              </div>
            ) : (
              <p className="text-xs leading-relaxed text-slate-400">
                Belum ada master audio pada proyek ini. Klik{' '}
                <strong className="text-emerald-300">Generate Audio Voiceover AI</strong> untuk
                membuat suara narasi yang langsung terpasang ke Preview & Render Video.
              </p>
            )}
          </div>

          {project.storyboard.length > 0 && (
            <div className="rounded-2xl border border-sky-400/14 bg-[#0B1427] p-5 space-y-3">
              <div className="text-xs font-semibold text-white">
                Muat Cepat per Adegan Storyboard
              </div>
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {project.storyboard.map((sc) => (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => setScriptText(sc.narration || sc.visualAction)}
                    className="w-full rounded-xl border border-sky-400/12 bg-[#071022] px-3 py-2 text-left hover:border-sky-400/40 cursor-pointer"
                  >
                    <div className="font-mono text-[10px] text-sky-400">
                      Scene {String(sc.sceneNumber).padStart(2, '0')} · {sc.title}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-300 line-clamp-2">
                      {sc.narration || sc.visualAction}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
