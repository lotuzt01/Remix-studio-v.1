import {
  ArrowRight,
  Clapperboard,
  Clock,
  FileText,
  Folder,
  HelpCircle,
  History,
  Image as ImageIcon,
  Info,
  Layers,
  LayoutGrid,
  Lightbulb,
  Mic,
  PenLine,
  Plus,
  Rocket,
  Settings,
  Sparkles,
  UserCheck,
  Wrench,
  Youtube,
  Zap,
} from 'lucide-react';
import { AI_COMBO_MODES } from '../data/aiCombos';
import { STUDIO_ASSETS } from '../data/initialStudioData';
import type { ActivityLogItem, AiComboMode, Project, StudioSection } from '../types/studio';
import { ProjectThumbnail } from './ProjectThumbnail';

interface DashboardViewProps {
  featuredProject: Project;
  projects: Project[];
  aiGenerationCount: number;
  activities: ActivityLogItem[];
  onCreateNewProject: () => void;
  onContinueProject: (project: Project) => void;
  onNavigate: (section: StudioSection) => void;
  onSelectComboMode: (mode: AiComboMode) => void;
  onOpenAssets: () => void;
  onOpenTemplates: () => void;
  onOpenHelp: () => void;
  onOpenAbout: () => void;
  onOpenAllActivity: () => void;
}

const WORKFLOW_STEPS: Array<{
  id: StudioSection;
  label: string;
  icon: typeof Lightbulb;
}> = [
  { id: 'idea', label: 'Idea', icon: Lightbulb },
  { id: 'script', label: 'Script', icon: FileText },
  { id: 'voice-studio', label: 'Voice Studio', icon: Mic },
  { id: 'storyboard', label: 'HUD Storyboard', icon: LayoutGrid },
  { id: 'image-prompt', label: 'Image Studio', icon: ImageIcon },
  { id: 'video-prompt', label: 'Video Studio', icon: Clapperboard },
  { id: 'publish', label: 'Publish', icon: Rocket },
];

function getCompletedWorkflowIds(project: Project): Set<StudioSection> {
  const done = new Set<StudioSection>(['idea']);
  if (project.script.fullScript.trim().length > 0) done.add('script');
  if (project.voiceover?.audioDataUrl) done.add('voice-studio');
  if (project.storyboard.length > 0) done.add('storyboard');
  if (project.imagePrompts.length > 0) done.add('image-prompt');
  if (project.videoPrompts.length > 0) done.add('video-prompt');
  if (project.status === 'Published' || project.publishKit.description.trim().length > 0) {
    done.add('publish');
  }
  return done;
}

function getActivityIcon(type: ActivityLogItem['type']) {
  switch (type) {
    case 'image':
      return <ImageIcon className="h-4 w-4 text-sky-400" />;
    case 'video':
      return <Clapperboard className="h-4 w-4 text-cyan-400" />;
    case 'script':
      return <FileText className="h-4 w-4 text-emerald-400" />;
    case 'storyboard':
      return <LayoutGrid className="h-4 w-4 text-violet-400" />;
    case 'publish':
      return <Rocket className="h-4 w-4 text-amber-400" />;
    default:
      return <PenLine className="h-4 w-4 text-sky-400" />;
  }
}

export function DashboardView({
  featuredProject,
  projects,
  aiGenerationCount,
  activities,
  onCreateNewProject,
  onContinueProject,
  onNavigate,
  onSelectComboMode,
  onOpenAssets,
  onOpenTemplates,
  onOpenHelp,
  onOpenAbout,
  onOpenAllActivity,
}: DashboardViewProps) {
  const totalProjects = projects.length;
  const draftCount = projects.filter((p) => p.status === 'Draft').length;
  const completedSteps = getCompletedWorkflowIds(featuredProject);
  const activeCombo = featuredProject.comboMode ?? 'viral-video';

  return (
    <div className="space-y-6">
      {/* Hero Welcome Banner with Subtle Cinema Reel Backdrop */}
      <section className="relative overflow-hidden rounded-2xl border border-sky-400/14 bg-[#0B1427] px-6 py-6 sm:px-7 sm:py-7">
        <img
          src={STUDIO_ASSETS.cinemaBackdrop}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right opacity-35 mix-blend-lighten"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#091224] via-[#091224]/85 to-transparent"
        />

        <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 to-blue-600 text-white shadow-[0_8px_24px_rgba(14,165,233,0.38)]">
              <Clapperboard className="h-6 w-6" />
            </div>
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                Creator <span className="text-sky-400">Dashboard</span>
              </h1>
              <p className="mt-1 text-sm text-slate-300/90 max-w-xl">
                Selamat datang di REMIX AI STUDIO, Studio Produksi Video AI Pribadi Anda!
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('autopilot')}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-3 text-sm font-semibold text-emerald-200 transition-all duration-150 hover:bg-emerald-500/25 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
            >
              <Zap className="h-4 w-4 text-emerald-300" />
              <span>Auto-Pilot Otomatis</span>
            </button>

            <button
              type="button"
              onClick={onCreateNewProject}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-400 to-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-[0_8px_28px_rgba(14,165,233,0.4)] transition-all duration-150 hover:brightness-110 active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
              <span>Create New Project</span>
            </button>
          </div>
        </div>
      </section>

      {/* Main Upper Row: Featured Project + 3 Metric Sparkline Cards */}
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-12 items-stretch">
        {/* Featured Active Project Card */}
        <div className="xl:col-span-6 overflow-hidden rounded-2xl border border-sky-400/18 bg-[#0C162B] transition-colors hover:border-sky-400/30">
          <div className="grid h-full grid-cols-1 sm:grid-cols-12">
            <div className="relative sm:col-span-6 min-h-[210px] sm:min-h-full overflow-hidden bg-slate-900">
              <ProjectThumbnail
                src={featuredProject.thumbnailUrl}
                alt={featuredProject.title}
                title={featuredProject.title}
                accentGradient={featuredProject.accentGradient}
                className="h-full w-full object-cover"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#060B18]/75 via-transparent to-[#060B18]/30"
              />
              <span className="absolute top-3 left-3 rounded-lg bg-sky-500/90 px-2.5 py-1 text-xs font-semibold text-white shadow-sm backdrop-blur-xs">
                {featuredProject.status}
              </span>
            </div>

            <div className="flex flex-col justify-between p-5 sm:col-span-6">
              <div>
                <h2 className="font-display text-lg sm:text-xl font-bold leading-snug text-white">
                  {featuredProject.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-300/90 line-clamp-3">
                  {featuredProject.description}
                </p>

                <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-slate-400 font-mono tabular-nums">
                  <span className="inline-flex items-center gap-1.5 text-slate-200">
                    <Clock className="h-3.5 w-3.5 text-sky-400" />
                    {featuredProject.durationSec} sec
                  </span>
                  <span aria-hidden="true" className="text-slate-600">
                    |
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-slate-200 font-sans">
                    <Youtube className="h-3.5 w-3.5 text-rose-500" />
                    {featuredProject.platform}
                  </span>
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-sky-400/10 flex items-center justify-between gap-3">
                <span className="text-xs text-slate-400 font-mono tabular-nums">
                  {completedSteps.size}/7 tahap siap
                </span>
                <button
                  type="button"
                  onClick={() => onContinueProject(featuredProject)}
                  className="inline-flex items-center gap-2 rounded-full border border-sky-400/45 bg-sky-500/12 px-4 py-2 text-xs font-semibold text-sky-100 transition-all duration-150 hover:bg-sky-500/25 hover:border-sky-300 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                >
                  <span>Continue Project</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* 3 KPI Sparkline Cards */}
        <div className="xl:col-span-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          {/* Card 1: Total Projects */}
          <button
            type="button"
            onClick={() => onNavigate('projects')}
            className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-sky-400/18 bg-gradient-to-b from-[#0E1B34] to-[#0A1326] p-5 text-left transition-all duration-150 hover:border-sky-400/40 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            <div>
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-500/15 text-sky-400">
                <Folder className="h-5 w-5" />
              </div>
              <div className="mt-3 text-sm font-medium text-slate-300">Total Projects</div>
              <div className="mt-1 font-display text-4xl font-extrabold tracking-tight text-white tabular-nums">
                {String(totalProjects).padStart(2, '0')}
              </div>
              <div className="mt-1.5 text-xs text-slate-400 tabular-nums">
                <span className="font-semibold text-emerald-400">+1</span> vs last week
              </div>
            </div>
            <svg
              viewBox="0 0 180 42"
              fill="none"
              className="mt-4 h-10 w-full overflow-visible"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="sparkBlue" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.32" />
                  <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path
                d="M0 34 C 24 36, 36 24, 58 26 C 82 28, 98 14, 124 18 C 145 21, 162 8, 180 6 L 180 42 L 0 42 Z"
                fill="url(#sparkBlue)"
              />
              <path
                d="M0 34 C 24 36, 36 24, 58 26 C 82 28, 98 14, 124 18 C 145 21, 162 8, 180 6"
                stroke="#38BDF8"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            </svg>
          </button>

          {/* Card 2: Drafts */}
          <button
            type="button"
            onClick={() => onNavigate('projects')}
            className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-violet-400/20 bg-gradient-to-b from-[#141432] to-[#0B1024] p-5 text-left transition-all duration-150 hover:border-violet-400/45 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
          >
            <div>
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-violet-500/15 text-violet-400">
                <FileText className="h-5 w-5" />
              </div>
              <div className="mt-3 text-sm font-medium text-slate-300">Drafts</div>
              <div className="mt-1 font-display text-4xl font-extrabold tracking-tight text-white tabular-nums">
                {String(draftCount).padStart(2, '0')}
              </div>
              <div className="mt-1.5 text-xs text-slate-400 tabular-nums">
                <span className="font-semibold text-emerald-400">+0</span> vs last week
              </div>
            </div>
            <svg
              viewBox="0 0 180 42"
              fill="none"
              className="mt-4 h-10 w-full overflow-visible"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="sparkViolet" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#A78BFA" stopOpacity="0.32" />
                  <stop offset="100%" stopColor="#A78BFA" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path
                d="M0 32 C 25 30, 42 20, 68 25 C 94 30, 114 14, 138 18 C 156 21, 168 10, 180 8 L 180 42 L 0 42 Z"
                fill="url(#sparkViolet)"
              />
              <path
                d="M0 32 C 25 30, 42 20, 68 25 C 94 30, 114 14, 138 18 C 156 21, 168 10, 180 8"
                stroke="#A78BFA"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            </svg>
          </button>

          {/* Card 3: AI Generations */}
          <button
            type="button"
            onClick={() => onNavigate('idea')}
            className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-emerald-400/20 bg-gradient-to-b from-[#0B222D] to-[#081522] p-5 text-left transition-all duration-150 hover:border-emerald-400/45 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            <div>
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
                <Sparkles className="h-5 w-5" />
              </div>
              <div className="mt-3 text-sm font-medium text-slate-300">AI Generations</div>
              <div className="mt-1 font-display text-4xl font-extrabold tracking-tight text-white tabular-nums">
                {String(aiGenerationCount).padStart(2, '0')}
              </div>
              <div className="mt-1.5 text-xs text-slate-400 tabular-nums">
                <span className="font-semibold text-emerald-400">+6</span> vs last week
              </div>
            </div>
            <svg
              viewBox="0 0 180 42"
              fill="none"
              className="mt-4 h-10 w-full overflow-visible"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="sparkEmerald" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#34D399" stopOpacity="0.34" />
                  <stop offset="100%" stopColor="#34D399" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path
                d="M0 36 C 24 30, 44 18, 70 22 C 94 25, 118 10, 144 16 C 160 19, 170 8, 180 5 L 180 42 L 0 42 Z"
                fill="url(#sparkEmerald)"
              />
              <path
                d="M0 36 C 24 30, 44 18, 70 22 C 94 25, 118 10, 144 16 C 160 19, 170 8, 180 5"
                stroke="#34D399"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>
      </section>

      {/* Creative Workflow Pipeline Strip */}
      <section className="rounded-2xl border border-sky-400/16 bg-[#0B152A] px-5 py-5 sm:px-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3 shrink-0">
            <div className="mt-0.5 flex h-8 w-8 items-center justify-center rounded-lg bg-amber-400/15 text-amber-300">
              <Zap className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-white">Creative Workflow</h2>
              <p className="text-xs text-slate-400">
                Dari ide hingga publikasi, dalam satu alur
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 overflow-x-auto pb-1 lg:pb-0 lg:flex-1 lg:max-w-3xl">
            {WORKFLOW_STEPS.map((step, index) => {
              const Icon = step.icon;
              const isDone = completedSteps.has(step.id);
              return (
                <div key={step.id} className="flex items-center gap-2 sm:gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => onNavigate(step.id)}
                    className="group flex flex-col items-center gap-2 rounded-xl px-2 py-1.5 transition-transform duration-150 hover:-translate-y-0.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                  >
                    <div
                      className={`flex h-12 w-12 items-center justify-center rounded-full border transition-all duration-150 ${
                        isDone
                          ? 'border-sky-400/70 bg-sky-500/18 text-sky-300 shadow-[0_0_20px_rgba(56,189,248,0.22)] group-hover:bg-sky-500/28'
                          : 'border-slate-700 bg-slate-900/70 text-slate-400 group-hover:border-sky-400/50 group-hover:text-sky-300'
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="text-xs font-medium text-slate-200 whitespace-nowrap group-hover:text-sky-300">
                      {step.label}
                    </span>
                  </button>
                  {index < WORKFLOW_STEPS.length - 1 && (
                    <ArrowRight
                      className="h-4 w-4 shrink-0 text-sky-400/60 -mt-5"
                      aria-hidden="true"
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* AI Combo Agency Production Modes */}
      <section className="rounded-2xl border border-sky-400/16 bg-[#0B1427] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-base font-bold text-white">
              Mode Produksi AI Combo (Duet Konten Kreator)
            </h2>
            <p className="text-xs text-slate-400">
              Pilih gaya produksi agensi — otomatis menyesuaikan ide, naskah, AI Voiceover, dan
              eksekusi visual.
            </p>
          </div>
          <span className="font-mono text-xs text-sky-400">
            Aktif: {AI_COMBO_MODES.find((c) => c.id === activeCombo)?.shortTitle}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {AI_COMBO_MODES.map((combo) => {
            const isSelected = activeCombo === combo.id;
            const ComboIcon =
              combo.id === 'viral-video'
                ? Clapperboard
                : combo.id === 'visual-carousel'
                  ? ImageIcon
                  : UserCheck;
            return (
              <button
                key={combo.id}
                type="button"
                onClick={() => onSelectComboMode(combo.id)}
                className={`group flex flex-col justify-between rounded-xl border p-4 text-left transition cursor-pointer ${
                  isSelected
                    ? 'border-sky-400/60 bg-sky-500/12 shadow-[0_0_24px_rgba(56,189,248,0.12)]'
                    : 'border-sky-400/14 bg-[#071022] hover:border-sky-400/35'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-500/15 text-sky-400">
                      <ComboIcon className="h-4 w-4" />
                    </div>
                    <span className="font-mono text-[11px] text-slate-400">
                      {combo.shortTitle}
                    </span>
                  </div>
                  <h3 className="font-display text-sm font-bold text-white group-hover:text-sky-300">
                    {combo.title}
                  </h3>
                  <p className="text-xs leading-relaxed text-slate-400">{combo.subtitle}</p>
                </div>

                <div className="mt-4 pt-3 border-t border-sky-400/10 flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-sky-300/90 font-medium truncate">{combo.bestFor}</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-sky-400 shrink-0">
                    <span>Mulai</span>
                    <ArrowRight className="h-3 w-3" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Bottom Grid: Recent Activity + Quick Tools */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Recent Activity */}
        <div className="lg:col-span-7 rounded-2xl border border-sky-400/14 bg-[#0B1427] p-5 sm:p-6">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-sky-400/10">
            <div className="flex items-center gap-2.5">
              <History className="h-5 w-5 text-sky-400" />
              <h2 className="font-display text-base font-bold text-white">Recent Activity</h2>
            </div>
            <button
              type="button"
              onClick={onOpenAllActivity}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-400 hover:text-sky-300 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>Lihat Semua</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-4 divide-y divide-sky-400/8">
            {activities.slice(0, 5).map((item, idx) => (
              <div
                key={item.id}
                className="flex items-center gap-4 py-3 first:pt-1 last:pb-1"
              >
                <div className="relative flex flex-col items-center">
                  <span className="h-2.5 w-2.5 rounded-full bg-sky-400/80 ring-4 ring-sky-500/12" />
                  {idx < Math.min(activities.length, 5) - 1 && (
                    <span
                      aria-hidden="true"
                      className="absolute top-3.5 h-8 w-px bg-sky-500/20"
                    />
                  )}
                </div>
                <span className="w-28 shrink-0 font-mono text-xs text-slate-400 tabular-nums">
                  {item.timestampLabel}
                </span>
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="shrink-0">{getActivityIcon(item.type)}</span>
                  <p className="text-sm text-slate-200 truncate">{item.message}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Quick Tools 3x2 Grid */}
        <div className="lg:col-span-5 rounded-2xl border border-sky-400/14 bg-[#0B1427] p-5 sm:p-6">
          <div className="flex items-center gap-2.5 pb-4 border-b border-sky-400/10">
            <Wrench className="h-5 w-5 text-slate-300" />
            <h2 className="font-display text-base font-bold text-white">Quick Tools</h2>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-3">
            <button
              type="button"
              onClick={onCreateNewProject}
              className="group flex flex-col items-center justify-center gap-2 rounded-xl border border-sky-400/12 bg-[#101C36] px-3 py-4 text-center transition-all duration-150 hover:border-sky-400/40 hover:bg-[#142344] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
            >
              <Plus className="h-5 w-5 text-sky-400 transition-transform group-hover:scale-110" />
              <span className="text-xs font-medium text-slate-200 whitespace-nowrap">
                New Project
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenAssets}
              className="group flex flex-col items-center justify-center gap-2 rounded-xl border border-sky-400/12 bg-[#101C36] px-3 py-4 text-center transition-all duration-150 hover:border-sky-400/40 hover:bg-[#142344] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
            >
              <ImageIcon className="h-5 w-5 text-sky-400 transition-transform group-hover:scale-110" />
              <span className="text-xs font-medium text-slate-200 whitespace-nowrap">
                My Assets
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenTemplates}
              className="group flex flex-col items-center justify-center gap-2 rounded-xl border border-sky-400/12 bg-[#101C36] px-3 py-4 text-center transition-all duration-150 hover:border-sky-400/40 hover:bg-[#142344] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
            >
              <Layers className="h-5 w-5 text-sky-400 transition-transform group-hover:scale-110" />
              <span className="text-xs font-medium text-slate-200 whitespace-nowrap">
                Templates
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="group flex flex-col items-center justify-center gap-2 rounded-xl border border-sky-400/12 bg-[#101C36] px-3 py-4 text-center transition-all duration-150 hover:border-sky-400/40 hover:bg-[#142344] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
            >
              <Settings className="h-5 w-5 text-sky-400 transition-transform group-hover:scale-110" />
              <span className="text-xs font-medium text-slate-200 whitespace-nowrap">
                Settings
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenHelp}
              className="group flex flex-col items-center justify-center gap-2 rounded-xl border border-sky-400/12 bg-[#101C36] px-3 py-4 text-center transition-all duration-150 hover:border-sky-400/40 hover:bg-[#142344] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
            >
              <HelpCircle className="h-5 w-5 text-sky-400 transition-transform group-hover:scale-110" />
              <span className="text-xs font-medium text-slate-200 whitespace-nowrap">Help</span>
            </button>

            <button
              type="button"
              onClick={onOpenAbout}
              className="group flex flex-col items-center justify-center gap-2 rounded-xl border border-sky-400/12 bg-[#101C36] px-3 py-4 text-center transition-all duration-150 hover:border-sky-400/40 hover:bg-[#142344] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
            >
              <Info className="h-5 w-5 text-sky-400 transition-transform group-hover:scale-110" />
              <span className="text-xs font-medium text-slate-200 whitespace-nowrap">About</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
