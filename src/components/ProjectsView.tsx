import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Clock,
  Copy,
  FolderOpen,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import type { Project, ProjectStatus } from '../types/studio';
import { ProjectThumbnail } from './ProjectThumbnail';

interface ProjectsViewProps {
  projects: Project[];
  activeProjectId: string;
  onSelectProject: (project: Project) => void;
  onCreateNewProject: () => void;
  onDuplicateProject: (project: Project) => void;
  onDeleteProject: (projectId: string) => void;
  onUpdateStatus: (projectId: string, status: ProjectStatus) => void;
}

const STATUS_FILTERS: Array<'All' | ProjectStatus> = [
  'All',
  'In Progress',
  'Draft',
  'Published',
];

export function ProjectsView({
  projects,
  activeProjectId,
  onSelectProject,
  onCreateNewProject,
  onDuplicateProject,
  onDeleteProject,
  onUpdateStatus,
}: ProjectsViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | ProjectStatus>('All');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      const matchesStatus = statusFilter === 'All' || p.status === statusFilter;
      const matchesQuery =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.platform.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [projects, search, statusFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">My Projects</h1>
          <p className="mt-1 text-sm text-slate-400">
            Kelola seluruh proyek video animasi AI Anda dan lanjutkan produksi kapan saja.
          </p>
        </div>

        <button
          type="button"
          onClick={onCreateNewProject}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-400 to-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-[0_6px_22px_rgba(14,165,233,0.32)] transition hover:brightness-110 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>New Project</span>
        </button>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="inline-flex items-center gap-1 rounded-xl border border-sky-400/14 bg-[#0B1427] p-1 overflow-x-auto">
          {STATUS_FILTERS.map((status) => {
            const active = statusFilter === status;
            return (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-sky-500/20 text-sky-200 border border-sky-400/30'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                {status}
              </button>
            );
          })}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari judul proyek atau platform..."
            className="w-full rounded-xl border border-sky-400/15 bg-[#0B1427] py-2 pl-10 pr-4 text-sm text-slate-100 placeholder:text-slate-500 focus:border-sky-400/50 focus:outline-none"
          />
        </div>
      </div>

      {/* Projects Grid */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-sky-400/14 bg-[#0B1427] px-6 py-16 text-center">
          <FolderOpen className="h-10 w-10 text-slate-500" />
          <h3 className="mt-3 font-display text-base font-semibold text-white">
            Belum ada proyek yang cocok
          </h3>
          <p className="mt-1 text-sm text-slate-400">
            Ubah kata kunci pencarian atau buat proyek video AI baru sekarang.
          </p>
          <button
            type="button"
            onClick={onCreateNewProject}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-sky-500 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-400 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Buat Proyek Pertama</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((project) => {
            const isSelected = project.id === activeProjectId;
            return (
              <div
                key={project.id}
                className={`group flex flex-col overflow-hidden rounded-2xl border bg-[#0C162B] transition-all duration-150 ${
                  isSelected
                    ? 'border-sky-400/55 shadow-[0_0_24px_rgba(14,165,233,0.16)]'
                    : 'border-sky-400/14 hover:border-sky-400/35'
                }`}
              >
                <div className="relative h-44 overflow-hidden bg-slate-900">
                  <ProjectThumbnail
                    src={project.thumbnailUrl}
                    alt={project.title}
                    title={project.title}
                    accentGradient={project.accentGradient}
                    className="transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#060B18]/80 via-transparent to-transparent"
                  />
                  <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-xs text-slate-200">
                    <span className="font-mono tabular-nums flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5 text-sky-400" />
                      {project.durationSec}s · {project.aspectRatio}
                    </span>
                    <span className="font-medium text-sky-300">{project.platform}</span>
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                      <select
                        aria-label={`Ubah status ${project.title}`}
                        value={project.status}
                        onChange={(e) =>
                          onUpdateStatus(project.id, e.target.value as ProjectStatus)
                        }
                        className="rounded-lg border border-sky-400/15 bg-[#071022] px-2 py-1 text-xs font-medium text-slate-200 focus:border-sky-400 focus:outline-none cursor-pointer"
                      >
                        <option value="Draft">Draft</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Published">Published</option>
                      </select>
                      <span className="font-mono tabular-nums">{project.updatedAt}</span>
                    </div>

                    <h3 className="mt-3 font-display text-base font-bold text-white line-clamp-1">
                      {project.title}
                    </h3>
                    <p className="mt-1.5 text-sm text-slate-400 line-clamp-2">
                      {project.description}
                    </p>
                  </div>

                  <div className="mt-5 pt-4 border-t border-sky-400/10 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onDuplicateProject(project)}
                        title="Duplikasi proyek"
                        className="rounded-lg p-2 text-slate-400 hover:bg-sky-500/10 hover:text-sky-300 transition-colors cursor-pointer"
                      >
                        <Copy className="h-4 w-4" />
                      </button>
                      {projects.length > 1 && (
                        <button
                          type="button"
                          onClick={() => onDeleteProject(project.id)}
                          title="Hapus proyek"
                          className="rounded-lg p-2 text-slate-400 hover:bg-rose-500/10 hover:text-rose-400 transition-colors cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectProject(project)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500/15 border border-sky-400/30 px-3.5 py-2 text-xs font-semibold text-sky-200 hover:bg-sky-500/25 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <span>{isSelected ? 'Lanjutkan Studio' : 'Buka Proyek'}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
