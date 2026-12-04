import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { Bell, ChevronDown, LogOut, Menu } from 'lucide-react';
import { AccessControlView } from './components/AccessControlView';
import { AuthGateView } from './components/AuthGateView';
import { AutoPilotView } from './components/AutoPilotView';
import { DashboardView } from './components/DashboardView';
import { IdeaGeneratorView } from './components/IdeaGeneratorView';
import { ImagePromptView } from './components/ImagePromptView';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { ProjectsView } from './components/ProjectsView';
import { PublishingStudioView } from './components/PublishingStudioView';
import { ScriptWriterView } from './components/ScriptWriterView';
import { SettingsView } from './components/SettingsView';
import { StoryboardView } from './components/StoryboardView';
import {
  AboutModal,
  ActivityModal,
  AssetsModal,
  CreateProjectModal,
  HelpModal,
  TemplatesModal,
} from './components/StudioModals';
import { StudioSidebar } from './components/StudioSidebar';
import { VideoPromptView } from './components/VideoPromptView';
import { VoiceStudioView } from './components/VoiceStudioView';
import {
  DEFAULT_SETTINGS,
  INITIAL_ACTIVITIES,
  INITIAL_PROJECTS,
} from './data/initialStudioData';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './firebase';
import {
  isOwnerEmail,
  redeemOneTimeSerialCode,
  resolveOrBootstrapAccount,
  type UserAccountRecord,
} from './services/accessService';
import type {
  ActivityLogItem,
  ActivityType,
  AiComboMode,
  AudienceRating,
  CharacterLockConfig,
  IdeaConcept,
  ImagePromptItem,
  PlatformTarget,
  Project,
  ProjectStatus,
  PublishKit,
  ScriptData,
  StoryboardScene,
  StudioSection,
  StudioSettings,
  StudioTemplate,
  SubtitleLanguageCode,
  VideoFxSettings,
  VideoPromptItem,
  VoiceoverData,
} from './types/studio';

const STORAGE_KEYS = {
  projects: 'remix_studio_v1_projects',
  activities: 'remix_studio_v1_activities',
  aiCount: 'remix_studio_v1_ai_count',
  settings: 'remix_studio_v1_settings',
} as const;

function loadStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function dedupeProjects(list: Project[]): Project[] {
  const seen = new Set<string>();
  const unique: Project[] = [];
  for (const item of list) {
    if (!item?.id || seen.has(item.id)) continue;
    seen.add(item.id);
    unique.push(item);
  }
  return unique.length > 0 ? unique : INITIAL_PROJECTS;
}

function createUniqueProjectId(): string {
  return `proj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function formatNowLabel(): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `Hari ini, ${hh}:${mm}`;
}

type ActiveModal =
  | null
  | 'create'
  | 'templates'
  | 'assets'
  | 'activity'
  | 'help'
  | 'about';

export default function App() {
  const [projects, setProjects] = useState<Project[]>(() =>
    dedupeProjects(loadStored(STORAGE_KEYS.projects, INITIAL_PROJECTS))
  );
  const [activities, setActivities] = useState<ActivityLogItem[]>(() =>
    loadStored(STORAGE_KEYS.activities, INITIAL_ACTIVITIES)
  );
  const [aiGenerationCount, setAiGenerationCount] = useState<number>(() =>
    loadStored(STORAGE_KEYS.aiCount, 24)
  );
  const [settings, setSettings] = useState<StudioSettings>(() => ({
    ...DEFAULT_SETTINGS,
    ...loadStored<Partial<StudioSettings>>(STORAGE_KEYS.settings, DEFAULT_SETTINGS),
  }));

  const [activeSection, setActiveSection] = useState<StudioSection>('dashboard');
  const [activeProjectId, setActiveProjectId] = useState<string>(
    () => projects[0]?.id ?? INITIAL_PROJECTS[0].id
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [notifOpen, setNotifOpen] = useState(false);

  // Firebase Auth & 1x Serial License Access Gate state
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [account, setAccount] = useState<UserAccountRecord | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [authError, setAuthError] = useState('');

  useEffect(() => {
    let unsubAccountDoc: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      if (unsubAccountDoc) {
        unsubAccountDoc();
        unsubAccountDoc = null;
      }

      setFirebaseUser(user);
      setAuthError('');

      if (!user) {
        setAccount(null);
        setLoadingAuth(false);
        return;
      }

      setLoadingAuth(true);
      try {
        const resolved = await resolveOrBootstrapAccount(user);
        setAccount(resolved);

        // Listen for real-time license changes (e.g. instant revoke/restore by Owner)
        const userDocPath = `users/${user.uid}`;
        unsubAccountDoc = onSnapshot(
          doc(db, 'users', user.uid),
          (snap) => {
            if (snap.exists()) {
              setAccount(snap.data() as UserAccountRecord);
            } else {
              setAccount(null);
            }
          },
          (error) => {
            try {
              handleFirestoreError(error, OperationType.GET, userDocPath);
            } catch (e) {
              setAuthError(e instanceof Error ? e.message : String(e));
            }
          }
        );
      } catch (err) {
        setAuthError(
          err instanceof Error
            ? err.message
            : 'Gagal memeriksa izin akses akun Google di database.'
        );
      } finally {
        setLoadingAuth(false);
      }
    });

    return () => {
      if (unsubAccountDoc) unsubAccountDoc();
      unsubAuth();
    };
  }, []);

  const handleGoogleSignIn = async () => {
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/popup-closed-by-user') {
        setAuthError('Login dibatalkan karena jendela Google ditutup.');
      } else if (code === 'auth/popup-blocked') {
        setAuthError('Popup login diblokir browser. Izinkan popup untuk situs ini lalu coba lagi.');
      } else {
        setAuthError(
          err instanceof Error ? err.message : 'Gagal masuk dengan akun Google.'
        );
      }
    }
  };

  const handleRedeemSerial = async (code: string) => {
    if (!firebaseUser) {
      throw new Error('Silakan login dengan akun Google terlebih dahulu.');
    }
    const activated = await redeemOneTimeSerialCode(firebaseUser, code);
    setAccount(activated);
    pushActivity('project', `Akun ${activated.email} diaktifkan dengan kode serial 1x pakai`);
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setAccount(null);
    setActiveSection('dashboard');
  };

  useEffect(() => {
    try {
      // Strip oversized inline audio or character reference payloads before saving to localStorage
      const serializable = projects.map((p) => {
        let next = p;
        if (next.voiceover && next.voiceover.audioDataUrl.length > 350_000) {
          next = { ...next, voiceover: undefined };
        }
        if (
          next.characterLock?.referenceImageUrl &&
          next.characterLock.referenceImageUrl.length > 350_000
        ) {
          next = {
            ...next,
            characterLock: { ...next.characterLock, referenceImageUrl: undefined },
          };
        }
        return next;
      });
      localStorage.setItem(STORAGE_KEYS.projects, JSON.stringify(serializable));
    } catch {
      // ignore storage quota errors
    }
  }, [projects]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.activities, JSON.stringify(activities));
    } catch {
      // ignore storage quota errors
    }
  }, [activities]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.aiCount, JSON.stringify(aiGenerationCount));
    } catch {
      // ignore storage quota errors
    }
  }, [aiGenerationCount]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
    } catch {
      // ignore storage quota errors
    }
  }, [settings]);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) ?? projects[0] ?? INITIAL_PROJECTS[0],
    [projects, activeProjectId]
  );

  const unreadCount = useMemo(
    () => activities.filter((a) => !a.read).length,
    [activities]
  );

  const pushActivity = (type: ActivityType, message: string, projectId?: string) => {
    const next: ActivityLogItem = {
      id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type,
      message,
      timestampLabel: formatNowLabel(),
      createdAtIso: new Date().toISOString(),
      projectId,
      read: false,
    };
    setActivities((prev) => [next, ...prev].slice(0, 40));
  };

  const recordAiGeneration = (type: ActivityType, message: string) => {
    setAiGenerationCount((c) => c + 1);
    pushActivity(type, message, activeProject.id);
  };

  const updateActiveProject = (updater: (project: Project) => Project) => {
    const nowLabel = formatNowLabel();
    setProjects((prev) =>
      prev.map((p) =>
        p.id === activeProject.id ? { ...updater(p), id: p.id, updatedAt: nowLabel } : p
      )
    );
  };

  const upsertProject = (project: Project, isNew = false) => {
    const nowLabel = formatNowLabel();
    setProjects((prev) => {
      const exists = prev.some((p) => p.id === project.id);
      if (exists) {
        return prev.map((p) =>
          p.id === project.id ? { ...project, updatedAt: nowLabel } : p
        );
      }
      return [{ ...project, updatedAt: nowLabel }, ...prev];
    });
    if (isNew) {
      setActiveProjectId(project.id);
    }
  };

  const handleCreateProject = (input: {
    title: string;
    description: string;
    platform: PlatformTarget;
    durationSec: number;
    visualStyle: string;
    aspectRatio: '9:16' | '16:9' | '1:1';
    thumbnailUrl?: string;
    audienceRating?: AudienceRating;
    contentTheme?: string;
    subtitleLanguage?: SubtitleLanguageCode;
    characterLock?: CharacterLockConfig;
  }) => {
    const nowLabel = formatNowLabel();
    const newProject: Project = {
      id: createUniqueProjectId(),
      title: input.title,
      description: input.description,
      status: 'In Progress',
      platform: input.platform,
      durationSec: input.durationSec,
      visualStyle: input.visualStyle,
      aspectRatio: input.aspectRatio,
      audienceRating: input.audienceRating ?? 'teen',
      contentTheme: input.contentTheme,
      subtitleLanguage: input.subtitleLanguage ?? settings.outputLanguage,
      characterLock: input.characterLock,
      thumbnailUrl: input.thumbnailUrl,
      accentGradient: 'from-sky-600/30 via-blue-950/60 to-slate-950',
      updatedAt: nowLabel,
      createdAt: new Date().toISOString().slice(0, 10),
      script: {
        hook: '',
        body: '',
        climax: '',
        cta: '',
        fullScript: '',
        pacingNote: '',
        tone: 'Dramatis & Epik',
      },
      storyboard: [],
      imagePrompts: [],
      videoPrompts: [],
      publishKit: {
        titleOptions: [],
        selectedTitle: input.title,
        description: '',
        hashtags: [],
        pinnedComment: '',
        thumbnailHeadline: '',
        bestUploadTip: '',
        checklist: {
          scriptApproved: false,
          storyboardLocked: false,
          imagePromptsReady: false,
          videoPromptsReady: false,
          voiceoverRecorded: false,
          captionsVerified: false,
        },
      },
    };
    setProjects((prev) => [newProject, ...prev]);
    setActiveProjectId(newProject.id);
    setActiveModal(null);
    pushActivity('project', `Proyek baru "${newProject.title}" dibuat`, newProject.id);
    setActiveSection('script');
  };

  const handleUseTemplate = (tpl: StudioTemplate) => {
    handleCreateProject({
      title: tpl.name,
      description: tpl.description,
      platform: tpl.platform,
      durationSec: tpl.durationSec,
      visualStyle: tpl.visualStyle,
      aspectRatio: tpl.platform === 'YouTube 16:9' ? '16:9' : '9:16',
      thumbnailUrl: tpl.thumbnailUrl,
    });
  };

  const handleContinueProject = (project: Project) => {
    setActiveProjectId(project.id);
    if (!project.script.fullScript.trim()) {
      setActiveSection('script');
    } else if (project.storyboard.length === 0) {
      setActiveSection('storyboard');
    } else if (project.imagePrompts.length === 0) {
      setActiveSection('image-prompt');
    } else if (project.videoPrompts.length === 0) {
      setActiveSection('video-prompt');
    } else {
      setActiveSection('publish');
    }
  };

  const handleDuplicateProject = (project: Project) => {
    const copy: Project = {
      ...project,
      id: createUniqueProjectId(),
      title: `${project.title} (Copy)`,
      status: 'Draft',
      updatedAt: formatNowLabel(),
    };
    setProjects((prev) => [copy, ...prev]);
    pushActivity('project', `Proyek "${project.title}" diduplikasi`, copy.id);
  };

  const handleDeleteProject = (projectId: string) => {
    setProjects((prev) => {
      const next = prev.filter((p) => p.id !== projectId);
      if (projectId === activeProjectId && next[0]) {
        setActiveProjectId(next[0].id);
      }
      return next;
    });
  };

  const handleUpdateProjectStatus = (projectId: string, status: ProjectStatus) => {
    setProjects((prev) =>
      prev.map((p) =>
        p.id === projectId ? { ...p, status, updatedAt: formatNowLabel() } : p
      )
    );
  };

  const handleCreateProjectFromIdea = (
    idea: IdeaConcept,
    meta: {
      platform: PlatformTarget;
      durationSec: number;
      visualStyle: string;
      aspectRatio?: '9:16' | '16:9' | '1:1';
      comboMode?: AiComboMode;
      tone?: string;
      videoFx?: VideoFxSettings;
      audienceRating?: AudienceRating;
      contentTheme?: string;
      subtitleLanguage?: SubtitleLanguageCode;
      characterLock?: CharacterLockConfig;
    }
  ) => {
    const nowLabel = formatNowLabel();
    const newProject: Project = {
      id: createUniqueProjectId(),
      title: idea.title,
      description: idea.synopsis,
      status: 'In Progress',
      platform: meta.platform,
      durationSec: meta.durationSec,
      visualStyle: meta.visualStyle,
      aspectRatio: meta.aspectRatio ?? (meta.platform === 'YouTube 16:9' ? '16:9' : '9:16'),
      comboMode: meta.comboMode ?? 'viral-video',
      videoFx: meta.videoFx,
      audienceRating: meta.audienceRating ?? 'teen',
      contentTheme: meta.contentTheme,
      subtitleLanguage: meta.subtitleLanguage ?? settings.outputLanguage,
      characterLock: meta.characterLock,
      accentGradient: 'from-sky-600/30 via-indigo-950/60 to-slate-950',
      updatedAt: nowLabel,
      createdAt: new Date().toISOString().slice(0, 10),
      script: {
        hook: idea.hook,
        body: idea.synopsis,
        climax: '',
        cta: '',
        fullScript: `${idea.hook}\n\n${idea.synopsis}`,
        pacingNote: idea.visualMood,
        tone: meta.tone || 'Dramatis & Epik',
      },
      storyboard: [],
      imagePrompts: [],
      videoPrompts: [],
      publishKit: {
        titleOptions: [idea.title],
        selectedTitle: idea.title,
        description: idea.synopsis,
        hashtags: [],
        pinnedComment: '',
        thumbnailHeadline: '',
        bestUploadTip: '',
        checklist: {
          scriptApproved: false,
          storyboardLocked: false,
          imagePromptsReady: false,
          videoPromptsReady: false,
          voiceoverRecorded: false,
          captionsVerified: false,
        },
      },
    };
    setProjects((prev) => [newProject, ...prev]);
    setActiveProjectId(newProject.id);
    pushActivity('project', `Ide "${idea.title}" dijadikan proyek baru`, newProject.id);
    setActiveSection('script');
  };

  const handleApplyIdeaToActive = (
    idea: IdeaConcept,
    meta?: {
      comboMode?: AiComboMode;
      visualStyle?: string;
      durationSec?: number;
      aspectRatio?: '9:16' | '16:9' | '1:1';
      tone?: string;
      videoFx?: VideoFxSettings;
      audienceRating?: AudienceRating;
      contentTheme?: string;
      subtitleLanguage?: SubtitleLanguageCode;
      characterLock?: CharacterLockConfig;
    }
  ) => {
    updateActiveProject((p) => ({
      ...p,
      title: idea.title,
      description: idea.synopsis,
      comboMode: meta?.comboMode ?? p.comboMode ?? 'viral-video',
      visualStyle: meta?.visualStyle ?? p.visualStyle,
      durationSec: meta?.durationSec ?? p.durationSec,
      aspectRatio: meta?.aspectRatio ?? p.aspectRatio,
      videoFx: meta?.videoFx ?? p.videoFx,
      audienceRating: meta?.audienceRating ?? p.audienceRating,
      contentTheme: meta?.contentTheme ?? p.contentTheme,
      subtitleLanguage: meta?.subtitleLanguage ?? p.subtitleLanguage,
      characterLock: meta?.characterLock ?? p.characterLock,
      script: {
        ...p.script,
        hook: idea.hook,
        pacingNote: idea.visualMood,
        tone: meta?.tone ?? p.script.tone,
      },
    }));
    pushActivity('project', `Ide "${idea.title}" diterapkan ke proyek aktif`, activeProject.id);
    setActiveSection('script');
  };

  const handleUpdateSubtitleConfig = (
    subtitleLanguage: SubtitleLanguageCode,
    translatedSubtitles?: Record<string, Record<number, string>>
  ) => {
    updateActiveProject((p) => ({
      ...p,
      subtitleLanguage,
      translatedSubtitles: translatedSubtitles ?? p.translatedSubtitles,
    }));
  };

  const handleSelectComboMode = (mode: AiComboMode, openIdea = false) => {
    updateActiveProject((p) => ({ ...p, comboMode: mode }));
    if (openIdea) {
      setActiveSection('idea');
    }
  };

  const handleToggleNotifications = () => {
    setNotifOpen((open) => {
      const next = !open;
      if (next) {
        setActivities((prev) => prev.map((a) => ({ ...a, read: true })));
      }
      return next;
    });
  };

  const isStudioWorkflowView =
    activeSection === 'script' ||
    activeSection === 'voice-studio' ||
    activeSection === 'storyboard' ||
    activeSection === 'image-prompt' ||
    activeSection === 'video-prompt' ||
    activeSection === 'publish';

  const isOwner = Boolean(
    firebaseUser && account?.role === 'owner' && isOwnerEmail(firebaseUser.email)
  );
  const isAuthorized = Boolean(firebaseUser && account && account.status === 'active');

  if (loadingAuth || !isAuthorized) {
    return (
      <>
        <AuthGateView
          firebaseUser={firebaseUser}
          account={account}
          loadingAuth={loadingAuth}
          authError={authError}
          onGoogleSignIn={handleGoogleSignIn}
          onRedeemSerial={handleRedeemSerial}
          onSignOut={handleSignOut}
        />
        <OfflineIndicator />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[#060B18] text-slate-100 flex">
      {/* Sidebar */}
      <StudioSidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        projectCount={projects.length}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        isOwner={isOwner}
        accountEmail={firebaseUser?.email || ''}
      />

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-sky-400/12 bg-[#070E1E]/90 px-4 sm:px-7 backdrop-blur-md">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka menu navigasi"
              className="lg:hidden rounded-lg p-2 text-slate-300 hover:bg-sky-500/10 hover:text-white cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-2 text-sm italic font-medium tracking-wide whitespace-nowrap">
              <span className="text-slate-300">Dream</span>
              <span className="text-sky-400/60" aria-hidden="true">
                ·
              </span>
              <span className="text-slate-300">Create</span>
              <span className="text-sky-400/60" aria-hidden="true">
                ·
              </span>
              <span className="text-sky-400 font-semibold">Remix</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {/* Active Project Selector on Workflow Screens */}
            {isStudioWorkflowView && (
              <div className="relative hidden md:block">
                <select
                  aria-label="Pilih proyek aktif"
                  value={activeProject.id}
                  onChange={(e) => setActiveProjectId(e.target.value)}
                  className="appearance-none rounded-xl border border-sky-400/20 bg-[#0B152A] pl-3.5 pr-8 py-1.5 text-xs font-semibold text-sky-100 focus:border-sky-400 focus:outline-none max-w-[240px] truncate cursor-pointer"
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-sky-400" />
              </div>
            )}

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={handleToggleNotifications}
                aria-label="Notifikasi aktivitas studio"
                className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-sky-400/16 bg-[#0B152A] text-slate-200 hover:border-sky-400/40 hover:text-white transition cursor-pointer"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 font-mono text-[10px] font-bold text-white tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setNotifOpen(false)}
                    aria-hidden="true"
                  />
                  <div className="absolute right-0 mt-2 z-50 w-80 overflow-hidden rounded-2xl border border-sky-400/20 bg-[#0B152A] shadow-2xl">
                    <div className="flex items-center justify-between border-b border-sky-400/12 px-4 py-3">
                      <span className="font-display text-xs font-bold text-white">
                        Aktivitas Terbaru
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          setActiveModal('activity');
                        }}
                        className="text-[11px] font-semibold text-sky-400 hover:text-sky-300 cursor-pointer"
                      >
                        Lihat Semua
                      </button>
                    </div>
                    <div className="divide-y divide-sky-400/10 max-h-72 overflow-y-auto">
                      {activities.slice(0, 5).map((item) => (
                        <div key={item.id} className="px-4 py-3">
                          <p className="text-xs text-slate-200">{item.message}</p>
                          <div className="mt-1 font-mono text-[11px] text-slate-400 tabular-nums">
                            {item.timestampLabel}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* PWA Install Button */}
            <div className="hidden sm:block">
              <PWAInstallButton compact />
            </div>

            {/* Creator / Google Account Avatar */}
            <button
              type="button"
              onClick={() => setActiveSection(isOwner ? 'access-control' : 'settings')}
              title={`${firebaseUser?.displayName || settings.creatorName} (${firebaseUser?.email || ''})`}
              className="flex h-9 w-9 overflow-hidden items-center justify-center rounded-full bg-gradient-to-br from-sky-400 to-blue-600 font-display text-sm font-bold text-white shadow-[0_0_16px_rgba(14,165,233,0.3)] hover:brightness-110 transition cursor-pointer"
            >
              {firebaseUser?.photoURL ? (
                <img
                  src={firebaseUser.photoURL}
                  alt={firebaseUser.displayName || 'Akun Google'}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                settings.creatorInitial
              )}
            </button>

            {/* Sign Out */}
            <button
              type="button"
              onClick={handleSignOut}
              title="Keluar dari akun Google"
              aria-label="Keluar dari akun Google"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-sky-400/16 bg-[#0B152A] text-slate-300 hover:border-rose-400/40 hover:text-rose-300 transition cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 px-4 py-6 sm:px-7 sm:py-7 max-w-[1440px] w-full mx-auto">
          {activeSection === 'dashboard' && (
            <DashboardView
              featuredProject={activeProject}
              projects={projects}
              aiGenerationCount={aiGenerationCount}
              activities={activities}
              onCreateNewProject={() => setActiveModal('create')}
              onContinueProject={handleContinueProject}
              onNavigate={setActiveSection}
              onSelectComboMode={(mode) => handleSelectComboMode(mode, true)}
              onOpenAssets={() => setActiveModal('assets')}
              onOpenTemplates={() => setActiveModal('templates')}
              onOpenHelp={() => setActiveModal('help')}
              onOpenAbout={() => setActiveModal('about')}
              onOpenAllActivity={() => setActiveModal('activity')}
            />
          )}

          {activeSection === 'autopilot' && (
            <AutoPilotView
              activeProject={activeProject}
              settings={settings}
              onUpsertProject={(proj, isNew) => {
                upsertProject(proj, isNew);
                if (isNew) {
                  pushActivity(
                    'project',
                    `Auto-Pilot memulai produksi "${proj.title}"`,
                    proj.id
                  );
                }
              }}
              onUpdateVideoFx={(videoFx: VideoFxSettings) => {
                updateActiveProject((p) => ({ ...p, videoFx }));
              }}
              onUpdateSubtitleConfig={handleUpdateSubtitleConfig}
              onRecordAiGeneration={(msg) => recordAiGeneration('video', msg)}
              onNavigate={setActiveSection}
            />
          )}

          {activeSection === 'projects' && (
            <ProjectsView
              projects={projects}
              activeProjectId={activeProject.id}
              onSelectProject={handleContinueProject}
              onCreateNewProject={() => setActiveModal('create')}
              onDuplicateProject={handleDuplicateProject}
              onDeleteProject={handleDeleteProject}
              onUpdateStatus={handleUpdateProjectStatus}
            />
          )}

          {activeSection === 'idea' && (
            <IdeaGeneratorView
              activeProject={activeProject}
              outputLanguage={settings.outputLanguage}
              onChangeComboMode={(mode) => handleSelectComboMode(mode, false)}
              onCreateProjectFromIdea={handleCreateProjectFromIdea}
              onApplyIdeaToActive={handleApplyIdeaToActive}
              onRecordAiGeneration={(msg) => recordAiGeneration('project', msg)}
            />
          )}

          {activeSection === 'script' && (
            <ScriptWriterView
              project={activeProject}
              outputLanguage={settings.outputLanguage}
              onChangeComboMode={(mode) => handleSelectComboMode(mode, false)}
              onSaveScript={(script: ScriptData) => {
                updateActiveProject((p) => ({ ...p, script }));
                pushActivity('script', `Naskah disimpan untuk "${activeProject.title}"`, activeProject.id);
              }}
              onSaveVoiceover={(voiceover: VoiceoverData) => {
                updateActiveProject((p) => ({
                  ...p,
                  voiceover,
                  publishKit: {
                    ...p.publishKit,
                    checklist: {
                      ...p.publishKit.checklist,
                      voiceoverRecorded: true,
                    },
                  },
                }));
              }}
              onRecordAiGeneration={(msg) => recordAiGeneration('script', msg)}
              onNextStep={() => setActiveSection('voice-studio')}
            />
          )}

          {activeSection === 'voice-studio' && (
            <VoiceStudioView
              project={activeProject}
              onSaveVoiceover={(voiceover: VoiceoverData) => {
                updateActiveProject((p) => ({
                  ...p,
                  voiceover,
                  publishKit: {
                    ...p.publishKit,
                    checklist: {
                      ...p.publishKit.checklist,
                      voiceoverRecorded: true,
                    },
                  },
                }));
              }}
              onRecordAiGeneration={(msg) => recordAiGeneration('script', msg)}
              onNextStep={() => setActiveSection('storyboard')}
            />
          )}

          {activeSection === 'storyboard' && (
            <StoryboardView
              project={activeProject}
              outputLanguage={settings.outputLanguage}
              onUpdateStoryboard={(storyboard: StoryboardScene[]) => {
                updateActiveProject((p) => ({ ...p, storyboard }));
              }}
              onRecordAiGeneration={(msg) => recordAiGeneration('storyboard', msg)}
              onNextStep={() => setActiveSection('image-prompt')}
            />
          )}

          {activeSection === 'image-prompt' && (
            <ImagePromptView
              project={activeProject}
              settings={settings}
              onUpdateImagePrompts={(imagePrompts: ImagePromptItem[]) => {
                updateActiveProject((p) => ({ ...p, imagePrompts }));
              }}
              onUpdateVisualStyle={(visualStyle: string) => {
                updateActiveProject((p) => ({ ...p, visualStyle }));
              }}
              onUpdateCharacterLock={(characterLock: CharacterLockConfig) => {
                updateActiveProject((p) => ({ ...p, characterLock }));
              }}
              onSetProjectThumbnail={(thumbnailUrl: string) => {
                updateActiveProject((p) => ({ ...p, thumbnailUrl }));
                pushActivity(
                  'image',
                  `Cover proyek "${activeProject.title}" diperbarui dari render Cloudflare AI`,
                  activeProject.id
                );
              }}
              onRecordAiGeneration={(msg) => recordAiGeneration('image', msg)}
              onNextStep={() => setActiveSection('video-prompt')}
            />
          )}

          {activeSection === 'video-prompt' && (
            <VideoPromptView
              project={activeProject}
              settings={settings}
              onUpdateVideoPrompts={(videoPrompts: VideoPromptItem[]) => {
                updateActiveProject((p) => ({ ...p, videoPrompts }));
              }}
              onUpdateVisualStyle={(visualStyle: string) => {
                updateActiveProject((p) => ({ ...p, visualStyle }));
              }}
              onUpdateCharacterLock={(characterLock: CharacterLockConfig) => {
                updateActiveProject((p) => ({ ...p, characterLock }));
              }}
              onUpdateVideoFx={(videoFx: VideoFxSettings) => {
                updateActiveProject((p) => ({ ...p, videoFx }));
              }}
              onUpdateSubtitleConfig={handleUpdateSubtitleConfig}
              onRecordAiGeneration={(msg) => recordAiGeneration('video', msg)}
              onNextStep={() => setActiveSection('publish')}
            />
          )}

          {activeSection === 'publish' && (
            <PublishingStudioView
              project={activeProject}
              outputLanguage={settings.outputLanguage}
              onUpdatePublishKit={(publishKit: PublishKit) => {
                updateActiveProject((p) => ({ ...p, publishKit }));
              }}
              onUpdateVideoFx={(videoFx: VideoFxSettings) => {
                updateActiveProject((p) => ({ ...p, videoFx }));
              }}
              onUpdateSubtitleConfig={handleUpdateSubtitleConfig}
              onMarkPublished={() => {
                updateActiveProject((p) => ({ ...p, status: 'Published' }));
                pushActivity(
                  'publish',
                  `Proyek "${activeProject.title}" ditandai Published`,
                  activeProject.id
                );
              }}
              onRecordAiGeneration={(msg) => recordAiGeneration('publish', msg)}
            />
          )}

          {activeSection === 'access-control' && isOwner && firebaseUser && (
            <AccessControlView ownerUid={firebaseUser.uid} />
          )}

          {activeSection === 'settings' && (
            <SettingsView
              settings={settings}
              projects={projects}
              onSaveSettings={(next) => {
                setSettings(next);
                pushActivity('project', 'Pengaturan studio diperbarui');
              }}
              onImportBackup={(imported) => {
                const clean = dedupeProjects(imported);
                setProjects(clean);
                setActiveProjectId(clean[0].id);
                pushActivity('project', `${clean.length} proyek dipulihkan dari backup JSON`);
              }}
              onResetDemoData={() => {
                setProjects(INITIAL_PROJECTS);
                setActivities(INITIAL_ACTIVITIES);
                setAiGenerationCount(24);
                setSettings(DEFAULT_SETTINGS);
                setActiveProjectId(INITIAL_PROJECTS[0].id);
              }}
            />
          )}
        </main>
      </div>

      <OfflineIndicator />

      {/* Modals */}
      {activeModal === 'create' && (
        <CreateProjectModal
          defaultPlatform={settings.defaultPlatform}
          defaultDurationSec={settings.defaultDurationSec}
          defaultVisualStyle={settings.defaultVisualStyle}
          onClose={() => setActiveModal(null)}
          onCreate={handleCreateProject}
        />
      )}
      {activeModal === 'templates' && (
        <TemplatesModal
          onClose={() => setActiveModal(null)}
          onUseTemplate={handleUseTemplate}
        />
      )}
      {activeModal === 'assets' && <AssetsModal onClose={() => setActiveModal(null)} />}
      {activeModal === 'activity' && (
        <ActivityModal activities={activities} onClose={() => setActiveModal(null)} />
      )}
      {activeModal === 'help' && <HelpModal onClose={() => setActiveModal(null)} />}
      {activeModal === 'about' && <AboutModal onClose={() => setActiveModal(null)} />}
    </div>
  );
}
