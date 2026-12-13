import React from 'react';
import { ArrowUpRight, AlertCircle, MonitorPlay } from 'lucide-react';
import type { ProjectItem } from '../types/portfolio.ts';

interface Props {
  project: ProjectItem;
  onExploreDemo: (project: ProjectItem) => void;
}

export const ProjectCard: React.FC<Props> = ({ project, onExploreDemo }) => {
  const isUnavailable = project.demoEngine === 'unavailable' || !project.demoUrl;
  const { primary, secondary, surface, accent } = project.theme;

  return (
    <article className="group bg-[#0E1118] border border-white/10 hover:border-[#6D5EF9]/60 rounded-2xl overflow-hidden flex flex-col transition-colors duration-200">
      {/* Thumbnail or Architectural UI Preview Plate */}
      <div className="relative h-48 overflow-hidden bg-[#131722] border-b border-white/10">
        {project.thumbnailUrl ? (
          <img
            src={project.thumbnailUrl}
            alt={`${project.name} project preview`}
            referrerPolicy="no-referrer"
            loading="lazy"
            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
          />
        ) : (
          <div
            style={{ backgroundColor: surface }}
            className="w-full h-full p-4 flex flex-col justify-between select-none"
          >
            {/* Simulated mini-browser chrome matching actual project theme */}
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-black/10">
              <div className="flex items-center gap-1.5">
                <span style={{ backgroundColor: primary }} className="w-2.5 h-2.5 rounded-sm" />
                <span
                  style={{ color: project.theme.isDark ? '#F4F6FB' : primary }}
                  className="text-[11px] font-bold truncate max-w-[170px]"
                >
                  {project.name}
                </span>
              </div>
              <span
                style={{ backgroundColor: accent, color: project.theme.isDark ? '#07080D' : '#FFFFFF' }}
                className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded"
              >
                {project.framework}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 my-auto py-2">
              <div
                style={{ backgroundColor: primary }}
                className="col-span-2 rounded-lg p-3 text-white flex flex-col justify-between min-h-[76px]"
              >
                <div className="text-[10px] opacity-75 truncate">{project.category}</div>
                <div className="text-xs font-bold leading-snug line-clamp-2">
                  {project.tagline || project.name}
                </div>
              </div>
              <div
                style={{ backgroundColor: secondary }}
                className="rounded-lg p-2.5 text-white flex flex-col justify-between min-h-[76px]"
              >
                <div className="text-[10px] opacity-75">Pages</div>
                <div className="text-lg font-mono font-bold tabular-nums">
                  {project.availablePages.length || '—'}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between text-[10px] opacity-70 font-mono">
              <span style={{ color: project.theme.isDark ? '#A1A8B8' : '#475569' }}>
                {project.portals ? `${project.portals.length} Role Portals` : 'Multi-Page Web App'}
              </span>
              <span style={{ color: project.theme.isDark ? '#A1A8B8' : '#475569' }}>
                /{project.repoName}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Card Body — Zero-Pill Metadata Discipline */}
      <div className="p-5 sm:p-6 flex-1 flex flex-col">
        <div className="text-xs text-[#A1A8B8] mb-1.5 flex flex-wrap items-center gap-1.5">
          <span>{project.category}</span>
          <span aria-hidden="true">·</span>
          <span className={isUnavailable ? 'text-amber-400' : 'text-emerald-400'}>
            {project.status}
          </span>
        </div>

        <h3 className="text-lg font-display font-bold text-white leading-snug">
          {project.name}
        </h3>

        <p className="text-xs sm:text-sm text-[#A1A8B8] mt-2 leading-relaxed line-clamp-3 flex-1">
          {project.shortDescription}
        </p>

        {/* Clean unboxed technology stack */}
        <div className="mt-4 pt-3.5 border-t border-white/10 text-[11px] font-mono text-[#8E96AA] truncate">
          {project.techStack.join(' · ')}
        </div>

        <div className="mt-4 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onExploreDemo(project)}
            className={`flex-1 py-2.5 px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
              isUnavailable
                ? 'bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30'
                : 'bg-[#6D5EF9] hover:bg-[#5B4CE6] text-white'
            }`}
          >
            {isUnavailable ? (
              <>
                <AlertCircle className="w-3.5 h-3.5" /> View Audit Note
              </>
            ) : (
              <>
                <MonitorPlay className="w-3.5 h-3.5" /> Explore Live Demo
              </>
            )}
          </button>

          {project.githubUrl && (
            <a
              href={project.githubUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Open ${project.name} GitHub repository`}
              className="p-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 hover:text-white transition-colors shrink-0"
            >
              <ArrowUpRight className="w-4 h-4" />
            </a>
          )}
        </div>
      </div>
    </article>
  );
};
