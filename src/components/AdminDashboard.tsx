import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  FileText,
  FolderGit2,
  Inbox,
  IndianRupee,
  Lock,
  LogOut,
  Plus,
  Save,
  ShieldCheck,
  Star,
  Trash2,
} from 'lucide-react';
import type {
  CalculatorOption,
  EnquiryItem,
  EnquiryStatus,
  ProjectCategory,
  ProjectItem,
  ServiceGroup,
  ServiceItem,
  SiteContent,
} from '../types/portfolio.ts';

interface Props {
  onBackToPortfolio: () => void;
  onPortfolioMutated: () => void;
}

type AdminTab = 'projects' | 'pricing' | 'content' | 'enquiries';

const CATEGORIES: ProjectCategory[] = [
  'School Websites',
  'School Management Systems',
  'Hospital Websites',
  'Healthcare Management Systems',
  'Business Websites',
  'E-commerce',
  'SaaS Applications',
  'Custom Web Applications',
  'Cybersecurity Projects',
  'Personal Projects',
];

export const AdminDashboard: React.FC<Props> = ({ onBackToPortfolio, onPortfolioMutated }) => {
  // Bearer token held strictly in React state memory alongside server HttpOnly session cookie
  const [token, setToken] = useState<string | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authStatus, setAuthStatus] = useState<{
    loading: boolean;
    needsSetup: boolean;
    setupLocked: boolean;
    usingEnvPasscode: boolean;
    storageMode?: 'postgres' | 'kv' | 'ephemeral-tmp' | 'local-file';
    isPersistentStorage?: boolean;
  }>({ loading: true, needsSetup: false, setupLocked: false, usingEnvPasscode: false });

  const [passcodeInput, setPasscodeInput] = useState('');
  const [confirmPasscodeInput, setConfirmPasscodeInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<AdminTab>('projects');
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [calculatorOptions, setCalculatorOptions] = useState<CalculatorOption[]>([]);
  const [siteContent, setSiteContent] = useState<SiteContent | null>(null);
  const [enquiries, setEnquiries] = useState<EnquiryItem[]>([]);
  const [saveToast, setSaveToast] = useState<{ text: string; isError?: boolean } | null>(null);

  // Project modal/editor state
  const [editingProject, setEditingProject] = useState<Partial<ProjectItem> | null>(null);
  const [techInput, setTechInput] = useState('');

  // New service form state
  const [newSvcName, setNewSvcName] = useState('');
  const [newSvcGroup, setNewSvcGroup] = useState<ServiceGroup>('Website Development');
  const [newSvcPrice, setNewSvcPrice] = useState('10000');

  const getAuthHeaders = (authToken: string | null, withJson = false): Record<string, string> => {
    const headers: Record<string, string> = { 'X-Requested-With': 'XMLHttpRequest' };
    if (withJson) headers['Content-Type'] = 'application/json';
    if (authToken) headers.Authorization = `Bearer ${authToken}`;
    return headers;
  };

  const loadDashboard = async (authToken: string | null) => {
    const res = await fetch('/api/admin/dashboard', {
      credentials: 'include',
      cache: 'no-store',
      headers: getAuthHeaders(authToken),
    });
    if (!res.ok) {
      setToken(null);
      setIsAuthenticated(false);
      return;
    }
    const data = (await res.json()) as {
      projects: ProjectItem[];
      services: ServiceItem[];
      calculatorOptions: CalculatorOption[];
      siteContent: SiteContent;
      enquiries: EnquiryItem[];
      storageMode?: 'postgres' | 'kv' | 'ephemeral-tmp' | 'local-file';
      isPersistentStorage?: boolean;
    };
    setIsAuthenticated(true);
    setProjects(data.projects);
    setServices(data.services);
    setCalculatorOptions(data.calculatorOptions);
    setSiteContent(data.siteContent);
    setEnquiries(data.enquiries);
    if (data.storageMode) {
      setAuthStatus((prev) => ({
        ...prev,
        storageMode: data.storageMode,
        isPersistentStorage: data.isPersistentStorage,
      }));
    }
  };

  useEffect(() => {
    fetch('/api/admin/status', { credentials: 'include', cache: 'no-store' })
      .then((r) => r.json())
      .then(
        async (data: {
          needsSetup?: boolean;
          setupLocked?: boolean;
          authenticated?: boolean;
          usingEnvPasscode?: boolean;
          storageMode?: 'postgres' | 'kv' | 'ephemeral-tmp' | 'local-file';
          isPersistentStorage?: boolean;
        }) => {
          setAuthStatus({
            loading: false,
            needsSetup: Boolean(data.needsSetup),
            setupLocked: Boolean(data.setupLocked),
            usingEnvPasscode: Boolean(data.usingEnvPasscode),
            storageMode: data.storageMode,
            isPersistentStorage: data.isPersistentStorage,
          });
          if (data.authenticated) {
            await loadDashboard(null);
          }
        }
      )
      .catch(() => {
        setAuthStatus({ loading: false, needsSetup: false, setupLocked: false, usingEnvPasscode: false });
      });
  }, []);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (authStatus.needsSetup) {
      if (passcodeInput.length < 8) {
        setAuthError('Passcode must be at least 8 characters.');
        return;
      }
      if (passcodeInput !== confirmPasscodeInput) {
        setAuthError('Passcodes do not match.');
        return;
      }
      const res = await fetch('/api/admin/setup', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        body: JSON.stringify({ passcode: passcodeInput }),
      });
      const data = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !data.token) {
        setAuthError(data.error || 'Setup failed.');
        return;
      }
      setPasscodeInput('');
      setConfirmPasscodeInput('');
      setToken(data.token);
      setAuthStatus((prev) => ({ ...prev, needsSetup: false }));
      await loadDashboard(data.token);
      return;
    }

    const res = await fetch('/api/admin/login', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
      body: JSON.stringify({ passcode: passcodeInput }),
    });
    const data = (await res.json()) as { token?: string; error?: string };
    if (!res.ok || !data.token) {
      setAuthError(data.error || 'Invalid passcode.');
      return;
    }
    setPasscodeInput('');
    setToken(data.token);
    await loadDashboard(data.token);
  };

  const handleLogout = async () => {
    await fetch('/api/admin/logout', {
      method: 'POST',
      credentials: 'include',
      headers: { 'X-Requested-With': 'XMLHttpRequest' },
    }).catch(() => {});
    setToken(null);
    setIsAuthenticated(false);
  };

  const showToast = (text: string, isError = false) => {
    setSaveToast({ text, isError });
    window.setTimeout(() => setSaveToast(null), 4000);
  };

  const handleSaveProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated || !editingProject) return;
    const payload: Partial<ProjectItem> = {
      ...editingProject,
      githubUrl: '',
      techStack: techInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
    };
    const isExisting = Boolean(editingProject.id && projects.some((p) => p.id === editingProject.id));
    const url = isExisting ? `/api/admin/projects/${editingProject.id}` : '/api/admin/projects';
    const method = isExisting ? 'PUT' : 'POST';

    const res = await fetch(url, {
      method,
      credentials: 'include',
      headers: getAuthHeaders(token, true),
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      await loadDashboard(token);
      onPortfolioMutated();
      setEditingProject(null);
      showToast('Project saved to database.');
    } else {
      const err = (await res.json().catch(() => ({}))) as { error?: string };
      showToast(err.error || 'Failed to save project.', true);
    }
  };

  const handleDeleteProject = async (id: string) => {
    if (!isAuthenticated) return;
    const res = await fetch(`/api/admin/projects/${id}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: getAuthHeaders(token),
    });
    if (res.ok) {
      await loadDashboard(token);
      onPortfolioMutated();
      showToast('Project deleted.');
    } else {
      showToast('Failed to delete project.', true);
    }
  };

  const handleToggleProjectFlag = async (proj: ProjectItem, field: 'featured' | 'visible') => {
    if (!isAuthenticated) return;
    const res = await fetch(`/api/admin/projects/${proj.id}`, {
      method: 'PUT',
      credentials: 'include',
      headers: getAuthHeaders(token, true),
      body: JSON.stringify({ [field]: !proj[field] }),
    });
    if (res.ok) {
      await loadDashboard(token);
      onPortfolioMutated();
    } else {
      showToast('Failed to update project status.', true);
    }
  };

  const handleSaveServicesAndCalc = async () => {
    if (!isAuthenticated) return;
    const svcRes = await fetch('/api/admin/services', {
      method: 'PUT',
      credentials: 'include',
      headers: getAuthHeaders(token, true),
      body: JSON.stringify({ services }),
    });
    const calcRes = await fetch('/api/admin/calculator', {
      method: 'PUT',
      credentials: 'include',
      headers: getAuthHeaders(token, true),
      body: JSON.stringify({ calculatorOptions }),
    });
    if (svcRes.ok && calcRes.ok) {
      onPortfolioMutated();
      showToast('INR Pricing & Calculator rules saved.');
    } else {
      showToast('Failed to save pricing changes.', true);
    }
  };

  const handleAddService = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSvcName.trim()) return;
    setServices((prev) => [
      ...prev,
      {
        id: `svc-${Date.now()}`,
        name: newSvcName.trim(),
        group: newSvcGroup,
        startingPriceInr: Math.max(0, Number(newSvcPrice) || 0),
        isStartingFrom: true,
        enabled: true,
      },
    ]);
    setNewSvcName('');
  };

  const handleSaveContent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated || !siteContent) return;
    const res = await fetch('/api/admin/content', {
      method: 'PUT',
      credentials: 'include',
      headers: getAuthHeaders(token, true),
      body: JSON.stringify({ siteContent }),
    });
    if (res.ok) {
      onPortfolioMutated();
      showToast('Site copy and technologies saved.');
    } else {
      showToast('Failed to save site content.', true);
    }
  };

  const handleUpdateEnquiryStatus = async (id: string, status: EnquiryStatus) => {
    if (!isAuthenticated) return;
    const res = await fetch(`/api/admin/enquiries/${id}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: getAuthHeaders(token, true),
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      await loadDashboard(token);
    } else {
      showToast('Failed to update enquiry status.', true);
    }
  };

  const handleDeleteEnquiry = async (id: string) => {
    if (!isAuthenticated) return;
    const res = await fetch(`/api/admin/enquiries/${id}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: getAuthHeaders(token),
    });
    if (res.ok) {
      await loadDashboard(token);
    } else {
      showToast('Failed to delete enquiry.', true);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#07080D] text-white flex flex-col items-center justify-center p-6">
        <div className="w-full max-w-md bg-[#0E1118] border border-white/10 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={onBackToPortfolio}
              className="text-xs text-[#A1A8B8] hover:text-white inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Portfolio
            </button>
            <Lock className="w-4 h-4 text-[#8C82FF]" />
          </div>

          {authStatus.loading ? (
            <p className="text-sm text-[#A1A8B8]">Checking admin authentication status...</p>
          ) : authStatus.setupLocked ? (
            <div className="space-y-3">
              <h1 className="font-display font-bold text-xl">Admin Setup Locked</h1>
              <p className="text-xs text-[#A1A8B8] leading-relaxed">
                Public password creation is disabled on live deployments so no visitor can claim or reset admin access.
              </p>
              <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 leading-relaxed">
                Add <code className="font-mono font-semibold">ADMIN_PASSCODE</code> (and optionally{' '}
                <code className="font-mono font-semibold">DATABASE_URL</code> for permanent database storage) in your
                Vercel Project Settings &rarr; Environment Variables, then redeploy.
              </div>
            </div>
          ) : (
            <form onSubmit={handleAuthSubmit} className="space-y-4">
              <div>
                <h1 className="font-display font-bold text-xl">
                  {authStatus.needsSetup ? 'Claim Admin Passcode (Local Setup)' : 'Administrator Sign In'}
                </h1>
                <p className="text-xs text-[#A1A8B8] mt-1.5 leading-relaxed">
                  {authStatus.needsSetup
                    ? 'Create a one-time local administrator passcode (8+ chars). Once saved, setup locks permanently.'
                    : 'Enter your administrator passcode to manage projects, INR pricing, content, and enquiries.'}
                </p>
              </div>

              {authError && (
                <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs text-rose-200">
                  {authError}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#C5CBD8] mb-1.5">
                  {authStatus.needsSetup ? 'New Admin Passcode' : 'Admin Passcode'}
                </label>
                <input
                  type="password"
                  required
                  value={passcodeInput}
                  onChange={(e) => setPasscodeInput(e.target.value)}
                  placeholder="Enter passcode"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#131722] border border-white/10 text-sm text-white"
                />
              </div>

              {authStatus.needsSetup && (
                <div>
                  <label className="block text-xs font-semibold text-[#C5CBD8] mb-1.5">Confirm Passcode</label>
                  <input
                    type="password"
                    required
                    value={confirmPasscodeInput}
                    onChange={(e) => setConfirmPasscodeInput(e.target.value)}
                    placeholder="Repeat passcode"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#131722] border border-white/10 text-sm text-white"
                  />
                </div>
              )}

              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-[#6D5EF9] hover:bg-[#5B4CE6] text-white text-sm font-bold flex items-center justify-center gap-2"
              >
                <ShieldCheck className="w-4 h-4" />
                {authStatus.needsSetup ? 'Claim & Open Dashboard' : 'Unlock Admin Dashboard'}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#07080D] text-[#F4F6FB]">
      <header className="bg-[#0B0E16] border-b border-white/10 px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={onBackToPortfolio}
            className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Portfolio
          </button>
          <div>
            <h1 className="font-display font-bold text-base">RAM Portfolio Administration</h1>
            <div className="text-[11px] text-[#A1A8B8]">
              {authStatus.storageMode === 'postgres'
                ? 'Authenticated Session · Persistent PostgreSQL Database'
                : authStatus.storageMode === 'kv'
                  ? 'Authenticated Session · Persistent Cloud KV Database'
                  : authStatus.storageMode === 'ephemeral-tmp'
                    ? 'Authenticated Session · Temporary Serverless Storage (Connect DATABASE_URL for permanent saves)'
                    : 'Authenticated Session · Local Server Database'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {saveToast && (
            <span
              className={`text-xs font-semibold px-3 py-1.5 rounded-lg ${
                saveToast.isError ? 'text-rose-200 bg-rose-500/20' : 'text-emerald-300 bg-emerald-500/15'
              }`}
            >
              {saveToast.text}
            </span>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-semibold inline-flex items-center gap-1.5 text-slate-300"
          >
            <LogOut className="w-3.5 h-3.5" /> Lock Session
          </button>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-6 py-8 space-y-6">
        {authStatus.storageMode === 'ephemeral-tmp' && (
          <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 leading-relaxed">
            <strong>Database Not Connected:</strong> Connect a PostgreSQL database (Neon / Supabase / Vercel Postgres
            setting <code className="font-mono">DATABASE_URL</code>) or Upstash Redis (<code className="font-mono">KV_REST_API_URL</code>)
            in Vercel Storage so projects, pricing, and client enquiries persist permanently across serverless cold starts.
          </div>
        )}
        {/* Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-white/10 pb-4">
          {(
            [
              ['projects', `Projects (${projects.length})`, FolderGit2],
              ['pricing', 'INR Pricing & Calculator', IndianRupee],
              ['content', 'Site Content & Skills', FileText],
              ['enquiries', `Enquiries (${enquiries.length})`, Inbox],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 transition-colors ${
                activeTab === id
                  ? 'bg-[#6D5EF9] text-white'
                  : 'bg-[#0E1118] border border-white/10 text-[#A1A8B8] hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>

        {/* PROJECTS TAB */}
        {activeTab === 'projects' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-[#A1A8B8]">
                Manage visibility, featured placement, thumbnails, and live demo deployment URLs.
              </p>
              <button
                type="button"
                onClick={() => {
                  setEditingProject({
                    name: '',
                    slug: '',
                    repoName: '',
                    githubUrl: '',
                    demoUrl: '',
                    thumbnailUrl: '',
                    category: 'Custom Web Applications',
                    status: 'Live Demo Ready',
                    featured: false,
                    visible: true,
                    shortDescription: '',
                    fullDescription: '',
                    framework: 'React + Vite',
                    demoEngine: 'ops-saas',
                  });
                  setTechInput('React, TypeScript, Tailwind CSS');
                }}
                className="px-4 py-2 rounded-xl bg-[#6D5EF9] hover:bg-[#5B4CE6] text-xs font-bold text-white inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" /> Add New Project
              </button>
            </div>

            {editingProject && (
              <form
                onSubmit={handleSaveProject}
                className="bg-[#0E1118] border border-[#6D5EF9]/50 rounded-2xl p-6 space-y-4"
              >
                <div className="flex justify-between items-center">
                  <h2 className="font-bold text-base">
                    {editingProject.id ? `Edit: ${editingProject.name}` : 'Create New Project'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setEditingProject(null)}
                    className="text-xs text-[#A1A8B8] hover:text-white"
                  >
                    Cancel
                  </button>
                </div>

                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
                  <div>
                    <label className="block mb-1 text-[#A1A8B8]">Project Name *</label>
                    <input
                      type="text"
                      required
                      value={editingProject.name || ''}
                      onChange={(e) => setEditingProject({ ...editingProject, name: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg bg-[#131722] border border-white/10 text-white"
                    />
                  </div>
                  <div>
                    <label className="block mb-1 text-[#A1A8B8]">Category</label>
                    <select
                      value={editingProject.category || 'Custom Web Applications'}
                      onChange={(e) =>
                        setEditingProject({ ...editingProject, category: e.target.value as ProjectCategory })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[#131722] border border-white/10 text-white"
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block mb-1 text-[#A1A8B8]">Status</label>
                    <select
                      value={editingProject.status || 'Live Demo Ready'}
                      onChange={(e) =>
                        setEditingProject({
                          ...editingProject,
                          status: e.target.value as ProjectItem['status'],
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[#131722] border border-white/10 text-white"
                    >
                      <option value="Live Demo Ready">Live Demo Ready</option>
                      <option value="Interactive Demo Ready">Interactive Demo Ready</option>
                      <option value="In Development">In Development</option>
                    </select>
                  </div>
                  <div>
                    <label className="block mb-1 text-[#A1A8B8]">Project URL Slug</label>
                    <input
                      type="text"
                      value={editingProject.slug || ''}
                      onChange={(e) => setEditingProject({ ...editingProject, slug: e.target.value })}
                      placeholder="e.g. royal-school"
                      className="w-full px-3 py-2 rounded-lg bg-[#131722] border border-white/10 text-white"
                    />
                  </div>
                  <div>
                    <label className="block mb-1 text-[#A1A8B8]">Demo Deployment URL (Optional)</label>
                    <input
                      type="text"
                      value={editingProject.demoUrl || ''}
                      onChange={(e) => setEditingProject({ ...editingProject, demoUrl: e.target.value })}
                      placeholder="/demos/slug/ or https://..."
                      className="w-full px-3 py-2 rounded-lg bg-[#131722] border border-white/10 text-white"
                    />
                  </div>
                  <div>
                    <label className="block mb-1 text-[#A1A8B8]">Thumbnail Image URL (Optional)</label>
                    <input
                      type="text"
                      value={editingProject.thumbnailUrl || ''}
                      onChange={(e) => setEditingProject({ ...editingProject, thumbnailUrl: e.target.value })}
                      placeholder="/src/assets/images/..."
                      className="w-full px-3 py-2 rounded-lg bg-[#131722] border border-white/10 text-white"
                    />
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <label className="block mb-1 text-[#A1A8B8]">Technology Stack (comma separated)</label>
                    <input
                      type="text"
                      value={techInput}
                      onChange={(e) => setTechInput(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-[#131722] border border-white/10 text-white"
                    />
                  </div>
                  <div>
                    <label className="block mb-1 text-[#A1A8B8]">Short Description *</label>
                    <input
                      type="text"
                      required
                      value={editingProject.shortDescription || ''}
                      onChange={(e) => setEditingProject({ ...editingProject, shortDescription: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg bg-[#131722] border border-white/10 text-white"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#6D5EF9] text-white text-xs font-bold inline-flex items-center gap-2"
                >
                  <Save className="w-3.5 h-3.5" /> Save Project
                </button>
              </form>
            )}

            <div className="bg-[#0E1118] border border-white/10 rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-white/10 text-[#A1A8B8]">
                      <th className="py-3 px-4">Project</th>
                      <th className="py-3 px-4">Category</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {projects.map((p) => (
                      <tr key={p.id} className="hover:bg-white/[0.02]">
                        <td className="py-3 px-4 font-semibold text-white">
                          {p.name}
                          <div className="text-[11px] font-mono text-[#A1A8B8] font-normal">{p.slug}</div>
                        </td>
                        <td className="py-3 px-4 text-[#C5CBD8]">{p.category}</td>
                        <td className="py-3 px-4 text-[#A1A8B8]">{p.status}</td>
                        <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleToggleProjectFlag(p, 'featured')}
                            title="Toggle Featured"
                            className={`p-1.5 rounded-lg border ${
                              p.featured
                                ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                                : 'bg-white/5 border-white/10 text-slate-400'
                            }`}
                          >
                            <Star className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleProjectFlag(p, 'visible')}
                            title="Toggle Public Visibility"
                            className="p-1.5 rounded-lg bg-white/5 border border-white/10 text-slate-300"
                          >
                            {p.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5 text-rose-400" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingProject(p);
                              setTechInput(p.techStack.join(', '));
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteProject(p.id)}
                            className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* PRICING & CALCULATOR TAB */}
        {activeTab === 'pricing' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-[#A1A8B8]">
                Modify INR starting prices, enable/disable services, or adjust interactive calculator weights.
              </p>
              <button
                type="button"
                onClick={handleSaveServicesAndCalc}
                className="px-4 py-2 rounded-xl bg-[#6D5EF9] hover:bg-[#5B4CE6] text-white text-xs font-bold inline-flex items-center gap-2"
              >
                <Save className="w-3.5 h-3.5" /> Save All Pricing Changes
              </button>
            </div>

            <form
              onSubmit={handleAddService}
              className="bg-[#0E1118] border border-white/10 rounded-2xl p-4 flex flex-wrap gap-3 items-end text-xs"
            >
              <div className="flex-1 min-w-[180px]">
                <label className="block mb-1 text-[#A1A8B8]">Add Service Name</label>
                <input
                  type="text"
                  value={newSvcName}
                  onChange={(e) => setNewSvcName(e.target.value)}
                  placeholder="e.g., AI Support Widget"
                  className="w-full px-3 py-2 rounded-lg bg-[#131722] border border-white/10 text-white"
                />
              </div>
              <div>
                <label className="block mb-1 text-[#A1A8B8]">Category Group</label>
                <select
                  value={newSvcGroup}
                  onChange={(e) => setNewSvcGroup(e.target.value as ServiceGroup)}
                  className="px-3 py-2 rounded-lg bg-[#131722] border border-white/10 text-white"
                >
                  <option>Website Development</option>
                  <option>Web Application Development</option>
                  <option>Additional Services</option>
                </select>
              </div>
              <div>
                <label className="block mb-1 text-[#A1A8B8]">Starting INR</label>
                <input
                  type="number"
                  value={newSvcPrice}
                  onChange={(e) => setNewSvcPrice(e.target.value)}
                  className="w-28 px-3 py-2 rounded-lg bg-[#131722] border border-white/10 text-white font-mono"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-white font-semibold"
              >
                + Add Service
              </button>
            </form>

            <div className="grid lg:grid-cols-2 gap-6">
              <div className="bg-[#0E1118] border border-white/10 rounded-2xl p-5 space-y-3">
                <h3 className="font-bold text-sm">Services Catalogue (INR)</h3>
                <div className="divide-y divide-white/5 max-h-[460px] overflow-y-auto pr-1">
                  {services.map((svc, idx) => (
                    <div key={svc.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <div className="font-medium text-white truncate">{svc.name}</div>
                        <div className="text-[10px] text-[#A1A8B8]">{svc.group}</div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <input
                          type="number"
                          value={svc.startingPriceInr}
                          onChange={(e) => {
                            const copy = [...services];
                            copy[idx] = { ...svc, startingPriceInr: Number(e.target.value) || 0 };
                            setServices(copy);
                          }}
                          className="w-24 px-2 py-1 rounded bg-[#131722] border border-white/10 font-mono text-right"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const copy = [...services];
                            copy[idx] = { ...svc, enabled: !svc.enabled };
                            setServices(copy);
                          }}
                          className={`px-2 py-1 rounded text-[11px] font-semibold ${
                            svc.enabled ? 'bg-emerald-500/20 text-emerald-300' : 'bg-white/5 text-slate-400'
                          }`}
                        >
                          {svc.enabled ? 'Active' : 'Disabled'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-[#0E1118] border border-white/10 rounded-2xl p-5 space-y-3">
                <h3 className="font-bold text-sm">Cost Calculator Pricing Rules (INR)</h3>
                <div className="divide-y divide-white/5 max-h-[460px] overflow-y-auto pr-1">
                  {calculatorOptions.map((opt, idx) => (
                    <div key={opt.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <div className="font-medium text-white truncate">{opt.label}</div>
                        <div className="text-[10px] text-[#A1A8B8]">{opt.category}</div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <input
                          type="number"
                          value={opt.monthlyInr ?? opt.priceInr}
                          onChange={(e) => {
                            const val = Number(e.target.value) || 0;
                            const copy = [...calculatorOptions];
                            copy[idx] = opt.monthlyInr !== undefined ? { ...opt, monthlyInr: val } : { ...opt, priceInr: val };
                            setCalculatorOptions(copy);
                          }}
                          className="w-24 px-2 py-1 rounded bg-[#131722] border border-white/10 font-mono text-right"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const copy = [...calculatorOptions];
                            copy[idx] = { ...opt, enabled: !opt.enabled };
                            setCalculatorOptions(copy);
                          }}
                          className={`px-2 py-1 rounded text-[11px] font-semibold ${
                            opt.enabled ? 'bg-emerald-500/20 text-emerald-300' : 'bg-white/5 text-slate-400'
                          }`}
                        >
                          {opt.enabled ? 'Active' : 'Disabled'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* CONTENT TAB */}
        {activeTab === 'content' && siteContent && (
          <form onSubmit={handleSaveContent} className="bg-[#0E1118] border border-white/10 rounded-2xl p-6 space-y-4 text-xs">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block mb-1 text-[#A1A8B8]">Hero Headline</label>
                <input
                  type="text"
                  value={siteContent.heroHeadline}
                  onChange={(e) => setSiteContent({ ...siteContent, heroHeadline: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#131722] border border-white/10 text-white"
                />
              </div>
              <div>
                <label className="block mb-1 text-[#A1A8B8]">Role Title</label>
                <input
                  type="text"
                  value={siteContent.roleTitle}
                  onChange={(e) => setSiteContent({ ...siteContent, roleTitle: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#131722] border border-white/10 text-white"
                />
              </div>
            </div>

            <div>
              <label className="block mb-1 text-[#A1A8B8]">Hero Supporting Text</label>
              <textarea
                rows={2}
                value={siteContent.heroSubtext}
                onChange={(e) => setSiteContent({ ...siteContent, heroSubtext: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#131722] border border-white/10 text-white"
              />
            </div>

            <div>
              <label className="block mb-1 text-[#A1A8B8]">About Bio</label>
              <textarea
                rows={3}
                value={siteContent.aboutBio}
                onChange={(e) => setSiteContent({ ...siteContent, aboutBio: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#131722] border border-white/10 text-white"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block mb-1 text-[#A1A8B8]">Public Contact Email</label>
                <input
                  type="email"
                  value={siteContent.contactEmailDisplay}
                  onChange={(e) => setSiteContent({ ...siteContent, contactEmailDisplay: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#131722] border border-white/10 text-white"
                />
              </div>
              <div>
                <label className="block mb-1 text-[#A1A8B8]">Location Display</label>
                <input
                  type="text"
                  value={siteContent.locationDisplay}
                  onChange={(e) => setSiteContent({ ...siteContent, locationDisplay: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#131722] border border-white/10 text-white"
                />
              </div>
            </div>

            <div>
              <label className="block mb-1 text-[#A1A8B8]">Pricing &amp; Quotation Disclaimer</label>
              <textarea
                rows={2}
                value={siteContent.pricingDisclaimer}
                onChange={(e) => setSiteContent({ ...siteContent, pricingDisclaimer: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#131722] border border-white/10 text-white"
              />
            </div>

            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-[#6D5EF9] hover:bg-[#5B4CE6] text-white font-bold inline-flex items-center gap-2"
            >
              <Save className="w-3.5 h-3.5" /> Save Site Content
            </button>
          </form>
        )}

        {/* ENQUIRIES TAB */}
        {activeTab === 'enquiries' && (
          <div className="space-y-4">
            {enquiries.length === 0 ? (
              <div className="bg-[#0E1118] border border-white/10 rounded-2xl p-10 text-center text-sm text-[#A1A8B8]">
                No client enquiries submitted yet.
              </div>
            ) : (
              enquiries.map((enq) => (
                <div
                  key={enq.id}
                  className="bg-[#0E1118] border border-white/10 rounded-2xl p-5 space-y-3 text-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="font-bold text-sm text-white">
                        {enq.name} · <span className="text-[#A1A8B8] font-normal">{enq.organization}</span>
                      </div>
                      <div className="text-[#A1A8B8] mt-0.5 font-mono">
                        {enq.email} {enq.phone ? `· ${enq.phone}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        value={enq.status}
                        onChange={(e) => handleUpdateEnquiryStatus(enq.id, e.target.value as EnquiryStatus)}
                        className="px-2.5 py-1.5 rounded-lg bg-[#131722] border border-white/10 text-white"
                      >
                        <option value="new">New</option>
                        <option value="reviewed">Reviewed</option>
                        <option value="quoted">Quoted</option>
                        <option value="archived">Archived</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => handleDeleteEnquiry(enq.id)}
                        className="p-1.5 rounded-lg bg-rose-500/10 text-rose-300"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="text-[#C5CBD8]">
                    <span className="font-semibold text-white">{enq.projectType}</span> · {enq.estimatedBudget}
                  </div>
                  {enq.selectedServices.length > 0 && (
                    <div className="text-[#8C82FF]">Selected: {enq.selectedServices.join(' · ')}</div>
                  )}
                  <p className="text-[#A1A8B8] leading-relaxed">{enq.description}</p>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};
