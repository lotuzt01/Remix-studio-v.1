import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Clapperboard,
  Cloud,
  Copy,
  Download,
  Image as ImageIcon,
  KeyRound,
  Loader2,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';
import { getFirebaseProjectInfo, OWNER_EMAIL } from '../firebase';
import {
  fetchIntegrationStatusApi,
  testIntegrationPoolApi,
  type IntegrationPoolStatus,
} from '../services/studioApi';
import { PWAInstallButton } from './PWAInstallButton';
import type {
  CloudflareImageModel,
  GoogleImageEngine,
  GoogleVideoEngine,
  PlatformTarget,
  Project,
  StudioSettings,
} from '../types/studio';

interface SettingsViewProps {
  settings: StudioSettings;
  projects: Project[];
  onSaveSettings: (settings: StudioSettings) => void;
  onImportBackup: (projects: Project[]) => void;
  onResetDemoData: () => void;
}

const LIGHTING_OPTIONS = [
  'Dramatic Cinematic Rim Lighting',
  'Golden Hour Warm Volumetric',
  'Moody Midnight Neon & Mist',
  'Bright Pixar Studio Soft Light',
];

export function SettingsView({
  settings,
  projects,
  onSaveSettings,
  onImportBackup,
  onResetDemoData,
}: SettingsViewProps) {
  const [form, setForm] = useState<StudioSettings>(settings);
  const [saved, setSaved] = useState(false);
  const [importMessage, setImportMessage] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Server-side API & Worker Pool diagnostics (never stores or inputs raw keys in browser)
  const [poolStatus, setPoolStatus] = useState<IntegrationPoolStatus | null>(null);
  const [loadingPool, setLoadingPool] = useState(false);
  const [testingProvider, setTestingProvider] = useState<'gemini' | 'cloudflare' | null>(null);
  const [testResult, setTestResult] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [copiedVar, setCopiedVar] = useState<string | null>(null);

  const loadPoolStatus = async () => {
    setLoadingPool(true);
    try {
      const status = await fetchIntegrationStatusApi();
      setPoolStatus(status);
    } catch {
      // ignore initial status fetch error
    } finally {
      setLoadingPool(false);
    }
  };

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  useEffect(() => {
    void loadPoolStatus();
  }, []);

  const handleTestPool = async (provider: 'gemini' | 'cloudflare') => {
    setTestingProvider(provider);
    setTestResult(null);
    try {
      const res = await testIntegrationPoolApi(provider);
      setTestResult({ type: 'ok', text: res.message });
      void loadPoolStatus();
    } catch (err) {
      setTestResult({
        type: 'err',
        text: err instanceof Error ? err.message : 'Pengujian koneksi pool gagal.',
      });
    } finally {
      setTestingProvider(null);
    }
  };

  const handleCopyEnvVar = async (varName: string) => {
    await navigator.clipboard.writeText(varName).catch(() => {});
    setCopiedVar(varName);
    setTimeout(() => setCopiedVar(null), 1500);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings({
      ...form,
      creatorInitial: (form.creatorInitial.trim().slice(0, 2) || 'R').toUpperCase(),
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 1800);
  };

  const handleExportJson = () => {
    const payload = JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        app: 'REMIX AI STUDIO v1.0',
        settings: form,
        projects,
      },
      null,
      2
    );
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'remix-ai-studio-backup.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as { projects?: Project[] };
        if (!Array.isArray(parsed.projects) || parsed.projects.length === 0) {
          setImportMessage('Format file backup tidak memiliki daftar proyek yang valid.');
          return;
        }
        onImportBackup(parsed.projects);
        setImportMessage(`Berhasil memulihkan ${parsed.projects.length} proyek dari backup.`);
      } catch {
        setImportMessage('Gagal membaca file JSON backup.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl font-bold text-white">Studio Settings & API Pool</h1>
        <p className="mt-1 text-sm text-slate-400">
          Kelola pool cadangan Google AI & Cloudflare Workers AI, konfigurasi generator studio,
          profil kreator, dan cadangan data lokal.
        </p>
      </div>

      {/* Multi-Account Cloudflare Workers & Google AI API Pool Manager (Server-Side Secrets) */}
      <section className="rounded-2xl border border-sky-400/24 bg-[#0B1427] p-6 space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-sky-400/12 pb-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-500/18 text-sky-400 border border-sky-400/25">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-white">
                Manajemen Pool API Google & Cloudflare Workers (Multi-Cadangan)
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Mendukung rotasi otomatis hingga 5 akun Google AI dan 5 Cloudflare Workers AI.
                Demi keamanan, seluruh API key &amp; Account ID dimasukkan melalui panel{' '}
                <strong className="text-sky-300">Settings &gt; Secrets</strong> di sisi server.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void loadPoolStatus()}
            disabled={loadingPool}
            className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/25 bg-[#071022] px-3.5 py-2 text-xs font-semibold text-sky-200 hover:border-sky-400/50 cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingPool ? 'animate-spin' : ''}`} />
            <span>Sinkronkan Status Server</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Google AI Key Pool */}
          <div className="rounded-xl border border-sky-400/16 bg-[#071022] p-4 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-white">
                <Sparkles className="h-4 w-4 text-sky-400" />
                <span>Pool Google AI (Gemini &amp; TTS)</span>
              </div>
              <span className="font-mono text-xs text-sky-300 tabular-nums">
                {poolStatus?.gemini.activeCount ?? 0} aktif
              </span>
            </div>

            <div className="space-y-2">
              {(poolStatus?.gemini.slots ?? [
                { slot: 'GEMINI_API_KEY', configured: false, inCooldown: false },
                { slot: 'GEMINI_API_KEY_2', configured: false, inCooldown: false },
                { slot: 'GEMINI_API_KEY_3', configured: false, inCooldown: false },
                { slot: 'GEMINI_API_KEY_4', configured: false, inCooldown: false },
                { slot: 'GEMINI_API_KEY_5', configured: false, inCooldown: false },
              ]).map((item, idx) => (
                <div
                  key={item.slot}
                  className="flex items-center justify-between gap-2 rounded-lg border border-sky-400/12 bg-[#0B1427] px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-mono text-[11px] font-semibold text-slate-200 truncate">
                      {item.slot}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {idx === 0 ? 'Key Utama' : `Key Cadangan #${idx + 1}`} ·{' '}
                      <span
                        className={
                          item.configured
                            ? item.inCooldown
                              ? 'text-amber-300'
                              : 'text-emerald-400'
                            : 'text-slate-500'
                        }
                      >
                        {item.configured
                          ? item.inCooldown
                            ? 'Cooldown Kuota'
                            : 'Terpasang di Server'
                          : 'Belum Diisi'}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopyEnvVar(item.slot)}
                    className="inline-flex items-center gap-1 rounded-md border border-sky-400/20 px-2 py-1 text-[11px] font-medium text-sky-300 hover:bg-sky-500/15 cursor-pointer shrink-0"
                  >
                    {copiedVar === item.slot ? (
                      <Check className="h-3 w-3 text-emerald-400" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    <span>{copiedVar === item.slot ? 'Tersalin' : 'Salin Nama'}</span>
                  </button>
                </div>
              ))}
            </div>

            <button
              type="button"
              disabled={testingProvider !== null}
              onClick={() => void handleTestPool('gemini')}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-sky-400/35 bg-sky-500/15 px-3.5 py-2 text-xs font-semibold text-sky-100 hover:bg-sky-500/25 disabled:opacity-60 cursor-pointer"
            >
              {testingProvider === 'gemini' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <ShieldCheck className="h-3.5 w-3.5 text-sky-300" />
              )}
              <span>Uji Koneksi Pool Google AI</span>
            </button>
          </div>

          {/* Cloudflare Workers AI Multi-Account Pool */}
          <div className="rounded-xl border border-amber-400/18 bg-[#071022] p-4 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-white">
                <Cloud className="h-4 w-4 text-amber-400" />
                <span>Pool Cloudflare Workers AI (FLUX / SDXL)</span>
              </div>
              <span className="font-mono text-xs text-amber-300 tabular-nums">
                {poolStatus?.cloudflare.activeCount ?? 0} worker aktif
              </span>
            </div>

            <div className="space-y-2">
              {(poolStatus?.cloudflare.slots ?? [
                {
                  slot: 'Cloudflare Worker #1',
                  envId: 'CLOUDFLARE_ACCOUNT_ID',
                  envToken: 'CLOUDFLARE_API_TOKEN',
                  configured: false,
                  inCooldown: false,
                },
                {
                  slot: 'Cloudflare Worker #2',
                  envId: 'CLOUDFLARE_ACCOUNT_ID_2',
                  envToken: 'CLOUDFLARE_API_TOKEN_2',
                  configured: false,
                  inCooldown: false,
                },
                {
                  slot: 'Cloudflare Worker #3',
                  envId: 'CLOUDFLARE_ACCOUNT_ID_3',
                  envToken: 'CLOUDFLARE_API_TOKEN_3',
                  configured: false,
                  inCooldown: false,
                },
                {
                  slot: 'Cloudflare Worker #4',
                  envId: 'CLOUDFLARE_ACCOUNT_ID_4',
                  envToken: 'CLOUDFLARE_API_TOKEN_4',
                  configured: false,
                  inCooldown: false,
                },
                {
                  slot: 'Cloudflare Worker #5',
                  envId: 'CLOUDFLARE_ACCOUNT_ID_5',
                  envToken: 'CLOUDFLARE_API_TOKEN_5',
                  configured: false,
                  inCooldown: false,
                },
              ]).map((item) => (
                <div
                  key={item.slot}
                  className="flex items-center justify-between gap-2 rounded-lg border border-sky-400/12 bg-[#0B1427] px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-200 truncate">{item.slot}</div>
                    <div className="font-mono text-[10px] text-slate-400 truncate">
                      {item.envId} + {item.envToken}
                    </div>
                    <div className="text-[11px]">
                      <span
                        className={
                          item.configured
                            ? item.inCooldown
                              ? 'text-amber-300'
                              : 'text-emerald-400'
                            : 'text-slate-500'
                        }
                      >
                        {item.configured
                          ? item.inCooldown
                            ? 'Cooldown Rate-Limit'
                            : 'Sinkron di Server'
                          : 'Belum Diisi'}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopyEnvVar(`${item.envId}\n${item.envToken}`)}
                    className="inline-flex items-center gap-1 rounded-md border border-amber-400/25 px-2 py-1 text-[11px] font-medium text-amber-300 hover:bg-amber-500/15 cursor-pointer shrink-0"
                  >
                    {copiedVar === `${item.envId}\n${item.envToken}` ? (
                      <Check className="h-3 w-3 text-emerald-400" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    <span>
                      {copiedVar === `${item.envId}\n${item.envToken}` ? 'Tersalin' : 'Salin Nama'}
                    </span>
                  </button>
                </div>
              ))}
            </div>

            <button
              type="button"
              disabled={testingProvider !== null}
              onClick={() => void handleTestPool('cloudflare')}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-amber-400/35 bg-amber-500/15 px-3.5 py-2 text-xs font-semibold text-amber-100 hover:bg-amber-500/25 disabled:opacity-60 cursor-pointer"
            >
              {testingProvider === 'cloudflare' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <ShieldCheck className="h-3.5 w-3.5 text-amber-300" />
              )}
              <span>Uji Koneksi Pool Cloudflare</span>
            </button>
          </div>
        </div>

        {testResult && (
          <div
            className={`rounded-xl border px-4 py-3 text-xs ${
              testResult.type === 'ok'
                ? 'border-emerald-400/35 bg-emerald-950/25 text-emerald-200'
                : 'border-rose-500/30 bg-rose-950/35 text-rose-200'
            }`}
          >
            {testResult.text}
          </div>
        )}

        <div className="rounded-xl border border-sky-400/12 bg-[#071022] px-4 py-3 text-[11px] leading-relaxed text-slate-400">
          <strong className="text-slate-200">Cara menambah Worker &amp; API cadangan:</strong> Buka
          menu <strong className="text-sky-300">Settings &gt; Secrets</strong> di AI Studio, lalu
          tambahkan pasangan nama variabel di atas (atau gunakan format ringkas{' '}
          <span className="font-mono text-amber-300">CLOUDFLARE_WORKERS_POOL</span> dengan nilai{' '}
          <span className="font-mono text-slate-300">accountId1:token1,accountId2:token2</span>{' '}
          dan <span className="font-mono text-sky-300">GEMINI_API_KEYS</span> untuk daftar key
          Google dipisah koma). Server akan otomatis berpindah ke cadangan berikutnya jika limit
          tercapai.
        </div>
      </section>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Google AI Image & Video Generator Settings */}
        <div className="rounded-2xl border border-sky-400/22 bg-[#0B1427] p-6 space-y-5">
          <div className="flex items-start justify-between gap-4 border-b border-sky-400/12 pb-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400 border border-sky-400/25">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-base font-bold text-white">
                  Generator Gambar & Video — Google AI
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  Seluruh optimasi prompt visual dan arahan animasi studio diselaraskan dengan
                  ekosistem Google AI (Gemini, Imagen & Veo).
                </p>
              </div>
            </div>
            <span className="text-xs font-mono text-sky-400 shrink-0">Provider: Google AI</span>
          </div>

          {/* Image Generator Sub-section */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-sky-300">
              <ImageIcon className="h-4 w-4" />
              <span>Pengaturan Image Generator (Google AI)</span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Target Generator Gambar
                </label>
                <select
                  value={form.googleImageEngine}
                  onChange={(e) =>
                    setForm({ ...form, googleImageEngine: e.target.value as GoogleImageEngine })
                  }
                  className="w-full rounded-xl border border-sky-400/20 bg-[#071022] px-3.5 py-2.5 text-xs text-white focus:border-sky-400 focus:outline-none"
                >
                  <option value="Google Imagen 3">Google Imagen 3</option>
                  <option value="Google Gemini Image">Google Gemini Image</option>
                  <option value="Google Whisk / ImageFX">Google Whisk / ImageFX</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Rasio Aspek Default
                </label>
                <select
                  value={form.googleImageAspectRatio}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      googleImageAspectRatio: e.target.value as StudioSettings['googleImageAspectRatio'],
                    })
                  }
                  className="w-full rounded-xl border border-sky-400/20 bg-[#071022] px-3.5 py-2.5 text-xs font-mono text-white focus:border-sky-400 focus:outline-none"
                >
                  <option value="9:16">9:16 (Shorts / Reels)</option>
                  <option value="16:9">16:9 (YouTube Landscape)</option>
                  <option value="1:1">1:1 (Square)</option>
                  <option value="4:3">4:3 (Classic Cinema)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Preset Pencahayaan
                </label>
                <select
                  value={form.googleImageLighting}
                  onChange={(e) => setForm({ ...form, googleImageLighting: e.target.value })}
                  className="w-full rounded-xl border border-sky-400/20 bg-[#071022] px-3.5 py-2.5 text-xs text-white focus:border-sky-400 focus:outline-none"
                >
                  {LIGHTING_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Cloudflare Workers AI Render Sub-section */}
          <div className="border-t border-sky-400/10 pt-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
                <Cloud className="h-4 w-4" />
                <span>Cloudflare Workers AI — Render Gambar Langsung</span>
              </div>
              <span className="font-mono text-[11px] text-slate-400">
                Server Proxy · Multi-Worker Failover
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 items-center">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Model Render Cloudflare Workers AI
                </label>
                <select
                  value={form.cloudflareImageModel}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      cloudflareImageModel: e.target.value as CloudflareImageModel,
                    })
                  }
                  className="w-full rounded-xl border border-sky-400/20 bg-[#071022] px-3.5 py-2.5 text-xs text-white focus:border-sky-400 focus:outline-none"
                >
                  <option value="@cf/black-forest-labs/flux-1-schnell">
                    FLUX.1 Schnell (Cepat & Detail Tinggi)
                  </option>
                  <option value="@cf/stabilityai/stable-diffusion-xl-base-1.0">
                    Stable Diffusion XL Base 1.0
                  </option>
                  <option value="@cf/bytedance/stable-diffusion-xl-lightning">
                    SDXL Lightning (Ultra Cepat)
                  </option>
                  <option value="@cf/lykon/dreamshaper-8-lcm">
                    DreamShaper 8 LCM (Gaya Animasi)
                  </option>
                </select>
              </div>

              <div className="rounded-xl border border-sky-400/12 bg-[#071022] p-3 text-[11px] leading-relaxed text-slate-400">
                Integrasi opsional tambahan di <strong className="text-slate-200">Settings &gt; Secrets</strong>:{' '}
                <span className="font-mono text-emerald-300">ELEVENLABS_API_KEY</span> (
                {poolStatus?.optional.elevenlabs ? 'Aktif' : 'Belum diisi'}),{' '}
                <span className="font-mono text-violet-300">MAKE_WEBHOOK_URL</span> (
                {poolStatus?.optional.makeWebhook ? 'Aktif' : 'Belum diisi'}), dan{' '}
                <span className="font-mono text-sky-300">TELEGRAM_BOT_TOKEN</span> +{' '}
                <span className="font-mono text-sky-300">TELEGRAM_CHAT_ID</span> (
                {poolStatus?.optional.telegramBot ? 'Aktif' : 'Belum diisi'}).
              </div>
            </div>
          </div>

          <div className="border-t border-sky-400/10" />

          {/* Video Generator Sub-section */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300">
              <Clapperboard className="h-4 w-4" />
              <span>Pengaturan Video Generator (Google AI)</span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Target Generator Video
                </label>
                <select
                  value={form.googleVideoEngine}
                  onChange={(e) =>
                    setForm({ ...form, googleVideoEngine: e.target.value as GoogleVideoEngine })
                  }
                  className="w-full rounded-xl border border-sky-400/20 bg-[#071022] px-3.5 py-2.5 text-xs text-white focus:border-sky-400 focus:outline-none"
                >
                  <option value="Google Veo">Google Veo</option>
                  <option value="Google Flow (Veo)">Google Flow (Veo)</option>
                  <option value="Google AI Video">Google AI Video</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Intensitas Gerakan Default
                </label>
                <select
                  value={form.googleVideoMotion}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      googleVideoMotion: e.target.value as StudioSettings['googleVideoMotion'],
                    })
                  }
                  className="w-full rounded-xl border border-sky-400/20 bg-[#071022] px-3.5 py-2.5 text-xs text-white focus:border-sky-400 focus:outline-none"
                >
                  <option value="Subtle Cinematic">Subtle Cinematic</option>
                  <option value="Medium Cinematic">Medium Cinematic</option>
                  <option value="High Action Dynamic">High Action Dynamic</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Durasi Klip Default
                </label>
                <select
                  value={form.googleVideoClipDuration}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      googleVideoClipDuration: e.target.value as StudioSettings['googleVideoClipDuration'],
                    })
                  }
                  className="w-full rounded-xl border border-sky-400/20 bg-[#071022] px-3.5 py-2.5 text-xs font-mono text-white focus:border-sky-400 focus:outline-none"
                >
                  <option value="5s">5 detik / klip</option>
                  <option value="8s">8 detik / klip</option>
                  <option value="10s">10 detik / klip</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Creator & Project Defaults */}
        <div className="rounded-2xl border border-sky-400/16 bg-[#0B1427] p-6 space-y-5">
          <h2 className="font-display text-base font-bold text-white">Preferensi Kreator & Proyek</h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Nama Kreator / Studio
              </label>
              <input
                type="text"
                value={form.creatorName}
                onChange={(e) => setForm({ ...form, creatorName: e.target.value })}
                className="w-full rounded-xl border border-sky-400/20 bg-[#071022] px-3.5 py-2.5 text-sm text-white focus:border-sky-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Inisial Avatar
              </label>
              <input
                type="text"
                maxLength={2}
                value={form.creatorInitial}
                onChange={(e) => setForm({ ...form, creatorInitial: e.target.value })}
                className="w-full rounded-xl border border-sky-400/20 bg-[#071022] px-3.5 py-2.5 text-sm font-bold uppercase text-white focus:border-sky-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Bahasa Output AI
              </label>
              <select
                value={form.outputLanguage}
                onChange={(e) =>
                  setForm({ ...form, outputLanguage: e.target.value as 'id' | 'en' })
                }
                className="w-full rounded-xl border border-sky-400/20 bg-[#071022] px-3.5 py-2.5 text-sm text-white focus:border-sky-400 focus:outline-none"
              >
                <option value="id">Bahasa Indonesia</option>
                <option value="en">English</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Platform Default
              </label>
              <select
                value={form.defaultPlatform}
                onChange={(e) =>
                  setForm({ ...form, defaultPlatform: e.target.value as PlatformTarget })
                }
                className="w-full rounded-xl border border-sky-400/20 bg-[#071022] px-3.5 py-2.5 text-sm text-white focus:border-sky-400 focus:outline-none"
              >
                <option value="YouTube Shorts">YouTube Shorts</option>
                <option value="TikTok">TikTok</option>
                <option value="Instagram Reels">Instagram Reels</option>
                <option value="YouTube 16:9">YouTube 16:9</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Durasi Default
              </label>
              <select
                value={form.defaultDurationSec}
                onChange={(e) =>
                  setForm({ ...form, defaultDurationSec: Number(e.target.value) })
                }
                className="w-full rounded-xl border border-sky-400/20 bg-[#071022] px-3.5 py-2.5 text-sm font-mono text-white focus:border-sky-400 focus:outline-none"
              >
                <option value={30}>30 sec</option>
                <option value={45}>45 sec</option>
                <option value={60}>60 sec</option>
                <option value={90}>90 sec</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Gaya Visual Default
            </label>
            <input
              type="text"
              value={form.defaultVisualStyle}
              onChange={(e) => setForm({ ...form, defaultVisualStyle: e.target.value })}
              className="w-full rounded-xl border border-sky-400/20 bg-[#071022] px-3.5 py-2.5 text-sm text-white focus:border-sky-400 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end pt-2">
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-sky-400 to-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:brightness-110 cursor-pointer"
            >
              {saved ? (
                <>
                  <Check className="h-4 w-4" />
                  <span>Pengaturan Disimpan</span>
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  <span>Simpan Pengaturan</span>
                </>
              )}
            </button>
          </div>
        </div>
      </form>

      {/* Local Data Backup & Reset */}
      <div className="rounded-2xl border border-sky-400/16 bg-[#0B1427] p-6 space-y-4">
        <h2 className="font-display text-base font-bold text-white">Manajemen Data Lokal</h2>
        <p className="text-xs text-slate-400 leading-relaxed">
          Seluruh proyek, naskah, storyboard, dan prompt Anda tersimpan secara privat di perangkat
          ini. Anda dapat mengekspor cadangan JSON kapan saja.
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-2 rounded-xl border border-sky-400/25 bg-[#071022] px-4 py-2.5 text-xs font-semibold text-sky-200 hover:border-sky-400/50 cursor-pointer"
          >
            <Download className="h-4 w-4 text-sky-400" />
            <span>Ekspor Backup JSON</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-xl border border-sky-400/25 bg-[#071022] px-4 py-2.5 text-xs font-semibold text-slate-200 hover:border-sky-400/50 cursor-pointer"
          >
            <Upload className="h-4 w-4 text-sky-400" />
            <span>Impor Backup JSON</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImportFile}
            className="hidden"
          />

          <button
            type="button"
            onClick={onResetDemoData}
            className="inline-flex items-center gap-2 rounded-xl border border-rose-500/25 bg-rose-950/20 px-4 py-2.5 text-xs font-semibold text-rose-300 hover:bg-rose-950/40 cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Reset ke Data Awal</span>
          </button>
        </div>

        {importMessage && <p className="text-xs text-sky-300">{importMessage}</p>}
      </div>

      {/* GitHub, Cloudflare Pages & PWA Deployment Hub */}
      <div className="rounded-2xl border border-sky-400/20 bg-[#0B1427] p-6 space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-sky-400/12 pb-4">
          <div>
            <h2 className="font-display text-base font-bold text-white">
              Integrasi GitHub, Cloudflare Pages & Install PWA
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Konfigurasi otomatis (wrangler.toml, GitHub Actions, SPA redirects, dan manifest PWA)
              sudah disiapkan di repositori proyek ini.
            </p>
          </div>
          <PWAInstallButton showGuideFallback />
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 text-xs">
          <div className="rounded-xl border border-sky-400/14 bg-[#071022] p-4 space-y-2">
            <div className="font-display text-sm font-bold text-sky-300">
              1. Hubungkan ke GitHub
            </div>
            <p className="text-slate-400 leading-relaxed">
              Push seluruh proyek ini ke repositori GitHub Anda. File workflow{' '}
              <code className="font-mono text-sky-200">.github/workflows/deploy-cloudflare.yml</code>{' '}
              sudah siap menjalankan build & deploy otomatis setiap kali Anda push ke branch{' '}
              <code className="font-mono text-slate-200">main</code>.
            </p>
            <button
              type="button"
              onClick={() =>
                handleCopyEnvVar(
                  'git init && git add . && git commit -m "Deploy REMIX AI STUDIO" && git branch -M main'
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/25 bg-[#0B1427] px-2.5 py-1.5 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/15 cursor-pointer"
            >
              {copiedVar ===
              'git init && git add . && git commit -m "Deploy REMIX AI STUDIO" && git branch -M main' ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>Salin Perintah Git Awal</span>
            </button>
          </div>

          <div className="rounded-xl border border-amber-400/18 bg-[#071022] p-4 space-y-2">
            <div className="font-display text-sm font-bold text-amber-300">
              2. Sinkron ke Cloudflare Pages
            </div>
            <p className="text-slate-400 leading-relaxed">
              Di <strong>GitHub → Settings → Secrets → Actions</strong>, tambahkan 2 secret:{' '}
              <code className="font-mono text-amber-200">CLOUDFLARE_API_TOKEN</code> dan{' '}
              <code className="font-mono text-amber-200">CLOUDFLARE_ACCOUNT_ID</code>. Atau hubungkan
              langsung di <strong>Cloudflare Dashboard → Workers & Pages → Connect to Git</strong>{' '}
              dengan perintah build <code className="font-mono text-slate-200">npm run build</code>{' '}
              dan folder output <code className="font-mono text-slate-200">dist</code>.
            </p>
          </div>

          <div className="rounded-xl border border-emerald-400/18 bg-[#071022] p-4 space-y-2">
            <div className="font-display text-sm font-bold text-emerald-300">
              3. Login Google di Domain Cloudflare
            </div>
            <p className="text-slate-400 leading-relaxed">
              Setelah domain <code className="font-mono text-emerald-200">*.pages.dev</code> atau
              domain kustom aktif, tambahkan domain tersebut ke{' '}
              <strong>
                Firebase Console ({getFirebaseProjectInfo().projectId}) → Authentication → Settings
                → Authorized domains
              </strong>
              . Akun pemilik utama tetap terkunci pada{' '}
              <code className="font-mono text-slate-200">{OWNER_EMAIL}</code>.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
