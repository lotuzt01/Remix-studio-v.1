import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Camera,
  Clock,
  Crosshair,
  Grid3X3,
  LayoutGrid,
  Loader2,
  Maximize2,
  Pause,
  Play,
  Plus,
  Sparkles,
  Trash2,
  Volume2,
} from 'lucide-react';
import { formatDurationLabel } from '../data/productionConfig';
import { normalizeVideoFx } from '../data/visualStyles';
import { getCanvasFilterString } from '../services/canvasFxRenderer';
import { generateStoryboardApi } from '../services/studioApi';
import type { Project, StoryboardScene } from '../types/studio';

interface StoryboardViewProps {
  project: Project;
  outputLanguage: 'id' | 'en';
  onUpdateStoryboard: (scenes: StoryboardScene[]) => void;
  onRecordAiGeneration: (activityMessage: string) => void;
  onNextStep: () => void;
}

function formatTimecode(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mm = String(Math.floor(safe / 60)).padStart(2, '0');
  const ss = String(safe % 60).padStart(2, '0');
  return `00:${mm}:${ss}:00`;
}

export function StoryboardView({
  project,
  outputLanguage,
  onUpdateStoryboard,
  onRecordAiGeneration,
  onNextStep,
}: StoryboardViewProps) {
  const [sceneCount, setSceneCount] = useState(5);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Cinema HUD Viewfinder state
  const [selectedSceneIndex, setSelectedSceneIndex] = useState(0);
  const [showHudGrid, setShowHudGrid] = useState(true);
  const [showSafeZone, setShowSafeZone] = useState(true);
  const [isPlayingHud, setIsPlayingHud] = useState(false);

  const totalSec = project.storyboard.reduce((sum, s) => sum + (Number(s.durationSec) || 0), 0);

  const safeSelectedIndex = Math.min(
    selectedSceneIndex,
    Math.max(0, project.storyboard.length - 1)
  );
  const activeScene = project.storyboard[safeSelectedIndex] ?? null;

  const sceneStartTimes = useMemo(() => {
    let cursor = 0;
    return project.storyboard.map((sc) => {
      const start = cursor;
      cursor += Math.max(2, Number(sc.durationSec) || 5);
      return start;
    });
  }, [project.storyboard]);

  // HUD Animatic auto-advance player
  useEffect(() => {
    if (!isPlayingHud || project.storyboard.length === 0) return;
    const current = project.storyboard[safeSelectedIndex];
    const stepMs = Math.min(Math.max((Number(current?.durationSec) || 4) * 650, 1800), 4500);
    const timer = setTimeout(() => {
      setSelectedSceneIndex((prev) =>
        prev + 1 >= project.storyboard.length ? 0 : prev + 1
      );
    }, stepMs);
    return () => clearTimeout(timer);
  }, [isPlayingHud, safeSelectedIndex, project.storyboard]);

  const activeImagePrompt = activeScene
    ? project.imagePrompts.find((p) => p.sceneNumber === activeScene.sceneNumber)
    : undefined;
  const activeVisualSrc = activeImagePrompt?.generatedImageUrl || project.thumbnailUrl;

  const handleGenerate = async () => {
    const sourceScript =
      project.script.fullScript.trim() || `${project.title}. ${project.description}`;
    setLoading(true);
    setError('');
    try {
      const generated = await generateStoryboardApi({
        title: project.title,
        script: sourceScript,
        durationSec: project.durationSec,
        visualStyle: project.visualStyle,
        sceneCount,
        language: outputLanguage,
        audienceRating: project.audienceRating,
        characterLock: project.characterLock,
      });
      const scenes: StoryboardScene[] = generated.map((s, idx) => ({
        ...s,
        id: `sc-${Date.now()}-${idx}`,
        sceneNumber: idx + 1,
      }));
      onUpdateStoryboard(scenes);
      setSelectedSceneIndex(0);
      onRecordAiGeneration(
        `HUD Storyboard ${scenes.length} adegan dibuat untuk "${project.title}"`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat storyboard.');
    } finally {
      setLoading(false);
    }
  };

  const handleAddScene = () => {
    const nextNum = project.storyboard.length + 1;
    const newScene: StoryboardScene = {
      id: `sc-${Date.now()}`,
      sceneNumber: nextNum,
      title: `Adegan ${nextNum}`,
      durationSec: 8,
      shotType: 'Medium Shot',
      cameraMovement: 'Slow Push In',
      visualAction: '',
      narration: '',
      audioCue: '',
    };
    onUpdateStoryboard([...project.storyboard, newScene]);
    setSelectedSceneIndex(project.storyboard.length);
  };

  const handleUpdateField = (
    id: string,
    field: keyof StoryboardScene,
    value: string | number
  ) => {
    const next = project.storyboard.map((s) => (s.id === id ? { ...s, [field]: value } : s));
    onUpdateStoryboard(next);
  };

  const handleMove = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= project.storyboard.length) return;
    const copy = [...project.storyboard];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    onUpdateStoryboard(copy.map((s, idx) => ({ ...s, sceneNumber: idx + 1 })));
    setSelectedSceneIndex(target);
  };

  const handleDelete = (id: string) => {
    const filtered = project.storyboard
      .filter((s) => s.id !== id)
      .map((s, idx) => ({ ...s, sceneNumber: idx + 1 }));
    onUpdateStoryboard(filtered);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="text-xs font-medium text-sky-400">
            Tahap 03 · HUD Director Viewfinder · {project.title}
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold text-white">
            HUD Storyboard Studio
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Pratinjau kamera HUD dengan grid komposisi, safe-zone, timecode, dan kontrol adegan
            real-time untuk setiap shot.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Jumlah adegan"
            value={sceneCount}
            onChange={(e) => setSceneCount(Number(e.target.value))}
            className="rounded-xl border border-sky-400/20 bg-[#0B1427] px-3 py-2.5 text-xs font-mono text-slate-200 focus:border-sky-400 focus:outline-none"
          >
            <option value={4}>4 Adegan</option>
            <option value={5}>5 Adegan</option>
            <option value={6}>6 Adegan</option>
            <option value={8}>8 Adegan</option>
            <option value={10}>10 Babak (Long-Form)</option>
            <option value={12}>12 Babak (Maksimal 1 Jam)</option>
          </select>

          <button
            type="button"
            onClick={handleAddScene}
            className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/25 bg-[#0B1427] px-3.5 py-2.5 text-xs font-semibold text-slate-200 hover:border-sky-400/50 cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-4 w-4 text-sky-400" />
            <span>Tambah Adegan</span>
          </button>

          <button
            type="button"
            onClick={handleGenerate}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-sky-400 to-blue-600 px-4 py-2.5 text-xs font-semibold text-white shadow-[0_6px_22px_rgba(14,165,233,0.34)] transition hover:brightness-110 disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Menyusun Storyboard...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                <span>Generate dari Naskah</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Cinema HUD Viewfinder Stage */}
      {activeScene && (
        <section className="rounded-2xl border border-sky-400/25 bg-[#070F20] p-4 sm:p-5 space-y-4">
          {/* HUD Top Control Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sky-400/12 pb-3">
            <div className="flex flex-wrap items-center gap-3 font-mono text-xs tabular-nums">
              <span className="font-bold text-sky-400">
                SCN {String(activeScene.sceneNumber).padStart(2, '0')}/
                {String(project.storyboard.length).padStart(2, '0')}
              </span>
              <span className="text-slate-600">|</span>
              <span className="text-slate-200">
                TC {formatTimecode(sceneStartTimes[safeSelectedIndex] ?? 0)}
              </span>
              <span className="text-slate-600">|</span>
              <span className="text-cyan-300">RATIO {project.aspectRatio}</span>
              <span className="text-slate-600">|</span>
              <span className="text-slate-300">24 FPS · {activeScene.durationSec}s</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowHudGrid((g) => !g)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                  showHudGrid
                    ? 'border-sky-400/45 bg-sky-500/15 text-sky-200'
                    : 'border-sky-400/15 bg-[#0B1427] text-slate-400'
                }`}
              >
                <Grid3X3 className="h-3.5 w-3.5" />
                <span>Grid 3x3</span>
              </button>

              <button
                type="button"
                onClick={() => setShowSafeZone((z) => !z)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                  showSafeZone
                    ? 'border-cyan-400/45 bg-cyan-500/15 text-cyan-200'
                    : 'border-sky-400/15 bg-[#0B1427] text-slate-400'
                }`}
              >
                <Maximize2 className="h-3.5 w-3.5" />
                <span>Safe Zone</span>
              </button>

              <button
                type="button"
                onClick={() => setIsPlayingHud((p) => !p)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-400 cursor-pointer"
              >
                {isPlayingHud ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                <span>{isPlayingHud ? 'Pause Animatic' : 'Play HUD Animatic'}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-stretch">
            {/* Viewfinder Canvas Frame */}
            <div className="lg:col-span-7 relative overflow-hidden rounded-xl border border-sky-400/30 bg-[#040814] min-h-[270px] sm:min-h-[320px] flex items-center justify-center">
              {activeVisualSrc ? (
                <img
                  src={activeVisualSrc}
                  alt={activeScene.title}
                  referrerPolicy="no-referrer"
                  style={{
                    filter: getCanvasFilterString(normalizeVideoFx(project.videoFx).colorFilter),
                  }}
                  className="absolute inset-0 h-full w-full object-cover opacity-85"
                />
              ) : (
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-br from-sky-950/50 via-[#060E1F] to-[#040814]"
                />
              )}

              {/* Dark Cinema Gradient for Legibility */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#040814]/95 via-[#040814]/35 to-[#040814]/65"
              />

              {/* Rule of Thirds Grid Overlay */}
              {showHudGrid && (
                <div aria-hidden="true" className="pointer-events-none absolute inset-0">
                  <div className="absolute left-1/3 top-0 bottom-0 w-px bg-sky-300/20" />
                  <div className="absolute left-2/3 top-0 bottom-0 w-px bg-sky-300/20" />
                  <div className="absolute top-1/3 left-0 right-0 h-px bg-sky-300/20" />
                  <div className="absolute top-2/3 left-0 right-0 h-px bg-sky-300/20" />
                  <Crosshair className="absolute left-1/2 top-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2 text-sky-400/50" />
                </div>
              )}

              {/* Safe Zone Brackets */}
              {showSafeZone && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-5 border border-dashed border-cyan-300/35 rounded-lg"
                >
                  <span className="absolute -top-0.5 -left-0.5 h-3.5 w-3.5 border-t-2 border-l-2 border-sky-400" />
                  <span className="absolute -top-0.5 -right-0.5 h-3.5 w-3.5 border-t-2 border-r-2 border-sky-400" />
                  <span className="absolute -bottom-0.5 -left-0.5 h-3.5 w-3.5 border-b-2 border-l-2 border-sky-400" />
                  <span className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 border-b-2 border-r-2 border-sky-400" />
                </div>
              )}

              {/* Top HUD Metadata */}
              <div className="absolute top-3 left-4 right-4 flex items-center justify-between gap-2 font-mono text-[11px]">
                <span className="rounded bg-[#040814]/80 px-2 py-0.5 text-sky-300 border border-sky-400/30">
                  SHOT: {activeScene.shotType || 'Medium Shot'}
                </span>
                <span className="rounded bg-[#040814]/80 px-2 py-0.5 text-cyan-300 border border-cyan-400/30">
                  CAM: {activeScene.cameraMovement || 'Static'}
                </span>
              </div>

              {/* Bottom Subtitle & Scene Title Overlay */}
              <div className="relative z-10 mt-auto w-full p-5 text-center">
                <div className="font-mono text-[11px] uppercase tracking-wider text-sky-400">
                  Scene {String(activeScene.sceneNumber).padStart(2, '0')} · {activeScene.title}
                </div>
                <p className="mt-1.5 text-sm sm:text-base font-semibold leading-snug text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]">
                  &ldquo;{activeScene.narration || activeScene.visualAction || 'Belum ada narasi adegan'}&rdquo;
                </p>
              </div>
            </div>

            {/* Right HUD Telemetry & Scene Strip */}
            <div className="lg:col-span-5 flex flex-col justify-between gap-4 rounded-xl border border-sky-400/14 bg-[#0B1427] p-4">
              <div className="space-y-3 text-xs">
                <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-sky-400">
                  Telemetri Adegan Aktif
                </div>
                <div className="space-y-2">
                  <div className="rounded-lg bg-[#071022] border border-sky-400/10 p-3">
                    <div className="text-[11px] text-slate-400">Aksi Visual</div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-100">
                      {activeScene.visualAction || '-'}
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="rounded-lg bg-[#071022] border border-sky-400/10 p-2.5">
                      <div className="text-[11px] text-slate-400">Audio & SFX</div>
                      <div className="mt-0.5 text-xs font-medium text-cyan-200 truncate">
                        {activeScene.audioCue || 'Ambient Studio'}
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#071022] border border-sky-400/10 p-2.5">
                      <div className="text-[11px] text-slate-400">Lensa / Visual</div>
                      <div className="mt-0.5 text-xs font-medium text-sky-200 truncate">
                        {activeImagePrompt?.cameraLens || project.visualStyle}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Quick Scene Scrubber Strip */}
              <div className="space-y-2 border-t border-sky-400/10 pt-3">
                <div className="text-[11px] font-mono text-slate-400">
                  Pilih Adegan di Viewfinder:
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {project.storyboard.map((sc, idx) => {
                    const selected = idx === safeSelectedIndex;
                    return (
                      <button
                        key={sc.id}
                        type="button"
                        onClick={() => {
                          setIsPlayingHud(false);
                          setSelectedSceneIndex(idx);
                        }}
                        className={`rounded-lg border px-2.5 py-2 text-left transition cursor-pointer ${
                          selected
                            ? 'border-sky-400/70 bg-sky-500/18 text-white'
                            : 'border-sky-400/12 bg-[#071022] text-slate-300 hover:border-sky-400/35'
                        }`}
                      >
                        <div className="flex items-center justify-between font-mono text-[10px]">
                          <span className="text-sky-400 font-bold">
                            S{String(sc.sceneNumber).padStart(2, '0')}
                          </span>
                          <span className="text-slate-400">{sc.durationSec}s</span>
                        </div>
                        <div className="mt-0.5 text-[11px] font-medium truncate">{sc.title}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Timeline Summary Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-sky-400/14 bg-[#0B1427] px-5 py-3.5 text-xs">
        <div className="flex flex-wrap items-center gap-4 text-slate-300 font-mono tabular-nums">
          <span>Total Adegan: {project.storyboard.length}</span>
          <span className="text-slate-600">|</span>
          <span>
            Durasi Timeline: <strong className="text-sky-300">{totalSec}s</strong> / target{' '}
            {formatDurationLabel(project.durationSec)}
          </span>
          <span className="text-slate-600">|</span>
          <span className="font-sans text-slate-400">Gaya: {project.visualStyle}</span>
        </div>

        <button
          type="button"
          onClick={onNextStep}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-400 hover:text-sky-300 cursor-pointer whitespace-nowrap"
        >
          <span>Lanjut ke Image Studio</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-950/35 px-4 py-3 text-sm text-rose-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {project.storyboard.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-sky-400/18 bg-[#091224] px-6 py-14 text-center">
          <LayoutGrid className="mx-auto h-9 w-9 text-sky-400/70" />
          <h3 className="mt-3 font-display text-base font-semibold text-white">
            Belum Ada Adegan Storyboard
          </h3>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-400">
            Klik &ldquo;Generate dari Naskah&rdquo; agar AI memecah naskah Anda menjadi rencana
            adegan kamera HUD yang runtut, atau tambahkan adegan secara manual.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {project.storyboard.map((scene, idx) => (
            <div
              key={scene.id}
              onClick={() => setSelectedSceneIndex(idx)}
              className={`rounded-2xl border p-5 space-y-4 transition ${
                idx === safeSelectedIndex
                  ? 'border-sky-400/45 bg-[#0D1A33]'
                  : 'border-sky-400/16 bg-[#0C162B]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-sky-400/10">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-500/18 font-mono text-xs font-bold text-sky-300 tabular-nums">
                    {String(scene.sceneNumber).padStart(2, '0')}
                  </span>
                  <input
                    type="text"
                    value={scene.title}
                    onChange={(e) => handleUpdateField(scene.id, 'title', e.target.value)}
                    className="w-full max-w-md rounded-lg border border-transparent bg-transparent px-2 py-1 font-display text-base font-bold text-white hover:border-sky-400/20 focus:border-sky-400 focus:bg-[#071022] focus:outline-none"
                  />
                </div>

                <div className="flex items-center gap-1.5">
                  <div className="flex items-center gap-1.5 rounded-lg border border-sky-400/16 bg-[#071022] px-2.5 py-1 text-xs font-mono text-slate-200">
                    <Clock className="h-3.5 w-3.5 text-sky-400" />
                    <input
                      type="number"
                      min={2}
                      max={60}
                      value={scene.durationSec}
                      onChange={(e) =>
                        handleUpdateField(scene.id, 'durationSec', Number(e.target.value) || 5)
                      }
                      className="w-10 bg-transparent text-right focus:outline-none tabular-nums"
                    />
                    <span className="text-slate-400">s</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleMove(idx, -1)}
                    disabled={idx === 0}
                    aria-label="Naikkan urutan"
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-sky-500/10 hover:text-white disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMove(idx, 1)}
                    disabled={idx === project.storyboard.length - 1}
                    aria-label="Turunkan urutan"
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-sky-500/10 hover:text-white disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(scene.id)}
                    aria-label="Hapus adegan"
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400 mb-1">
                        <Camera className="h-3.5 w-3.5 text-sky-400" />
                        <span>Tipe Shot</span>
                      </label>
                      <input
                        type="text"
                        value={scene.shotType}
                        onChange={(e) => handleUpdateField(scene.id, 'shotType', e.target.value)}
                        className="w-full rounded-lg border border-sky-400/15 bg-[#071022] px-3 py-2 text-xs text-slate-100 focus:border-sky-400 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                        Gerak Kamera
                      </label>
                      <input
                        type="text"
                        value={scene.cameraMovement}
                        onChange={(e) =>
                          handleUpdateField(scene.id, 'cameraMovement', e.target.value)
                        }
                        className="w-full rounded-lg border border-sky-400/15 bg-[#071022] px-3 py-2 text-xs text-slate-100 focus:border-sky-400 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                      Deskripsi Aksi Visual
                    </label>
                    <textarea
                      rows={3}
                      value={scene.visualAction}
                      onChange={(e) => handleUpdateField(scene.id, 'visualAction', e.target.value)}
                      className="w-full rounded-lg border border-sky-400/15 bg-[#071022] px-3 py-2 text-xs leading-relaxed text-slate-100 focus:border-sky-400 focus:outline-none resize-none"
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                      Narasi / Voiceover
                    </label>
                    <textarea
                      rows={3}
                      value={scene.narration}
                      onChange={(e) => handleUpdateField(scene.id, 'narration', e.target.value)}
                      className="w-full rounded-lg border border-sky-400/15 bg-[#071022] px-3 py-2 text-xs leading-relaxed text-slate-100 focus:border-sky-400 focus:outline-none resize-none"
                    />
                  </div>

                  <div>
                    <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400 mb-1">
                      <Volume2 className="h-3.5 w-3.5 text-cyan-400" />
                      <span>Audio & SFX Cue</span>
                    </label>
                    <input
                      type="text"
                      value={scene.audioCue}
                      onChange={(e) => handleUpdateField(scene.id, 'audioCue', e.target.value)}
                      className="w-full rounded-lg border border-sky-400/15 bg-[#071022] px-3 py-2 text-xs text-slate-100 focus:border-sky-400 focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

