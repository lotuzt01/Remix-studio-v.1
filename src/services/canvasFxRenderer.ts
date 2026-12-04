import type { VideoFxSettings, VisualColorFilter, WatermarkSettings } from '../types/studio';

export function getCanvasFilterString(filter: VisualColorFilter): string {
  switch (filter) {
    case 'cinema-teal-orange':
      return 'contrast(1.12) saturate(1.16) brightness(0.97)';
    case 'warm-golden':
      return 'sepia(0.24) saturate(1.22) brightness(1.04) contrast(1.05)';
    case 'noir-bw':
      return 'grayscale(1) contrast(1.32) brightness(0.95)';
    case 'vintage-retro':
      return 'sepia(0.38) contrast(0.94) brightness(0.96) saturate(0.88)';
    case 'vivid-pop':
      return 'saturate(1.38) contrast(1.12) brightness(1.03)';
    case 'dreamy-pastel':
      return 'brightness(1.08) contrast(0.92) saturate(1.15)';
    case 'cyber-cool':
      return 'hue-rotate(-14deg) saturate(1.32) contrast(1.18)';
    case 'none':
    default:
      return 'none';
  }
}

export function drawCoverWithMotionAndFx(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  cw: number,
  ch: number,
  progress: number,
  cameraMovement: string,
  alpha: number,
  options?: {
    motionSpeed?: 'calm' | 'normal' | 'dynamic';
    colorFilter?: VisualColorFilter;
    extraScale?: number;
    extraOffsetX?: number;
  }
): void {
  const move = cameraMovement.toLowerCase();
  const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
  const canvasRatio = cw / ch;

  let baseW = cw;
  let baseH = ch;
  if (imgRatio > canvasRatio) {
    baseH = ch;
    baseW = ch * imgRatio;
  } else {
    baseW = cw;
    baseH = cw / imgRatio;
  }

  const speedFactor =
    options?.motionSpeed === 'calm' ? 0.55 : options?.motionSpeed === 'dynamic' ? 1.55 : 1.0;

  let scale = 1.05 + progress * 0.1 * speedFactor;
  let offsetX = 0;
  let offsetY = 0;

  if (move.includes('pull') || move.includes('out')) {
    scale = 1.18 - progress * 0.11 * speedFactor;
  } else if (
    move.includes('orbit') ||
    move.includes('pan') ||
    move.includes('track') ||
    move.includes('dolly')
  ) {
    scale = 1.16;
    offsetX = (progress - 0.5) * cw * 0.12 * speedFactor;
  } else if (move.includes('crane') || move.includes('tilt') || move.includes('up')) {
    scale = 1.15;
    offsetY = (0.5 - progress) * ch * 0.08 * speedFactor;
  }

  if (options?.extraScale) {
    scale *= options.extraScale;
  }
  if (options?.extraOffsetX) {
    offsetX += options.extraOffsetX;
  }

  const drawW = baseW * scale;
  const drawH = baseH * scale;
  const dx = (cw - drawW) / 2 + offsetX;
  const dy = (ch - drawH) / 2 + offsetY;

  ctx.save();
  ctx.globalAlpha = Math.min(Math.max(alpha, 0), 1);
  if (options?.colorFilter && options.colorFilter !== 'none') {
    ctx.filter = getCanvasFilterString(options.colorFilter);
  }
  ctx.drawImage(img, dx, dy, drawW, drawH);
  ctx.restore();
}

export function applyPostVisualEffects(
  ctx: CanvasRenderingContext2D,
  cw: number,
  ch: number,
  tSec: number,
  fx: VideoFxSettings
): void {
  // Subtle color grade tint wash for distinct cinema looks
  if (fx.colorFilter === 'cinema-teal-orange') {
    ctx.save();
    const grad = ctx.createLinearGradient(0, 0, cw, ch);
    grad.addColorStop(0, 'rgba(14, 116, 144, 0.14)');
    grad.addColorStop(1, 'rgba(234, 88, 12, 0.13)');
    ctx.globalCompositeOperation = 'soft-light';
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, cw, ch);
    ctx.restore();
  } else if (fx.colorFilter === 'cyber-cool') {
    ctx.save();
    const grad = ctx.createLinearGradient(0, 0, cw, ch);
    grad.addColorStop(0, 'rgba(56, 189, 248, 0.14)');
    grad.addColorStop(1, 'rgba(168, 85, 247, 0.14)');
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, cw, ch);
    ctx.restore();
  } else if (fx.colorFilter === 'dreamy-pastel') {
    ctx.save();
    const grad = ctx.createRadialGradient(cw * 0.3, ch * 0.2, 10, cw * 0.5, ch * 0.5, cw);
    grad.addColorStop(0, 'rgba(244, 114, 182, 0.14)');
    grad.addColorStop(1, 'rgba(56, 189, 248, 0.08)');
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, cw, ch);
    ctx.restore();
  }

  // Animated light leak sweep
  if (fx.lightLeak) {
    ctx.save();
    const sweep = (Math.sin(tSec * 1.15) + 1) * 0.5;
    const lx = cw * (0.1 + sweep * 0.8);
    const ly = ch * (0.18 + Math.cos(tSec * 0.7) * 0.14);
    const leak = ctx.createRadialGradient(lx, ly, 4, lx, ly, cw * 0.55);
    leak.addColorStop(0, 'rgba(251, 146, 60, 0.28)');
    leak.addColorStop(0.45, 'rgba(244, 63, 94, 0.12)');
    leak.addColorStop(1, 'rgba(251, 146, 60, 0)');
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = leak;
    ctx.fillRect(0, 0, cw, ch);
    ctx.restore();
  }

  // Cinematic vignette
  if (fx.vignette > 0) {
    ctx.save();
    const strength = Math.min(fx.vignette / 100, 1) * 0.78;
    const rad = ctx.createRadialGradient(
      cw / 2,
      ch / 2,
      Math.min(cw, ch) * 0.28,
      cw / 2,
      ch / 2,
      Math.max(cw, ch) * 0.72
    );
    rad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    rad.addColorStop(1, `rgba(2, 6, 23, ${strength.toFixed(3)})`);
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, cw, ch);
    ctx.restore();
  }

  // Lightweight procedural film grain speckles (deterministic-per-frame for smooth performance)
  if (fx.filmGrain) {
    ctx.save();
    const seed = Math.floor(tSec * 24);
    const specks = Math.min(260, Math.floor((cw * ch) / 2400));
    for (let i = 0; i < specks; i++) {
      const h1 = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
      const h2 = Math.sin(seed * 93.9898 + i * 67.345) * 28461.1234;
      const gx = (h1 - Math.floor(h1)) * cw;
      const gy = (h2 - Math.floor(h2)) * ch;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.12)';
      ctx.fillRect(gx, gy, 2, 2);
    }
    ctx.restore();
  }

  // Optional 2.35:1 anamorphic letterbox bars
  if (fx.cinemaBars) {
    ctx.save();
    const barH = Math.round(ch * 0.085);
    ctx.fillStyle = '#02040A';
    ctx.fillRect(0, 0, cw, barH);
    ctx.fillRect(0, ch - barH, cw, barH);
    ctx.restore();
  }
}

export function drawCustomWatermark(
  ctx: CanvasRenderingContext2D,
  cw: number,
  ch: number,
  watermark: WatermarkSettings,
  logoImg?: HTMLImageElement | null,
  cinemaBars = false
): void {
  if (!watermark.enabled) return;
  const hasLogo =
    (watermark.mode === 'image' || watermark.mode === 'both') &&
    Boolean(logoImg && logoImg.complete && logoImg.naturalWidth > 0);
  const cleanText = watermark.text.trim();
  const hasText = (watermark.mode === 'text' || watermark.mode === 'both') && Boolean(cleanText);
  if (!hasLogo && !hasText) return;

  const scaleFactor = Math.min(Math.max(watermark.scale / 100, 0.5), 1.8);
  const alpha = Math.min(Math.max(watermark.opacity / 100, 0.15), 1);
  const padX = Math.round(cw * 0.04);
  const padY = Math.round(ch * (cinemaBars ? 0.11 : 0.055));

  const logoTargetH = Math.round(Math.max(22, cw * 0.068) * scaleFactor);
  let logoW = 0;
  let logoH = 0;
  if (hasLogo && logoImg) {
    const ratio = logoImg.naturalWidth / Math.max(1, logoImg.naturalHeight);
    logoH = logoTargetH;
    logoW = Math.round(logoH * ratio);
  }

  const fontSize = Math.round(Math.max(13, cw * 0.03) * scaleFactor);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
  const textW = hasText ? Math.ceil(ctx.measureText(cleanText).width) : 0;
  const gap = hasLogo && hasText ? 10 : 0;
  const boxPadX = 12;
  const boxPadY = 7;
  const contentW = logoW + gap + textW;
  const contentH = Math.max(logoH, hasText ? fontSize * 1.2 : 0);
  const totalW = contentW + boxPadX * 2;
  const totalH = contentH + boxPadY * 2;

  let bx = padX;
  let by = padY;
  switch (watermark.position) {
    case 'top-right':
      bx = cw - padX - totalW;
      by = padY;
      break;
    case 'bottom-left':
      bx = padX;
      by = ch - padY - totalH;
      break;
    case 'bottom-right':
      bx = cw - padX - totalW;
      by = ch - padY - totalH;
      break;
    case 'center':
      bx = (cw - totalW) / 2;
      by = (ch - totalH) / 2;
      break;
    case 'top-left':
    default:
      bx = padX;
      by = padY;
      break;
  }

  // Subtle translucent dark pill backing for crisp legibility over bright frames
  ctx.fillStyle = 'rgba(4, 8, 20, 0.45)';
  ctx.beginPath();
  ctx.roundRect(bx, by, totalW, totalH, 10);
  ctx.fill();

  let cursorX = bx + boxPadX;
  if (hasLogo && logoImg) {
    const ly = by + (totalH - logoH) / 2;
    ctx.drawImage(logoImg, cursorX, ly, logoW, logoH);
    cursorX += logoW + gap;
  }

  if (hasText) {
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(2, 6, 23, 0.85)';
    ctx.strokeText(cleanText, cursorX, by + totalH / 2);
    ctx.fillStyle = '#F8FAFC';
    ctx.fillText(cleanText, cursorX, by + totalH / 2);
  }

  ctx.restore();
}
