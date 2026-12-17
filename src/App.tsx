import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Code2,
  Cpu,
  Database,
  Globe,
  Layers,
  Lock,
  Menu,
  MessageCircle,
  Phone,
  Search,
  Shield,
  Terminal,
  X,
} from 'lucide-react';
import { SEED_PORTFOLIO_DATA } from './data/seedPortfolio.ts';
import type { PortfolioDataState, ProjectCategory, ProjectItem, ServiceGroup } from './types/portfolio.ts';
import { ProjectCard } from './components/ProjectCard.tsx';
import { ProjectShowroomModal } from './components/ProjectShowroomModal.tsx';
import { CostCalculator } from './components/CostCalculator.tsx';
import { ContactSection } from './components/ContactSection.tsx';
import { AdminDashboard } from './components/AdminDashboard.tsx';
import {
  buildTelHref,
  buildWhatsAppUrl,
  DEFAULT_WHATSAPP_MESSAGE,
  formatDisplayPhone,
} from './utils/contact.ts';

const PROJECT_CATEGORIES: ('All Projects' | ProjectCategory)[] = [
  'All Projects',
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

const SERVICE_GROUPS: ServiceGroup[] = [
  'Website Development',
  'Web Application Development',
  'Additional Services',
];

export default function App() {
  const [portfolio, setPortfolio] = useState<PortfolioDataState>(SEED_PORTFOLIO_DATA);
  const [activeCategory, setActiveCategory] = useState<'All Projects' | ProjectCategory>('All Projects');
  const [searchQuery, setSearchQuery] = useState('');
  const [activePreviewProject, setActivePreviewProject] = useState<ProjectItem | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isAdminRoute, setIsAdminRoute] = useState<boolean>(() => window.location.pathname === '/admin');
  const [enquiryPrefill, setEnquiryPrefill] = useState<{
    projectType?: string;
    selectedServices?: string[];
    estimatedInr?: number;
    monthlyInr?: number;
  } | null>(null);

  const fetchPortfolio = useCallback(async () => {
    try {
      const res = await fetch('/api/portfolio', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as PortfolioDataState;
      if (Array.isArray(data.projects) && data.siteContent) {
        setPortfolio(data);
      }
    } catch {
      // Keep seed fallback cleanly if offline
    }
  }, []);

  useEffect(() => {
    fetchPortfolio();
  }, [fetchPortfolio]);

  // Sync URL navigation for /preview/:slug and /admin
  useEffect(() => {
    const syncFromUrl = () => {
      const path = window.location.pathname;
      if (path === '/admin') {
        setIsAdminRoute(true);
        setActivePreviewProject(null);
        return;
      }
      setIsAdminRoute(false);
      if (path.startsWith('/preview/')) {
        const slug = path.replace('/preview/', '').trim();
        const found = portfolio.projects.find((p) => p.slug === slug);
        if (found) setActivePreviewProject(found);
      } else {
        setActivePreviewProject(null);
      }
    };
    syncFromUrl();
    window.addEventListener('popstate', syncFromUrl);
    return () => window.removeEventListener('popstate', syncFromUrl);
  }, [portfolio.projects]);

  const openDemo = (project: ProjectItem) => {
    setActivePreviewProject(project);
    window.history.pushState({}, '', `/preview/${project.slug}`);
  };

  const closeDemo = () => {
    setActivePreviewProject(null);
    window.history.pushState({}, '', '/');
  };

  const openAdmin = () => {
    setIsAdminRoute(true);
    window.history.pushState({}, '', '/admin');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const closeAdmin = () => {
    setIsAdminRoute(false);
    window.history.pushState({}, '', '/');
  };

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const featuredProjects = useMemo(
    () => portfolio.projects.filter((p) => p.featured).slice(0, 6),
    [portfolio.projects],
  );

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return portfolio.projects.filter((p) => {
      const matchesCat = activeCategory === 'All Projects' || p.category === activeCategory;
      if (!matchesCat) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.shortDescription.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.techStack.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [portfolio.projects, activeCategory, searchQuery]);

  if (isAdminRoute) {
    return <AdminDashboard onBackToPortfolio={closeAdmin} onPortfolioMutated={fetchPortfolio} />;
  }

  const { siteContent } = portfolio;
  const displayPhone = formatDisplayPhone(siteContent.contactPhoneNumber);
  const telHref = buildTelHref(siteContent.contactPhoneNumber, siteContent.whatsappCountryCode);
  const whatsappHref = buildWhatsAppUrl(
    siteContent.whatsappNumber,
    siteContent.whatsappCountryCode,
    siteContent.whatsappDefaultMessage || DEFAULT_WHATSAPP_MESSAGE,
  );

  const techIconMap: Record<string, React.ComponentType<{ className?: string }>> = {
    Frontend: Code2,
    Backend: Terminal,
    Database: Database,
    Deployment: Globe,
    Cybersecurity: Shield,
  };

  return (
    <div className="min-h-screen bg-[#07080D] text-[#F4F6FB]">
      {/* Strict 3-Zone Top Bar Contract + Mobile Drawer */}
      <header className="sticky top-0 z-40 bg-[#07080D]/85 backdrop-blur-md border-b border-white/10">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setMobileMenuOpen(false);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="font-display text-lg font-extrabold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            {siteContent.brandName}
          </a>

          {/* Zone 2: 5 concise single-line text links */}
          <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-[#A1A8B8]">
            <a href="#projects" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Projects
            </a>
            <a href="#services" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Services
            </a>
            <a href="#calculator" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Calculator
            </a>
            <a href="#about" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              About
            </a>
            <a href="#contact" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Contact
            </a>
          </nav>

          {/* Zone 3: Contact Quick Actions + Primary CTA + Mobile Toggle */}
          <div className="flex items-center gap-2.5 shrink-0">
            <a
              href={telHref}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0E1118] border border-white/10 hover:border-[#6D5EF9]/60 text-xs font-mono text-[#D4D8E4] hover:text-white transition-colors whitespace-nowrap shrink-0"
              title={`Call ${displayPhone}`}
            >
              <Phone className="w-3.5 h-3.5 text-[#8C82FF]" />
              {displayPhone}
            </a>
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-500/15 border border-emerald-500/35 hover:bg-emerald-500/25 text-xs font-semibold text-emerald-200 transition-colors whitespace-nowrap shrink-0"
              title="Chat on WhatsApp"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              WhatsApp
            </a>
            <button
              type="button"
              onClick={() => scrollToSection('contact')}
              className="px-4 py-2 rounded-lg bg-[#6D5EF9] hover:bg-[#5B4CE6] text-white text-xs font-bold transition-colors whitespace-nowrap shrink-0"
            >
              Request Quote
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="lg:hidden p-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-white"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Responsive Mobile Menu */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-white/10 bg-[#0B0E16] px-6 py-4 space-y-4">
            <nav className="grid grid-cols-2 gap-3 text-sm font-medium text-[#C5CBD8]">
              {[
                ['#projects', 'Projects'],
                ['#services', 'Services'],
                ['#calculator', 'Calculator'],
                ['#about', 'About'],
                ['#contact', 'Contact'],
              ].map(([href, label]) => (
                <a
                  key={href}
                  href={href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-white"
                >
                  {label}
                </a>
              ))}
            </nav>
            <div className="grid sm:grid-cols-2 gap-2.5 pt-2 border-t border-white/10">
              <a
                href={telHref}
                onClick={() => setMobileMenuOpen(false)}
                className="px-4 py-2.5 rounded-xl bg-[#0E1118] border border-white/10 text-xs font-mono text-white flex items-center justify-center gap-2"
              >
                <Phone className="w-3.5 h-3.5 text-[#8C82FF]" />
                Call {displayPhone}
              </a>
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMobileMenuOpen(false)}
                className="px-4 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-xs font-semibold text-emerald-200 flex items-center justify-center gap-2"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                WhatsApp Enquiry
              </a>
            </div>
          </div>
        )}
      </header>

      <main id="top">
        {/* HERO SECTION — Split-Screen Editorial + Full-Width Verifiable Strip */}
        <section className="py-16 sm:py-24">
          <div className="max-w-7xl mx-auto px-6 space-y-12">
            <div className="grid lg:grid-cols-12 gap-10 items-stretch">
              <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
                <p className="text-xs font-mono text-[#8C82FF] tracking-wide">
                  {siteContent.roleTitle}
                </p>
                <h1 className="text-4xl sm:text-5xl lg:text-[3.5rem] font-display font-bold text-white leading-[1.08] tracking-tight text-balance">
                  {siteContent.heroHeadline}
                </h1>
                <p className="text-base sm:text-lg text-[#A1A8B8] leading-relaxed max-w-2xl">
                  {siteContent.heroSubtext}
                </p>

                <div className="flex flex-wrap items-center gap-4 pt-2">
                  <button
                    type="button"
                    onClick={() => scrollToSection('projects')}
                    className="px-6 py-3.5 rounded-xl bg-[#6D5EF9] hover:bg-[#5B4CE6] text-white text-sm font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
                  >
                    Explore Projects
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollToSection('services')}
                    className="px-6 py-3.5 rounded-xl bg-[#0E1118] hover:bg-[#161A25] border border-white/15 text-white text-sm font-semibold transition-colors whitespace-nowrap"
                  >
                    View Services &amp; Pricing
                  </button>
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="h-full min-h-[280px] rounded-2xl overflow-hidden border border-white/10 bg-[#0E1118]">
                  <img
                    src="/src/assets/images/hero_developer_workspace_1797144839838.jpg"
                    alt="Full-stack engineering studio workspace"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </div>

            {/* Verifiable Portfolio Scope Row (Zero Fake Metrics) */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-8 border-t border-white/10">
              {[
                {
                  val: `${portfolio.projects.filter((p) => p.demoEngine !== 'unavailable' && Boolean(p.demoUrl)).length}`,
                  label: 'Live Interactive Demos',
                },
                {
                  val: `${portfolio.projects.length}`,
                  label: 'Complete Software Systems',
                },
                {
                  val: '10',
                  label: 'Specialized Industry Categories',
                },
                {
                  val: `${portfolio.services.length}`,
                  label: 'Transparent INR Service Tiers',
                },
              ].map((stat) => (
                <div key={stat.label} className="bg-[#0E1118] border border-white/10 rounded-xl p-5">
                  <div className="text-2xl sm:text-3xl font-mono font-bold text-white tabular-nums">{stat.val}</div>
                  <div className="text-xs text-[#A1A8B8] mt-1">{stat.label}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* FEATURED SHOWCASE HIGHLIGHT */}
        <section className="py-16 sm:py-20 border-t border-white/10 bg-[#090B12]">
          <div className="max-w-7xl mx-auto px-6">
            <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
              <div>
                <p className="text-xs font-mono text-[#8C82FF] tracking-wide mb-2">01. Featured Systems</p>
                <h2 className="text-3xl sm:text-4xl font-display font-bold text-white tracking-tight">
                  Flagship Interactive Showroom
                </h2>
              </div>
              <button
                type="button"
                onClick={() => scrollToSection('projects')}
                className="text-xs font-semibold text-[#8C82FF] hover:text-white inline-flex items-center gap-1.5 transition-colors"
              >
                Browse All {portfolio.projects.length} Live Projects <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {featuredProjects.map((project) => (
                <ProjectCard key={project.id} project={project} onExploreDemo={openDemo} />
              ))}
            </div>
          </div>
        </section>

        {/* FULL INTERACTIVE PROJECT SHOWCASE GALLERY */}
        <section id="projects" className="py-20 sm:py-24 border-t border-white/10">
          <div className="max-w-7xl mx-auto px-6">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
              <div className="max-w-2xl">
                <p className="text-xs font-mono text-[#8C82FF] tracking-wide mb-2">02. Live Project Showroom</p>
                <h2 className="text-3xl sm:text-4xl font-display font-bold text-white tracking-tight text-balance">
                  Interactive Software Gallery
                </h2>
                <p className="text-sm sm:text-base text-[#A1A8B8] mt-3 leading-relaxed">
                  Launch the complete interactive frontend of any project inside an isolated live demo sandbox, or open
                  it directly in a new tab.
                </p>
              </div>

              {/* Search Input */}
              <div className="relative w-full lg:w-80 shrink-0">
                <Search className="w-4 h-4 text-[#A1A8B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search projects, industry, or stack..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#0E1118] border border-white/10 text-sm text-white placeholder:text-slate-500"
                />
              </div>
            </div>

            {/* Functional Category Filter Tabs */}
            <div className="flex flex-wrap gap-2 mb-10">
              {PROJECT_CATEGORIES.map((category) => {
                const active = activeCategory === category;
                return (
                  <button
                    key={category}
                    type="button"
                    onClick={() => setActiveCategory(category)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#6D5EF9] text-white'
                        : 'bg-[#0E1118] border border-white/10 text-[#A1A8B8] hover:text-white hover:border-white/25'
                    }`}
                  >
                    {category}
                  </button>
                );
              })}
            </div>

            {filteredProjects.length === 0 ? (
              <div className="bg-[#0E1118] border border-white/10 rounded-2xl p-12 text-center space-y-3">
                <p className="text-sm text-[#A1A8B8]">No projects matched &ldquo;{searchQuery}&rdquo; in {activeCategory}.</p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setActiveCategory('All Projects');
                  }}
                  className="px-4 py-2 rounded-lg bg-[#6D5EF9] text-white text-xs font-semibold"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredProjects.map((project) => (
                  <ProjectCard key={project.id} project={project} onExploreDemo={openDemo} />
                ))}
              </div>
            )}
          </div>
        </section>

        {/* SERVICES & TRANSPARENT INR PRICING CATALOGUE */}
        <section id="services" className="py-20 sm:py-24 border-t border-white/10 bg-[#090B12]">
          <div className="max-w-7xl mx-auto px-6">
            <div className="max-w-2xl mb-12">
              <p className="text-xs font-mono text-[#8C82FF] tracking-wide mb-2">03. Services &amp; Starting Rates</p>
              <h2 className="text-3xl sm:text-4xl font-display font-bold text-white tracking-tight text-balance">
                Transparent Software Development Pricing (INR)
              </h2>
              <p className="text-sm sm:text-base text-[#A1A8B8] mt-3 leading-relaxed">
                All listed figures are starting prices for core engineering scope. Complex integrations are scoped and
                quoted transparently prior to build.
              </p>
            </div>

            <div className="grid lg:grid-cols-3 gap-6">
              {SERVICE_GROUPS.map((group) => {
                const items = portfolio.services.filter((s) => s.group === group && s.enabled !== false);
                return (
                  <div
                    key={group}
                    className="bg-[#0E1118] border border-white/10 rounded-2xl p-6 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between pb-4 mb-4 border-b border-white/10">
                        <h3 className="font-display font-bold text-base text-white">{group}</h3>
                        <Layers className="w-4 h-4 text-[#8C82FF]" />
                      </div>
                      <div className="divide-y divide-white/5">
                        {items.map((svc) => (
                          <div key={svc.id} className="py-3 flex items-baseline justify-between gap-3 text-xs sm:text-sm">
                            <span className="text-[#D4D8E4]">{svc.name}</span>
                            <span className="font-mono font-semibold text-white tabular-nums whitespace-nowrap shrink-0">
                              {svc.isStartingFrom !== false && (
                                <span className="text-[11px] text-[#A1A8B8] font-normal mr-1">Starting from</span>
                              )}
                              ₹{svc.startingPriceInr.toLocaleString('en-IN')}
                              {svc.priceSuffix ? ` ${svc.priceSuffix}` : ''}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setEnquiryPrefill({ projectType: group });
                        scrollToSection('contact');
                      }}
                      className="mt-6 w-full py-2.5 px-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-white transition-colors"
                    >
                      Enquire About {group}
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="mt-8 p-5 rounded-2xl bg-[#0E1118] border border-white/10 text-xs text-[#A1A8B8] leading-relaxed">
              <strong className="text-white">Pricing Terms:</strong> {siteContent.pricingDisclaimer}
            </div>
          </div>
        </section>

        {/* INTERACTIVE COST CALCULATOR */}
        <CostCalculator
          options={portfolio.calculatorOptions}
          disclaimer={siteContent.pricingDisclaimer}
          onRequestQuotation={(payload) => {
            setEnquiryPrefill(payload);
            scrollToSection('contact');
          }}
        />

        {/* ABOUT & TECHNOLOGY STACK */}
        <section id="about" className="py-20 sm:py-24 border-t border-white/10 bg-[#090B12]">
          <div className="max-w-7xl mx-auto px-6 space-y-12">
            <div className="grid lg:grid-cols-12 gap-10 items-center">
              <div className="lg:col-span-4">
                <div className="rounded-2xl overflow-hidden border border-white/10 bg-[#0E1118] max-w-sm">
                  <div className="aspect-square overflow-hidden bg-[#131722]">
                    <img
                      src={siteContent.ceoImageUrl || '/src/assets/images/ram_portrait_editorial_1797144839241.jpg'}
                      alt={`${siteContent.ceoName || siteContent.brandName} — ${siteContent.ceoRole || siteContent.roleTitle}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="px-4 py-3 border-t border-white/10 bg-[#0B0E16]">
                    <div className="font-display font-bold text-sm text-white">
                      {siteContent.ceoName || siteContent.brandName}
                    </div>
                    <div className="text-[11px] font-mono text-[#A1A8B8] mt-0.5">
                      {siteContent.ceoRole || 'Founder & CEO · Full-Stack Developer & Cybersecurity Specialist'}
                    </div>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-8 space-y-5">
                <p className="text-xs font-mono text-[#8C82FF] tracking-wide">05. About &amp; Technical Capabilities</p>
                <h2 className="text-3xl sm:text-4xl font-display font-bold text-white tracking-tight text-balance">
                  {siteContent.aboutHeadline}
                </h2>
                <p className="text-sm sm:text-base text-[#A1A8B8] leading-relaxed max-w-3xl">
                  {siteContent.aboutBio}
                </p>
                <div className="text-xs font-mono text-[#C5CBD8] pt-1">
                  Full-Stack Web Developer · Custom Software Developer · Web Application Developer · Cybersecurity
                  Specialist · UI/UX Developer
                </div>
              </div>
            </div>

            {/* 5 Technology Pillars */}
            <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {siteContent.technologies.map((group) => {
                const Icon = techIconMap[group.title] || Cpu;
                return (
                  <div key={group.id} className="bg-[#0E1118] border border-white/10 rounded-2xl p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-display font-bold text-sm text-white">{group.title}</h3>
                      <Icon className="w-4 h-4 text-[#8C82FF]" />
                    </div>
                    <ul className="space-y-1.5 text-xs text-[#A1A8B8]">
                      {group.items.map((tech) => (
                        <li key={tech}>{tech}</li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* CONTACT & ENQUIRY SYSTEM */}
        <ContactSection siteContent={siteContent} prefill={enquiryPrefill} />
      </main>

      {/* CLEAN EDITORIAL FOOTER */}
      <footer className="border-t border-white/10 py-10 bg-[#05060A]">
        <div className="max-w-7xl mx-auto px-6 flex flex-wrap items-center justify-between gap-4 text-xs text-[#A1A8B8]">
          <div>
            <span className="font-display font-bold text-white mr-2">{siteContent.brandName}</span>
            <span>· Independent Full-Stack Developer &amp; Cybersecurity Specialist · {siteContent.locationDisplay}</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <a href={telHref} className="inline-flex items-center gap-1.5 text-white hover:text-[#8C82FF] font-mono transition-colors">
              <Phone className="w-3.5 h-3.5 text-[#8C82FF]" /> {displayPhone}
            </a>
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-emerald-300 hover:text-emerald-200 font-semibold transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
            </a>
            <a href="#projects" className="hover:text-white transition-colors">
              Showcase
            </a>
            <a href="#services" className="hover:text-white transition-colors">
              Pricing
            </a>
            <a href="#calculator" className="hover:text-white transition-colors">
              Calculator
            </a>
            <button
              type="button"
              onClick={openAdmin}
              className="inline-flex items-center gap-1.5 text-[#8E96AA] hover:text-white transition-colors"
            >
              <Lock className="w-3 h-3" /> Admin
            </button>
          </div>
        </div>
      </footer>

      {/* FLOATING CALL & WHATSAPP ACTION BUTTONS */}
      {!activePreviewProject && (
        <div className="fixed bottom-5 right-5 z-30 flex flex-col items-end gap-2.5">
          <a
            href={telHref}
            aria-label={`Call ${displayPhone}`}
            title={`Call ${displayPhone}`}
            className="h-11 px-4 rounded-full bg-[#131722]/95 hover:bg-[#1C2233] border border-white/15 text-white text-xs font-mono font-semibold shadow-xl backdrop-blur-md inline-flex items-center gap-2 transition-transform hover:scale-[1.03]"
          >
            <Phone className="w-4 h-4 text-[#8C82FF]" />
            <span className="hidden sm:inline">{displayPhone}</span>
          </a>
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Chat on WhatsApp"
            title="Chat on WhatsApp"
            className="h-12 px-4 sm:px-5 rounded-full bg-emerald-500 hover:bg-emerald-400 text-[#051B11] text-xs font-bold shadow-xl inline-flex items-center gap-2 transition-transform hover:scale-[1.03]"
          >
            <MessageCircle className="w-4 h-4" />
            <span>WhatsApp</span>
          </a>
        </div>
      )}

      {/* FULL-SCREEN ISOLATED DEMO SHOWROOM */}
      {activePreviewProject && (
        <ProjectShowroomModal
          project={activePreviewProject}
          siteContent={siteContent}
          onClose={closeDemo}
          onRequestQuote={(proj) => {
            closeDemo();
            setEnquiryPrefill({
              projectType: proj.category,
              selectedServices: [`Similar to ${proj.name}`],
            });
            window.setTimeout(() => scrollToSection('contact'), 80);
          }}
        />
      )}
    </div>
  );
}
