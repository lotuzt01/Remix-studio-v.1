import type { AiComboMode, PlatformTarget } from '../types/studio';

export interface AiComboDefinition {
  id: AiComboMode;
  shortTitle: string;
  title: string;
  subtitle: string;
  stackLabel: string;
  bestFor: string;
  defaultPlatform: PlatformTarget;
  defaultDurationSec: number;
  defaultVisualStyle: string;
  defaultTone: string;
}

export const AI_COMBO_MODES: AiComboDefinition[] = [
  {
    id: 'viral-video',
    shortTitle: 'Duet 1 · Video Viral',
    title: 'Duet Video Viral Faceless',
    subtitle:
      'Skrip hook 3 detik + suara narator AI natural (Gemini TTS / ElevenLabs) + visual sinematik dan export video.',
    stackLabel: 'Gemini + Voiceover AI + FLUX/Veo',
    bestFor: 'TikTok, Reels, YouTube Shorts',
    defaultPlatform: 'YouTube Shorts',
    defaultDurationSec: 45,
    defaultVisualStyle: '3D Stylized Pixar-Cinematic',
    defaultTone: 'Energik & Cepat (Shorts)',
  },
  {
    id: 'visual-carousel',
    shortTitle: 'Duet 2 · Estetika Visual',
    title: 'Duet Estetika Visual & Carousel',
    subtitle:
      'Konsep grafis, psikologi copywriting per slide, dan prompt presisi siap render langsung dengan FLUX.1.',
    stackLabel: 'Copywriting AI + FLUX.1 Schnell',
    bestFor: 'Instagram Feed, Carousel, Ads Banner',
    defaultPlatform: 'Instagram Reels',
    defaultDurationSec: 30,
    defaultVisualStyle: 'Cinematic Realism',
    defaultTone: 'Inspiratif & Emosional',
  },
  {
    id: 'ai-presenter',
    shortTitle: 'Duet 3 · Presenter AI',
    title: 'Duet Presenter AI Digital (Avatar)',
    subtitle:
      'Naskah presentasi direct-to-camera bergaya brand ambassador + audio narasi natural siap lip-sync Avatar.',
    stackLabel: 'Presenter Script + TTS + HeyGen Ready',
    bestFor: 'Review Produk, Edukasi, Brand Ambassador',
    defaultPlatform: 'TikTok',
    defaultDurationSec: 60,
    defaultVisualStyle: 'Cinematic Realism',
    defaultTone: 'Dokumenter Sinematik',
  },
];

export function getAiComboById(mode?: AiComboMode): AiComboDefinition {
  return AI_COMBO_MODES.find((c) => c.id === mode) ?? AI_COMBO_MODES[0];
}
