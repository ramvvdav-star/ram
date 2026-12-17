import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ExternalLink,
  Info,
  Laptop,
  Loader2,
  MessageCircle,
  MessageSquare,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Tablet,
  X,
} from 'lucide-react';
import type { ProjectItem, SiteContent } from '../types/portfolio.ts';
import { buildWhatsAppUrl, DEFAULT_WHATSAPP_MESSAGE } from '../utils/contact.ts';

interface Props {
  project: ProjectItem;
  siteContent?: SiteContent;
  onClose: () => void;
  onRequestQuote: (project: ProjectItem) => void;
}

type ViewportMode = 'desktop' | 'tablet' | 'mobile';

export const ProjectShowroomModal: React.FC<Props> = ({ project, siteContent, onClose, onRequestQuote }) => {
  const [viewport, setViewport] = useState<ViewportMode>('desktop');
  const [infoOpen, setInfoOpen] = useState(false);
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    setIframeLoaded(false);
  }, [project.slug, reloadNonce]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const viewportWidthClass =
    viewport === 'desktop'
      ? 'w-full'
      : viewport === 'tablet'
        ? 'w-full max-w-[768px]'
        : 'w-full max-w-[390px]';

  const demoSrc = project.demoUrl && project.demoEngine !== 'unavailable' ? project.demoUrl : null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#05060A] flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-label={`${project.name} live demo showroom`}
    >
      {/* Top Showroom Control Bar */}
      <div className="bg-[#0B0E16] border-b border-white/10 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-semibold text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Portfolio
          </button>

          <div className="min-w-0 hidden sm:block">
            <div className="text-sm font-bold text-white truncate">{project.name}</div>
            <div className="text-[11px] text-slate-400 truncate font-mono">
              {project.category} · {project.framework}
            </div>
          </div>
        </div>

        {/* Center Demo Mode Banner */}
        <div className="px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-400/30 text-amber-200 text-[11px] font-mono font-semibold tracking-wide flex items-center gap-1.5 whitespace-nowrap">
          <ShieldCheck className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          {demoSrc ? 'LIVE APPLICATION — ISOLATED DEMO MODE' : project.status.toUpperCase()}
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-2 shrink-0">
          {demoSrc && (
            <>
              <div className="hidden md:flex items-center bg-white/5 p-1 rounded-lg border border-white/10">
                {(
                  [
                    ['desktop', Laptop, 'Desktop view'],
                    ['tablet', Tablet, 'Tablet view'],
                    ['mobile', Smartphone, 'Mobile view'],
                  ] as const
                ).map(([mode, Icon, label]) => (
                  <button
                    key={mode}
                    type="button"
                    aria-label={label}
                    onClick={() => setViewport(mode)}
                    className={`p-1.5 rounded-md transition-colors ${
                      viewport === mode ? 'bg-[#6D5EF9] text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </button>
                ))}
              </div>

              <button
                type="button"
                aria-label="Reload live demo"
                onClick={() => setReloadNonce((n) => n + 1)}
                className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>

              <a
                href={demoSrc}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">Open Demo in New Tab</span>
              </a>
            </>
          )}

          <button
            type="button"
            onClick={() => setInfoOpen(!infoOpen)}
            className={`px-3 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
              infoOpen ? 'bg-[#6D5EF9] text-white' : 'bg-white/5 hover:bg-white/10 text-slate-200'
            }`}
          >
            <Info className="w-3.5 h-3.5" />
            Project Info
          </button>

          <button
            type="button"
            onClick={() => onRequestQuote(project)}
            className="px-3.5 py-2 rounded-lg bg-[#6D5EF9] hover:bg-[#5B4CE6] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            Contact Me
          </button>
        </div>
      </div>

      {/* Main Live Iframe Stage + Optional Info Drawer */}
      <div className="flex-1 min-h-0 flex overflow-hidden relative bg-[#07080D]">
        <div className="flex-1 overflow-hidden p-2 sm:p-3 flex justify-center">
          <div
            className={`${viewportWidthClass} h-full rounded-xl overflow-hidden border border-white/10 shadow-2xl transition-all duration-200 relative bg-white`}
          >
            {demoSrc ? (
              <>
                {!iframeLoaded && (
                  <div className="absolute inset-0 z-10 bg-[#090B10] text-slate-200 flex flex-col items-center justify-center gap-3">
                    <Loader2 className="w-6 h-6 animate-spin text-[#6D5EF9]" />
                    <div className="text-xs font-mono text-slate-400">
                      Loading live application ({project.name})...
                    </div>
                  </div>
                )}
                <iframe
                  key={`${project.slug}-${reloadNonce}`}
                  src={demoSrc}
                  title={`${project.name} Live Application Demo`}
                  onLoad={() => setIframeLoaded(true)}
                  className="w-full h-full border-0 bg-white"
                  sandbox="allow-same-origin allow-scripts allow-forms allow-popups allow-downloads allow-modals"
                />
              </>
            ) : (
              <div className="h-full bg-[#090B10] text-zinc-100 flex items-center justify-center p-8">
                <div className="max-w-lg w-full rounded-2xl bg-[#111520] border border-amber-500/30 p-6 sm:p-8 space-y-4">
                  <div className="flex items-center gap-3 text-amber-400">
                    <AlertTriangle className="w-6 h-6 shrink-0" />
                    <h2 className="font-display font-bold text-lg">{project.status}</h2>
                  </div>
                  <p className="text-sm text-zinc-300 leading-relaxed">
                    {project.unavailableReason ||
                      'Live demo deployment is currently unavailable for this project.'}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Project Information Drawer */}
        {infoOpen && (
          <aside className="w-full sm:w-96 bg-[#0E1118] border-l border-white/10 p-6 overflow-y-auto shrink-0 space-y-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs text-[#A1A8B8]">{project.category}</div>
                <h3 className="font-display font-bold text-lg text-white mt-0.5">{project.name}</h3>
              </div>
              <button
                type="button"
                aria-label="Close project details"
                onClick={() => setInfoOpen(false)}
                className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">{project.fullDescription}</p>

            <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 space-y-1">
              <div className="text-xs font-semibold text-emerald-300">Sandbox Isolation Active</div>
              <p className="text-[11px] text-emerald-100/80 leading-relaxed">
                This is the full interactive application frontend running inside an isolated Demo Mode runtime. External
                database writes, payment gateways, and outbound emails/SMS are blocked cleanly.
              </p>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-400">Technology Stack</div>
              <div className="text-xs text-slate-200 font-mono">
                {project.techStack.join(' · ')}
              </div>
            </div>

            {project.backendDependencies.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-400">Production Backend Dependencies</div>
                <ul className="text-xs text-slate-300 space-y-1 list-disc pl-4">
                  {project.backendDependencies.map((dep) => (
                    <li key={dep}>{dep}</li>
                  ))}
                </ul>
              </div>
            )}

            {project.availablePages.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-400">
                  Pages &amp; Portals Inventoried ({project.availablePages.length})
                </div>
                <div className="text-xs text-slate-300 leading-relaxed">
                  {project.availablePages.join(' · ')}
                </div>
              </div>
            )}

            {project.features.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-400">Key Capabilities</div>
                <ul className="text-xs text-slate-300 space-y-1.5 list-disc pl-4">
                  {project.features.map((f) => (
                    <li key={f}>{f}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="pt-3 border-t border-white/10 flex flex-col gap-2.5">
              {demoSrc && (
                <a
                  href={demoSrc}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2.5 px-4 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/30 text-xs font-semibold text-emerald-200 inline-flex items-center justify-center gap-2"
                >
                  Open Live Demo in New Tab <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
              <a
                href={buildWhatsAppUrl(
                  siteContent?.whatsappNumber,
                  siteContent?.whatsappCountryCode,
                  `${siteContent?.whatsappDefaultMessage || DEFAULT_WHATSAPP_MESSAGE} (Interested in ${project.name})`,
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-2.5 px-4 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-xs font-bold text-emerald-200 inline-flex items-center justify-center gap-2"
              >
                <MessageCircle className="w-3.5 h-3.5" /> WhatsApp Consultation
              </a>
              <button
                type="button"
                onClick={() => onRequestQuote(project)}
                className="w-full py-2.5 px-4 rounded-lg bg-[#6D5EF9] hover:bg-[#5B4CE6] text-xs font-bold text-white"
              >
                Request Similar Solution
              </button>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
};
