import { Baby, Clock, Globe, ShieldCheck, SlidersHorizontal, Users } from 'lucide-react';
import {
  AUDIENCE_OPTIONS,
  CONTENT_THEME_PRESETS,
  formatDurationLabel,
  SUBTITLE_LANGUAGES,
  VIDEO_DURATION_OPTIONS,
  type ContentThemePreset,
} from '../data/productionConfig';
import type {
  AudienceRating,
  CharacterLockConfig,
  SubtitleLanguageCode,
} from '../types/studio';
import { CharacterLockPanel } from './CharacterLockPanel';

interface PreProductionConfigPanelProps {
  contentTheme: string;
  onSelectThemePreset: (preset: ContentThemePreset) => void;
  audienceRating: AudienceRating;
  onChangeAudience: (rating: AudienceRating) => void;
  durationSec: number;
  onChangeDurationSec: (seconds: number) => void;
  subtitleLanguage: SubtitleLanguageCode;
  onChangeSubtitleLanguage: (lang: SubtitleLanguageCode) => void;
  characterLock?: CharacterLockConfig;
  onChangeCharacterLock: (lock: CharacterLockConfig) => void;
  disabled?: boolean;
}

export function PreProductionConfigPanel({
  contentTheme,
  onSelectThemePreset,
  audienceRating,
  onChangeAudience,
  durationSec,
  onChangeDurationSec,
  subtitleLanguage,
  onChangeSubtitleLanguage,
  characterLock,
  onChangeCharacterLock,
  disabled = false,
}: PreProductionConfigPanelProps) {
  const durationMinutes = Math.max(1, Math.min(60, Math.round(durationSec / 60)));

  return (
    <div className="space-y-4 rounded-2xl border border-sky-400/18 bg-[#091326] p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sky-400/12 pb-3">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-sky-400" />
          <h3 className="font-display text-sm font-bold text-white">
            Pengaturan Pra-Produksi (Tema Konten, Audiens, Durasi 1 Mnt–1 Jam, Subtitle & Karakter)
          </h3>
        </div>
        <span className="font-mono text-[11px] text-sky-300 tabular-nums">
          Durasi: {formatDurationLabel(durationSec)}
        </span>
      </div>

      {/* 1. Theme / Content Type Selector BEFORE Generation */}
      <div className="space-y-2">
        <label className="block text-xs font-semibold text-slate-300">
          Pilih Jenis Konten / Tema Video (Otomatis Menyesuaikan Gaya, Nada & Durasi)
        </label>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {CONTENT_THEME_PRESETS.map((preset) => {
            const active = contentTheme === preset.label || contentTheme === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                disabled={disabled}
                onClick={() => onSelectThemePreset(preset)}
                className={`rounded-xl border px-3 py-2.5 text-left transition cursor-pointer disabled:opacity-60 ${
                  active
                    ? 'border-sky-400 bg-sky-500/16 text-white'
                    : 'border-sky-400/14 bg-[#071022] text-slate-300 hover:border-sky-400/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                  <span className="text-sky-400">{preset.category}</span>
                  <span className="text-slate-400 tabular-nums">
                    {formatDurationLabel(preset.defaultDurationSec)}
                  </span>
                </div>
                <div className="mt-0.5 text-xs font-bold text-white truncate">{preset.label}</div>
                <p className="mt-0.5 text-[11px] leading-snug text-slate-400 line-clamp-2">
                  {preset.description}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Audience Rating (Anak-Anak / Remaja / Dewasa) + Subtitle Language */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-8 space-y-2">
          <label className="block text-xs font-semibold text-slate-300">
            Kategori Konten (Anak-Anak / Remaja / Dewasa)
          </label>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {AUDIENCE_OPTIONS.map((opt) => {
              const active = audienceRating === opt.id;
              const Icon = opt.id === 'kids' ? Baby : opt.id === 'teen' ? Users : ShieldCheck;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => onChangeAudience(opt.id)}
                  className={`rounded-xl border px-3 py-2.5 text-left transition cursor-pointer disabled:opacity-60 ${
                    active
                      ? opt.id === 'kids'
                        ? 'border-emerald-400 bg-emerald-500/15'
                        : opt.id === 'adult'
                          ? 'border-amber-400 bg-amber-500/15'
                          : 'border-sky-400 bg-sky-500/15'
                      : 'border-sky-400/14 bg-[#071022] hover:border-sky-400/35'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                    <Icon
                      className={`h-3.5 w-3.5 ${
                        opt.id === 'kids'
                          ? 'text-emerald-400'
                          : opt.id === 'adult'
                            ? 'text-amber-400'
                            : 'text-sky-400'
                      }`}
                    />
                    <span>{opt.label}</span>
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] text-slate-400">{opt.ageTag}</div>
                  <p className="mt-1 text-[11px] leading-snug text-slate-400 line-clamp-2">
                    {opt.description}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-4 space-y-2">
          <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
            <Globe className="h-3.5 w-3.5 text-sky-400" />
            <span>Bahasa Subtitle Tampilan</span>
          </label>
          <select
            disabled={disabled}
            value={subtitleLanguage}
            onChange={(e) => onChangeSubtitleLanguage(e.target.value as SubtitleLanguageCode)}
            className="w-full rounded-xl border border-sky-400/20 bg-[#071022] px-3.5 py-2.5 text-xs font-semibold text-white focus:border-sky-400 focus:outline-none"
          >
            {SUBTITLE_LANGUAGES.map((lang) => (
              <option key={lang.code} value={lang.code}>
                {lang.label} ({lang.nativeLabel})
              </option>
            ))}
          </select>
          <p className="text-[11px] leading-relaxed text-slate-400">
            Menentukan bahasa teks subtitle yang ditampilkan pada layar video preview dan hasil
            render final `.webm` (termasuk terjemahan otomatis AI).
          </p>
        </div>
      </div>

      {/* 3. Video Duration Picker: 1 Menit – 1 Jam Maksimal (60s – 3600s) */}
      <div className="rounded-xl border border-sky-400/14 bg-[#071022] p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
            <Clock className="h-3.5 w-3.5 text-sky-400" />
            <span>Durasi Video Target (1 Menit – 1 Jam Maksimal)</span>
          </label>
          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-400">Custom (1–60 mnt):</span>
            <input
              type="number"
              min={1}
              max={60}
              disabled={disabled}
              value={durationMinutes}
              onChange={(e) => {
                const mins = Math.max(1, Math.min(60, Number(e.target.value) || 1));
                onChangeDurationSec(mins * 60);
              }}
              className="w-16 rounded-lg border border-sky-400/25 bg-[#0B1427] px-2 py-1 text-right font-mono text-xs text-sky-300 tabular-nums focus:border-sky-400 focus:outline-none"
            />
            <span className="font-mono text-slate-400">menit</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {VIDEO_DURATION_OPTIONS.map((opt) => {
            const active = durationSec === opt.seconds;
            return (
              <button
                key={opt.seconds}
                type="button"
                disabled={disabled}
                onClick={() => onChangeDurationSec(opt.seconds)}
                className={`rounded-lg border px-2.5 py-1.5 font-mono text-xs font-semibold transition cursor-pointer tabular-nums ${
                  active
                    ? 'border-sky-400 bg-sky-500 text-white'
                    : 'border-sky-400/16 bg-[#0B1427] text-slate-300 hover:border-sky-400/40'
                }`}
              >
                {opt.shortLabel}
              </button>
            );
          })}
        </div>

        <input
          type="range"
          min={1}
          max={60}
          step={1}
          disabled={disabled}
          value={durationMinutes}
          onChange={(e) => onChangeDurationSec(Number(e.target.value) * 60)}
          aria-label="Slider durasi video dalam menit"
          className="w-full accent-sky-400 cursor-pointer"
        />
      </div>

      {/* 4. Character Lock Studio Box */}
      <CharacterLockPanel
        value={characterLock}
        onChange={onChangeCharacterLock}
        disabled={disabled}
        compact
      />
    </div>
  );
}
