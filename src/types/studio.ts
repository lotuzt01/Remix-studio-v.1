export type StudioSection =
  | 'dashboard'
  | 'autopilot'
  | 'projects'
  | 'idea'
  | 'script'
  | 'voice-studio'
  | 'storyboard'
  | 'image-prompt'
  | 'video-prompt'
  | 'publish'
  | 'access-control'
  | 'settings';

export type ProjectStatus = 'Draft' | 'In Progress' | 'Published';

export type PlatformTarget = 'YouTube Shorts' | 'TikTok' | 'Instagram Reels' | 'YouTube 16:9';

export type AiComboMode = 'viral-video' | 'visual-carousel' | 'ai-presenter';

export type VoiceName = 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';

export type VoiceProvider = 'google-tts' | 'elevenlabs';

export interface VoiceoverData {
  audioDataUrl: string;
  voiceName: VoiceName;
  provider: VoiceProvider;
  style: string;
  createdAt: string;
}

export interface IdeaConcept {
  title: string;
  hook: string;
  synopsis: string;
  angle: string;
  visualMood: string;
}

export interface ScriptData {
  hook: string;
  body: string;
  climax: string;
  cta: string;
  fullScript: string;
  pacingNote: string;
  tone: string;
}

export interface StoryboardScene {
  id: string;
  sceneNumber: number;
  title: string;
  durationSec: number;
  shotType: string;
  cameraMovement: string;
  visualAction: string;
  narration: string;
  audioCue: string;
}

export interface ImagePromptItem {
  sceneNumber: number;
  prompt: string;
  negativePrompt: string;
  cameraLens: string;
  colorPalette: string;
  generatedImageUrl?: string;
}

export interface VideoPromptItem {
  sceneNumber: number;
  videoPrompt: string;
  cameraDirective: string;
  transitionNote: string;
  recommendedDuration: string;
  targetEngine?: string;
}

export interface PublishKit {
  titleOptions: string[];
  selectedTitle: string;
  description: string;
  hashtags: string[];
  pinnedComment: string;
  thumbnailHeadline: string;
  bestUploadTip: string;
  checklist: {
    scriptApproved: boolean;
    storyboardLocked: boolean;
    imagePromptsReady: boolean;
    videoPromptsReady: boolean;
    voiceoverRecorded: boolean;
    captionsVerified: boolean;
  };
}

export type VisualColorFilter =
  | 'none'
  | 'cinema-teal-orange'
  | 'warm-golden'
  | 'noir-bw'
  | 'vintage-retro'
  | 'vivid-pop'
  | 'dreamy-pastel'
  | 'cyber-cool';

export type VideoTransitionStyle =
  | 'crossfade'
  | 'zoom-blur'
  | 'slide-left'
  | 'flash-white'
  | 'glitch-cut';

export type BgmPreset =
  | 'none'
  | 'cinematic-pad'
  | 'upbeat-pulse'
  | 'lo-fi-chill'
  | 'epic-tension'
  | 'ambient-nature';

export type TransitionSfxPreset =
  | 'none'
  | 'whoosh'
  | 'cinematic-boom'
  | 'camera-shutter'
  | 'pop-chime';

export type WatermarkPosition =
  | 'top-left'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-right'
  | 'center';

export interface WatermarkSettings {
  enabled: boolean;
  mode: 'text' | 'image' | 'both';
  text: string;
  logoDataUrl?: string;
  position: WatermarkPosition;
  opacity: number; // 15 - 100
  scale: number; // 50 - 180
}

export interface VideoFxSettings {
  colorFilter: VisualColorFilter;
  transitionStyle: VideoTransitionStyle;
  filmGrain: boolean;
  vignette: number; // 0 - 100
  lightLeak: boolean;
  cinemaBars: boolean;
  motionSpeed: 'calm' | 'normal' | 'dynamic';
  bgmPreset: BgmPreset;
  transitionSfx: TransitionSfxPreset;
  bgmVolume: number; // 0 - 100
  sfxVolume: number; // 0 - 100
  watermark: WatermarkSettings;
}

export interface ConceptAdaptationResult {
  detectedCategory: string;
  refinedTitle: string;
  hook: string;
  synopsis: string;
  targetAudience: string;
  recommendedVisualStyleId: string;
  recommendedVisualStyleLabel: string;
  recommendedTone: string;
  recommendedDurationSec: number;
  recommendedAspectRatio: '9:16' | '16:9' | '1:1';
  recommendedColorFilter: VisualColorFilter;
  recommendedBgmPreset: BgmPreset;
  recommendedTransitionSfx: TransitionSfxPreset;
  aiNotes: string;
}

export type AudienceRating = 'kids' | 'teen' | 'adult';

export type SubtitleLanguageCode =
  | 'id'
  | 'en'
  | 'ms'
  | 'ja'
  | 'ko'
  | 'ar'
  | 'zh'
  | 'es'
  | 'fr'
  | 'de';

export interface CharacterLockConfig {
  enabled: boolean;
  characterName: string;
  appearancePrompt: string;
  outfitAndProps: string;
  referenceImageUrl?: string;
  consistencySeed?: number;
}

export interface Project {
  id: string;
  title: string;
  description: string;
  status: ProjectStatus;
  platform: PlatformTarget;
  durationSec: number;
  visualStyle: string;
  aspectRatio: '9:16' | '16:9' | '1:1';
  comboMode?: AiComboMode;
  audienceRating?: AudienceRating;
  contentTheme?: string;
  subtitleLanguage?: SubtitleLanguageCode;
  translatedSubtitles?: Record<string, Record<number, string>>;
  characterLock?: CharacterLockConfig;
  voiceover?: VoiceoverData;
  videoFx?: VideoFxSettings;
  thumbnailUrl?: string;
  accentGradient: string;
  updatedAt: string;
  createdAt: string;
  script: ScriptData;
  storyboard: StoryboardScene[];
  imagePrompts: ImagePromptItem[];
  videoPrompts: VideoPromptItem[];
  publishKit: PublishKit;
}

export type ActivityType = 'project' | 'image' | 'video' | 'script' | 'storyboard' | 'publish';

export interface ActivityLogItem {
  id: string;
  type: ActivityType;
  message: string;
  timestampLabel: string;
  createdAtIso: string;
  projectId?: string;
  read?: boolean;
}

export interface StudioTemplate {
  id: string;
  name: string;
  category: string;
  platform: PlatformTarget;
  durationSec: number;
  visualStyle: string;
  description: string;
  sampleHook: string;
  thumbnailUrl?: string;
  accentGradient: string;
}

export type GoogleImageEngine =
  | 'Google Imagen 3'
  | 'Google Gemini Image'
  | 'Google Whisk / ImageFX';

export type CloudflareImageModel =
  | '@cf/black-forest-labs/flux-1-schnell'
  | '@cf/stabilityai/stable-diffusion-xl-base-1.0'
  | '@cf/bytedance/stable-diffusion-xl-lightning'
  | '@cf/lykon/dreamshaper-8-lcm';

export type GoogleVideoEngine =
  | 'Google Veo'
  | 'Google Flow (Veo)'
  | 'Google AI Video';

export interface StudioSettings {
  creatorName: string;
  creatorInitial: string;
  defaultPlatform: PlatformTarget;
  defaultDurationSec: number;
  defaultVisualStyle: string;
  outputLanguage: 'id' | 'en';
  googleImageEngine: GoogleImageEngine;
  googleImageAspectRatio: '9:16' | '16:9' | '1:1' | '4:3';
  googleImageLighting: string;
  cloudflareImageModel: CloudflareImageModel;
  googleVideoEngine: GoogleVideoEngine;
  googleVideoMotion: 'Subtle Cinematic' | 'Medium Cinematic' | 'High Action Dynamic';
  googleVideoClipDuration: '5s' | '8s' | '10s';
}
