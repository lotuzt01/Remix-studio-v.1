import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type, type GenerateContentConfig, type GenerateContentResponse } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_CANDIDATES = ['gemini-3.1-flash-lite', 'gemini-4-hydrogen'] as const;
const keyModelCooldownUntil = new Map<string, number>();
const cfWorkerCooldownUntil = new Map<string, number>();

const ALLOWED_CLOUDFLARE_MODELS = new Set<string>([
  '@cf/black-forest-labs/flux-1-schnell',
  '@cf/stabilityai/stable-diffusion-xl-base-1.0',
  '@cf/bytedance/stable-diffusion-xl-lightning',
  '@cf/lykon/dreamshaper-8-lcm',
]);

const ASPECT_RATIO_DIMENSIONS: Record<string, { width: number; height: number }> = {
  '9:16': { width: 576, height: 1024 },
  '16:9': { width: 1024, height: 576 },
  '1:1': { width: 768, height: 768 },
  '4:3': { width: 896, height: 672 },
};

interface GeminiKeyEntry {
  slot: string;
  apiKey: string;
}

interface CloudflareWorkerEntry {
  slot: string;
  accountId: string;
  apiToken: string;
}

function getGeminiKeyPool(): GeminiKeyEntry[] {
  const namedSlots: Array<{ slot: string; raw: string | undefined }> = [
    { slot: 'GEMINI_API_KEY', raw: process.env.GEMINI_API_KEY },
    { slot: 'GEMINI_API_KEY_2', raw: process.env.GEMINI_API_KEY_2 },
    { slot: 'GEMINI_API_KEY_3', raw: process.env.GEMINI_API_KEY_3 },
    { slot: 'GEMINI_API_KEY_4', raw: process.env.GEMINI_API_KEY_4 },
    { slot: 'GEMINI_API_KEY_5', raw: process.env.GEMINI_API_KEY_5 },
  ];

  const poolRaw = process.env.GEMINI_API_KEYS
    ? process.env.GEMINI_API_KEYS.split(',').map((raw, idx) => ({
        slot: `GEMINI_API_KEYS[${idx + 1}]`,
        raw,
      }))
    : [];

  const seen = new Set<string>();
  const entries: GeminiKeyEntry[] = [];
  for (const item of [...namedSlots, ...poolRaw]) {
    const trimmed = item.raw?.trim();
    if (trimmed && trimmed !== 'MY_GEMINI_API_KEY' && !seen.has(trimmed)) {
      seen.add(trimmed);
      entries.push({ slot: item.slot, apiKey: trimmed });
    }
  }
  return entries;
}

function getGeminiApiKeys(): string[] {
  return getGeminiKeyPool().map((entry) => entry.apiKey);
}

function getCloudflareWorkerPool(): CloudflareWorkerEntry[] {
  const namedPairs: Array<{
    slot: string;
    accountId: string | undefined;
    apiToken: string | undefined;
  }> = [
    {
      slot: 'Cloudflare Worker #1',
      accountId: process.env.CLOUDFLARE_ACCOUNT_ID,
      apiToken: process.env.CLOUDFLARE_API_TOKEN,
    },
    {
      slot: 'Cloudflare Worker #2',
      accountId: process.env.CLOUDFLARE_ACCOUNT_ID_2,
      apiToken: process.env.CLOUDFLARE_API_TOKEN_2,
    },
    {
      slot: 'Cloudflare Worker #3',
      accountId: process.env.CLOUDFLARE_ACCOUNT_ID_3,
      apiToken: process.env.CLOUDFLARE_API_TOKEN_3,
    },
    {
      slot: 'Cloudflare Worker #4',
      accountId: process.env.CLOUDFLARE_ACCOUNT_ID_4,
      apiToken: process.env.CLOUDFLARE_API_TOKEN_4,
    },
    {
      slot: 'Cloudflare Worker #5',
      accountId: process.env.CLOUDFLARE_ACCOUNT_ID_5,
      apiToken: process.env.CLOUDFLARE_API_TOKEN_5,
    },
  ];

  const compactPool = process.env.CLOUDFLARE_WORKERS_POOL
    ? process.env.CLOUDFLARE_WORKERS_POOL.split(',').map((pair, idx) => {
        const sepIdx = pair.indexOf(':');
        return {
          slot: `CLOUDFLARE_WORKERS_POOL[${idx + 1}]`,
          accountId: sepIdx > 0 ? pair.slice(0, sepIdx) : undefined,
          apiToken: sepIdx > 0 ? pair.slice(sepIdx + 1) : undefined,
        };
      })
    : [];

  const seen = new Set<string>();
  const workers: CloudflareWorkerEntry[] = [];
  for (const item of [...namedPairs, ...compactPool]) {
    const accountId = item.accountId?.trim();
    const apiToken = item.apiToken?.trim();
    if (
      accountId &&
      apiToken &&
      /^[a-zA-Z0-9_-]{8,64}$/.test(accountId) &&
      !seen.has(`${accountId}:${apiToken}`)
    ) {
      seen.add(`${accountId}:${apiToken}`);
      workers.push({ slot: item.slot, accountId, apiToken });
    }
  }
  return workers;
}

const ALLOWED_TTS_VOICES = new Set<string>(['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr']);

const ELEVENLABS_VOICE_MAP: Record<string, string> = {
  Kore: '21m00Tcm4TlvDq8ikWAM', // Rachel
  Puck: 'TxGEqnHWrfWFTfGW9XjX', // Josh
  Charon: 'VR6AewLTigWG4xSOukaG', // Arnold
  Fenrir: 'pNInz6obpgDQGcFmaJgB', // Adam
  Zephyr: 'EXAVITQu4vr4xnSDxMaL', // Bella
};

const COMBO_MODE_GUIDANCE: Record<string, { label: string; ideaHint: string; scriptHint: string }> = {
  'viral-video': {
    label: 'Duet 1: Video Viral Faceless (TikTok, Reels, Shorts)',
    ideaHint:
      'Fokus pada konten video pendek faceless atau produk sinematik dengan hook 3 detik pertama yang memancing rasa penasaran tinggi, cocok untuk produksi harian berkecepatan tinggi.',
    scriptHint:
      'Tulis skrip narasi voiceover yang ritmis, kalimat pendek bertenaga, hook ekstrem di 3 detik pertama, siap dibacakan natural oleh AI Voiceover (Gemini TTS / ElevenLabs) dan dipadukan dengan visual sinematik.',
  },
  'visual-carousel': {
    label: 'Duet 2: Estetika Visual (Instagram Feed, Carousel, Pinterest, Ads Banner)',
    ideaHint:
      'Fokus pada konsep desain grafis premium, slide carousel edukatif/promosi, atau banner iklan berestetika tinggi dengan palet warna harmonis dan psikologi copywriting yang tajam untuk FLUX.1.',
    scriptHint:
      'Tulis naskah copywriting terstruktur per slide (Slide 1 Headline Hook, Slide 2-4 Poin Nilai & Estetika, Slide 5 Klimaks Penawaran, Slide 6 CTA) yang padat, persuasif, dan elegan untuk desain visual/carousel.',
  },
  'ai-presenter': {
    label: 'Duet 3: Presenter AI Digital (Avatar / Brand Ambassador)',
    ideaHint:
      'Fokus pada konsep presentasi produk, edukasi, atau review bergaya influencer/brand ambassador virtual yang berbicara langsung ke kamera dengan kepribadian hangat dan meyakinkan.',
    scriptHint:
      'Tulis draf presentasi langsung ke kamera (direct-to-camera) bergaya presenter/influencer profesional dengan jeda napas natural dan arahan ekspresi/gestur siap lip-sync Avatar AI (HeyGen).',
  },
};

function isSafePublicHttpsUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function createAiClient(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function createTtsAiClient(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isQuotaError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED') || msg.includes('quota');
}

function isAuthError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes('403') || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID');
}

function isTransientError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes('503') || msg.includes('500') || msg.includes('UNAVAILABLE');
}

async function generateWithFallback(params: {
  contents: string;
  config: GenerateContentConfig;
}): Promise<GenerateContentResponse> {
  const apiKeys = getGeminiApiKeys();
  if (apiKeys.length === 0) {
    throw new Error(
      'GEMINI_API_KEY belum tersedia di environment server. Periksa panel Settings > Secrets.'
    );
  }

  const now = Date.now();
  const pairs: Array<{ keyIdx: number; apiKey: string; model: string; cacheKey: string }> = [];
  for (const model of MODEL_CANDIDATES) {
    for (let keyIdx = 0; keyIdx < apiKeys.length; keyIdx++) {
      pairs.push({
        keyIdx,
        apiKey: apiKeys[keyIdx],
        model,
        cacheKey: `${keyIdx}:${model}`,
      });
    }
  }

  const readyPairs = pairs.filter((p) => (keyModelCooldownUntil.get(p.cacheKey) ?? 0) <= now);
  const orderedPairs = readyPairs.length > 0 ? readyPairs : pairs;

  let lastError: unknown;
  for (const pair of orderedPairs) {
    const ai = createAiClient(pair.apiKey);
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        return await ai.models.generateContent({
          model: pair.model,
          contents: params.contents,
          config: params.config,
        });
      } catch (err) {
        lastError = err;
        if (isQuotaError(err)) {
          keyModelCooldownUntil.set(pair.cacheKey, Date.now() + 10 * 60 * 1000);
          break;
        }
        if (isAuthError(err)) {
          // Skip invalid backup key and continue trying remaining keys
          keyModelCooldownUntil.set(pair.cacheKey, Date.now() + 30 * 60 * 1000);
          break;
        }
        if (isTransientError(err) && attempt === 0) {
          await new Promise((resolve) => setTimeout(resolve, 600));
          continue;
        }
        throw err;
      }
    }
  }
  throw lastError;
}

function handleApiError(res: express.Response, err: unknown): void {
  const rawMessage =
    err instanceof Error ? err.message : 'Terjadi kesalahan saat memanggil Gemini API.';
  console.error('[REMIX AI STUDIO API Error]', rawMessage.slice(0, 300));

  if (rawMessage.includes('GEMINI_API_KEY')) {
    res.status(503).json({
      error: 'API key Gemini belum dikonfigurasi. Silakan periksa panel Settings > Secrets.',
    });
    return;
  }

  if (isQuotaError(err)) {
    res.status(429).json({
      error:
        'Seluruh kuota API key Gemini yang aktif sedang penuh. Silakan tambahkan API key cadangan (GEMINI_API_KEY_2 / GEMINI_API_KEY_3) atau gunakan API key berbayar di panel Settings > Secrets.',
    });
    return;
  }

  if (isAuthError(err)) {
    res.status(403).json({
      error:
        'API key Gemini tidak valid atau belum memiliki akses. Silakan periksa API key Anda di panel Settings > Secrets.',
    });
    return;
  }

  res.status(500).json({
    error: 'Gagal memproses permintaan AI. Silakan coba lagi beberapa saat lagi.',
  });
}

const AUDIENCE_DIRECTIVES: Record<string, string> = {
  kids: 'KATEGORI KONTEN ANAK-ANAK (Kids Safe / Semua Umur): Wajib ramah anak, ceria, edukatif, imajinatif, penuh nilai positif, warna cerah, dilarang keras memuat kekerasan, horor, bahasa kasar, atau tema dewasa.',
  teen: 'KATEGORI KONTEN REMAJA & UMUM (13+): Gaya segar, energik, inspiratif, ritme modern, aman untuk semua platform.',
  adult: 'KATEGORI KONTEN DEWASA & PROFESIONAL (18+): Kedalaman analisis, narasi matang, konflik emosional/bisnis/investigasi serius yang sinematik dan berbobot (tetap patuh etika platform aman).',
};

const SUBTITLE_LANGUAGE_NAMES: Record<string, string> = {
  id: 'Bahasa Indonesia',
  en: 'English',
  ms: 'Bahasa Melayu',
  ja: 'Japanese (日本語)',
  ko: 'Korean (한국어)',
  ar: 'Arabic (العربية)',
  zh: 'Mandarin Chinese (简体中文)',
  es: 'Spanish (Español)',
  fr: 'French (Français)',
  de: 'German (Deutsch)',
};

function getAudienceNote(rating?: string): string {
  return (rating && AUDIENCE_DIRECTIVES[rating]) || AUDIENCE_DIRECTIVES.teen;
}

function formatDurationForPrompt(durationSec?: number): string {
  const sec = Math.min(Math.max(Number(durationSec) || 60, 15), 3600);
  if (sec < 60) return `${sec} detik`;
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return rem === 0 ? `${mins} menit (${sec} detik)` : `${mins} menit ${rem} detik (${sec} detik)`;
}

function formatCharacterLockForPrompt(characterLock?: {
  enabled?: boolean;
  characterName?: string;
  appearancePrompt?: string;
  outfitAndProps?: string;
}): string {
  if (!characterLock || !characterLock.enabled) return '';
  const name = (characterLock.characterName || '').trim().slice(0, 120);
  const appearance = (characterLock.appearancePrompt || '').trim().slice(0, 400);
  const outfit = (characterLock.outfitAndProps || '').trim().slice(0, 300);
  if (!name && !appearance && !outfit) return '';
  return `PENGUNCIAN KARAKTER WAJIB KONSISTEN (CHARACTER LOCK):
- Nama Karakter: ${name || 'Karakter Utama'}
- Ciri Fisik & Wajah (wajib identik di seluruh adegan): ${appearance || 'Sesuai konsep utama'}
- Pakaian & Atribut Khas (jangan diubah antar adegan): ${outfit || 'Konsisten dari awal hingga akhir'}`;
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  // 1. Idea Generator
  app.post('/api/ai/ideas', async (req, res) => {
    try {
      const { topic, platform, durationSec, style, language, comboMode, audienceRating, contentTheme } = req.body as {
        topic?: string;
        platform?: string;
        durationSec?: number;
        style?: string;
        language?: string;
        comboMode?: string;
        audienceRating?: string;
        contentTheme?: string;
      };

      if (!topic || !topic.trim()) {
        res.status(400).json({ error: 'Topik atau tema cerita tidak boleh kosong.' });
        return;
      }

      const combo =
        (comboMode && COMBO_MODE_GUIDANCE[comboMode]) || COMBO_MODE_GUIDANCE['viral-video'];
      const langLabel = language === 'en' ? 'English' : 'Bahasa Indonesia';
      const response = await generateWithFallback({
        contents: `Buatkan 4 ide konsep konten kreatif AI yang kuat dan viral untuk topik: "${topic.trim().slice(0, 400)}".
Mode AI Combo: ${combo.label}.
Arahan Strategi: ${combo.ideaHint}
Tema / Jenis Konten: ${(contentTheme || 'Umum').slice(0, 120)}.
${getAudienceNote(audienceRating)}
Platform target: ${platform || 'YouTube Shorts'}.
Durasi target: ${formatDurationForPrompt(durationSec)}.
Gaya visual: ${style || '3D Stylized Animation'}.
Bahasa output: ${langLabel}.`,
        config: {
          systemInstruction:
            'Kamu adalah Creative Director agensi konten AI profesional. Berikan ide yang konkret, sinematik, emosional, sesuai mode AI Combo yang dipilih, dengan hook 3 detik pertama yang kuat dan alur jelas.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING, description: 'Judul proyek yang menarik dan ringkas' },
                hook: { type: Type.STRING, description: 'Kalimat pembuka 3 detik pertama' },
                synopsis: { type: Type.STRING, description: 'Ringkasan alur cerita 2-3 kalimat' },
                angle: { type: Type.STRING, description: 'Sudut pandang unik / daya tarik utama' },
                visualMood: { type: Type.STRING, description: 'Nuansa warna & pencahayaan visual' },
              },
              required: ['title', 'hook', 'synopsis', 'angle', 'visualMood'],
            },
          },
        },
      });

      const ideas = JSON.parse((response.text ?? '[]').trim());
      res.json({ ideas });
    } catch (err) {
      handleApiError(res, err);
    }
  });

  // 1b. Automatic AI Concept & Genre Auto-Editor
  app.post('/api/ai/adapt-concept', async (req, res) => {
    try {
      const { rawIdea, conceptType, preferredStyle, platform, language, comboMode, audienceRating, durationSec } = req.body as {
        rawIdea?: string;
        conceptType?: string;
        preferredStyle?: string;
        platform?: string;
        language?: string;
        comboMode?: string;
        audienceRating?: string;
        durationSec?: number;
      };

      if (!rawIdea || !rawIdea.trim()) {
        res.status(400).json({ error: 'Masukkan ide awal atau topik singkat terlebih dahulu.' });
        return;
      }

      const combo =
        (comboMode && COMBO_MODE_GUIDANCE[comboMode]) || COMBO_MODE_GUIDANCE['viral-video'];
      const langLabel = language === 'en' ? 'English' : 'Bahasa Indonesia';

      const response = await generateWithFallback({
        contents: `Analisis dan sesuaikan ide mentah berikut menjadi konsep produksi video AI yang matang, terstruktur, dan siap eksekusi:
Ide awal pengguna: "${rawIdea.trim().slice(0, 600)}"
Preferensi jenis konsep / tema: "${(conceptType || 'Otomatis (Deteksi AI)').slice(0, 120)}"
${getAudienceNote(audienceRating)}
Preferensi durasi pengguna: ${durationSec ? formatDurationForPrompt(durationSec) : 'Otomatis (1 menit - 1 jam)'}
Preferensi gaya visual awal: "${(preferredStyle || 'Otomatis sesuai konsep').slice(0, 140)}"
Mode AI Combo: ${combo.label}
Platform target: ${platform || 'YouTube Shorts'}
Bahasa output: ${langLabel}

Pilih recommendedVisualStyleId PALING COCOK dari daftar ID berikut saja:
"3d-pixar", "2d-illustration", "anime", "clay", "cinema", "realistic", "cyberpunk", "watercolor", "comic", "miniature".
Pilih recommendedColorFilter dari daftar:
"none", "cinema-teal-orange", "warm-golden", "noir-bw", "vintage-retro", "vivid-pop", "dreamy-pastel", "cyber-cool".
Pilih recommendedBgmPreset dari daftar:
"none", "cinematic-pad", "upbeat-pulse", "lo-fi-chill", "epic-tension", "ambient-nature".
Pilih recommendedTransitionSfx dari daftar:
"none", "whoosh", "cinematic-boom", "camera-shutter", "pop-chime".
Pilih recommendedAspectRatio dari daftar: "9:16", "16:9", "1:1".
Pilih recommendedDurationSec antara 60 hingga 3600 detik (contoh: 60, 180, 300, 600, 900, 1800, 3600).`,
        config: {
          systemInstruction:
            'Kamu adalah Showrunner & Creative Director AI profesional. Tugasmu mengedit, mempertajam, dan menyesuaikan jenis konsep awal pengguna secara otomatis agar judul, hook 3 detik, alur, gaya visual (2D/3D/Anime/Clay/Cinema/Realistis), dan efek audio/visual selaras sempurna.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              detectedCategory: {
                type: Type.STRING,
                description: 'Jenis atau genre konten terbaik untuk konsep ini',
              },
              refinedTitle: {
                type: Type.STRING,
                description: 'Judul proyek yang sudah dipoles agar menarik dan kuat',
              },
              hook: {
                type: Type.STRING,
                description: 'Kalimat pembuka 3 detik pertama yang memikat',
              },
              synopsis: {
                type: Type.STRING,
                description: 'Ringkasan konsep cerita/pesan yang jelas 2-3 kalimat',
              },
              targetAudience: {
                type: Type.STRING,
                description: 'Target audiens utama konten ini',
              },
              recommendedVisualStyleId: {
                type: Type.STRING,
                description: 'ID gaya visual dari daftar yang diberikan',
              },
              recommendedVisualStyleLabel: {
                type: Type.STRING,
                description: 'Nama model visual yang disarankan',
              },
              recommendedTone: {
                type: Type.STRING,
                description: 'Nada penceritaan narator (mis. Dramatis & Epik, Energik, Santai)',
              },
              recommendedDurationSec: {
                type: Type.INTEGER,
                description: 'Durasi ideal (30, 45, 60, atau 90)',
              },
              recommendedAspectRatio: {
                type: Type.STRING,
                description: '9:16, 16:9, atau 1:1',
              },
              recommendedColorFilter: {
                type: Type.STRING,
                description: 'Filter warna video yang cocok',
              },
              recommendedBgmPreset: {
                type: Type.STRING,
                description: 'Musik latar BGM otomatis yang cocok',
              },
              recommendedTransitionSfx: {
                type: Type.STRING,
                description: 'Efek suara transisi yang cocok',
              },
              aiNotes: {
                type: Type.STRING,
                description: 'Alasan penyesuaian kreatif 1-2 kalimat singkat',
              },
            },
            required: [
              'detectedCategory',
              'refinedTitle',
              'hook',
              'synopsis',
              'targetAudience',
              'recommendedVisualStyleId',
              'recommendedVisualStyleLabel',
              'recommendedTone',
              'recommendedDurationSec',
              'recommendedAspectRatio',
              'recommendedColorFilter',
              'recommendedBgmPreset',
              'recommendedTransitionSfx',
              'aiNotes',
            ],
          },
        },
      });

      const concept = JSON.parse((response.text ?? '{}').trim());
      res.json({ concept });
    } catch (err) {
      handleApiError(res, err);
    }
  });

  // 2. Script Writer
  app.post('/api/ai/script', async (req, res) => {
    try {
      const {
        title,
        synopsis,
        platform,
        durationSec,
        tone,
        language,
        comboMode,
        audienceRating,
        contentTheme,
        characterLock,
      } = req.body as {
        title?: string;
        synopsis?: string;
        platform?: string;
        durationSec?: number;
        tone?: string;
        language?: string;
        comboMode?: string;
        audienceRating?: string;
        contentTheme?: string;
        characterLock?: {
          enabled?: boolean;
          characterName?: string;
          appearancePrompt?: string;
          outfitAndProps?: string;
        };
      };

      if (!title || !title.trim()) {
        res.status(400).json({ error: 'Judul proyek diperlukan untuk menulis naskah.' });
        return;
      }

      const combo =
        (comboMode && COMBO_MODE_GUIDANCE[comboMode]) || COMBO_MODE_GUIDANCE['viral-video'];
      const langLabel = language === 'en' ? 'English' : 'Bahasa Indonesia';
      const safeDur = Math.min(Math.max(Number(durationSec) || 60, 15), 3600);
      const longFormHint =
        safeDur >= 180
          ? `Ini adalah video berdurasi panjang (${formatDurationForPrompt(safeDur)}). Susun master script dalam bentuk babak/chapter lengkap dengan timestamp jelas dari menit 00:00 hingga selesai.`
          : `Pastikan tempo kalimat alami saat dibacakan dalam ~${safeDur} detik.`;
      const charLockNote = formatCharacterLockForPrompt(characterLock);

      const response = await generateWithFallback({
        contents: `Tulis naskah konten AI profesional untuk proyek:
Mode AI Combo: ${combo.label}
Arahan Penulisan: ${combo.scriptHint}
Tema / Jenis Video: ${(contentTheme || 'Umum').slice(0, 120)}
${getAudienceNote(audienceRating)}
${charLockNote}
Judul: "${title.trim().slice(0, 200)}"
Sinopsis/Konteks: "${(synopsis || 'Cerita dramatis dan menginspirasi').slice(0, 800)}"
Platform: ${platform || 'YouTube Shorts'}
Durasi Target: ${formatDurationForPrompt(safeDur)}
Nada/Tone: ${tone || 'Dramatis & Sinematik'}
Bahasa output: ${langLabel}.

${longFormHint}`,
        config: {
          systemInstruction:
            'Kamu adalah Scriptwriter & Copywriter profesional agensi konten AI. Buat naskah yang padat, ritmis, penuh emosi, mematuhi kategori audiens (anak-anak/remaja/dewasa), dan siap dibacakan oleh AI Voiceover maupun divisualisasikan ke storyboard.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              hook: { type: Type.STRING, description: 'Narasi Hook (0-5 detik)' },
              body: { type: Type.STRING, description: 'Narasi isi cerita dan konflik utama' },
              climax: { type: Type.STRING, description: 'Puncak cerita yang emosional' },
              cta: { type: Type.STRING, description: 'Penutup / refleksi / Call-to-Action' },
              fullScript: { type: Type.STRING, description: 'Naskah lengkap terformat siap baca voiceover' },
              pacingNote: { type: Type.STRING, description: 'Catatan intonasi dan musik latar' },
            },
            required: ['hook', 'body', 'climax', 'cta', 'fullScript', 'pacingNote'],
          },
        },
      });

      const script = JSON.parse((response.text ?? '{}').trim());
      res.json({ script });
    } catch (err) {
      handleApiError(res, err);
    }
  });

  // 3. Storyboard Studio
  app.post('/api/ai/storyboard', async (req, res) => {
    try {
      const {
        title,
        script,
        durationSec,
        visualStyle,
        sceneCount,
        language,
        audienceRating,
        characterLock,
      } = req.body as {
        title?: string;
        script?: string;
        durationSec?: number;
        visualStyle?: string;
        sceneCount?: number;
        language?: string;
        audienceRating?: string;
        characterLock?: {
          enabled?: boolean;
          characterName?: string;
          appearancePrompt?: string;
          outfitAndProps?: string;
        };
      };

      if (!script || !script.trim()) {
        res.status(400).json({ error: 'Naskah cerita diperlukan untuk membuat storyboard.' });
        return;
      }

      const safeDur = Math.min(Math.max(Number(durationSec) || 60, 15), 3600);
      const targetScenes = Math.min(Math.max(Number(sceneCount) || 5, 3), 12);
      const langLabel = language === 'en' ? 'English' : 'Bahasa Indonesia';
      const charLockNote = formatCharacterLockForPrompt(characterLock);

      const response = await generateWithFallback({
        contents: `Pecah naskah berikut menjadi tepat ${targetScenes} adegan storyboard utama yang runtut dan sinematik.
Judul proyek: "${title || 'Untitled Project'}"
Total durasi target: ${formatDurationForPrompt(safeDur)}
Gaya visual: ${visualStyle || '3D Stylized Animation'}
${getAudienceNote(audienceRating)}
${charLockNote}
Bahasa narasi & deskripsi: ${langLabel}

Naskah:
${script.trim()}`,
        config: {
          systemInstruction:
            'Kamu adalah Storyboard Artist senior untuk studio animasi. Setiap adegan harus memiliki tipe shot kamera, pergerakan kamera, durasi detik yang pas, aksi visual konkret, narasi voiceover, dan efek suara/musik.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                sceneNumber: { type: Type.INTEGER },
                title: { type: Type.STRING, description: 'Nama singkat adegan' },
                durationSec: { type: Type.INTEGER, description: 'Durasi adegan dalam detik' },
                shotType: { type: Type.STRING, description: 'Contoh: Close-Up, Wide Establishing, Low Angle, Over-the-Shoulder' },
                cameraMovement: { type: Type.STRING, description: 'Contoh: Slow Push In, Orbit Left, Tracking Shot, Crane Up' },
                visualAction: { type: Type.STRING, description: 'Deskripsi visual adegan yang sangat jelas' },
                narration: { type: Type.STRING, description: 'Penggalan narasi VO untuk adegan ini' },
                audioCue: { type: Type.STRING, description: 'Efek suara & nuansa musik latar' },
              },
              required: [
                'sceneNumber',
                'title',
                'durationSec',
                'shotType',
                'cameraMovement',
                'visualAction',
                'narration',
                'audioCue',
              ],
            },
          },
        },
      });

      const scenes = JSON.parse((response.text ?? '[]').trim());
      res.json({ scenes });
    } catch (err) {
      handleApiError(res, err);
    }
  });

  // 4. Image Prompt Generator (Google AI optimized + Character Lock)
  app.post('/api/ai/image-prompts', async (req, res) => {
    try {
      const {
        title,
        visualStyle,
        aspectRatio,
        lightingPreset,
        targetEngine,
        audienceRating,
        characterLock,
        scenes,
      } = req.body as {
        title?: string;
        visualStyle?: string;
        aspectRatio?: string;
        lightingPreset?: string;
        targetEngine?: string;
        audienceRating?: string;
        characterLock?: {
          enabled?: boolean;
          characterName?: string;
          appearancePrompt?: string;
          outfitAndProps?: string;
        };
        scenes?: Array<{ sceneNumber: number; title: string; shotType: string; visualAction: string }>;
      };

      if (!scenes || scenes.length === 0) {
        res.status(400).json({ error: 'Minimal 1 adegan storyboard diperlukan untuk membuat Image Prompt.' });
        return;
      }

      const scenesText = scenes
        .map(
          (s) =>
            `Scene ${s.sceneNumber} (${s.title}) | Shot: ${s.shotType} | Visual: ${s.visualAction}`
        )
        .join('\n');
      const charLockNote = formatCharacterLockForPrompt(characterLock);

      const response = await generateWithFallback({
        contents: `Buatkan Image Prompt profesional berbahasa Inggris yang dioptimalkan khusus untuk generator gambar Google AI (${targetEngine || 'Google Imagen 3'}) pada setiap adegan berikut agar karakter dan art direction tetap konsisten di semua scene.

Proyek: "${title || 'AI Animation'}"
Target Generator: ${targetEngine || 'Google Imagen 3'}
Art Style: ${visualStyle || '3D Stylized Pixar-Cinematic Animation'}
Aspect Ratio: ${aspectRatio || '9:16'}
Lighting & Color: ${lightingPreset || 'Dramatic Cinematic Rim Lighting'}
${getAudienceNote(audienceRating)}
${charLockNote ? `${charLockNote}\nWAJIB: Sertakan deskripsi fisik, rambut, dan pakaian karakter yang terkunci secara eksplisit dan konsisten di SETIAP prompt adegan tempat karakter muncul.` : ''}

Daftar Adegan:
${scenesText}`,
        config: {
          systemInstruction:
            'Kamu adalah AI Visual Prompt Engineer profesional. Hasilkan prompt gambar bahasa Inggris yang kaya detail komposisi, ekspresi karakter, pencahayaan, lensa kamera, tekstur, dan konsistensi karakter terkunci yang sangat ketat di seluruh adegan, beserta negative prompt yang bersih.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                sceneNumber: { type: Type.INTEGER },
                prompt: { type: Type.STRING, description: 'Full production-ready English image prompt' },
                negativePrompt: { type: Type.STRING, description: 'Clean negative prompt' },
                cameraLens: { type: Type.STRING, description: 'Contoh: 35mm Anamorphic, f/1.8 shallow DOF' },
                colorPalette: { type: Type.STRING, description: 'Palet warna utama adegan' },
              },
              required: ['sceneNumber', 'prompt', 'negativePrompt', 'cameraLens', 'colorPalette'],
            },
          },
        },
      });

      const prompts = JSON.parse((response.text ?? '[]').trim());
      res.json({ prompts });
    } catch (err) {
      handleApiError(res, err);
    }
  });

  // 5. Video Prompt Generator (Google AI Veo optimized + Character Lock)
  app.post('/api/ai/video-prompts', async (req, res) => {
    try {
      const {
        title,
        targetEngine,
        motionLevel,
        clipDuration,
        audienceRating,
        characterLock,
        scenes,
      } = req.body as {
        title?: string;
        targetEngine?: string;
        motionLevel?: string;
        clipDuration?: string;
        audienceRating?: string;
        characterLock?: {
          enabled?: boolean;
          characterName?: string;
          appearancePrompt?: string;
          outfitAndProps?: string;
        };
        scenes?: Array<{
          sceneNumber: number;
          title: string;
          durationSec: number;
          cameraMovement: string;
          visualAction: string;
          imagePrompt?: string;
        }>;
      };

      if (!scenes || scenes.length === 0) {
        res.status(400).json({ error: 'Minimal 1 adegan diperlukan untuk membuat Video Prompt.' });
        return;
      }

      const scenesText = scenes
        .map(
          (s) =>
            `Scene ${s.sceneNumber} (${s.title}, ${s.durationSec}s) | Camera: ${s.cameraMovement} | Action: ${s.visualAction}${s.imagePrompt ? ` | Base Image Prompt: ${s.imagePrompt}` : ''}`
        )
        .join('\n');
      const charLockNote = formatCharacterLockForPrompt(characterLock);

      const response = await generateWithFallback({
        contents: `Buatkan Video Prompt (Image-to-Video & Text-to-Video) berbahasa Inggris yang dioptimalkan khusus untuk generator video Google AI (${targetEngine || 'Google Veo'}) dengan intensitas gerak ${motionLevel || 'Medium Cinematic'} dan durasi target per klip ${clipDuration || '5s'}.

Proyek: "${title || 'AI Animation'}"
${getAudienceNote(audienceRating)}
${charLockNote ? `${charLockNote}\nWAJIB jaga identitas wajah, rambut, dan kostum karakter tetap konsisten selama gerakan kamera berlangsung.` : ''}
Adegan:
${scenesText}`,
        config: {
          systemInstruction:
            'Kamu adalah AI Motion Director. Tulis video prompt yang mendeskripsikan pergerakan subjek secara fisik, lintasan kamera halus, konsistensi karakter terkunci, dinamika lingkungan (partikel, angin, cahaya), serta catatan transisi antar klip.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                sceneNumber: { type: Type.INTEGER },
                videoPrompt: { type: Type.STRING, description: 'Full English AI video motion prompt' },
                cameraDirective: { type: Type.STRING, description: 'Instruksi gerak kamera singkat' },
                transitionNote: { type: Type.STRING, description: 'Transisi menuju adegan berikutnya' },
                recommendedDuration: { type: Type.STRING, description: 'Contoh: 5s clip, 24fps' },
              },
              required: ['sceneNumber', 'videoPrompt', 'cameraDirective', 'transitionNote', 'recommendedDuration'],
            },
          },
        },
      });

      const videoPrompts = JSON.parse((response.text ?? '[]').trim());
      res.json({ videoPrompts });
    } catch (err) {
      handleApiError(res, err);
    }
  });

  // 5b. Subtitle Translator (10 display languages)
  app.post('/api/ai/translate-subtitles', async (req, res) => {
    try {
      const { targetLanguage, lines } = req.body as {
        targetLanguage?: string;
        lines?: Array<{ sceneNumber: number; text: string }>;
      };

      const langKey = (targetLanguage || 'id').toLowerCase();
      const targetLangLabel = SUBTITLE_LANGUAGE_NAMES[langKey];
      if (!targetLangLabel) {
        res.status(400).json({ error: 'Bahasa subtitle yang dipilih tidak didukung.' });
        return;
      }

      if (!Array.isArray(lines) || lines.length === 0) {
        res.status(400).json({ error: 'Tidak ada baris subtitle yang dapat diterjemahkan.' });
        return;
      }

      const trimmedLines = lines.slice(0, 24).map((l) => ({
        sceneNumber: Number(l.sceneNumber) || 1,
        text: String(l.text || '').trim().slice(0, 500),
      }));

      const response = await generateWithFallback({
        contents: `Terjemahkan daftar subtitle video berikut secara alami, ringkas, dan enak dibaca di layar ke dalam bahasa: ${targetLangLabel}.
Pertahankan nomor adegan (sceneNumber) yang sama persis.

Daftar subtitle:
${JSON.stringify(trimmedLines)}`,
        config: {
          systemInstruction:
            'Kamu adalah Subtitle Translator profesional untuk film & media sosial. Hasilkan terjemahan subtitle yang natural, padat, sesuai konteks emosi video, tanpa catatan tambahan.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                sceneNumber: { type: Type.INTEGER },
                translatedText: { type: Type.STRING },
              },
              required: ['sceneNumber', 'translatedText'],
            },
          },
        },
      });

      const translated = JSON.parse((response.text ?? '[]').trim());
      res.json({ targetLanguage: langKey, translations: translated });
    } catch (err) {
      handleApiError(res, err);
    }
  });

  // 6. Publishing Studio Kit
  app.post('/api/ai/publish', async (req, res) => {
    try {
      const { title, synopsis, platform, script, language } = req.body as {
        title?: string;
        synopsis?: string;
        platform?: string;
        script?: string;
        language?: string;
      };

      if (!title || !title.trim()) {
        res.status(400).json({ error: 'Judul proyek diperlukan untuk menyusun paket publikasi.' });
        return;
      }

      const langLabel = language === 'en' ? 'English' : 'Bahasa Indonesia';
      const response = await generateWithFallback({
        contents: `Susun paket publikasi lengkap yang siap unggah untuk platform ${platform || 'YouTube Shorts'}.
Judul proyek: "${title.trim()}"
Sinopsis: "${synopsis || ''}"
Cuplikan naskah: "${(script || '').slice(0, 1200)}"
Bahasa output: ${langLabel}.`,
        config: {
          systemInstruction:
            'Kamu adalah Strategist Konten & SEO YouTube/TikTok/Reels. Berikan variasi judul dengan CTR tinggi, deskripsi padat SEO, hashtag relevan, ide komentar yang disematkan (pinned comment), dan teks hook untuk thumbnail.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              titleOptions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '3 variasi judul menarik',
              },
              description: { type: Type.STRING, description: 'Deskripsi unggahan siap copy-paste' },
              hashtags: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '8-10 hashtag relevan tanpa spasi',
              },
              pinnedComment: { type: Type.STRING, description: 'Komentar pancingan diskusi untuk audience' },
              thumbnailHeadline: { type: Type.STRING, description: 'Teks singkat maksimal 4 kata untuk thumbnail' },
              bestUploadTip: { type: Type.STRING, description: 'Saran singkat waktu dan strategi rilis' },
            },
            required: [
              'titleOptions',
              'description',
              'hashtags',
              'pinnedComment',
              'thumbnailHeadline',
              'bestUploadTip',
            ],
          },
        },
      });

      const publishKit = JSON.parse((response.text ?? '{}').trim());
      res.json({ publishKit });
    } catch (err) {
      handleApiError(res, err);
    }
  });

  // 7. Cloudflare Workers AI — Direct Image Generation Proxy with Multi-Worker Failover Pool
  app.post('/api/cloudflare/generate-image', async (req, res) => {
    try {
      const workers = getCloudflareWorkerPool();
      if (workers.length === 0) {
        res.status(503).json({
          error:
            'CLOUDFLARE_ACCOUNT_ID atau CLOUDFLARE_API_TOKEN belum dikonfigurasi. Tambahkan minimal 1 pasangan worker di panel Settings > Secrets.',
        });
        return;
      }

      const { prompt, negativePrompt, model, aspectRatio } = req.body as {
        prompt?: string;
        negativePrompt?: string;
        model?: string;
        aspectRatio?: string;
      };

      const cleanPrompt = typeof prompt === 'string' ? prompt.trim() : '';
      if (!cleanPrompt || cleanPrompt.length > 2000) {
        res.status(400).json({
          error: 'Prompt gambar wajib diisi (maksimal 2000 karakter).',
        });
        return;
      }

      const selectedModel =
        model && ALLOWED_CLOUDFLARE_MODELS.has(model)
          ? model
          : '@cf/black-forest-labs/flux-1-schnell';

      const dims = ASPECT_RATIO_DIMENSIONS[aspectRatio || '9:16'] ?? ASPECT_RATIO_DIMENSIONS['9:16'];
      const isFlux = selectedModel === '@cf/black-forest-labs/flux-1-schnell';

      const cfBody: Record<string, unknown> = isFlux
        ? {
            prompt: cleanPrompt,
            steps: 4,
            width: dims.width,
            height: dims.height,
          }
        : {
            prompt: cleanPrompt,
            ...(typeof negativePrompt === 'string' && negativePrompt.trim()
              ? { negative_prompt: negativePrompt.trim().slice(0, 500) }
              : {}),
            width: dims.width,
            height: dims.height,
            num_steps: selectedModel.includes('lightning') || selectedModel.includes('lcm') ? 6 : 16,
          };

      const now = Date.now();
      const readyWorkers = workers.filter((w) => (cfWorkerCooldownUntil.get(w.slot) ?? 0) <= now);
      const orderedWorkers = readyWorkers.length > 0 ? readyWorkers : workers;

      let lastStatus = 502;
      let lastErrMsg = 'Cloudflare Workers AI gagal menghasilkan gambar.';

      for (const worker of orderedWorkers) {
        const cfUrl = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(worker.accountId)}/ai/run/${selectedModel}`;
        const cfRes = await fetch(cfUrl, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${worker.apiToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(cfBody),
        });

        const contentType = (cfRes.headers.get('content-type') || '').toLowerCase();

        if (!cfRes.ok) {
          lastStatus = cfRes.status >= 400 && cfRes.status < 600 ? cfRes.status : 502;
          lastErrMsg = `Cloudflare Workers AI gagal (${cfRes.status}).`;
          if (contentType.includes('application/json')) {
            const errJson = (await cfRes.json().catch(() => null)) as {
              errors?: Array<{ message?: string }>;
            } | null;
            if (errJson?.errors?.[0]?.message) {
              lastErrMsg = `Cloudflare Workers AI: ${errJson.errors[0].message}`;
            }
          }
          // Rotate to next backup Cloudflare worker on rate limit, auth error, or server error
          if (cfRes.status === 429 || cfRes.status === 401 || cfRes.status === 403 || cfRes.status >= 500) {
            cfWorkerCooldownUntil.set(
              worker.slot,
              Date.now() + (cfRes.status === 401 || cfRes.status === 403 ? 30 : 10) * 60 * 1000
            );
            continue;
          }
          break;
        }

        if (contentType.includes('application/json')) {
          const json = (await cfRes.json()) as {
            result?: { image?: string };
            errors?: Array<{ message?: string }>;
          };
          const base64Img = json.result?.image;
          if (!base64Img) {
            lastErrMsg =
              json.errors?.[0]?.message ||
              'Cloudflare Workers AI tidak mengembalikan data gambar.';
            continue;
          }
          const mime = base64Img.startsWith('iVBOR') ? 'image/png' : 'image/jpeg';
          res.json({
            imageDataUrl: `data:${mime};base64,${base64Img}`,
            model: selectedModel,
            workerSlot: worker.slot,
          });
          return;
        }

        const arrayBuffer = await cfRes.arrayBuffer();
        const base64 = Buffer.from(arrayBuffer).toString('base64');
        const mime = contentType.startsWith('image/') ? contentType.split(';')[0] : 'image/png';
        res.json({
          imageDataUrl: `data:${mime};base64,${base64}`,
          model: selectedModel,
          workerSlot: worker.slot,
        });
        return;
      }

      res.status(lastStatus).json({ error: lastErrMsg });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menghubungi Cloudflare Workers AI.';
      console.error('[Cloudflare Workers AI Error]', msg.slice(0, 300));
      res.status(500).json({
        error: 'Terjadi kesalahan saat menghasilkan gambar melalui Cloudflare Workers AI.',
      });
    }
  });

  // 8. AI Voiceover Generator (Google Gemini TTS + optional ElevenLabs)
  app.post('/api/ai/voiceover', async (req, res) => {
    try {
      const { text, voiceName, style, provider } = req.body as {
        text?: string;
        voiceName?: string;
        style?: string;
        provider?: 'google-tts' | 'elevenlabs';
      };

      const cleanText = typeof text === 'string' ? text.trim() : '';
      if (!cleanText || cleanText.length > 3000) {
        res.status(400).json({
          error: 'Naskah voiceover wajib diisi (maksimal 3000 karakter).',
        });
        return;
      }

      const selectedVoice =
        voiceName && ALLOWED_TTS_VOICES.has(voiceName) ? voiceName : 'Kore';
      const selectedStyle =
        typeof style === 'string' && style.trim()
          ? style.trim().slice(0, 120)
          : 'Narator sinematik yang jelas dan natural';

      if (provider === 'elevenlabs') {
        const elevenKey = process.env.ELEVENLABS_API_KEY?.trim();
        if (!elevenKey) {
          res.status(503).json({
            error:
              'ELEVENLABS_API_KEY belum dikonfigurasi di Settings > Secrets. Anda dapat menggunakan Google Gemini TTS secara langsung tanpa key tambahan.',
          });
          return;
        }

        const elevenVoiceId = ELEVENLABS_VOICE_MAP[selectedVoice] || ELEVENLABS_VOICE_MAP.Kore;
        const elRes = await fetch(
          `https://api.elevenlabs.io/v1/text-to-speech/${elevenVoiceId}`,
          {
            method: 'POST',
            headers: {
              'xi-api-key': elevenKey,
              'Content-Type': 'application/json',
              Accept: 'audio/mpeg',
            },
            body: JSON.stringify({
              text: cleanText,
              model_id: 'eleven_multilingual_v2',
              voice_settings: {
                stability: 0.5,
                similarity_boost: 0.78,
              },
            }),
          }
        );

        if (!elRes.ok) {
          res.status(elRes.status >= 400 && elRes.status < 600 ? elRes.status : 502).json({
            error: `ElevenLabs API gagal menghasilkan audio (${elRes.status}). Periksa ELEVENLABS_API_KEY atau kuota Anda.`,
          });
          return;
        }

        const audioBuf = Buffer.from(await elRes.arrayBuffer());
        res.json({
          audioDataUrl: `data:audio/mpeg;base64,${audioBuf.toString('base64')}`,
          provider: 'elevenlabs',
          voiceName: selectedVoice,
        });
        return;
      }

      // Default: Google AI Gemini TTS (v1beta returns complete WAV audio)
      const apiKeys = getGeminiApiKeys();
      if (apiKeys.length === 0) {
        res.status(503).json({
          error: 'GEMINI_API_KEY belum tersedia di environment server. Periksa panel Settings > Secrets.',
        });
        return;
      }

      const now = Date.now();
      const ttsPrompt = `Bacakan naskah berikut dengan gaya ${selectedStyle}, artikulasi jernih, dan intonasi natural tanpa membaca tanda kurung atau petunjuk panggung:\n\n${cleanText}`;

      let lastErr: unknown;
      const orderedIndexes = apiKeys
        .map((_, idx) => idx)
        .sort((a, b) => {
          const aReady = (keyModelCooldownUntil.get(`tts:${a}`) ?? 0) <= now ? 0 : 1;
          const bReady = (keyModelCooldownUntil.get(`tts:${b}`) ?? 0) <= now ? 0 : 1;
          return aReady - bReady;
        });

      for (const keyIdx of orderedIndexes) {
        const ttsClient = createTtsAiClient(apiKeys[keyIdx]);
        try {
          const response = await ttsClient.models.generateContent({
            model: 'gemini-3.8-flash-lite-tts',
            contents: ttsPrompt,
            config: {
              responseModalities: ['AUDIO'],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: {
                    voiceName: selectedVoice,
                  },
                },
              },
            },
          });

          const inlineAudio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
          if (!inlineAudio?.data) {
            throw new Error('Model TTS tidak mengembalikan data audio.');
          }
          const mimeType = inlineAudio.mimeType || 'audio/wav';
          res.json({
            audioDataUrl: `data:${mimeType};base64,${inlineAudio.data}`,
            provider: 'google-tts',
            voiceName: selectedVoice,
          });
          return;
        } catch (err) {
          lastErr = err;
          if (isQuotaError(err)) {
            keyModelCooldownUntil.set(`tts:${keyIdx}`, Date.now() + 10 * 60 * 1000);
            continue;
          }
          if (isAuthError(err)) {
            keyModelCooldownUntil.set(`tts:${keyIdx}`, Date.now() + 30 * 60 * 1000);
            continue;
          }
          break;
        }
      }

      throw lastErr || new Error('Gagal menghasilkan suara narasi AI.');
    } catch (err) {
      handleApiError(res, err);
    }
  });

  // 9. Automation Dispatch Proxy (Telegram Bot / Make.com Webhook)
  app.post('/api/integrations/dispatch', async (req, res) => {
    try {
      const { target, payload } = req.body as {
        target?: 'telegram' | 'make';
        payload?: {
          title?: string;
          comboMode?: string;
          platform?: string;
          durationSec?: number;
          description?: string;
          hashtags?: string[];
          script?: string;
          sceneCount?: number;
          hasVoiceover?: boolean;
          hasRenderedImages?: number;
        };
      };

      if (target !== 'telegram' && target !== 'make') {
        res.status(400).json({ error: 'Target otomatisasi tidak valid (gunakan telegram atau make).' });
        return;
      }

      const title = (payload?.title || 'Untitled Project').slice(0, 180);
      const comboLabel =
        (payload?.comboMode && COMBO_MODE_GUIDANCE[payload.comboMode]?.label) ||
        COMBO_MODE_GUIDANCE['viral-video'].label;
      const platform = (payload?.platform || 'YouTube Shorts').slice(0, 60);
      const description = (payload?.description || '').slice(0, 1200);
      const scriptExcerpt = (payload?.script || '').slice(0, 1400);
      const hashtags = Array.isArray(payload?.hashtags)
        ? payload.hashtags.slice(0, 15).map((h) => String(h).slice(0, 40))
        : [];

      if (target === 'telegram') {
        const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
        const chatId = process.env.TELEGRAM_CHAT_ID?.trim();
        if (!botToken || !chatId) {
          res.status(503).json({
            error:
              'TELEGRAM_BOT_TOKEN atau TELEGRAM_CHAT_ID belum diatur. Tambahkan keduanya di panel Settings > Secrets.',
          });
          return;
        }

        if (!/^\d+:[a-zA-Z0-9_-]{20,}$/.test(botToken) || !/^-?\d+$/.test(chatId)) {
          res.status(400).json({
            error: 'Format TELEGRAM_BOT_TOKEN atau TELEGRAM_CHAT_ID di server tidak valid.',
          });
          return;
        }

        const messageText = [
          `REMIX AI STUDIO — Paket Konten Siap Produksi`,
          `Judul: ${title}`,
          `Mode: ${comboLabel}`,
          `Platform: ${platform} (${Number(payload?.durationSec) || 60}s)`,
          `Adegan: ${Number(payload?.sceneCount) || 0} | Visual Render: ${Number(payload?.hasRenderedImages) || 0} | Voiceover AI: ${payload?.hasVoiceover ? 'Siap' : 'Belum'}`,
          '',
          description ? `Deskripsi:\n${description}` : '',
          hashtags.length > 0 ? `\nHashtag:\n${hashtags.join(' ')}` : '',
          scriptExcerpt ? `\nCuplikan Naskah:\n${scriptExcerpt}` : '',
        ]
          .filter(Boolean)
          .join('\n')
          .slice(0, 3900);

        const tgRes = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: chatId,
            text: messageText,
          }),
        });

        if (!tgRes.ok) {
          res.status(502).json({
            error: `Telegram Bot API menolak pengiriman (${tgRes.status}). Periksa TELEGRAM_BOT_TOKEN & TELEGRAM_CHAT_ID.`,
          });
          return;
        }

        res.json({ ok: true, message: 'Paket proyek berhasil dikirim ke Telegram Bot Anda.' });
        return;
      }

      // target === 'make'
      const makeUrl = process.env.MAKE_WEBHOOK_URL?.trim();
      if (!makeUrl) {
        res.status(503).json({
          error:
            'MAKE_WEBHOOK_URL belum dikonfigurasi. Tambahkan URL Custom Webhook Make.com di panel Settings > Secrets.',
        });
        return;
      }

      if (!isSafePublicHttpsUrl(makeUrl)) {
        res.status(400).json({
          error: 'MAKE_WEBHOOK_URL harus berupa URL HTTPS publik yang valid.',
        });
        return;
      }

      const makeRes = await fetch(makeUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source: 'REMIX_AI_STUDIO_V1',
          dispatchedAt: new Date().toISOString(),
          title,
          comboMode: payload?.comboMode || 'viral-video',
          comboLabel,
          platform,
          durationSec: Number(payload?.durationSec) || 60,
          description,
          hashtags,
          script: scriptExcerpt,
          sceneCount: Number(payload?.sceneCount) || 0,
          hasVoiceover: Boolean(payload?.hasVoiceover),
          renderedImagesCount: Number(payload?.hasRenderedImages) || 0,
        }),
      });

      if (!makeRes.ok) {
        res.status(502).json({
          error: `Make.com Webhook mengembalikan status ${makeRes.status}. Pastikan skenario webhook Anda aktif.`,
        });
        return;
      }

      res.json({ ok: true, message: 'Payload proyek berhasil dikirim ke Webhook Make.com.' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mengirim ke layanan otomatisasi.';
      console.error('[Automation Dispatch Error]', msg.slice(0, 200));
      res.status(500).json({
        error: 'Terjadi kesalahan saat mengirim paket ke layanan otomatisasi.',
      });
    }
  });

  // 10. Safe Server-Side Pool Diagnostics (Never exposes any API key, token, or Account ID values)
  app.get('/api/integrations/status', (_req, res) => {
    const now = Date.now();
    const geminiPool = getGeminiKeyPool();
    const cfPool = getCloudflareWorkerPool();

    const geminiSlotNames = [
      'GEMINI_API_KEY',
      'GEMINI_API_KEY_2',
      'GEMINI_API_KEY_3',
      'GEMINI_API_KEY_4',
      'GEMINI_API_KEY_5',
    ];
    const configuredGeminiSet = new Set(geminiPool.map((g) => g.slot));

    const geminiSlots = geminiSlotNames.map((slot, idx) => ({
      slot,
      configured: configuredGeminiSet.has(slot),
      inCooldown:
        configuredGeminiSet.has(slot) &&
        MODEL_CANDIDATES.every(
          (m) => (keyModelCooldownUntil.get(`${idx}:${m}`) ?? 0) > now
        ),
    }));

    const extraGeminiCount = geminiPool.filter((g) => g.slot.startsWith('GEMINI_API_KEYS')).length;

    const cfSlotDefs = [
      { slot: 'Cloudflare Worker #1', envId: 'CLOUDFLARE_ACCOUNT_ID', envToken: 'CLOUDFLARE_API_TOKEN' },
      { slot: 'Cloudflare Worker #2', envId: 'CLOUDFLARE_ACCOUNT_ID_2', envToken: 'CLOUDFLARE_API_TOKEN_2' },
      { slot: 'Cloudflare Worker #3', envId: 'CLOUDFLARE_ACCOUNT_ID_3', envToken: 'CLOUDFLARE_API_TOKEN_3' },
      { slot: 'Cloudflare Worker #4', envId: 'CLOUDFLARE_ACCOUNT_ID_4', envToken: 'CLOUDFLARE_API_TOKEN_4' },
      { slot: 'Cloudflare Worker #5', envId: 'CLOUDFLARE_ACCOUNT_ID_5', envToken: 'CLOUDFLARE_API_TOKEN_5' },
    ];
    const configuredCfSet = new Set(cfPool.map((w) => w.slot));

    const cloudflareSlots = cfSlotDefs.map((def) => ({
      slot: def.slot,
      envId: def.envId,
      envToken: def.envToken,
      configured: configuredCfSet.has(def.slot),
      inCooldown: (cfWorkerCooldownUntil.get(def.slot) ?? 0) > now,
    }));

    const extraCfCount = cfPool.filter((w) => w.slot.startsWith('CLOUDFLARE_WORKERS_POOL')).length;

    res.json({
      gemini: {
        activeCount: geminiPool.length,
        extraPoolCount: extraGeminiCount,
        slots: geminiSlots,
      },
      cloudflare: {
        activeCount: cfPool.length,
        extraPoolCount: extraCfCount,
        slots: cloudflareSlots,
      },
      optional: {
        elevenlabs: Boolean(process.env.ELEVENLABS_API_KEY?.trim()),
        makeWebhook: Boolean(process.env.MAKE_WEBHOOK_URL?.trim()),
        telegramBot: Boolean(
          process.env.TELEGRAM_BOT_TOKEN?.trim() && process.env.TELEGRAM_CHAT_ID?.trim()
        ),
      },
    });
  });

  // 11. Live Server-Side Pool Connectivity Verification
  app.post('/api/integrations/test', async (req, res) => {
    try {
      const { provider } = req.body as { provider?: 'gemini' | 'cloudflare' };
      if (provider !== 'gemini' && provider !== 'cloudflare') {
        res.status(400).json({ error: 'Provider pengujian harus gemini atau cloudflare.' });
        return;
      }

      if (provider === 'gemini') {
        const pool = getGeminiKeyPool();
        if (pool.length === 0) {
          res.status(503).json({
            error: 'Belum ada GEMINI_API_KEY yang terpasang di Settings > Secrets.',
          });
          return;
        }
        await generateWithFallback({
          contents: 'Balas tepat satu kata: OK',
          config: { maxOutputTokens: 8 },
        });
        res.json({
          ok: true,
          message: `Pool Google AI terverifikasi aktif (${pool.length} API key siap rotasi otomatis).`,
        });
        return;
      }

      // provider === 'cloudflare'
      const workers = getCloudflareWorkerPool();
      if (workers.length === 0) {
        res.status(503).json({
          error:
            'Belum ada pasangan CLOUDFLARE_ACCOUNT_ID & CLOUDFLARE_API_TOKEN di Settings > Secrets.',
        });
        return;
      }

      let verifiedSlot = '';
      for (const worker of workers) {
        const verifyRes = await fetch(
          `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(worker.accountId)}/ai/models/search?per_page=1`,
          {
            method: 'GET',
            headers: {
              Authorization: `Bearer ${worker.apiToken}`,
            },
          }
        );
        if (verifyRes.ok) {
          verifiedSlot = worker.slot;
          break;
        }
      }

      if (!verifiedSlot) {
        res.status(502).json({
          error:
            'Kredensial Cloudflare Workers AI ditolak oleh API Cloudflare. Periksa Account ID & API Token (izin Workers AI Read/Run) di Settings > Secrets.',
        });
        return;
      }

      res.json({
        ok: true,
        message: `Pool Cloudflare Workers AI aktif (${workers.length} worker terdaftar, ${verifiedSlot} terverifikasi).`,
      });
    } catch (err) {
      handleApiError(res, err);
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*path}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`REMIX AI STUDIO server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start REMIX AI STUDIO server:', err);
  process.exit(1);
});
