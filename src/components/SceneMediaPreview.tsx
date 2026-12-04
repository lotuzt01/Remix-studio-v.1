import { useEffect, useRef, useState } from 'react';
import { Eye, Film, Image as ImageIcon, Maximize2, Pause, Play, X } from 'lucide-react';
import { normalizeVideoFx } from '../data/visualStyles';
import {
  applyPostVisualEffects,
  drawCoverWithMotionAndFx,
  drawCustomWatermark,
} from '../services/canvasFxRenderer';
import type { VideoFxSettings } from '../types/studio';

interface SceneMediaPreviewProps {
  sceneNumber: number;
  title: string;
  imageSrc?: string;
  cameraMovement?: string;
  narration?: string;
  durationSec?: number;
  aspectRatio: '9:16' | '16:9' | '1:1' | '4:3';
  videoFx?: VideoFxSettings;
  defaultMode?: 'image' | 'motion';
}

function getPreviewDimensions(aspectRatio: SceneMediaPreviewProps['aspectRatio']): {
  width: number;
  height: number;
} {
  if (aspectRatio === '16:9') return { width: 480, height: 270 };
  if (aspectRatio === '4:3') return { width: 440, height: 330 };
  if (aspectRatio === '1:1') return { width: 360, height: 360 };
  return { width: 270, height: 480 };
}

export function SceneMediaPreview({
  sceneNumber,
  title,
  imageSrc,
  cameraMovement = 'Slow Push In',
  narration = '',
  durationSec = 5,
  aspectRatio,
  videoFx,
  defaultMode = 'motion',
}: SceneMediaPreviewProps) {
  const fx = normalizeVideoFx(videoFx);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const logoRef = useRef<HTMLImageElement | null>(null);

  const [mode, setMode] = useState<'image' | 'motion'>(defaultMode);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [imgVersion, setImgVersion] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const { width: cw, height: ch } = getPreviewDimensions(aspectRatio);
  const safeDur = Math.min(Math.max(durationSec || 5, 3), 12);

  // Load main image
  useEffect(() => {
    if (!imageSrc) {
      imgRef.current = null;
      setImgVersion((v) => v + 1);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      imgRef.current = img;
      setImgVersion((v) => v + 1);
    };
    img.src = imageSrc;
  }, [imageSrc]);

  // Load custom watermark logo if present
  useEffect(() => {
    const logoUrl = fx.watermark.logoDataUrl;
    if (!logoUrl) {
      logoRef.current = null;
      setImgVersion((v) => v + 1);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      logoRef.current = img;
      setImgVersion((v) => v + 1);
    };
    img.src = logoUrl;
  }, [fx.watermark.logoDataUrl]);

  // Animation loop when playing scene motion preview
  useEffect(() => {
    if (!isPlaying || mode !== 'motion') return;
    let rafId = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      setProgress((prev) => {
        const next = prev + dt / safeDur;
        return next >= 1 ? 0 : next;
      });
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, mode, safeDur]);

  // Draw frame to canvas
  useEffect(() => {
    if (mode !== 'motion') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const bgGrad = ctx.createLinearGradient(0, 0, cw, ch);
    bgGrad.addColorStop(0, '#071022');
    bgGrad.addColorStop(1, '#040814');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, cw, ch);

    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      drawCoverWithMotionAndFx(ctx, img, cw, ch, progress, cameraMovement, 1, {
        motionSpeed: fx.motionSpeed,
        colorFilter: fx.colorFilter,
      });
    } else {
      const rad = ctx.createRadialGradient(cw / 2, ch * 0.4, 10, cw / 2, ch / 2, cw * 0.9);
      rad.addColorStop(0, 'rgba(14, 165, 233, 0.25)');
      rad.addColorStop(1, 'rgba(4, 8, 20, 0.96)');
      ctx.fillStyle = rad;
      ctx.fillRect(0, 0, cw, ch);

      ctx.fillStyle = '#38BDF8';
      ctx.font = '600 12px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`SCENE ${String(sceneNumber).padStart(2, '0')}`, cw / 2, ch * 0.44);

      ctx.fillStyle = '#E2E8F0';
      ctx.font = '700 14px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(title.slice(0, 28), cw / 2, ch * 0.54);
    }

    applyPostVisualEffects(ctx, cw, ch, progress * safeDur, fx);

    // Bottom contrast scrim + compact caption
    const scrim = ctx.createLinearGradient(0, ch * 0.6, 0, ch);
    scrim.addColorStop(0, 'rgba(4,8,20,0)');
    scrim.addColorStop(1, 'rgba(4,8,20,0.85)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, ch * 0.6, cw, ch * 0.4);

    if (narration.trim()) {
      ctx.save();
      ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#F8FAFC';
      const snippet = narration.trim().slice(0, 44) + (narration.trim().length > 44 ? '…' : '');
      ctx.fillText(snippet, cw / 2, ch - (fx.cinemaBars ? Math.round(ch * 0.11) : 16));
      ctx.restore();
    }

    drawCustomWatermark(ctx, cw, ch, fx.watermark, logoRef.current, fx.cinemaBars);
  }, [
    mode,
    cw,
    ch,
    progress,
    cameraMovement,
    sceneNumber,
    title,
    narration,
    safeDur,
    fx,
    imgVersion,
  ]);

  return (
    <div className="space-y-2.5">
      {/* Mode Switcher Bar */}
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex rounded-lg border border-sky-400/20 bg-[#071022] p-0.5 text-[11px]">
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setMode('image');
            }}
            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium cursor-pointer transition ${
              mode === 'image' ? 'bg-sky-500 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            <ImageIcon className="h-3 w-3" />
            <span>Gambar</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('motion')}
            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium cursor-pointer transition ${
              mode === 'motion' ? 'bg-sky-500 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Film className="h-3 w-3" />
            <span>Preview Video</span>
          </button>
        </div>

        <div className="flex items-center gap-1">
          {mode === 'motion' && (
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              className="inline-flex items-center gap-1 rounded-lg bg-sky-500/20 border border-sky-400/35 px-2.5 py-1 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/30 cursor-pointer"
            >
              {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
              <span>{isPlaying ? 'Pause' : 'Putar Klip'}</span>
            </button>
          )}
          {imageSrc && (
            <button
              type="button"
              onClick={() => setLightboxOpen(true)}
              aria-label="Perbesar preview adegan"
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-sky-400/20 bg-[#071022] text-slate-300 hover:text-white cursor-pointer"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Preview Stage */}
      <div className="relative overflow-hidden rounded-xl border border-sky-400/22 bg-[#040814]">
        {mode === 'image' ? (
          imageSrc ? (
            <img
              src={imageSrc}
              alt={`Preview Scene ${sceneNumber}: ${title}`}
              referrerPolicy="no-referrer"
              className="max-h-72 w-full object-cover"
            />
          ) : (
            <div className="flex h-44 flex-col items-center justify-center gap-2 px-4 text-center text-xs text-slate-400">
              <Eye className="h-5 w-5 text-sky-400/70" />
              <span>Belum ada gambar dirender untuk Scene {String(sceneNumber).padStart(2, '0')}</span>
            </div>
          )
        ) : (
          <div className="flex flex-col items-center bg-[#040814]">
            <canvas
              ref={canvasRef}
              width={cw}
              height={ch}
              className={`block h-auto w-full ${aspectRatio === '9:16' ? 'max-w-[205px]' : 'max-w-full'}`}
            />
            <div className="flex w-full items-center justify-between gap-2 border-t border-sky-400/12 bg-[#071022] px-3 py-1.5 text-[10px] font-mono text-slate-400 tabular-nums">
              <span className="truncate text-sky-300">{cameraMovement}</span>
              <span>
                {(progress * safeDur).toFixed(1)}s / {safeDur}s
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Lightbox Full Preview Modal */}
      {lightboxOpen && imageSrc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
          onClick={() => setLightboxOpen(false)}
        >
          <div
            className="relative max-w-3xl w-full overflow-hidden rounded-2xl border border-sky-400/30 bg-[#071022] p-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-2 pb-2 text-xs">
              <span className="font-mono font-semibold text-sky-300">
                Scene {String(sceneNumber).padStart(2, '0')} · {title}
              </span>
              <button
                type="button"
                onClick={() => setLightboxOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-sky-500/15 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <img
              src={imageSrc}
              alt={title}
              referrerPolicy="no-referrer"
              className="max-h-[78vh] w-full rounded-xl object-contain bg-black"
            />
          </div>
        </div>
      )}
    </div>
  );
}
