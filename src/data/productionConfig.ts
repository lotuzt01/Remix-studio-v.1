import type {
  AudienceRating,
  BgmPreset,
  CharacterLockConfig,
  PlatformTarget,
  SubtitleLanguageCode,
  TransitionSfxPreset,
  VisualColorFilter,
} from '../types/studio';

export interface DurationOption {
  seconds: number;
  label: string;
  shortLabel: string;
  category: 'short' | 'long';
}

export const VIDEO_DURATION_OPTIONS: DurationOption[] = [
  { seconds: 60, label: '1 Menit (60 detik)', shortLabel: '1 mnt', category: 'short' },
  { seconds: 180, label: '3 Menit', shortLabel: '3 mnt', category: 'long' },
  { seconds: 300, label: '5 Menit', shortLabel: '5 mnt', category: 'long' },
  { seconds: 600, label: '10 Menit', shortLabel: '10 mnt', category: 'long' },
  { seconds: 900, label: '15 Menit', shortLabel: '15 mnt', category: 'long' },
  { seconds: 1200, label: '20 Menit', shortLabel: '20 mnt', category: 'long' },
  { seconds: 1800, label: '30 Menit (Setengah Jam)', shortLabel: '30 mnt', category: 'long' },
  { seconds: 2700, label: '45 Menit', shortLabel: '45 mnt', category: 'long' },
  { seconds: 3600, label: '60 Menit (1 Jam Maksimal)', shortLabel: '1 jam', category: 'long' },
];

export function formatDurationLabel(seconds: number): string {
  const safe = Math.max(15, Math.min(3600, Math.round(seconds || 60)));
  if (safe < 60) return `${safe} detik`;
  if (safe === 3600) return '1 jam (60 menit)';
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return rem === 0 ? `${mins} menit` : `${mins}m ${rem}d`;
}

export interface AudienceOption {
  id: AudienceRating;
  label: string;
  ageTag: string;
  description: string;
  promptRule: string;
}

export const AUDIENCE_OPTIONS: AudienceOption[] = [
  {
    id: 'kids',
    label: 'Anak-Anak',
    ageTag: 'Semua Umur · Ramah Anak',
    description: 'Ceria, edukatif, bahasa sederhana, warna cerah, 100% aman untuk keluarga & anak.',
    promptRule:
      'KONTEN KHUSUS ANAK-ANAK (Kids Safe): Gunakan bahasa ceria, ramah, mudah dipahami anak, penuh pesan moral positif, visual cerah & bersahabat, dilarang keras menampilkan kekerasan, horor, atau tema dewasa.',
  },
  {
    id: 'teen',
    label: 'Remaja & Umum',
    ageTag: '13+ · Dinamis',
    description: 'Gaya bahasa segar, ritme cepat, seru, dan inspiratif untuk audiens luas.',
    promptRule:
      'KONTEN REMAJA & UMUM (13+): Gunakan bahasa modern, energik, emosional, pacing cepat dan menarik, tetap aman untuk semua platform.',
  },
  {
    id: 'adult',
    label: 'Dewasa & Profesional',
    ageTag: '18+ · Mendalam & Matang',
    description: 'Narasi berbobot, sinematik serius, bisnis, dokumenter mendalam, atau misteri dewasa.',
    promptRule:
      'KONTEN DEWASA & PROFESIONAL (18+): Gunakan kedalaman narasi matang, analisis tajam, konflik emosional atau bisnis/investigasi serius yang realistis dan sinematik.',
  },
];

export interface SubtitleLanguageOption {
  code: SubtitleLanguageCode;
  label: string;
  nativeLabel: string;
  rtl?: boolean;
}

export const SUBTITLE_LANGUAGES: SubtitleLanguageOption[] = [
  { code: 'id', label: 'Bahasa Indonesia', nativeLabel: 'Indonesia' },
  { code: 'en', label: 'English', nativeLabel: 'English' },
  { code: 'ms', label: 'Bahasa Melayu', nativeLabel: 'Melayu' },
  { code: 'ja', label: 'Jepang', nativeLabel: '日本語' },
  { code: 'ko', label: 'Korea', nativeLabel: '한국어' },
  { code: 'ar', label: 'Arab', nativeLabel: 'العربية', rtl: true },
  { code: 'zh', label: 'Mandarin', nativeLabel: '中文' },
  { code: 'es', label: 'Spanyol', nativeLabel: 'Español' },
  { code: 'fr', label: 'Prancis', nativeLabel: 'Français' },
  { code: 'de', label: 'Jerman', nativeLabel: 'Deutsch' },
];

export function getSubtitleLanguageOption(code?: string): SubtitleLanguageOption {
  return SUBTITLE_LANGUAGES.find((l) => l.code === code) ?? SUBTITLE_LANGUAGES[0];
}

export interface ContentThemePreset {
  id: string;
  label: string;
  category: string;
  description: string;
  defaultAudience: AudienceRating;
  defaultPlatform: PlatformTarget;
  defaultDurationSec: number;
  defaultVisualStyleId: string;
  defaultTone: string;
  defaultColorFilter: VisualColorFilter;
  defaultBgm: BgmPreset;
  defaultSfx: TransitionSfxPreset;
}

export const CONTENT_THEME_PRESETS: ContentThemePreset[] = [
  {
    id: 'dongeng-anak',
    label: 'Dongeng & Edukasi Anak',
    category: 'Anak-Anak',
    description: 'Cerita fabel, petualangan karakter lucu, dan pelajaran moral ramah anak.',
    defaultAudience: 'kids',
    defaultPlatform: 'YouTube 16:9',
    defaultDurationSec: 300,
    defaultVisualStyleId: '3d-pixar',
    defaultTone: 'Ceria, Hangat & Edukatif',
    defaultColorFilter: 'vivid-pop',
    defaultBgm: 'lo-fi-chill',
    defaultSfx: 'pop-chime',
  },
  {
    id: 'storytelling-sinematik',
    label: 'Film Pendek & Storytelling',
    category: 'Sinematik',
    description: 'Alur drama sinematik, biografi tokoh, dan kisah inspiratif penuh emosi.',
    defaultAudience: 'teen',
    defaultPlatform: 'YouTube Shorts',
    defaultDurationSec: 60,
    defaultVisualStyleId: 'cinema',
    defaultTone: 'Dramatis & Epik',
    defaultColorFilter: 'cinema-teal-orange',
    defaultBgm: 'cinematic-pad',
    defaultSfx: 'whoosh',
  },
  {
    id: 'edukasi-sains',
    label: 'Edukasi, Fakta & Sains',
    category: 'Edukasi',
    description: 'Penjelasan visual terstruktur tentang teknologi, sains, dan fakta unik dunia.',
    defaultAudience: 'teen',
    defaultPlatform: 'YouTube 16:9',
    defaultDurationSec: 600,
    defaultVisualStyleId: '2d-illustration',
    defaultTone: 'Informatif & Menarik',
    defaultColorFilter: 'warm-golden',
    defaultBgm: 'lo-fi-chill',
    defaultSfx: 'pop-chime',
  },
  {
    id: 'iklan-produk',
    label: 'Iklan & Review Produk',
    category: 'Komersial',
    description: 'Promosi brand, showcase produk sinematik, dan konten konversi tinggi.',
    defaultAudience: 'adult',
    defaultPlatform: 'TikTok',
    defaultDurationSec: 60,
    defaultVisualStyleId: 'realistic',
    defaultTone: 'Persuasif & Profesional',
    defaultColorFilter: 'vivid-pop',
    defaultBgm: 'upbeat-pulse',
    defaultSfx: 'camera-shutter',
  },
  {
    id: 'dokumenter-panjang',
    label: 'Dokumenter & Sejarah (Long-Form)',
    category: 'Dokumenter',
    description: 'Episode mendalam 10–60 menit bergaya dokumenter sejarah atau biografi.',
    defaultAudience: 'adult',
    defaultPlatform: 'YouTube 16:9',
    defaultDurationSec: 1800,
    defaultVisualStyleId: 'cinema',
    defaultTone: 'Dokumenter Sinematik',
    defaultColorFilter: 'vintage-retro',
    defaultBgm: 'ambient-nature',
    defaultSfx: 'cinematic-boom',
  },
  {
    id: 'serial-anime',
    label: 'Serial Anime & Fantasi',
    category: 'Animasi',
    description: 'Episode anime aksi/fantasi dengan karakter terkunci dan sinematografi epik.',
    defaultAudience: 'teen',
    defaultPlatform: 'YouTube 16:9',
    defaultDurationSec: 600,
    defaultVisualStyleId: 'anime',
    defaultTone: 'Dramatis & Epik',
    defaultColorFilter: 'dreamy-pastel',
    defaultBgm: 'epic-tension',
    defaultSfx: 'whoosh',
  },
  {
    id: 'bisnis-motivasi',
    label: 'Bisnis, Keuangan & Motivasi',
    category: 'Profesional',
    description: 'Studi kasus bisnis, strategi investasi, dan pengembangan diri audiens dewasa.',
    defaultAudience: 'adult',
    defaultPlatform: 'YouTube 16:9',
    defaultDurationSec: 900,
    defaultVisualStyleId: 'miniature',
    defaultTone: 'Inspiratif & Berwibawa',
    defaultColorFilter: 'cinema-teal-orange',
    defaultBgm: 'upbeat-pulse',
    defaultSfx: 'whoosh',
  },
  {
    id: 'misteri-investigasi',
    label: 'Misteri & Investigasi (Dewasa)',
    category: 'Thriller',
    description: 'Kisah misteri mendalam, kasus sejarah gelap, dan narasi investigasi menegangkan.',
    defaultAudience: 'adult',
    defaultPlatform: 'YouTube 16:9',
    defaultDurationSec: 1200,
    defaultVisualStyleId: 'cinema',
    defaultTone: 'Puitis & Misterius',
    defaultColorFilter: 'noir-bw',
    defaultBgm: 'epic-tension',
    defaultSfx: 'cinematic-boom',
  },
];

export const DEFAULT_CHARACTER_LOCK: CharacterLockConfig = {
  enabled: false,
  characterName: '',
  appearancePrompt: '',
  outfitAndProps: '',
  referenceImageUrl: undefined,
  consistencySeed: 48291,
};

export function normalizeCharacterLock(lock?: Partial<CharacterLockConfig>): CharacterLockConfig {
  return {
    ...DEFAULT_CHARACTER_LOCK,
    ...(lock ?? {}),
  };
}

export function buildCharacterLockDirective(lock?: CharacterLockConfig): string {
  if (!lock || !lock.enabled) return '';
  const parts: string[] = [];
  if (lock.characterName.trim()) parts.push(`Main character "${lock.characterName.trim()}"`);
  if (lock.appearancePrompt.trim()) parts.push(lock.appearancePrompt.trim());
  if (lock.outfitAndProps.trim()) parts.push(`wearing ${lock.outfitAndProps.trim()}`);
  if (parts.length === 0) return '';
  return `STRICT CHARACTER LOCK (must remain identical in face, hair, body, and outfit across every scene): ${parts.join(', ')}.`;
}
