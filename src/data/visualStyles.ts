import type { BgmPreset, TransitionSfxPreset, VideoFxSettings, VisualColorFilter } from '../types/studio';

export interface VisualStyleModel {
  id: string;
  label: string;
  shortTag: string;
  promptValue: string;
  description: string;
  negativeHint: string;
  swatchClass: string;
  recommendedFilter: VisualColorFilter;
  recommendedBgm: BgmPreset;
  recommendedSfx: TransitionSfxPreset;
}

export const VISUAL_STYLE_MODELS: VisualStyleModel[] = [
  {
    id: '3d-pixar',
    label: '3D Animasi Pixar',
    shortTag: '3D',
    promptValue: '3D Stylized Pixar-Cinematic Animation, Octane render, soft subsurface scattering',
    description: 'Karakter 3D ekspresif, pencahayaan studio lembut, kualitas film animasi modern.',
    negativeHint: 'flat 2d, sketchy, low-poly, blurry',
    swatchClass: 'from-sky-500/35 via-indigo-500/25 to-blue-950',
    recommendedFilter: 'vivid-pop',
    recommendedBgm: 'upbeat-pulse',
    recommendedSfx: 'whoosh',
  },
  {
    id: '2d-illustration',
    label: '2D Ilustrasi & Motion',
    shortTag: '2D',
    promptValue: '2D Stylized Editorial Illustration, crisp vector ink linework, vibrant cel-shading',
    description: 'Ilustrasi 2D bersih dengan garis tegas, cocok untuk explainer, edukasi, dan motion.',
    negativeHint: '3d render, photorealistic, noisy photo grain',
    swatchClass: 'from-amber-400/30 via-orange-500/20 to-slate-950',
    recommendedFilter: 'warm-golden',
    recommendedBgm: 'lo-fi-chill',
    recommendedSfx: 'pop-chime',
  },
  {
    id: 'anime',
    label: 'Anime Sinematik',
    shortTag: 'ANIME',
    promptValue: 'Japanese Cinematic Anime Key Visual, Makoto Shinkai atmospheric sky, dramatic cel lighting',
    description: 'Visual anime layar lebar dengan langit dramatis, refleksi cahaya detail, dan emosi kuat.',
    negativeHint: 'western cartoon, 3d plastic, photorealistic',
    swatchClass: 'from-cyan-400/35 via-blue-500/25 to-indigo-950',
    recommendedFilter: 'dreamy-pastel',
    recommendedBgm: 'cinematic-pad',
    recommendedSfx: 'whoosh',
  },
  {
    id: 'clay',
    label: 'Clay / Stop-Motion',
    shortTag: 'CLAY',
    promptValue: 'Handcrafted Claymation Stop-Motion Diorama, sculpted polymer clay texture, miniature studio lighting',
    description: 'Gaya tanah liat stop-motion unik bergaya miniatur hangat dengan tekstur buatan tangan.',
    negativeHint: 'smooth digital cg, anime, flat vector',
    swatchClass: 'from-rose-400/30 via-amber-500/25 to-stone-950',
    recommendedFilter: 'warm-golden',
    recommendedBgm: 'lo-fi-chill',
    recommendedSfx: 'pop-chime',
  },
  {
    id: 'cinema',
    label: 'Cinema Film 35mm',
    shortTag: 'CINEMA',
    promptValue: 'Anamorphic 35mm Cinema Film Still, ARRI Alexa cinematography, dramatic volumetric shadows, shallow DOF',
    description: 'Sinematografi film layar lebar 35mm dengan kontras dramatis dan kedalaman lensa anamorphic.',
    negativeHint: 'cartoon, anime, flat lighting, oversaturated',
    swatchClass: 'from-teal-500/35 via-slate-700/30 to-amber-950',
    recommendedFilter: 'cinema-teal-orange',
    recommendedBgm: 'epic-tension',
    recommendedSfx: 'cinematic-boom',
  },
  {
    id: 'realistic',
    label: 'Fotorealistis 8K',
    shortTag: 'REAL',
    promptValue: 'Ultra-Photorealistic Commercial Documentary Photography, natural lens physics, 8K hyper-detailed textures',
    description: 'Tampilan nyata seperti hasil kamera profesional untuk produk, dokumenter, dan berita.',
    negativeHint: 'illustration, cgi, plastic skin, anime, painting',
    swatchClass: 'from-emerald-500/30 via-slate-600/25 to-slate-950',
    recommendedFilter: 'none',
    recommendedBgm: 'ambient-nature',
    recommendedSfx: 'camera-shutter',
  },
  {
    id: 'cyberpunk',
    label: 'Cyberpunk Sci-Fi',
    shortTag: 'SCI-FI',
    promptValue: 'Futuristic Sci-Fi Cyberpunk Cinematography, volumetric rain mist, holographic architecture, ultra-sharp reflections',
    description: 'Dunia futuristik berteknologi tinggi, atmosfer malam dramatis, dan aksen cahaya hologram.',
    negativeHint: 'vintage rustic, watercolor, daytime flat',
    swatchClass: 'from-fuchsia-500/30 via-cyan-500/25 to-slate-950',
    recommendedFilter: 'cyber-cool',
    recommendedBgm: 'epic-tension',
    recommendedSfx: 'whoosh',
  },
  {
    id: 'watercolor',
    label: 'Cat Air & Dongeng',
    shortTag: 'ART',
    promptValue: 'Hand-Painted Watercolor & Gouache Storybook Art, organic paper grain, poetic soft pigment wash',
    description: 'Sapuan cat air organik dan estetik seperti ilustrasi buku cerita klasik penuh nuansa.',
    negativeHint: '3d render, neon cyber, harsh digital edges',
    swatchClass: 'from-violet-400/30 via-rose-400/20 to-slate-950',
    recommendedFilter: 'dreamy-pastel',
    recommendedBgm: 'ambient-nature',
    recommendedSfx: 'pop-chime',
  },
  {
    id: 'comic',
    label: 'Komik / Graphic Novel',
    shortTag: 'COMIC',
    promptValue: 'Bold Graphic Novel Comic Art, expressive ink hatching, dynamic action angles, rich noir color blocking',
    description: 'Panel komik modern dengan garis tinta kuat dan pencahayaan kontras tinggi penuh aksi.',
    negativeHint: 'soft blurry, photorealistic portrait, minimalist',
    swatchClass: 'from-red-500/30 via-amber-500/20 to-slate-950',
    recommendedFilter: 'vivid-pop',
    recommendedBgm: 'upbeat-pulse',
    recommendedSfx: 'cinematic-boom',
  },
  {
    id: 'miniature',
    label: 'Diorama Isometrik 3D',
    shortTag: 'ISO 3D',
    promptValue: 'Tilt-Shift Isometric 3D Miniature World, macro studio lighting, ultra-clean architectural craft',
    description: 'Miniatur dunia isometrik dengan efek lensa tilt-shift rapi untuk visual konsep & bisnis.',
    negativeHint: 'chaotic background, dark horror, low resolution',
    swatchClass: 'from-cyan-500/30 via-emerald-500/20 to-slate-950',
    recommendedFilter: 'vivid-pop',
    recommendedBgm: 'lo-fi-chill',
    recommendedSfx: 'camera-shutter',
  },
];

export const CONTENT_CONCEPT_TYPES = [
  'Otomatis (Deteksi AI)',
  'Storytelling Sinematik',
  'Edukasi & Fakta Viral',
  'Iklan & Review Produk',
  'Dokumenter & Sejarah',
  'Motivasi & Bisnis',
  'Hiburan & Animasi Pendek',
] as const;

export const DEFAULT_VIDEO_FX: VideoFxSettings = {
  colorFilter: 'cinema-teal-orange',
  transitionStyle: 'crossfade',
  filmGrain: false,
  vignette: 35,
  lightLeak: false,
  cinemaBars: false,
  motionSpeed: 'normal',
  bgmPreset: 'cinematic-pad',
  transitionSfx: 'whoosh',
  bgmVolume: 35,
  sfxVolume: 55,
  watermark: {
    enabled: false,
    mode: 'text',
    text: '@RemixAIStudio',
    logoDataUrl: undefined,
    position: 'bottom-right',
    opacity: 75,
    scale: 100,
  },
};

export function normalizeVideoFx(fx?: Partial<VideoFxSettings>): VideoFxSettings {
  return {
    ...DEFAULT_VIDEO_FX,
    ...fx,
    watermark: {
      ...DEFAULT_VIDEO_FX.watermark,
      ...(fx?.watermark ?? {}),
    },
  };
}

export function findVisualStyleModel(styleTextOrId?: string): VisualStyleModel {
  if (!styleTextOrId) return VISUAL_STYLE_MODELS[0];
  const lower = styleTextOrId.toLowerCase();
  const exact = VISUAL_STYLE_MODELS.find(
    (m) =>
      m.id === lower ||
      m.label.toLowerCase() === lower ||
      m.promptValue.toLowerCase() === lower
  );
  if (exact) return exact;
  if (lower.includes('anime')) return VISUAL_STYLE_MODELS.find((m) => m.id === 'anime')!;
  if (lower.includes('clay') || lower.includes('stop-motion'))
    return VISUAL_STYLE_MODELS.find((m) => m.id === 'clay')!;
  if (lower.includes('2d') || lower.includes('vector') || lower.includes('ilustrasi'))
    return VISUAL_STYLE_MODELS.find((m) => m.id === '2d-illustration')!;
  if (lower.includes('real')) return VISUAL_STYLE_MODELS.find((m) => m.id === 'realistic')!;
  if (lower.includes('cinema') || lower.includes('film') || lower.includes('35mm'))
    return VISUAL_STYLE_MODELS.find((m) => m.id === 'cinema')!;
  if (lower.includes('cyber') || lower.includes('sci-fi'))
    return VISUAL_STYLE_MODELS.find((m) => m.id === 'cyberpunk')!;
  if (lower.includes('water') || lower.includes('cat air'))
    return VISUAL_STYLE_MODELS.find((m) => m.id === 'watercolor')!;
  if (lower.includes('comic') || lower.includes('komik') || lower.includes('graphic novel'))
    return VISUAL_STYLE_MODELS.find((m) => m.id === 'comic')!;
  if (lower.includes('isomet') || lower.includes('miniatur'))
    return VISUAL_STYLE_MODELS.find((m) => m.id === 'miniature')!;
  return VISUAL_STYLE_MODELS[0];
}
