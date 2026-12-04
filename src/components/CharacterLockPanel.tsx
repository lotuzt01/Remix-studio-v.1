import { Lock, RefreshCw, Trash2, Unlock, Upload, UserCheck } from 'lucide-react';
import { normalizeCharacterLock } from '../data/productionConfig';
import type { CharacterLockConfig } from '../types/studio';

interface CharacterLockPanelProps {
  value?: CharacterLockConfig;
  onChange: (next: CharacterLockConfig) => void;
  disabled?: boolean;
  compact?: boolean;
}

export function CharacterLockPanel({
  value,
  onChange,
  disabled = false,
  compact = false,
}: CharacterLockPanelProps) {
  const lock = normalizeCharacterLock(value);

  const update = (patch: Partial<CharacterLockConfig>) => {
    onChange({ ...lock, ...patch });
  };

  const handleUploadReference = (file?: File) => {
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl.startsWith('data:image/')) return;
      update({ enabled: true, referenceImageUrl: dataUrl });
    };
    reader.readAsDataURL(file);
  };

  return (
    <div
      className={`rounded-xl border transition ${
        lock.enabled
          ? 'border-amber-400/45 bg-amber-950/12'
          : 'border-sky-400/16 bg-[#071022]'
      } ${compact ? 'p-3.5 space-y-3' : 'p-4 space-y-3.5'}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div
            className={`flex h-7 w-7 items-center justify-center rounded-lg border ${
              lock.enabled
                ? 'border-amber-400/40 bg-amber-500/20 text-amber-300'
                : 'border-sky-400/20 bg-[#0B1427] text-slate-400'
            }`}
          >
            {lock.enabled ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
          </div>
          <div>
            <div className="text-xs font-bold text-white">
              Penguncian Karakter (Character Lock)
            </div>
            <div className="text-[11px] text-slate-400">
              Kunci wajah, rambut, usia & pakaian agar karakter konsisten di seluruh adegan.
            </div>
          </div>
        </div>

        <button
          type="button"
          disabled={disabled}
          onClick={() => update({ enabled: !lock.enabled })}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
            lock.enabled
              ? 'border-amber-400/60 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30'
              : 'border-sky-400/25 bg-[#0B1427] text-slate-300 hover:border-sky-400/50'
          }`}
        >
          <UserCheck className="h-3.5 w-3.5" />
          <span>{lock.enabled ? 'Karakter Terkunci' : 'Aktifkan Kunci Karakter'}</span>
        </button>
      </div>

      {lock.enabled && (
        <div className="space-y-3 border-t border-amber-400/15 pt-3">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Nama Karakter Utama
              </label>
              <input
                type="text"
                disabled={disabled}
                value={lock.characterName}
                onChange={(e) => update({ characterName: e.target.value })}
                placeholder="Contoh: Raka / Kucing Mochi / Presenter Nadia"
                className="w-full rounded-lg border border-sky-400/20 bg-[#0B1427] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Ciri Wajah, Rambut & Usia (Konsisten)
              </label>
              <input
                type="text"
                disabled={disabled}
                value={lock.appearancePrompt}
                onChange={(e) => update({ appearancePrompt: e.target.value })}
                placeholder="Contoh: Anak laki-laki Indonesia 8 th, rambut ikal hitam, mata cerah"
                className="w-full rounded-lg border border-sky-400/20 bg-[#0B1427] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Pakaian & Atribut Khas
              </label>
              <input
                type="text"
                disabled={disabled}
                value={lock.outfitAndProps}
                onChange={(e) => update({ outfitAndProps: e.target.value })}
                placeholder="Contoh: Jaket denim biru, syal merah, tas ransel kuning"
                className="w-full rounded-lg border border-sky-400/20 bg-[#0B1427] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <label className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/30 bg-amber-500/12 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/20 cursor-pointer">
                <Upload className="h-3.5 w-3.5" />
                <span>
                  {lock.referenceImageUrl ? 'Ganti Foto Referensi' : 'Upload Referensi Karakter'}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  disabled={disabled}
                  className="hidden"
                  onChange={(e) => {
                    handleUploadReference(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </label>

              {lock.referenceImageUrl && (
                <div className="flex items-center gap-2 rounded-lg border border-amber-400/25 bg-[#0B1427] px-2 py-1">
                  <img
                    src={lock.referenceImageUrl}
                    alt="Referensi karakter terkunci"
                    className="h-7 w-7 rounded object-cover"
                  />
                  <span className="text-[11px] text-amber-200">Referensi aktif</span>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => update({ referenceImageUrl: undefined })}
                    aria-label="Hapus foto referensi karakter"
                    className="text-slate-400 hover:text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-400">Seed Identitas:</span>
              <input
                type="number"
                disabled={disabled}
                value={lock.consistencySeed ?? 48291}
                onChange={(e) => update({ consistencySeed: Number(e.target.value) || 48291 })}
                className="w-20 rounded-lg border border-sky-400/20 bg-[#0B1427] px-2 py-1 font-mono text-xs text-amber-300 tabular-nums focus:border-amber-400 focus:outline-none"
              />
              <button
                type="button"
                disabled={disabled}
                onClick={() =>
                  update({ consistencySeed: Math.floor(10000 + Math.random() * 89999) })
                }
                aria-label="Acak seed karakter"
                className="rounded-lg border border-sky-400/20 bg-[#0B1427] p-1.5 text-slate-300 hover:text-white cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
