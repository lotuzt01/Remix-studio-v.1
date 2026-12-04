import { useState } from 'react';
import {
  Check,
  Clapperboard,
  Copy,
  FileText,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  Lightbulb,
  Rocket,
  X,
} from 'lucide-react';
import { STUDIO_ASSETS, STUDIO_TEMPLATES } from '../data/initialStudioData';
import {
  AUDIENCE_OPTIONS,
  CONTENT_THEME_PRESETS,
  SUBTITLE_LANGUAGES,
  VIDEO_DURATION_OPTIONS,
} from '../data/productionConfig';
import { findVisualStyleModel, VISUAL_STYLE_MODELS } from '../data/visualStyles';
import type {
  ActivityLogItem,
  AudienceRating,
  PlatformTarget,
  StudioTemplate,
  SubtitleLanguageCode,
} from '../types/studio';
import { ProjectThumbnail } from './ProjectThumbnail';

interface ModalShellProps {
  title: string;
  subtitle?: string;
  onClose: () => void;
  maxWidth?: string;
  children: React.ReactNode;
}

function ModalShell({
  title,
  subtitle,
  onClose,
  maxWidth = 'max-w-xl',
  children,
}: ModalShellProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        className={`relative z-10 w-full ${maxWidth} max-h-[88vh] flex flex-col overflow-hidden rounded-2xl border border-sky-400/22 bg-[#0B152A] shadow-2xl`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-sky-400/12 px-6 py-4">
          <div>
            <h2 className="font-display text-lg font-bold text-white">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-slate-400">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="overflow-y-auto p-6">{children}</div>
      </div>
    </div>
  );
}

interface CreateProjectModalProps {
  defaultPlatform: PlatformTarget;
  defaultDurationSec: number;
  defaultVisualStyle: string;
  onClose: () => void;
  onCreate: (input: {
    title: string;
    description: string;
    platform: PlatformTarget;
    durationSec: number;
    visualStyle: string;
    aspectRatio: '9:16' | '16:9' | '1:1';
    thumbnailUrl?: string;
    audienceRating?: AudienceRating;
    contentTheme?: string;
    subtitleLanguage?: SubtitleLanguageCode;
  }) => void;
}

const COVER_CHOICES = [
  { label: 'Default Studio', url: '' },
  { label: 'Sports 3D', url: STUDIO_ASSETS.zidane },
  { label: 'Samurai Eclipse', url: STUDIO_ASSETS.samurai },
  { label: 'Mars Sci-Fi', url: STUDIO_ASSETS.mars },
  { label: 'Jakarta 2099', url: STUDIO_ASSETS.jakarta },
];

export function CreateProjectModal({
  defaultPlatform,
  defaultDurationSec,
  defaultVisualStyle,
  onClose,
  onCreate,
}: CreateProjectModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [platform, setPlatform] = useState<PlatformTarget>(defaultPlatform);
  const [durationSec, setDurationSec] = useState(Math.max(60, defaultDurationSec));
  const [visualStyle, setVisualStyle] = useState(defaultVisualStyle);
  const [contentTheme, setContentTheme] = useState(CONTENT_THEME_PRESETS[1].id);
  const [audienceRating, setAudienceRating] = useState<AudienceRating>('teen');
  const [subtitleLanguage, setSubtitleLanguage] = useState<SubtitleLanguageCode>('id');
  const [thumbnailUrl, setThumbnailUrl] = useState<string>('');
  const [error, setError] = useState('');

  const handleSelectTheme = (themeId: string) => {
    setContentTheme(themeId);
    const preset = CONTENT_THEME_PRESETS.find((t) => t.id === themeId);
    if (!preset) return;
    setAudienceRating(preset.defaultAudience);
    setPlatform(preset.defaultPlatform);
    setDurationSec(preset.defaultDurationSec);
    setVisualStyle(findVisualStyleModel(preset.defaultVisualStyleId).promptValue);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Judul proyek wajib diisi.');
      return;
    }
    const aspectRatio = platform === 'YouTube 16:9' ? '16:9' : '9:16';
    onCreate({
      title: title.trim(),
      description:
        description.trim() || 'Proyek animasi video AI baru di REMIX AI STUDIO.',
      platform,
      durationSec: Math.max(60, Math.min(3600, durationSec)),
      visualStyle,
      aspectRatio,
      thumbnailUrl: thumbnailUrl || undefined,
      audienceRating,
      contentTheme,
      subtitleLanguage,
    });
  };

  return (
    <ModalShell
      title="Create New Project"
      subtitle="Atur tema video, kategori audiens (Anak/Dewasa), durasi 1 menit–1 jam, dan bahasa subtitle sebelum produksi."
      onClose={onClose}
      maxWidth="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1.5">
            Judul Proyek
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              setError('');
            }}
            placeholder="Contoh: Legenda Gajah Mada — Sumpah Palapa"
            className="w-full rounded-xl border border-sky-400/20 bg-[#071022] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
          />
          {error && <p className="mt-1 text-xs text-rose-400">{error}</p>}
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1.5">
            Ringkasan Cerita
          </label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Premis singkat 1-2 kalimat tentang video animasi ini..."
            className="w-full rounded-xl border border-sky-400/20 bg-[#071022] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none resize-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Tema / Jenis Konten Video
            </label>
            <select
              value={contentTheme}
              onChange={(e) => handleSelectTheme(e.target.value)}
              className="w-full rounded-xl border border-sky-400/20 bg-[#071022] px-3.5 py-2.5 text-xs text-white focus:border-sky-400 focus:outline-none"
            >
              {CONTENT_THEME_PRESETS.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Kategori Konten (Anak-Anak / Dewasa)
            </label>
            <select
              value={audienceRating}
              onChange={(e) => setAudienceRating(e.target.value as AudienceRating)}
              className="w-full rounded-xl border border-sky-400/20 bg-[#071022] px-3.5 py-2.5 text-xs text-white focus:border-sky-400 focus:outline-none"
            >
              {AUDIENCE_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label} ({opt.ageTag})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Platform Target
            </label>
            <select
              value={platform}
              onChange={(e) => setPlatform(e.target.value as PlatformTarget)}
              className="w-full rounded-xl border border-sky-400/20 bg-[#071022] px-3.5 py-2.5 text-xs text-white focus:border-sky-400 focus:outline-none"
            >
              <option value="YouTube Shorts">YouTube Shorts</option>
              <option value="TikTok">TikTok</option>
              <option value="Instagram Reels">Instagram Reels</option>
              <option value="YouTube 16:9">YouTube 16:9</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Durasi Video (1 mnt – 1 jam)
            </label>
            <div className="flex items-center gap-1.5">
              <select
                value={
                  VIDEO_DURATION_OPTIONS.some((d) => d.seconds === durationSec)
                    ? durationSec
                    : 60
                }
                onChange={(e) => setDurationSec(Number(e.target.value))}
                className="flex-1 min-w-0 rounded-xl border border-sky-400/20 bg-[#071022] px-2.5 py-2.5 text-xs text-white focus:border-sky-400 focus:outline-none font-mono"
              >
                {VIDEO_DURATION_OPTIONS.map((d) => (
                  <option key={d.seconds} value={d.seconds}>
                    {d.shortLabel}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={1}
                max={60}
                aria-label="Durasi custom dalam menit"
                value={Math.max(1, Math.min(60, Math.round(durationSec / 60)))}
                onChange={(e) => {
                  const mins = Math.max(1, Math.min(60, Number(e.target.value) || 1));
                  setDurationSec(mins * 60);
                }}
                className="w-14 rounded-xl border border-sky-400/20 bg-[#071022] px-2 py-2.5 text-center font-mono text-xs text-sky-300 tabular-nums focus:border-sky-400 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Bahasa Subtitle Video
            </label>
            <select
              value={subtitleLanguage}
              onChange={(e) => setSubtitleLanguage(e.target.value as SubtitleLanguageCode)}
              className="w-full rounded-xl border border-sky-400/20 bg-[#071022] px-3 py-2.5 text-xs text-white focus:border-sky-400 focus:outline-none"
            >
              {SUBTITLE_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.label} ({lang.nativeLabel})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1.5">
            Model Gaya Visual (2D, 3D, Anime, Clay, Cinema, Realistis, dll.)
          </label>
          <select
            value={visualStyle}
            onChange={(e) => setVisualStyle(e.target.value)}
            className="w-full rounded-xl border border-sky-400/20 bg-[#071022] px-3.5 py-2.5 text-xs text-white focus:border-sky-400 focus:outline-none"
          >
            {VISUAL_STYLE_MODELS.map((m) => (
              <option key={m.id} value={m.promptValue}>
                {m.label} — {m.promptValue}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-2">
            Visual Cover Referensi (Opsional)
          </label>
          <div className="grid grid-cols-5 gap-2">
            {COVER_CHOICES.map((choice) => {
              const active = thumbnailUrl === choice.url;
              return (
                <button
                  key={choice.label}
                  type="button"
                  onClick={() => setThumbnailUrl(choice.url)}
                  className={`overflow-hidden rounded-xl border p-1 text-center transition cursor-pointer ${
                    active
                      ? 'border-sky-400 bg-sky-500/15'
                      : 'border-sky-400/15 bg-[#071022] hover:border-sky-400/35'
                  }`}
                >
                  <div className="h-12 w-full overflow-hidden rounded-lg bg-slate-900">
                    {choice.url ? (
                      <img
                        src={choice.url}
                        alt={choice.label}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-sky-400">
                        <Clapperboard className="h-4 w-4" />
                      </div>
                    )}
                  </div>
                  <span className="mt-1 block truncate text-[10px] text-slate-300">
                    {choice.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-sky-400/10">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            className="rounded-xl bg-gradient-to-r from-sky-400 to-blue-600 px-5 py-2 text-sm font-semibold text-white hover:brightness-110 cursor-pointer"
          >
            Buat Proyek
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

export function TemplatesModal({
  onClose,
  onUseTemplate,
}: {
  onClose: () => void;
  onUseTemplate: (template: StudioTemplate) => void;
}) {
  return (
    <ModalShell
      title="Studio Video Templates"
      subtitle="Pilih blueprint cerita siap pakai untuk mempercepat produksi animasi AI Anda."
      onClose={onClose}
      maxWidth="max-w-3xl"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {STUDIO_TEMPLATES.map((tpl) => (
          <div
            key={tpl.id}
            className="flex flex-col overflow-hidden rounded-xl border border-sky-400/16 bg-[#081022]"
          >
            <div className="h-32 overflow-hidden bg-slate-900">
              <ProjectThumbnail
                src={tpl.thumbnailUrl}
                alt={tpl.name}
                title={tpl.name}
                accentGradient={tpl.accentGradient}
              />
            </div>
            <div className="flex flex-1 flex-col justify-between p-4">
              <div>
                <div className="text-xs text-sky-400 font-medium">
                  {tpl.category} · {tpl.platform} · {tpl.durationSec}s
                </div>
                <h3 className="mt-1 font-display text-base font-bold text-white">{tpl.name}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{tpl.description}</p>
              </div>
              <button
                type="button"
                onClick={() => onUseTemplate(tpl)}
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-sky-500/18 border border-sky-400/35 px-3 py-2 text-xs font-semibold text-sky-200 hover:bg-sky-500/28 transition cursor-pointer"
              >
                <Layers className="h-3.5 w-3.5" />
                <span>Gunakan Template Ini</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </ModalShell>
  );
}

const ASSET_ITEMS = [
  {
    id: 'a1',
    title: 'Zidane 1998 — Stadium Triumph Keyframe',
    style: '3D Stylized Pixar-Cinematic · 4:3',
    url: STUDIO_ASSETS.zidane,
    prompt:
      'Stylized 3D animated portrait of bald French football legend in royal blue #10 jersey raising the golden trophy under night stadium floodlights with falling confetti.',
  },
  {
    id: 'a2',
    title: 'Samurai Eclipse — Kyoto Rooftop',
    style: '3D Stylized Anime-Cinematic · 4:3',
    url: STUDIO_ASSETS.samurai,
    prompt:
      'Stylized 3D animated samurai silhouetted on a curved Kyoto temple roof facing a glowing golden solar eclipse with drifting mist and embers.',
  },
  {
    id: 'a3',
    title: 'Mars Odyssey — Valles Marineris Beacon',
    style: 'Sci-Fi Feature Animation · 4:3',
    url: STUDIO_ASSETS.mars,
    prompt:
      'Stylized 3D sci-fi astronaut standing on red Martian cliff overlooking a glowing blue terraforming beacon at dusk.',
  },
  {
    id: 'a4',
    title: 'Jakarta 2099 — Tropical Sky-City',
    style: 'Futuristic 3D Concept Art · 4:3',
    url: STUDIO_ASSETS.jakarta,
    prompt:
      'Stylized 3D animated futuristic tropical metropolis with glowing skybridges, glass towers, and flying shuttles over a twilight bay.',
  },
];

export function AssetsModal({ onClose }: { onClose: () => void }) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  return (
    <ModalShell
      title="My Assets & Visual References"
      subtitle="Koleksi keyframe visual dan prompt referensi di studio lokal Anda."
      onClose={onClose}
      maxWidth="max-w-3xl"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {ASSET_ITEMS.map((asset) => (
          <div
            key={asset.id}
            className="overflow-hidden rounded-xl border border-sky-400/16 bg-[#081022]"
          >
            <div className="h-40 overflow-hidden bg-slate-900">
              <img
                src={asset.url}
                alt={asset.title}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="p-4">
              <h3 className="font-display text-sm font-bold text-white">{asset.title}</h3>
              <div className="mt-0.5 text-xs text-slate-400">{asset.style}</div>
              <p className="mt-2 line-clamp-2 text-xs text-slate-300/85">{asset.prompt}</p>
              <button
                type="button"
                onClick={() => handleCopy(asset.id, asset.prompt)}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-sky-400/25 bg-sky-500/10 px-3 py-1.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/20 cursor-pointer"
              >
                {copiedId === asset.id ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Prompt Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Salin Referensi Prompt</span>
                  </>
                )}
              </button>
            </div>
          </div>
        ))}
      </div>
    </ModalShell>
  );
}

export function ActivityModal({
  activities,
  onClose,
}: {
  activities: ActivityLogItem[];
  onClose: () => void;
}) {
  return (
    <ModalShell
      title="Riwayat Aktivitas Studio"
      subtitle="Seluruh pembaruan proyek, naskah, storyboard, dan generasi AI terbaru."
      onClose={onClose}
    >
      <div className="divide-y divide-sky-400/10">
        {activities.map((item) => (
          <div key={item.id} className="flex items-start justify-between gap-4 py-3 first:pt-0">
            <p className="text-sm text-slate-200">{item.message}</p>
            <span className="shrink-0 font-mono text-xs text-slate-400 tabular-nums">
              {item.timestampLabel}
            </span>
          </div>
        ))}
      </div>
    </ModalShell>
  );
}

export function HelpModal({ onClose }: { onClose: () => void }) {
  const steps = [
    {
      icon: Lightbulb,
      title: '1. Ide Cerita (Idea Generator)',
      desc: 'Masukkan tema, tokoh, atau peristiwa bersejarah untuk menghasilkan 4 konsep cerita viral beserta hook 3 detik pertama.',
    },
    {
      icon: FileText,
      title: '2. Naskah (Script Writer)',
      desc: 'Susun narasi voiceover terstruktur (Hook, Isi, Klimaks, CTA) yang sesuai dengan durasi video target Anda.',
    },
    {
      icon: LayoutGrid,
      title: '3. Storyboard (Storyboard Studio)',
      desc: 'Pecah naskah menjadi daftar adegan lengkap dengan tipe shot, gerakan kamera, durasi detik, dan catatan audio/SFX.',
    },
    {
      icon: ImageIcon,
      title: '4. Gambar (Image Prompt)',
      desc: 'Hasilkan prompt gambar bahasa Inggris yang konsisten untuk Midjourney, Flux, atau Imagen berdasarkan setiap adegan storyboard.',
    },
    {
      icon: Clapperboard,
      title: '5. Video (Video Prompt)',
      desc: 'Ubah adegan menjadi arahan gerak kamera dan animasi untuk Veo, Kling, atau Runway Gen-3.',
    },
    {
      icon: Rocket,
      title: '6. Publikasi (Publishing Studio)',
      desc: 'Siapkan judul CTR tinggi, deskripsi SEO, hashtag, teks thumbnail, dan ekspor paket produksi lengkap.',
    },
  ];

  return (
    <ModalShell
      title="Panduan Alur Kerja — Idea to Animation"
      subtitle="6 langkah terpadu di REMIX AI STUDIO v1.0 untuk memproduksi video animasi AI."
      onClose={onClose}
      maxWidth="max-w-2xl"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {steps.map((s) => {
          const Icon = s.icon;
          return (
            <div
              key={s.title}
              className="rounded-xl border border-sky-400/14 bg-[#081022] p-4"
            >
              <div className="flex items-center gap-2.5 text-sky-400">
                <Icon className="h-4 w-4 shrink-0" />
                <h3 className="font-display text-sm font-bold text-white">{s.title}</h3>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">{s.desc}</p>
            </div>
          );
        })}
      </div>
    </ModalShell>
  );
}

export function AboutModal({ onClose }: { onClose: () => void }) {
  return (
    <ModalShell
      title="Tentang REMIX AI STUDIO v1.0"
      subtitle="Personal Edition · Idea to Animation System"
      onClose={onClose}
    >
      <div className="space-y-4 text-sm leading-relaxed text-slate-300">
        <p>
          <strong className="text-white">REMIX AI STUDIO v1.0</strong> adalah ruang kerja
          produksi video animasi AI terpadu yang dirancang untuk kreator tunggal. Mulai dari
          eksplorasi ide cerita, penulisan naskah voiceover, perancangan storyboard, penyusunan
          image prompt, arahan video prompt, hingga paket publikasi YouTube Shorts, TikTok, dan
          Reels.
        </p>
        <div className="rounded-xl border border-sky-400/14 bg-[#081022] p-4 text-xs text-slate-400 space-y-1.5">
          <div>
            <span className="text-slate-200 font-semibold">Edisi:</span> Personal Edition (Private ·
            Single User)
          </div>
          <div>
            <span className="text-slate-200 font-semibold">Penyimpanan Proyek:</span> Tersimpan
            otomatis secara lokal di browser dengan fitur ekspor & impor JSON di menu Settings.
          </div>
          <div>
            <span className="text-slate-200 font-semibold">Alur Produksi:</span> 6 Tahap Idea →
            Script → Storyboard → Image Prompt → Video Prompt → Publish.
          </div>
        </div>
      </div>
    </ModalShell>
  );
}
