import {
  Clapperboard,
  Crown,
  FileText,
  FolderKanban,
  Home,
  Image as ImageIcon,
  LayoutGrid,
  Lightbulb,
  Mic,
  Rocket,
  Settings,
  ShieldCheck,
  X,
  Zap,
} from 'lucide-react';
import type { StudioSection } from '../types/studio';

interface StudioSidebarProps {
  activeSection: StudioSection;
  onSelectSection: (section: StudioSection) => void;
  projectCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  isOwner?: boolean;
  accountEmail?: string;
}

const PRIMARY_NAV: Array<{
  id: StudioSection;
  label: string;
  icon: typeof Home;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: Home },
  { id: 'autopilot', label: 'Auto-Pilot Otomatis', icon: Zap },
  { id: 'projects', label: 'My Projects', icon: FolderKanban },
  { id: 'idea', label: 'Idea Generator', icon: Lightbulb },
  { id: 'script', label: 'Script Writer', icon: FileText },
  { id: 'voice-studio', label: 'Voice Studio', icon: Mic },
  { id: 'storyboard', label: 'HUD Storyboard', icon: LayoutGrid },
  { id: 'image-prompt', label: 'Image Studio', icon: ImageIcon },
  { id: 'video-prompt', label: 'Video Studio', icon: Clapperboard },
  { id: 'publish', label: 'Publishing Studio', icon: Rocket },
];

export function StudioSidebar({
  activeSection,
  onSelectSection,
  projectCount,
  mobileOpen,
  onCloseMobile,
  isOwner = false,
  accountEmail = '',
}: StudioSidebarProps) {
  const handleSelect = (id: StudioSection) => {
    onSelectSection(id);
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="relative flex h-full flex-col bg-[#070E1E] border-r border-sky-400/12 select-none overflow-hidden">
      {/* Subtle decorative cyan wave accent at the very bottom left matching reference */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-16 -left-16 h-44 w-64 rounded-full bg-sky-500/15 blur-3xl"
      />

      {/* Brand Lockup */}
      <div className="flex items-center justify-between px-5 pt-6 pb-5">
        <button
          type="button"
          onClick={() => handleSelect('dashboard')}
          className="flex items-center gap-3 text-left group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded-lg"
        >
          <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400/20 to-cyan-500/10 border border-sky-400/30 shadow-[0_0_20px_rgba(14,165,233,0.2)]">
            <svg
              viewBox="0 0 36 36"
              fill="none"
              className="h-7 w-7"
              aria-hidden="true"
            >
              <path
                d="M8 6.5L29 18L8 29.5V6.5Z"
                stroke="#38BDF8"
                strokeWidth="2.8"
                strokeLinejoin="round"
              />
              <path
                d="M13 12.2L23.2 18L13 23.8V12.2Z"
                fill="#0EA5E9"
              />
            </svg>
          </div>
          <div className="min-w-0">
            <div className="font-display text-[15px] font-extrabold leading-tight tracking-tight text-white">
              REMIX
            </div>
            <div className="font-display text-[13px] font-bold leading-tight tracking-tight text-slate-200">
              AI STUDIO
            </div>
            <div className="font-mono text-[11px] font-medium text-sky-400">v1.0</div>
          </div>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Tutup menu"
          className="lg:hidden rounded-lg p-2 text-slate-400 hover:bg-slate-800/70 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Main Navigation */}
      <nav className="flex-1 space-y-1 px-3 py-2 overflow-y-auto" aria-label="Studio navigation">
        {PRIMARY_NAV.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              className={`group relative flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                isActive
                  ? 'bg-gradient-to-r from-sky-500/90 via-sky-600/80 to-blue-700/70 text-white shadow-[0_6px_24px_rgba(14,165,233,0.28)]'
                  : 'text-slate-300/85 hover:bg-sky-500/8 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon
                  className={`h-[18px] w-[18px] shrink-0 transition-colors ${
                    isActive ? 'text-white' : 'text-slate-400 group-hover:text-sky-300'
                  }`}
                />
                <span className="truncate whitespace-nowrap">{item.label}</span>
              </span>
              {item.id === 'projects' && (
                <span
                  className={`font-mono text-xs tabular-nums ${
                    isActive ? 'text-sky-100' : 'text-slate-500'
                  }`}
                >
                  {String(projectCount).padStart(2, '0')}
                </span>
              )}
            </button>
          );
        })}

        <div className="my-4 border-t border-sky-400/10" />

        {isOwner && (
          <button
            type="button"
            onClick={() => handleSelect('access-control')}
            className={`group flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
              activeSection === 'access-control'
                ? 'bg-gradient-to-r from-amber-500/90 to-orange-600/80 text-white shadow-[0_6px_24px_rgba(245,158,11,0.28)]'
                : 'text-amber-200/90 hover:bg-amber-500/10 hover:text-amber-100'
            }`}
          >
            <ShieldCheck
              className={`h-[18px] w-[18px] shrink-0 ${
                activeSection === 'access-control'
                  ? 'text-white'
                  : 'text-amber-400 group-hover:text-amber-300'
              }`}
            />
            <span className="whitespace-nowrap">Akses & Kode Serial</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => handleSelect('settings')}
          className={`group flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
            activeSection === 'settings'
              ? 'bg-gradient-to-r from-sky-500/90 via-sky-600/80 to-blue-700/70 text-white shadow-[0_6px_24px_rgba(14,165,233,0.28)]'
              : 'text-slate-300/85 hover:bg-sky-500/8 hover:text-white'
          }`}
        >
          <Settings
            className={`h-[18px] w-[18px] shrink-0 ${
              activeSection === 'settings'
                ? 'text-white'
                : 'text-slate-400 group-hover:text-sky-300'
            }`}
          />
          <span className="whitespace-nowrap">Settings</span>
        </button>
      </nav>

      {/* Active License Footer Card */}
      <div className="relative z-10 p-4">
        <div className="rounded-xl border border-amber-400/25 bg-[#0C1529]/90 px-3.5 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-400/15 text-amber-300">
              <Crown className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-amber-300 truncate">
                {isOwner ? 'Owner Master Access' : 'Licensed Member'}
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                {accountEmail || 'Google Auth Protected'}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block lg:w-[252px] lg:shrink-0 lg:h-screen lg:sticky lg:top-0">
        {sidebarContent}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/75 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full w-[264px] max-w-[82vw]">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
