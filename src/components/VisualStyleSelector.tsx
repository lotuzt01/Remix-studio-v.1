import { Check } from 'lucide-react';
import {
  findVisualStyleModel,
  VISUAL_STYLE_MODELS,
  type VisualStyleModel,
} from '../data/visualStyles';

interface VisualStyleSelectorProps {
  value: string;
  onChange: (model: VisualStyleModel) => void;
  label?: string;
  compact?: boolean;
  disabled?: boolean;
}

export function VisualStyleSelector({
  value,
  onChange,
  label = 'Model Gaya Visual (2D, 3D, Anime, Clay, Cinema, Realistis, dll.)',
  compact = false,
  disabled = false,
}: VisualStyleSelectorProps) {
  const activeModel = findVisualStyleModel(value);

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="block text-xs font-semibold text-slate-300">{label}</label>
        <span className="font-mono text-[11px] text-sky-300">
          Terpilih: {activeModel.label}
        </span>
      </div>

      <div
        className={
          compact
            ? 'grid grid-cols-2 gap-2 sm:grid-cols-5'
            : 'grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5'
        }
      >
        {VISUAL_STYLE_MODELS.map((model) => {
          const isSelected = activeModel.id === model.id;
          return (
            <button
              key={model.id}
              type="button"
              disabled={disabled}
              onClick={() => onChange(model)}
              className={`group relative overflow-hidden rounded-xl border text-left transition cursor-pointer disabled:opacity-60 ${
                compact ? 'p-2.5' : 'p-3'
              } ${
                isSelected
                  ? 'border-sky-400 bg-sky-500/16 shadow-[0_0_0_1px_rgba(56,189,248,0.28)]'
                  : 'border-sky-400/14 bg-[#071022] hover:border-sky-400/40'
              }`}
            >
              <div
                aria-hidden="true"
                className={`mb-2 flex items-center justify-between rounded-lg bg-gradient-to-br ${model.swatchClass} px-2.5 py-1.5 border border-white/10`}
              >
                <span className="font-mono text-[10px] font-bold tracking-wider text-white">
                  {model.shortTag}
                </span>
                {isSelected && <Check className="h-3.5 w-3.5 text-sky-300" />}
              </div>
              <div className="text-xs font-bold text-white leading-tight truncate">
                {model.label}
              </div>
              {!compact && (
                <p className="mt-1 text-[11px] leading-snug text-slate-400 line-clamp-2">
                  {model.description}
                </p>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
