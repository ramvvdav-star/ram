import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ExternalLink,
  Eye,
  EyeOff,
  FolderGit2,
  Inbox,
  IndianRupee,
  Lock,
  LogOut,
  MessageCircle,
  Phone,
  Plus,
  RotateCcw,
  Save,
  ShieldCheck,
  Star,
  Trash2,
  Upload,
  UserCheck,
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
import {
  buildTelHref,
  buildWhatsAppUrl,
  DEFAULT_CONTACT_PHONE,
  DEFAULT_WHATSAPP_COUNTRY_CODE,
  DEFAULT_WHATSAPP_MESSAGE,
  DEFAULT_WHATSAPP_NUMBER,
  isValidPhoneNumber,
  normalizeCountryCode,
  normalizeWhatsAppDigits,
} from '../utils/contact.ts';

interface Props {
  onBackToPortfolio: () => void;
  onPortfolioMutated: () => void;
}

type AdminTab = 'projects' | 'pricing' | 'contact' | 'content' | 'enquiries';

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
  const [newSvcSuffix, setNewSvcSuffix] = useState('');
  const [newSvcIsStartingFrom, setNewSvcIsStartingFrom] = useState(true);

  // New calculator rule form state
  const [newCalcLabel, setNewCalcLabel] = useState('');
  const [newCalcCategory, setNewCalcCategory] = useState<CalculatorOption['category']>('addon');
  const [newCalcPrice, setNewCalcPrice] = useState('5000');
  const [newCalcBilling, setNewCalcBilling] = useState<'onetime' | 'monthly'>('onetime');
  const [uploadingPortrait, setUploadingPortrait] = useState(false);

  // Independent Contact & WhatsApp Settings draft state
  const [contactPhoneInput, setContactPhoneInput] = useState(DEFAULT_CONTACT_PHONE);
  const [whatsappNumberInput, setWhatsappNumberInput] = useState(DEFAULT_WHATSAPP_NUMBER);
  const [whatsappCountryCodeInput, setWhatsappCountryCodeInput] = useState(DEFAULT_WHATSAPP_COUNTRY_CODE);
  const [whatsappMessageInput, setWhatsappMessageInput] = useState(DEFAULT_WHATSAPP_MESSAGE);
  const [contactSettingsError, setContactSettingsError] = useState<string | null>(null);
  const [savingContactSettings, setSavingContactSettings] = useState(false);

  const DEFAULT_CEO_IMAGE = '/src/assets/images/ram_portrait_editorial_1797144839241.jpg';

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
    setContactPhoneInput(data.siteContent.contactPhoneNumber || DEFAULT_CONTACT_PHONE);
    setWhatsappNumberInput(data.siteContent.whatsappNumber || DEFAULT_WHATSAPP_NUMBER);
    setWhatsappCountryCodeInput(data.siteContent.whatsappCountryCode || DEFAULT_WHATSAPP_COUNTRY_CODE);
    setWhatsappMessageInput(data.siteContent.whatsappDefaultMessage || DEFAULT_WHATSAPP_MESSAGE);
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
      const err = ((await svcRes.json().catch(() => null)) || (await calcRes.json().catch(() => null))) as {
        error?: string;
      } | null;
      showToast(err?.error || 'Failed to save pricing changes.', true);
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
        priceSuffix: newSvcSuffix.trim() || undefined,
        isStartingFrom: newSvcIsStartingFrom,
        enabled: true,
      },
    ]);
    setNewSvcName('');
    setNewSvcSuffix('');
  };

  const handleAddCalculatorOption = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCalcLabel.trim()) return;
    const amt = Math.max(0, Math.round(Number(newCalcPrice) || 0));
    setCalculatorOptions((prev) => [
      ...prev,
      {
        id: `opt-${Date.now()}`,
        label: newCalcLabel.trim(),
        category: newCalcCategory,
        priceInr: newCalcBilling === 'onetime' ? amt : 0,
        monthlyInr: newCalcBilling === 'monthly' ? amt : undefined,
        enabled: true,
      },
    ]);
    setNewCalcLabel('');
  };

  const handleCeoPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !siteContent) return;
    if (!file.type.startsWith('image/')) {
      showToast('Please select a PNG, JPG, or WebP image file.', true);
      return;
    }
    setUploadingPortrait(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Could not read image file.'));
        reader.onload = () => {
          const img = new Image();
          img.onerror = () => reject(new Error('Invalid image file.'));
          img.onload = () => {
            const maxDim = 800;
            const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round(img.width * scale));
            canvas.height = Math.max(1, Math.round(img.height * scale));
            const ctx = canvas.getContext('2d');
            if (!ctx) {
              reject(new Error('Canvas compression unavailable.'));
              return;
            }
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            resolve(canvas.toDataURL('image/jpeg', 0.86));
          };
          img.src = String(reader.result || '');
        };
        reader.readAsDataURL(file);
      });
      setSiteContent((prev) => (prev ? { ...prev, ceoImageUrl: dataUrl } : prev));
      showToast('Portrait loaded. Click "Save CEO Picture & Site Content" to publish.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to process image.', true);
    } finally {
      setUploadingPortrait(false);
    }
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
      const data = (await res.json()) as { siteContent?: SiteContent };
      if (data.siteContent) setSiteContent(data.siteContent);
      onPortfolioMutated();
      showToast('CEO picture and site content saved.');
    } else {
      const err = (await res.json().catch(() => ({}))) as { error?: string };
      showToast(err.error || 'Failed to save site content.', true);
    }
  };

  const handleSaveContactSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) return;
    setContactSettingsError(null);

    if (!isValidPhoneNumber(contactPhoneInput)) {
      const msg = 'Primary Contact Number must contain 7 to 15 valid digits.';
      setContactSettingsError(msg);
      showToast(msg, true);
      return;
    }
    if (!isValidPhoneNumber(whatsappNumberInput)) {
      const msg = 'WhatsApp Number must contain 7 to 15 valid digits.';
      setContactSettingsError(msg);
      showToast(msg, true);
      return;
    }

    setSavingContactSettings(true);
    try {
      const res = await fetch('/api/admin/contact-settings', {
        method: 'PUT',
        credentials: 'include',
        headers: getAuthHeaders(token, true),
        body: JSON.stringify({
          contactPhoneNumber: contactPhoneInput,
          whatsappNumber: whatsappNumberInput,
          whatsappCountryCode: normalizeCountryCode(whatsappCountryCodeInput),
          whatsappDefaultMessage: whatsappMessageInput,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { siteContent?: SiteContent; error?: string };
      if (!res.ok || !data.siteContent) {
        const msg = data.error || 'Failed to save contact information settings.';
        setContactSettingsError(msg);
        showToast(msg, true);
        return;
      }
      setSiteContent(data.siteContent);
      setContactPhoneInput(data.siteContent.contactPhoneNumber || DEFAULT_CONTACT_PHONE);
      setWhatsappNumberInput(data.siteContent.whatsappNumber || DEFAULT_WHATSAPP_NUMBER);
      setWhatsappCountryCodeInput(data.siteContent.whatsappCountryCode || DEFAULT_WHATSAPP_COUNTRY_CODE);
      setWhatsappMessageInput(data.siteContent.whatsappDefaultMessage || DEFAULT_WHATSAPP_MESSAGE);
      onPortfolioMutated();
      showToast('Contact & WhatsApp settings saved and live across website.');
    } catch {
      const msg = 'Network error saving contact settings.';
      setContactSettingsError(msg);
      showToast(msg, true);
    } finally {
      setSavingContactSettings(false);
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
              ['contact', 'Contact & WhatsApp', Phone],
              ['content', 'CEO Picture & Content', UserCheck],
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
                Edit service prices, add or remove tiers, switch between &ldquo;Starting from&rdquo; and fixed pricing,
                or update interactive cost calculator rates. Click Save when finished.
              </p>
              <button
                type="button"
                onClick={handleSaveServicesAndCalc}
                className="px-4 py-2 rounded-xl bg-[#6D5EF9] hover:bg-[#5B4CE6] text-white text-xs font-bold inline-flex items-center gap-2"
              >
                <Save className="w-3.5 h-3.5" /> Save All Pricing Changes
              </button>
            </div>

            {/* Add Forms */}
            <div className="grid lg:grid-cols-2 gap-6">
              <form
                onSubmit={handleAddService}
                className="bg-[#0E1118] border border-white/10 rounded-2xl p-4 space-y-3 text-xs"
              >
                <div className="font-bold text-sm text-white">Add Service Tier</div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block mb-1 text-[#A1A8B8]">Service Name *</label>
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
                      className="w-full px-3 py-2 rounded-lg bg-[#131722] border border-white/10 text-white"
                    >
                      <option>Website Development</option>
                      <option>Web Application Development</option>
                      <option>Additional Services</option>
                    </select>
                  </div>
                </div>
                <div className="flex flex-wrap items-end gap-3">
                  <div>
                    <label className="block mb-1 text-[#A1A8B8]">Price (INR)</label>
                    <input
                      type="number"
                      min={0}
                      value={newSvcPrice}
                      onChange={(e) => setNewSvcPrice(e.target.value)}
                      className="w-28 px-3 py-2 rounded-lg bg-[#131722] border border-white/10 text-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block mb-1 text-[#A1A8B8]">Suffix (Optional)</label>
                    <input
                      type="text"
                      value={newSvcSuffix}
                      onChange={(e) => setNewSvcSuffix(e.target.value)}
                      placeholder="/month or onwards"
                      className="w-32 px-3 py-2 rounded-lg bg-[#131722] border border-white/10 text-white"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setNewSvcIsStartingFrom((v) => !v)}
                    className={`px-3 py-2 rounded-lg border font-semibold ${
                      newSvcIsStartingFrom
                        ? 'bg-[#6D5EF9]/15 border-[#6D5EF9]/50 text-[#A7A0FF]'
                        : 'bg-white/5 border-white/10 text-[#C5CBD8]'
                    }`}
                  >
                    {newSvcIsStartingFrom ? 'Starting from' : 'Fixed price'}
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-white font-semibold ml-auto"
                  >
                    + Add Service
                  </button>
                </div>
              </form>

              <form
                onSubmit={handleAddCalculatorOption}
                className="bg-[#0E1118] border border-white/10 rounded-2xl p-4 space-y-3 text-xs"
              >
                <div className="font-bold text-sm text-white">Add Cost Calculator Rule</div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block mb-1 text-[#A1A8B8]">Option Label *</label>
                    <input
                      type="text"
                      value={newCalcLabel}
                      onChange={(e) => setNewCalcLabel(e.target.value)}
                      placeholder="e.g., Multi-branch Cloud Sync"
                      className="w-full px-3 py-2 rounded-lg bg-[#131722] border border-white/10 text-white"
                    />
                  </div>
                  <div>
                    <label className="block mb-1 text-[#A1A8B8]">Calculator Section</label>
                    <select
                      value={newCalcCategory}
                      onChange={(e) => setNewCalcCategory(e.target.value as CalculatorOption['category'])}
                      className="w-full px-3 py-2 rounded-lg bg-[#131722] border border-white/10 text-white"
                    >
                      <option value="websiteType">1. Project Type</option>
                      <option value="pageCount">2. Page Count / Scope</option>
                      <option value="addon">3. Add-on Module</option>
                    </select>
                  </div>
                </div>
                <div className="flex flex-wrap items-end gap-3">
                  <div>
                    <label className="block mb-1 text-[#A1A8B8]">Price (INR)</label>
                    <input
                      type="number"
                      min={0}
                      value={newCalcPrice}
                      onChange={(e) => setNewCalcPrice(e.target.value)}
                      className="w-28 px-3 py-2 rounded-lg bg-[#131722] border border-white/10 text-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block mb-1 text-[#A1A8B8]">Billing</label>
                    <select
                      value={newCalcBilling}
                      onChange={(e) => setNewCalcBilling(e.target.value as 'onetime' | 'monthly')}
                      className="px-3 py-2 rounded-lg bg-[#131722] border border-white/10 text-white"
                    >
                      <option value="onetime">One-time (₹)</option>
                      <option value="monthly">Monthly (₹/mo)</option>
                    </select>
                  </div>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-white font-semibold ml-auto"
                  >
                    + Add Calculator Rule
                  </button>
                </div>
              </form>
            </div>

            <div className="grid lg:grid-cols-2 gap-6">
              <div className="bg-[#0E1118] border border-white/10 rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-sm">Services Catalogue (INR)</h3>
                  <span className="text-[11px] font-mono text-[#A1A8B8]">{services.length} services</span>
                </div>
                <div className="divide-y divide-white/5 max-h-[540px] overflow-y-auto pr-1">
                  {services.map((svc, idx) => (
                    <div key={svc.id} className="py-3 space-y-2 text-xs">
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={svc.name}
                          onChange={(e) => {
                            const copy = [...services];
                            copy[idx] = { ...svc, name: e.target.value };
                            setServices(copy);
                          }}
                          className="flex-1 min-w-0 px-2.5 py-1.5 rounded bg-[#131722] border border-white/10 font-medium text-white"
                        />
                        <select
                          value={svc.group}
                          onChange={(e) => {
                            const copy = [...services];
                            copy[idx] = { ...svc, group: e.target.value as ServiceGroup };
                            setServices(copy);
                          }}
                          className="px-2 py-1.5 rounded bg-[#131722] border border-white/10 text-[11px] text-[#C5CBD8]"
                        >
                          <option>Website Development</option>
                          <option>Web Application Development</option>
                          <option>Additional Services</option>
                        </select>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-[#A1A8B8] font-mono">₹</span>
                          <input
                            type="number"
                            min={0}
                            value={svc.startingPriceInr}
                            onChange={(e) => {
                              const copy = [...services];
                              copy[idx] = { ...svc, startingPriceInr: Math.max(0, Number(e.target.value) || 0) };
                              setServices(copy);
                            }}
                            className="w-24 px-2 py-1 rounded bg-[#131722] border border-white/10 font-mono text-right text-white"
                          />
                          <input
                            type="text"
                            value={svc.priceSuffix || ''}
                            placeholder="suffix"
                            onChange={(e) => {
                              const copy = [...services];
                              copy[idx] = { ...svc, priceSuffix: e.target.value || undefined };
                              setServices(copy);
                            }}
                            className="w-24 px-2 py-1 rounded bg-[#131722] border border-white/10 text-[11px] text-[#C5CBD8]"
                          />
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              const copy = [...services];
                              copy[idx] = { ...svc, isStartingFrom: svc.isStartingFrom === false };
                              setServices(copy);
                            }}
                            className={`px-2 py-1 rounded text-[11px] font-semibold ${
                              svc.isStartingFrom !== false
                                ? 'bg-[#6D5EF9]/20 text-[#A7A0FF]'
                                : 'bg-white/5 text-[#C5CBD8]'
                            }`}
                          >
                            {svc.isStartingFrom !== false ? 'Starting' : 'Exact'}
                          </button>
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
                          <button
                            type="button"
                            title="Delete Service"
                            onClick={() => setServices((prev) => prev.filter((_, i) => i !== idx))}
                            className="p-1 rounded bg-rose-500/10 hover:bg-rose-500/20 text-rose-300"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-[#0E1118] border border-white/10 rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-sm">Cost Calculator Pricing Rules (INR)</h3>
                  <span className="text-[11px] font-mono text-[#A1A8B8]">{calculatorOptions.length} rules</span>
                </div>
                <div className="divide-y divide-white/5 max-h-[540px] overflow-y-auto pr-1">
                  {calculatorOptions.map((opt, idx) => {
                    const isMonthly = opt.monthlyInr !== undefined && opt.monthlyInr > 0;
                    return (
                      <div key={opt.id} className="py-3 space-y-2 text-xs">
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={opt.label}
                            onChange={(e) => {
                              const copy = [...calculatorOptions];
                              copy[idx] = { ...opt, label: e.target.value };
                              setCalculatorOptions(copy);
                            }}
                            className="flex-1 min-w-0 px-2.5 py-1.5 rounded bg-[#131722] border border-white/10 font-medium text-white"
                          />
                          <select
                            value={opt.category}
                            onChange={(e) => {
                              const copy = [...calculatorOptions];
                              copy[idx] = { ...opt, category: e.target.value as CalculatorOption['category'] };
                              setCalculatorOptions(copy);
                            }}
                            className="px-2 py-1.5 rounded bg-[#131722] border border-white/10 text-[11px] text-[#C5CBD8]"
                          >
                            <option value="websiteType">Project Type</option>
                            <option value="pageCount">Page Count</option>
                            <option value="addon">Add-on</option>
                          </select>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-[#A1A8B8] font-mono">₹</span>
                            <input
                              type="number"
                              min={0}
                              value={isMonthly ? opt.monthlyInr : opt.priceInr}
                              onChange={(e) => {
                                const val = Math.max(0, Number(e.target.value) || 0);
                                const copy = [...calculatorOptions];
                                copy[idx] = isMonthly
                                  ? { ...opt, priceInr: 0, monthlyInr: val }
                                  : { ...opt, priceInr: val, monthlyInr: undefined };
                                setCalculatorOptions(copy);
                              }}
                              className="w-24 px-2 py-1 rounded bg-[#131722] border border-white/10 font-mono text-right text-white"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const copy = [...calculatorOptions];
                                if (isMonthly) {
                                  copy[idx] = { ...opt, priceInr: opt.monthlyInr || 0, monthlyInr: undefined };
                                } else {
                                  copy[idx] = { ...opt, priceInr: 0, monthlyInr: Math.max(1, opt.priceInr || 2000) };
                                }
                                setCalculatorOptions(copy);
                              }}
                              className="px-2 py-1 rounded bg-white/5 border border-white/10 text-[11px] text-[#C5CBD8]"
                            >
                              {isMonthly ? 'Monthly /mo' : 'One-time'}
                            </button>
                          </div>
                          <div className="flex items-center gap-1.5">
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
                            <button
                              type="button"
                              title="Delete Calculator Rule"
                              onClick={() => setCalculatorOptions((prev) => prev.filter((_, i) => i !== idx))}
                              className="p-1 rounded bg-rose-500/10 hover:bg-rose-500/20 text-rose-300"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* CEO PICTURE & SITE CONTENT TAB */}
        {activeTab === 'content' && siteContent && (
          <form onSubmit={handleSaveContent} className="space-y-6 text-xs">
            {/* CEO Portrait & Identity Card */}
            <div className="bg-[#0E1118] border border-white/10 rounded-2xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display font-bold text-base text-white">CEO Portrait &amp; Profile</h2>
                  <p className="text-xs text-[#A1A8B8] mt-0.5">
                    Upload a new CEO photo or paste an image URL to update the portrait displayed in the About section.
                  </p>
                </div>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#6D5EF9] hover:bg-[#5B4CE6] text-white font-bold inline-flex items-center gap-2"
                >
                  <Save className="w-3.5 h-3.5" /> Save CEO Picture &amp; Site Content
                </button>
              </div>

              <div className="grid md:grid-cols-12 gap-6 items-center">
                <div className="md:col-span-4 lg:col-span-3">
                  <div className="aspect-square max-w-[220px] rounded-2xl overflow-hidden border border-white/15 bg-[#131722]">
                    <img
                      src={siteContent.ceoImageUrl || DEFAULT_CEO_IMAGE}
                      alt="CEO Portrait Preview"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>

                <div className="md:col-span-8 lg:col-span-9 space-y-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="px-4 py-2.5 rounded-xl bg-[#6D5EF9] hover:bg-[#5B4CE6] text-white font-bold inline-flex items-center gap-2 cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      {uploadingPortrait ? 'Processing Image...' : 'Upload CEO Photo'}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        onChange={handleCeoPhotoUpload}
                        className="sr-only"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => setSiteContent({ ...siteContent, ceoImageUrl: DEFAULT_CEO_IMAGE })}
                      className="px-3.5 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[#C5CBD8] font-semibold inline-flex items-center gap-1.5"
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> Reset Default Photo
                    </button>
                  </div>

                  <div>
                    <label className="block mb-1 text-[#A1A8B8]">Or Paste Portrait Image URL</label>
                    <input
                      type="text"
                      value={siteContent.ceoImageUrl || ''}
                      onChange={(e) => setSiteContent({ ...siteContent, ceoImageUrl: e.target.value })}
                      placeholder="https://... or /src/assets/images/..."
                      className="w-full px-3 py-2 rounded-lg bg-[#131722] border border-white/10 text-white font-mono"
                    />
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block mb-1 text-[#A1A8B8]">CEO Name</label>
                      <input
                        type="text"
                        value={siteContent.ceoName || ''}
                        onChange={(e) => setSiteContent({ ...siteContent, ceoName: e.target.value })}
                        placeholder="RAM"
                        className="w-full px-3 py-2 rounded-lg bg-[#131722] border border-white/10 text-white"
                      />
                    </div>
                    <div>
                      <label className="block mb-1 text-[#A1A8B8]">CEO Title / Designation</label>
                      <input
                        type="text"
                        value={siteContent.ceoRole || ''}
                        onChange={(e) => setSiteContent({ ...siteContent, ceoRole: e.target.value })}
                        placeholder="Founder & CEO · Full-Stack Developer"
                        className="w-full px-3 py-2 rounded-lg bg-[#131722] border border-white/10 text-white"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Website Copy & Contact Settings */}
            <div className="bg-[#0E1118] border border-white/10 rounded-2xl p-6 space-y-4">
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
                <label className="block mb-1 text-[#A1A8B8]">About Headline</label>
                <input
                  type="text"
                  value={siteContent.aboutHeadline}
                  onChange={(e) => setSiteContent({ ...siteContent, aboutHeadline: e.target.value })}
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
                <Save className="w-3.5 h-3.5" /> Save CEO Picture &amp; Site Content
              </button>
            </div>
          </form>
        )}

        {/* CONTACT INFORMATION SETTINGS TAB */}
        {activeTab === 'contact' && siteContent && (
          <form onSubmit={handleSaveContactSettings} className="space-y-6 text-xs">
            {/* Active Numbers Banner */}
            <div className="bg-[#0E1118] border border-white/10 rounded-2xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display font-bold text-base text-white">Contact Information Settings</h2>
                  <p className="text-xs text-[#A1A8B8] mt-0.5">
                    Configure your Primary Contact Number and WhatsApp Number independently. All header, footer,
                    mobile menu, floating buttons, and enquiry links update automatically.
                  </p>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4 pt-2">
                <div className="p-4 rounded-xl bg-[#131722] border border-white/10 space-y-1">
                  <div className="text-[11px] font-mono text-[#A1A8B8]">Currently Active Primary Contact</div>
                  <a
                    href={buildTelHref(siteContent.contactPhoneNumber, siteContent.whatsappCountryCode)}
                    className="text-base font-mono font-bold text-white hover:text-[#8C82FF] inline-flex items-center gap-2"
                  >
                    <Phone className="w-4 h-4 text-[#8C82FF]" />
                    {siteContent.contactPhoneNumber || DEFAULT_CONTACT_PHONE}
                  </a>
                </div>
                <div className="p-4 rounded-xl bg-[#131722] border border-white/10 space-y-1">
                  <div className="text-[11px] font-mono text-[#A1A8B8]">Currently Active WhatsApp Endpoint</div>
                  <div className="text-sm font-mono font-bold text-emerald-300 break-all">
                    https://wa.me/
                    {normalizeWhatsAppDigits(siteContent.whatsappNumber, siteContent.whatsappCountryCode)}
                  </div>
                </div>
              </div>
            </div>

            {/* Editable Fields */}
            <div className="bg-[#0E1118] border border-white/10 rounded-2xl p-6 space-y-5">
              {contactSettingsError && (
                <div className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs text-rose-200">
                  {contactSettingsError}
                </div>
              )}

              <div className="grid md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="block font-semibold text-white">Primary Contact Number *</label>
                  <input
                    type="tel"
                    required
                    value={contactPhoneInput}
                    onChange={(e) => {
                      setContactPhoneInput(e.target.value);
                      setContactSettingsError(null);
                    }}
                    placeholder="9088473153"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#131722] border border-white/10 text-sm font-mono text-white"
                  />
                  <p className="text-[11px] text-[#A1A8B8]">
                    Used for clickable <code className="font-mono text-slate-300">tel:</code> call buttons across the
                    website. Editing this will not change your WhatsApp number.
                  </p>
                </div>

                <div className="space-y-2">
                  <label className="block font-semibold text-white">WhatsApp Number (Independent) *</label>
                  <div className="flex gap-2">
                    <select
                      aria-label="WhatsApp Country Code Preset"
                      value={
                        ['91', '1', '44', '971', '65', '61', '81'].includes(
                          normalizeCountryCode(whatsappCountryCodeInput),
                        )
                          ? normalizeCountryCode(whatsappCountryCodeInput)
                          : 'custom'
                      }
                      onChange={(e) => {
                        if (e.target.value !== 'custom') {
                          setWhatsappCountryCodeInput(e.target.value);
                        }
                      }}
                      className="px-3 py-2.5 rounded-xl bg-[#131722] border border-white/10 text-xs font-mono text-white shrink-0"
                    >
                      <option value="91">+91 (IN)</option>
                      <option value="1">+1 (US/CA)</option>
                      <option value="44">+44 (UK)</option>
                      <option value="971">+971 (UAE)</option>
                      <option value="65">+65 (SG)</option>
                      <option value="61">+61 (AU)</option>
                      <option value="81">+81 (JP)</option>
                      <option value="custom">Custom</option>
                    </select>
                    <input
                      type="text"
                      aria-label="Country Code Digits"
                      value={whatsappCountryCodeInput}
                      onChange={(e) => setWhatsappCountryCodeInput(e.target.value.replace(/\D+/g, '').slice(0, 4))}
                      placeholder="91"
                      className="w-16 px-2.5 py-2.5 rounded-xl bg-[#131722] border border-white/10 text-xs font-mono text-center text-white shrink-0"
                    />
                    <input
                      type="tel"
                      required
                      value={whatsappNumberInput}
                      onChange={(e) => {
                        setWhatsappNumberInput(e.target.value);
                        setContactSettingsError(null);
                      }}
                      placeholder="9088473153"
                      className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-[#131722] border border-white/10 text-sm font-mono text-white"
                    />
                  </div>
                  <p className="text-[11px] text-[#A1A8B8]">
                    Normalized URL:{' '}
                    <span className="font-mono text-emerald-300">
                      https://wa.me/{normalizeWhatsAppDigits(whatsappNumberInput, whatsappCountryCodeInput)}
                    </span>
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <label className="block font-semibold text-white">Default WhatsApp Message</label>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={whatsappMessageInput}
                  onChange={(e) => setWhatsappMessageInput(e.target.value)}
                  placeholder="Hi RAM, I explored your software portfolio and would like to discuss a project enquiry."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#131722] border border-white/10 text-sm text-white"
                />
                <p className="text-[11px] text-[#A1A8B8]">
                  Pre-filled conversation message used whenever visitors click WhatsApp buttons.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
                <a
                  href={buildWhatsAppUrl(whatsappNumberInput, whatsappCountryCodeInput, whatsappMessageInput)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-200 font-semibold inline-flex items-center gap-2 transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  Preview / Test WhatsApp Redirect
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>

                <button
                  type="submit"
                  disabled={savingContactSettings}
                  className="px-5 py-2.5 rounded-xl bg-[#6D5EF9] hover:bg-[#5B4CE6] disabled:opacity-50 text-white font-bold inline-flex items-center gap-2"
                >
                  <Save className="w-3.5 h-3.5" />
                  {savingContactSettings ? 'Saving Settings...' : 'Save Changes'}
                </button>
              </div>
            </div>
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
