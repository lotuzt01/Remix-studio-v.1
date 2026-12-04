import type { BgmPreset, TransitionSfxPreset } from '../types/studio';

/**
 * Procedural Web Audio synthesizer for automatic AI video BGM & transition SFX.
 * Works 100% offline/in-browser for both live preview playback and MediaRecorder WebM export.
 */

interface BgmChordSpec {
  chords: number[][];
  wave: OscillatorType;
  cutoffHz: number;
  stepSec: number;
  pulse: boolean;
}

const BGM_SPECS: Record<Exclude<BgmPreset, 'none'>, BgmChordSpec> = {
  'cinematic-pad': {
    chords: [
      [130.81, 196.0, 261.63, 311.13], // Cm
      [116.54, 174.61, 233.08, 293.66], // Bb
      [103.83, 155.56, 207.65, 261.63], // Ab
      [98.0, 146.83, 196.0, 246.94], // G
    ],
    wave: 'sawtooth',
    cutoffHz: 520,
    stepSec: 3.0,
    pulse: false,
  },
  'upbeat-pulse': {
    chords: [
      [220.0, 277.18, 329.63], // A
      [196.0, 246.94, 293.66], // G
      [146.83, 220.0, 293.66], // D
      [164.81, 246.94, 329.63], // E
    ],
    wave: 'triangle',
    cutoffHz: 1100,
    stepSec: 1.5,
    pulse: true,
  },
  'lo-fi-chill': {
    chords: [
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [164.81, 196.0, 246.94, 293.66], // Em7
      [146.83, 174.61, 220.0, 261.63], // Dm7
      [130.81, 164.81, 196.0, 246.94], // Cmaj7
    ],
    wave: 'sine',
    cutoffHz: 750,
    stepSec: 2.4,
    pulse: false,
  },
  'epic-tension': {
    chords: [
      [73.42, 110.0, 146.83, 174.61], // Dm low
      [65.41, 98.0, 130.81, 164.81], // C low
      [58.27, 87.31, 116.54, 146.83], // Bb low
      [55.0, 82.41, 110.0, 138.59], // A low
    ],
    wave: 'sawtooth',
    cutoffHz: 420,
    stepSec: 2.0,
    pulse: true,
  },
  'ambient-nature': {
    chords: [
      [196.0, 293.66, 392.0], // G5
      [164.81, 246.94, 329.63], // E5
      [130.81, 196.0, 261.63], // C5
      [146.83, 220.0, 293.66], // D5
    ],
    wave: 'sine',
    cutoffHz: 640,
    stepSec: 3.6,
    pulse: false,
  },
};

function createNoiseBuffer(ctx: BaseAudioContext, durationSec: number): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.max(1, Math.floor(sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

export function scheduleTransitionSfx(
  ctx: AudioContext,
  destination: AudioNode,
  preset: TransitionSfxPreset,
  startTime: number,
  volumePct: number
): void {
  if (preset === 'none' || volumePct <= 0) return;
  const gainLevel = Math.min(Math.max(volumePct / 100, 0), 1) * 0.28;

  if (preset === 'whoosh') {
    const noise = ctx.createBufferSource();
    noise.buffer = createNoiseBuffer(ctx, 0.55);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(1.8, startTime);
    filter.frequency.setValueAtTime(220, startTime);
    filter.frequency.exponentialRampToValueAtTime(1900, startTime + 0.24);
    filter.frequency.exponentialRampToValueAtTime(280, startTime + 0.52);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(gainLevel, startTime + 0.16);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.52);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(destination);
    noise.start(startTime);
    noise.stop(startTime + 0.54);
    return;
  }

  if (preset === 'cinematic-boom') {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(135, startTime);
    osc.frequency.exponentialRampToValueAtTime(34, startTime + 0.72);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(gainLevel * 1.35, startTime + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.78);

    osc.connect(gain);
    gain.connect(destination);
    osc.start(startTime);
    osc.stop(startTime + 0.8);
    return;
  }

  if (preset === 'camera-shutter') {
    const noise = ctx.createBufferSource();
    noise.buffer = createNoiseBuffer(ctx, 0.14);
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(1800, startTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainLevel * 0.9, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.06);
    gain.gain.setValueAtTime(gainLevel * 0.55, startTime + 0.07);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.13);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(destination);
    noise.start(startTime);
    noise.stop(startTime + 0.14);
    return;
  }

  if (preset === 'pop-chime') {
    const freqs = [587.33, 880.0];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      const t0 = startTime + idx * 0.07;
      osc.frequency.setValueAtTime(f, t0);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(gainLevel * 0.65, t0 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.32);

      osc.connect(gain);
      gain.connect(destination);
      osc.start(t0);
      osc.stop(t0 + 0.34);
    });
  }
}

export function scheduleBgmTrack(
  ctx: AudioContext,
  destination: AudioNode,
  preset: BgmPreset,
  startTime: number,
  totalDurationSec: number,
  volumePct: number
): OscillatorNode[] {
  if (preset === 'none' || volumePct <= 0 || totalDurationSec <= 0) return [];
  const spec = BGM_SPECS[preset];
  const masterGain = ctx.createGain();
  const baseLevel = Math.min(Math.max(volumePct / 100, 0), 1) * 0.14;
  masterGain.gain.setValueAtTime(0.0001, startTime);
  masterGain.gain.linearRampToValueAtTime(baseLevel, startTime + Math.min(0.6, totalDurationSec * 0.2));
  const fadeOutStart = Math.max(startTime + 0.4, startTime + totalDurationSec - 0.8);
  masterGain.gain.setValueAtTime(baseLevel, fadeOutStart);
  masterGain.gain.linearRampToValueAtTime(0.0001, startTime + totalDurationSec);

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(spec.cutoffHz, startTime);

  filter.connect(masterGain);
  masterGain.connect(destination);

  const nodes: OscillatorNode[] = [];
  let cursor = 0;
  let chordIndex = 0;

  while (cursor < totalDurationSec) {
    const chord = spec.chords[chordIndex % spec.chords.length];
    const segDur = Math.min(spec.stepSec, totalDurationSec - cursor);
    const segStart = startTime + cursor;

    for (const freq of chord) {
      const osc = ctx.createOscillator();
      osc.type = spec.wave;
      osc.frequency.setValueAtTime(freq, segStart);

      const env = ctx.createGain();
      const noteGain = 1 / Math.max(1, chord.length);
      env.gain.setValueAtTime(0.0001, segStart);
      env.gain.linearRampToValueAtTime(noteGain, segStart + Math.min(0.18, segDur * 0.3));
      env.gain.setValueAtTime(noteGain * 0.8, segStart + Math.max(0.2, segDur - 0.25));
      env.gain.linearRampToValueAtTime(0.0001, segStart + segDur);

      osc.connect(env);
      env.connect(filter);
      osc.start(segStart);
      osc.stop(segStart + segDur + 0.02);
      nodes.push(osc);
    }

    if (spec.pulse) {
      const beatStep = 0.5;
      for (let b = 0; b < segDur; b += beatStep) {
        const beatTime = segStart + b;
        const bass = ctx.createOscillator();
        bass.type = 'sine';
        bass.frequency.setValueAtTime(chord[0] * 0.5, beatTime);
        const bassGain = ctx.createGain();
        bassGain.gain.setValueAtTime(0.0001, beatTime);
        bassGain.gain.linearRampToValueAtTime(0.45, beatTime + 0.02);
        bassGain.gain.exponentialRampToValueAtTime(0.0001, beatTime + 0.24);
        bass.connect(bassGain);
        bassGain.connect(filter);
        bass.start(beatTime);
        bass.stop(beatTime + 0.26);
        nodes.push(bass);
      }
    }

    cursor += segDur;
    chordIndex += 1;
  }

  return nodes;
}

/**
 * Helper for live preview audio playback & quick SFX auditioning.
 */
export class LiveAudioFxController {
  private ctx: AudioContext | null = null;
  private activeNodes: OscillatorNode[] = [];
  private loopTimer: number | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx || this.ctx.state === 'closed') {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return null;
      this.ctx = new AudioCtor();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public startBgm(preset: BgmPreset, volumePct: number): void {
    this.stopBgm();
    if (preset === 'none' || volumePct <= 0) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const chunkSec = 12;
    const scheduleLoop = () => {
      if (!this.ctx || this.ctx.state === 'closed') return;
      const now = this.ctx.currentTime + 0.04;
      this.activeNodes = scheduleBgmTrack(
        this.ctx,
        this.ctx.destination,
        preset,
        now,
        chunkSec,
        volumePct
      );
    };

    scheduleLoop();
    this.loopTimer = window.setInterval(scheduleLoop, (chunkSec - 0.5) * 1000);
  }

  public stopBgm(): void {
    if (this.loopTimer !== null) {
      window.clearInterval(this.loopTimer);
      this.loopTimer = null;
    }
    for (const node of this.activeNodes) {
      try {
        node.stop();
      } catch {
        // already stopped
      }
    }
    this.activeNodes = [];
  }

  public triggerSfx(preset: TransitionSfxPreset, volumePct: number): void {
    if (preset === 'none' || volumePct <= 0) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    scheduleTransitionSfx(ctx, ctx.destination, preset, ctx.currentTime + 0.01, volumePct);
  }

  public dispose(): void {
    this.stopBgm();
    if (this.ctx && this.ctx.state !== 'closed') {
      this.ctx.close().catch(() => {});
    }
    this.ctx = null;
  }
}
