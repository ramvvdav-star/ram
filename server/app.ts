import express, { type NextFunction, type Request, type Response } from 'express';
import crypto from 'crypto';
import {
  claimFirstRunAdminPasscode,
  clearAdminSessionCookie,
  extractAdminToken,
  isAdminConfigured,
  isEnvPasscodeConfigured,
  isSetupAllowed,
  issueAdminToken,
  requireAdminAuth,
  setAdminSessionCookie,
  verifyAdminToken,
  verifyPasscode,
} from './auth.ts';
import {
  deleteEnquiryRecord,
  getStoreStorageInfo,
  insertEnquiryRecord,
  readStore,
  updateEnquiryStatusRecord,
  writeStore,
} from './store.ts';
import { createDemoApiRouter } from './demoApiRouter.ts';
import type {
  CalculatorOption,
  EnquiryItem,
  EnquiryStatus,
  ProjectItem,
  ServiceItem,
  SiteContent,
} from '../src/types/portfolio.ts';
import {
  DEFAULT_CONTACT_PHONE,
  DEFAULT_WHATSAPP_COUNTRY_CODE,
  DEFAULT_WHATSAPP_MESSAGE,
  DEFAULT_WHATSAPP_NUMBER,
  extractDigits,
  isValidPhoneNumber,
  normalizeCountryCode,
  normalizeWhatsAppDigits,
} from '../src/utils/contact.ts';

function isSafeUrl(url: string | undefined): boolean {
  if (!url) return true;
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

const DATA_IMAGE_REGEX = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i;

function isSafeImageUrl(url: string | undefined): boolean {
  if (!url) return true;
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.length > 700_000) return false;
  if (DATA_IMAGE_REGEX.test(trimmed)) return true;
  return isSafeUrl(trimmed);
}

function clampString(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

// Simple sliding-window in-memory rate limiter
const rateBuckets = new Map<string, number[]>();

function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const prev = rateBuckets.get(key) || [];
  const active = prev.filter((t) => now - t < windowMs);
  if (active.length >= maxRequests) {
    rateBuckets.set(key, active);
    return false;
  }
  active.push(now);
  rateBuckets.set(key, active);
  return true;
}

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) {
    return fwd.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

function asyncHandler(fn: (req: Request, res: Response, next: NextFunction) => Promise<void>) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

function sanitizePublicProject(project: ProjectItem): ProjectItem {
  return {
    ...project,
    githubUrl: '',
  };
}

export function createApiApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    next();
  });

  // Public portfolio data (only visible projects, enabled services/calculator, public siteContent, zero repo URLs)
  app.get(
    '/api/portfolio',
    asyncHandler(async (_req: Request, res: Response) => {
      const store = await readStore();
      res.json({
        projects: store.projects.filter((p) => p.visible).map(sanitizePublicProject),
        services: store.services.filter((s) => s.enabled),
        calculatorOptions: store.calculatorOptions.filter((o) => o.enabled),
        siteContent: store.siteContent,
      });
    })
  );

  // Public enquiry submission with rate limiting & strict validation
  app.post(
    '/api/enquiries',
    asyncHandler(async (req: Request, res: Response) => {
      const ip = getClientIp(req);
      if (!checkRateLimit(`enquiry:${ip}`, 5, 10 * 60 * 1000)) {
        res.status(429).json({ error: 'Too many enquiries submitted recently. Please wait a few minutes.' });
        return;
      }

      const body = req.body as Record<string, unknown>;
      const name = clampString(body?.name, 120);
      const organization = clampString(body?.organization, 140);
      const email = clampString(body?.email, 160);
      const phone = clampString(body?.phone, 40);
      const projectType = clampString(body?.projectType, 120);
      const estimatedBudget = clampString(body?.estimatedBudget, 80);
      const description = clampString(body?.description, 2500);

      if (!name || !email || !description) {
        res.status(400).json({ error: 'Name, email, and project description are required.' });
        return;
      }

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }

      const selectedServices = Array.isArray(body?.selectedServices)
        ? body.selectedServices
            .filter((s): s is string => typeof s === 'string')
            .map((s) => s.slice(0, 100))
            .slice(0, 25)
        : [];

      const calcRaw = Number(body?.calculatedEstimateInr);
      const calculatedEstimateInr = Number.isFinite(calcRaw) && calcRaw >= 0 ? Math.round(calcRaw) : undefined;

      const newEnquiry: EnquiryItem = {
        id: `enq-${crypto.randomUUID()}`,
        name,
        organization: organization || 'Independent / Individual',
        email,
        phone,
        projectType: projectType || 'Custom Software',
        estimatedBudget: estimatedBudget || 'To be discussed',
        description,
        selectedServices,
        calculatedEstimateInr,
        status: 'new',
        createdAt: new Date().toISOString(),
      };

      await insertEnquiryRecord(newEnquiry);

      res.status(201).json({
        success: true,
        enquiryId: newEnquiry.id,
        message: 'Enquiry recorded safely. RAM will respond with a tailored technical proposal.',
      });
    })
  );

  // Admin auth status (also validates existing HttpOnly cookie session)
  app.get(
    '/api/admin/status',
    asyncHandler(async (req: Request, res: Response) => {
      const configured = await isAdminConfigured();
      const setupAllowed = isSetupAllowed();
      const storage = getStoreStorageInfo();
      const { token } = extractAdminToken(req);
      const authenticated = Boolean(token && verifyAdminToken(token));

      res.json({
        configured,
        needsSetup: !configured && setupAllowed,
        setupLocked: !configured && !setupAllowed,
        authenticated,
        usingEnvPasscode: isEnvPasscodeConfigured(),
        storageMode: storage.mode,
        isPersistentStorage: storage.isPersistent,
      });
    })
  );

  // One-time first-run admin claim ONLY when allowed (local persistent dev; disabled in production/Vercel)
  app.post(
    '/api/admin/setup',
    asyncHandler(async (req: Request, res: Response) => {
      if (!isSetupAllowed()) {
        res.status(403).json({
          error: 'Public password setup is disabled in live deployments. Set ADMIN_PASSCODE in server environment variables.',
        });
        return;
      }
      if (await isAdminConfigured()) {
        res.status(409).json({ error: 'Admin passcode is already configured and locked.' });
        return;
      }
      const passcode = clampString((req.body as Record<string, unknown>)?.passcode, 128);
      if (passcode.length < 8) {
        res.status(400).json({ error: 'Passcode must be at least 8 characters.' });
        return;
      }
      const claimed = await claimFirstRunAdminPasscode(passcode);
      if (!claimed) {
        res.status(409).json({ error: 'Admin setup is already locked.' });
        return;
      }
      const token = issueAdminToken();
      setAdminSessionCookie(req, res, token);
      res.status(201).json({ token });
    })
  );

  // Admin login
  app.post(
    '/api/admin/login',
    asyncHandler(async (req: Request, res: Response) => {
      const ip = getClientIp(req);
      if (!checkRateLimit(`admin-login:${ip}`, 8, 15 * 60 * 1000)) {
        res.status(429).json({ error: 'Too many login attempts. Try again later.' });
        return;
      }
      if (!(await isAdminConfigured())) {
        res.status(403).json({ error: 'Admin passcode is not configured on the server.' });
        return;
      }
      const passcode = clampString((req.body as Record<string, unknown>)?.passcode, 128);
      if (!(await verifyPasscode(passcode))) {
        res.status(401).json({ error: 'Invalid admin passcode.' });
        return;
      }
      const token = issueAdminToken();
      setAdminSessionCookie(req, res, token);
      res.json({ token });
    })
  );

  app.post('/api/admin/logout', (req: Request, res: Response) => {
    clearAdminSessionCookie(req, res);
    res.json({ success: true });
  });

  // Protected Admin Dashboard Data
  app.get(
    '/api/admin/dashboard',
    requireAdminAuth,
    asyncHandler(async (_req: Request, res: Response) => {
      const store = await readStore();
      const storage = getStoreStorageInfo();
      res.json({
        projects: store.projects.map(sanitizePublicProject),
        services: store.services,
        calculatorOptions: store.calculatorOptions,
        siteContent: store.siteContent,
        enquiries: store.enquiries,
        storageMode: storage.mode,
        isPersistentStorage: storage.isPersistent,
      });
    })
  );

  // Admin: Add or update project
  app.post(
    '/api/admin/projects',
    requireAdminAuth,
    asyncHandler(async (req: Request, res: Response) => {
      const raw = req.body as Partial<ProjectItem>;
      const name = clampString(raw.name, 140);
      const slug = clampString(raw.slug || name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), 100);
      if (!name || !slug) {
        res.status(400).json({ error: 'Project name and slug are required.' });
        return;
      }
      if (!isSafeUrl(raw.demoUrl) || !isSafeUrl(raw.thumbnailUrl)) {
        res.status(400).json({ error: 'URLs must use http, https, or valid relative asset paths.' });
        return;
      }
      const store = await readStore();
      const project: ProjectItem = {
        id: raw.id && typeof raw.id === 'string' ? raw.id : `proj-${crypto.randomUUID().slice(0, 8)}`,
        slug,
        name,
        repoName: clampString(raw.repoName || slug, 100),
        githubUrl: '',
        demoUrl: clampString(raw.demoUrl || '', 300) || undefined,
        category: raw.category || 'Custom Web Applications',
        status: raw.status || 'Live Demo Ready',
        featured: Boolean(raw.featured),
        visible: raw.visible !== false,
        shortDescription: clampString(raw.shortDescription, 300),
        fullDescription: clampString(raw.fullDescription || raw.shortDescription, 1500),
        techStack: Array.isArray(raw.techStack)
          ? raw.techStack.slice(0, 15).map((t) => clampString(t, 40))
          : ['React', 'TypeScript'],
        framework: clampString(raw.framework || 'React + Vite', 80),
        backendDependencies: Array.isArray(raw.backendDependencies)
          ? raw.backendDependencies.slice(0, 10).map((b) => clampString(b, 80))
          : [],
        availablePages: Array.isArray(raw.availablePages)
          ? raw.availablePages.slice(0, 30).map((p) => clampString(p, 60))
          : ['Home'],
        features: Array.isArray(raw.features) ? raw.features.slice(0, 12).map((f) => clampString(f, 120)) : [],
        portals: Array.isArray(raw.portals) ? raw.portals.slice(0, 6).map((p) => clampString(p, 50)) : undefined,
        thumbnailUrl: clampString(raw.thumbnailUrl || '', 300) || undefined,
        demoEngine: raw.demoEngine || 'ops-saas',
        location: clampString(raw.location || '', 120) || undefined,
        tagline: clampString(raw.tagline || '', 160) || undefined,
        theme: raw.theme || {
          primary: '#0F172A',
          secondary: '#1E293B',
          surface: '#F8FAFC',
          text: '#0F172A',
          accent: '#6D5EF9',
          isDark: false,
        },
      };
      const existingIdx = store.projects.findIndex((p) => p.id === project.id);
      if (existingIdx >= 0) {
        store.projects[existingIdx] = project;
      } else {
        store.projects.unshift(project);
      }
      await writeStore(store);
      res.json({ project });
    })
  );

  app.put(
    '/api/admin/projects/:id',
    requireAdminAuth,
    asyncHandler(async (req: Request, res: Response) => {
      const { id } = req.params;
      const raw = req.body as Partial<ProjectItem>;
      if (!isSafeUrl(raw.demoUrl) || !isSafeUrl(raw.thumbnailUrl)) {
        res.status(400).json({ error: 'URLs must use http, https, or valid relative asset paths.' });
        return;
      }
      const store = await readStore();
      const idx = store.projects.findIndex((p) => p.id === id);
      if (idx < 0) {
        res.status(404).json({ error: 'Project not found.' });
        return;
      }
      const current = store.projects[idx];
      const updated: ProjectItem = {
        ...current,
        ...raw,
        id: current.id,
        githubUrl: '',
        name: raw.name !== undefined ? clampString(raw.name, 140) : current.name,
        shortDescription:
          raw.shortDescription !== undefined ? clampString(raw.shortDescription, 300) : current.shortDescription,
        fullDescription:
          raw.fullDescription !== undefined ? clampString(raw.fullDescription, 1500) : current.fullDescription,
        demoUrl: raw.demoUrl !== undefined ? clampString(raw.demoUrl, 300) || undefined : current.demoUrl,
        thumbnailUrl: raw.thumbnailUrl !== undefined ? clampString(raw.thumbnailUrl, 300) || undefined : current.thumbnailUrl,
      };
      store.projects[idx] = updated;
      await writeStore(store);
      res.json({ project: updated });
    })
  );

  app.delete(
    '/api/admin/projects/:id',
    requireAdminAuth,
    asyncHandler(async (req: Request, res: Response) => {
      const { id } = req.params;
      const store = await readStore();
      const next = store.projects.filter((p) => p.id !== id);
      if (next.length === store.projects.length) {
        res.status(404).json({ error: 'Project not found.' });
        return;
      }
      store.projects = next;
      await writeStore(store);
      res.json({ success: true });
    })
  );

  // Admin: Update services pricing catalogue
  app.put(
    '/api/admin/services',
    requireAdminAuth,
    asyncHandler(async (req: Request, res: Response) => {
      const { services } = req.body as { services?: ServiceItem[] };
      if (!Array.isArray(services)) {
        res.status(400).json({ error: 'Invalid services list.' });
        return;
      }
      const allowedGroups = new Set([
        'Website Development',
        'Web Application Development',
        'Additional Services',
      ]);
      const sanitized: ServiceItem[] = services
        .filter((s) => s && typeof s.name === 'string' && s.name.trim().length > 0)
        .slice(0, 80)
        .map((s) => ({
          id: clampString(s.id, 64) || `svc-${crypto.randomUUID().slice(0, 8)}`,
          name: clampString(s.name, 120),
          group: allowedGroups.has(s.group) ? s.group : 'Website Development',
          startingPriceInr: Math.max(0, Math.round(Number(s.startingPriceInr) || 0)),
          priceSuffix: s.priceSuffix ? clampString(s.priceSuffix, 24) : undefined,
          isStartingFrom: s.isStartingFrom !== false,
          enabled: s.enabled !== false,
          description: s.description ? clampString(s.description, 240) : undefined,
        }));
      const store = await readStore();
      store.services = sanitized;
      await writeStore(store);
      res.json({ services: store.services });
    })
  );

  // Admin: Update calculator pricing rules
  app.put(
    '/api/admin/calculator',
    requireAdminAuth,
    asyncHandler(async (req: Request, res: Response) => {
      const { calculatorOptions } = req.body as { calculatorOptions?: CalculatorOption[] };
      if (!Array.isArray(calculatorOptions)) {
        res.status(400).json({ error: 'Invalid calculator options.' });
        return;
      }
      const allowedCategories = new Set(['websiteType', 'pageCount', 'addon']);
      const sanitized: CalculatorOption[] = calculatorOptions
        .filter((o) => o && typeof o.label === 'string' && o.label.trim().length > 0)
        .slice(0, 60)
        .map((o) => {
          const hasMonthly = o.monthlyInr !== undefined && Number(o.monthlyInr) > 0;
          return {
            id: clampString(o.id, 64) || `opt-${crypto.randomUUID().slice(0, 8)}`,
            label: clampString(o.label, 120),
            category: allowedCategories.has(o.category) ? o.category : 'addon',
            priceInr: hasMonthly ? 0 : Math.max(0, Math.round(Number(o.priceInr) || 0)),
            monthlyInr: hasMonthly ? Math.max(0, Math.round(Number(o.monthlyInr) || 0)) : undefined,
            enabled: o.enabled !== false,
            description: o.description ? clampString(o.description, 200) : undefined,
          };
        });
      const store = await readStore();
      store.calculatorOptions = sanitized;
      await writeStore(store);
      res.json({ calculatorOptions: store.calculatorOptions });
    })
  );

  // Admin: Update site content & CEO profile/picture
  app.put(
    '/api/admin/content',
    requireAdminAuth,
    asyncHandler(async (req: Request, res: Response) => {
      const { siteContent } = req.body as { siteContent?: SiteContent };
      if (!siteContent) {
        res.status(400).json({ error: 'Site content payload missing.' });
        return;
      }
      if (!isSafeImageUrl(siteContent.ceoImageUrl)) {
        res.status(400).json({
          error: 'CEO portrait must be an http/https URL, relative path, or uploaded PNG/JPG/WebP image under 500 KB.',
        });
        return;
      }
      const store = await readStore();
      const cleanedCeoImage = clampString(siteContent.ceoImageUrl, 700_000);
      store.siteContent = {
        brandName: clampString(siteContent.brandName, 40) || 'RAM',
        roleTitle: clampString(siteContent.roleTitle, 140),
        heroHeadline: clampString(siteContent.heroHeadline, 200),
        heroSubtext: clampString(siteContent.heroSubtext, 500),
        aboutHeadline: clampString(siteContent.aboutHeadline, 200),
        aboutBio: clampString(siteContent.aboutBio, 1200),
        ceoName: clampString(siteContent.ceoName, 80) || store.siteContent.ceoName || 'RAM',
        ceoRole:
          clampString(siteContent.ceoRole, 140) ||
          store.siteContent.ceoRole ||
          'Founder & CEO · Full-Stack Developer & Cybersecurity Specialist',
        ceoImageUrl:
          cleanedCeoImage ||
          '/src/assets/images/ram_portrait_editorial_1797144839241.jpg',
        contactPhoneNumber: store.siteContent.contactPhoneNumber || DEFAULT_CONTACT_PHONE,
        whatsappNumber: store.siteContent.whatsappNumber || DEFAULT_WHATSAPP_NUMBER,
        whatsappCountryCode: store.siteContent.whatsappCountryCode || DEFAULT_WHATSAPP_COUNTRY_CODE,
        whatsappDefaultMessage: store.siteContent.whatsappDefaultMessage ?? DEFAULT_WHATSAPP_MESSAGE,
        contactEmailDisplay: clampString(siteContent.contactEmailDisplay, 140),
        whatsappNumberDisplay: store.siteContent.whatsappNumberDisplay || `+91 ${DEFAULT_WHATSAPP_NUMBER}`,
        locationDisplay: clampString(siteContent.locationDisplay, 100),
        pricingDisclaimer: clampString(siteContent.pricingDisclaimer, 600),
        technologies: Array.isArray(siteContent.technologies)
          ? siteContent.technologies.slice(0, 10).map((g) => ({
              id: clampString(g.id, 50),
              title: clampString(g.title, 60),
              items: Array.isArray(g.items) ? g.items.slice(0, 25).map((i) => clampString(i, 60)) : [],
            }))
          : store.siteContent.technologies,
      };
      await writeStore(store);
      res.json({ siteContent: store.siteContent });
    })
  );

  // Admin: Independently update Contact Phone, WhatsApp Number, Country Code & Default Message
  app.put(
    '/api/admin/contact-settings',
    requireAdminAuth,
    asyncHandler(async (req: Request, res: Response) => {
      const body = req.body as {
        contactPhoneNumber?: unknown;
        whatsappNumber?: unknown;
        whatsappCountryCode?: unknown;
        whatsappDefaultMessage?: unknown;
      };

      const rawContactPhone = clampString(body?.contactPhoneNumber, 30);
      const rawWhatsapp = clampString(body?.whatsappNumber, 30);
      const countryCode = normalizeCountryCode(
        typeof body?.whatsappCountryCode === 'string' ? body.whatsappCountryCode : DEFAULT_WHATSAPP_COUNTRY_CODE,
      );
      const defaultMessage = clampString(body?.whatsappDefaultMessage, 500);

      if (!isValidPhoneNumber(rawContactPhone)) {
        res.status(400).json({ error: 'Primary Contact Number must contain 7 to 15 valid digits.' });
        return;
      }
      if (!isValidPhoneNumber(rawWhatsapp)) {
        res.status(400).json({ error: 'WhatsApp Number must contain 7 to 15 valid digits.' });
        return;
      }

      const cleanContactDigits = extractDigits(rawContactPhone);
      const normalizedWaDigits = normalizeWhatsAppDigits(rawWhatsapp, countryCode);
      const cleanLocalWhatsapp = extractDigits(rawWhatsapp);

      const store = await readStore();
      store.siteContent = {
        ...store.siteContent,
        contactPhoneNumber: cleanContactDigits,
        whatsappNumber: cleanLocalWhatsapp,
        whatsappCountryCode: countryCode,
        whatsappDefaultMessage: defaultMessage || DEFAULT_WHATSAPP_MESSAGE,
        whatsappNumberDisplay: `+${normalizedWaDigits}`,
      };
      await writeStore(store);
      res.json({
        siteContent: store.siteContent,
        normalizedWhatsappDigits: normalizedWaDigits,
      });
    })
  );

  // Admin: Update enquiry status or delete
  app.patch(
    '/api/admin/enquiries/:id',
    requireAdminAuth,
    asyncHandler(async (req: Request, res: Response) => {
      const { id } = req.params;
      const status = (req.body as { status?: EnquiryStatus })?.status;
      if (!status || !['new', 'reviewed', 'quoted', 'archived'].includes(status)) {
        res.status(400).json({ error: 'Invalid status.' });
        return;
      }
      const enq = await updateEnquiryStatusRecord(id, status);
      if (!enq) {
        res.status(404).json({ error: 'Enquiry not found.' });
        return;
      }
      res.json({ enquiry: enq });
    })
  );

  app.delete(
    '/api/admin/enquiries/:id',
    requireAdminAuth,
    asyncHandler(async (req: Request, res: Response) => {
      const { id } = req.params;
      await deleteEnquiryRecord(id);
      res.json({ success: true });
    })
  );

  // Isolated Demo Mode API
  app.use('/demo-api', createDemoApiRouter());

  // Safe JSON error handler
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error('API Error:', err instanceof Error ? err.message : err);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Internal server error.' });
    }
  });

  return app;
}
