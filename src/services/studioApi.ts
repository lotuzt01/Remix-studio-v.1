import type {
  AiComboMode,
  AudienceRating,
  CharacterLockConfig,
  ConceptAdaptationResult,
  IdeaConcept,
  ImagePromptItem,
  PublishKit,
  ScriptData,
  StoryboardScene,
  SubtitleLanguageCode,
  VideoPromptItem,
  VoiceName,
  VoiceProvider,
} from '../types/studio';

async function postJson<T>(url: string, payload: unknown): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(data.error || `Permintaan gagal (${res.status}).`);
  }
  return data;
}

export async function generateIdeasApi(params: {
  topic: string;
  platform: string;
  durationSec: number;
  style: string;
  language: 'id' | 'en';
  comboMode?: AiComboMode;
  audienceRating?: AudienceRating;
  contentTheme?: string;
}): Promise<IdeaConcept[]> {
  const data = await postJson<{ ideas: IdeaConcept[] }>('/api/ai/ideas', params);
  return data.ideas ?? [];
}

export async function adaptConceptApi(params: {
  rawIdea: string;
  conceptType: string;
  preferredStyle?: string;
  platform: string;
  language: 'id' | 'en';
  comboMode?: AiComboMode;
  audienceRating?: AudienceRating;
  durationSec?: number;
}): Promise<ConceptAdaptationResult> {
  const data = await postJson<{ concept: ConceptAdaptationResult }>('/api/ai/adapt-concept', params);
  return data.concept;
}

export async function generateScriptApi(params: {
  title: string;
  synopsis: string;
  platform: string;
  durationSec: number;
  tone: string;
  language: 'id' | 'en';
  comboMode?: AiComboMode;
  audienceRating?: AudienceRating;
  contentTheme?: string;
  characterLock?: CharacterLockConfig;
}): Promise<Omit<ScriptData, 'tone'>> {
  const data = await postJson<{ script: Omit<ScriptData, 'tone'> }>('/api/ai/script', params);
  return data.script;
}

export async function generateStoryboardApi(params: {
  title: string;
  script: string;
  durationSec: number;
  visualStyle: string;
  sceneCount: number;
  language: 'id' | 'en';
  audienceRating?: AudienceRating;
  characterLock?: CharacterLockConfig;
}): Promise<Omit<StoryboardScene, 'id'>[]> {
  const data = await postJson<{ scenes: Omit<StoryboardScene, 'id'>[] }>(
    '/api/ai/storyboard',
    params
  );
  return data.scenes ?? [];
}

export async function generateImagePromptsApi(params: {
  title: string;
  visualStyle: string;
  aspectRatio: string;
  lightingPreset: string;
  targetEngine?: string;
  audienceRating?: AudienceRating;
  characterLock?: CharacterLockConfig;
  scenes: Array<{
    sceneNumber: number;
    title: string;
    shotType: string;
    visualAction: string;
  }>;
}): Promise<ImagePromptItem[]> {
  const data = await postJson<{ prompts: ImagePromptItem[] }>('/api/ai/image-prompts', params);
  return data.prompts ?? [];
}

export async function generateVideoPromptsApi(params: {
  title: string;
  targetEngine: string;
  motionLevel: string;
  clipDuration?: string;
  audienceRating?: AudienceRating;
  characterLock?: CharacterLockConfig;
  scenes: Array<{
    sceneNumber: number;
    title: string;
    durationSec: number;
    cameraMovement: string;
    visualAction: string;
    imagePrompt?: string;
  }>;
}): Promise<VideoPromptItem[]> {
  const data = await postJson<{ videoPrompts: VideoPromptItem[] }>(
    '/api/ai/video-prompts',
    params
  );
  return data.videoPrompts ?? [];
}

export async function translateSubtitlesApi(params: {
  targetLanguage: SubtitleLanguageCode;
  lines: Array<{ sceneNumber: number; text: string }>;
}): Promise<{
  targetLanguage: SubtitleLanguageCode;
  translations: Array<{ sceneNumber: number; translatedText: string }>;
}> {
  return postJson('/api/ai/translate-subtitles', params);
}

export async function generatePublishKitApi(params: {
  title: string;
  synopsis: string;
  platform: string;
  script: string;
  language: 'id' | 'en';
}): Promise<Omit<PublishKit, 'selectedTitle' | 'checklist'>> {
  const data = await postJson<{
    publishKit: Omit<PublishKit, 'selectedTitle' | 'checklist'>;
  }>('/api/ai/publish', params);
  return data.publishKit;
}

export async function generateCloudflareImageApi(params: {
  prompt: string;
  negativePrompt?: string;
  model: string;
  aspectRatio: string;
}): Promise<{ imageDataUrl: string; model: string }> {
  return postJson<{ imageDataUrl: string; model: string }>(
    '/api/cloudflare/generate-image',
    params
  );
}

export async function generateVoiceoverApi(params: {
  text: string;
  voiceName: VoiceName;
  style: string;
  provider: VoiceProvider;
}): Promise<{ audioDataUrl: string; provider: VoiceProvider; voiceName: VoiceName }> {
  return postJson<{ audioDataUrl: string; provider: VoiceProvider; voiceName: VoiceName }>(
    '/api/ai/voiceover',
    params
  );
}

export async function dispatchAutomationApi(params: {
  target: 'telegram' | 'make';
  payload: {
    title: string;
    comboMode: AiComboMode;
    platform: string;
    durationSec: number;
    description: string;
    hashtags: string[];
    script: string;
    sceneCount: number;
    hasVoiceover: boolean;
    hasRenderedImages: number;
  };
}): Promise<{ ok: boolean; message: string }> {
  return postJson<{ ok: boolean; message: string }>('/api/integrations/dispatch', params);
}

export interface IntegrationPoolStatus {
  gemini: {
    activeCount: number;
    extraPoolCount: number;
    slots: Array<{ slot: string; configured: boolean; inCooldown: boolean }>;
  };
  cloudflare: {
    activeCount: number;
    extraPoolCount: number;
    slots: Array<{
      slot: string;
      envId: string;
      envToken: string;
      configured: boolean;
      inCooldown: boolean;
    }>;
  };
  optional: {
    elevenlabs: boolean;
    makeWebhook: boolean;
    telegramBot: boolean;
  };
}

export async function fetchIntegrationStatusApi(): Promise<IntegrationPoolStatus> {
  const res = await fetch('/api/integrations/status');
  const data = (await res.json().catch(() => ({}))) as IntegrationPoolStatus & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Gagal memuat status pool (${res.status}).`);
  }
  return data;
}

export async function testIntegrationPoolApi(
  provider: 'gemini' | 'cloudflare'
): Promise<{ ok: boolean; message: string }> {
  return postJson<{ ok: boolean; message: string }>('/api/integrations/test', { provider });
}
