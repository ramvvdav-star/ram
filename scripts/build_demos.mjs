import { execFile, execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);

const GH_REPOS_DIR = '/tmp/gh_repos';
const STAGE_DIR = '/tmp/demo_stage';
const SHARED_NODE_MODULES = path.join(GH_REPOS_DIR, 'node_modules');
const SANDBOX_JS = fs.readFileSync(path.resolve(process.cwd(), 'scripts/demo_sandbox_template.js'), 'utf8');

const onlyArg = process.argv.find((a) => a.startsWith('--only='));
const onlySlug = onlyArg ? onlyArg.slice('--only='.length).trim() : null;
const outArg = process.argv.find((a) => a.startsWith('--out='));
const OUT_ROOT = outArg ? path.resolve(process.cwd(), outArg.slice('--out='.length).trim()) : '/tmp/demos-dist';
const SHOULD_CLONE = process.argv.includes('--clone') || Boolean(process.env.VERCEL);
const STRICT_MODE = process.argv.includes('--strict') || Boolean(process.env.VERCEL);
const DEPS_ONLY = process.argv.includes('--deps-only');
const SKIP_EXISTING = process.argv.includes('--skip-existing');

fs.mkdirSync(GH_REPOS_DIR, { recursive: true });
fs.mkdirSync(STAGE_DIR, { recursive: true });
fs.mkdirSync(OUT_ROOT, { recursive: true });

// Mapping from reachable GitHub repo dir name to URL slug used in portfolio
const REPO_SLUGS = {
  'royal-school': 'royal-school',
  'sunand-hospital': 'sunand-hospital',
  'vikas-valley-school': 'vikas-valley-school',
  'eye-wear': 'eye-wear',
  'papa': 'papa',
  'ram-potfolio': 'ram-potfolio',
  'ips': 'ips',
  'st-school': 'st-school',
  'st-sc': 'st-sc',
  'new-dreamland': 'new-dreamland',
  'playsschool2': 'playsschool2',
  'puffins': 'puffins',
  'hospital': 'hospital',
  'srg-hospital': 'srg-hospital',
  'nursing-home': 'nursing-home',
  'storage': 'storage',
  'testbank': 'testbank',
  'paper': 'paper',
  'dhruv': 'dhruv',
  'tsugi': 'tsugi',
  'sumit-sir': 'sumit-sir',
  'esecurityin': 'esecurityin',
  'management': 'management',
  'esecurity-management': 'esecurity-management',
  'testtry': 'testtry',
};

// Repos that check isConfigured = Boolean(VITE_SUPABASE_URL && VITE_SUPABASE_ANON_KEY) before loading login
const NEEDS_DUMMY_SUPABASE_ENV = new Set(['esecurityin']);

// Shared build & client dependencies needed across the 26 GitHub demos
const SHARED_DEMO_DEPENDENCIES = {
  '@supabase/supabase-js': '^2.49.0',
  '@tailwindcss/vite': '^4.1.0',
  '@tiptap/extension-image': '^2.8.0',
  '@tiptap/extension-link': '^2.8.0',
  '@tiptap/react': '^2.8.0',
  '@tiptap/starter-kit': '^2.8.0',
  '@vitejs/plugin-react': '^4.3.4',
  autoprefixer: '^10.4.21',
  'canvas-confetti': '^1.9.4',
  clsx: '^2.1.1',
  docx: '^9.1.1',
  'file-saver': '^2.0.5',
  firebase: '^11.6.0',
  gsap: '^3.12.7',
  html2canvas: '^1.4.1',
  jspdf: '^2.5.2',
  katex: '^0.16.21',
  'lucide-react': '^0.475.0',
  motion: '^12.4.0',
  react: '^19.0.0',
  'react-dom': '^19.0.0',
  'react-router-dom': '^7.2.0',
  recharts: '^2.15.1',
  'tailwind-merge': '^3.0.2',
  tailwindcss: '^4.1.0',
  vite: '^6.2.0',
  zod: '^3.24.2',
};

async function ensureSharedDependencies() {
  const viteBin = path.join(SHARED_NODE_MODULES, '.bin', 'vite');
  const routerCheck = path.join(SHARED_NODE_MODULES, 'react-router-dom');
  const tiptapCheck = path.join(SHARED_NODE_MODULES, '@tiptap', 'react');
  if (fs.existsSync(viteBin) && fs.existsSync(routerCheck) && fs.existsSync(tiptapCheck)) {
    return viteBin;
  }

  console.log('Installing shared build dependencies for GitHub demos...');
  const pkgJson = {
    name: 'ram-portfolio-demo-builder',
    private: true,
    type: 'module',
    dependencies: SHARED_DEMO_DEPENDENCIES,
  };
  fs.writeFileSync(path.join(GH_REPOS_DIR, 'package.json'), JSON.stringify(pkgJson, null, 2), 'utf8');
  execSync('npm install --no-audit --no-fund --legacy-peer-deps', {
    cwd: GH_REPOS_DIR,
    stdio: 'inherit',
    timeout: 300000,
  });
  return viteBin;
}

async function cloneMissingRepos(repoList) {
  const missing = repoList.filter((repo) => !fs.existsSync(path.join(GH_REPOS_DIR, repo)));
  if (missing.length === 0) return;

  console.log(`Cloning ${missing.length} GitHub repositories...`);
  const CONCURRENCY = 6;
  for (let i = 0; i < missing.length; i += CONCURRENCY) {
    const batch = missing.slice(i, i + CONCURRENCY);
    await Promise.all(
      batch.map(async (repoName) => {
        const dest = path.join(GH_REPOS_DIR, repoName);
        const url = `https://github.com/ramvvdav-star/${repoName}.git`;
        await execFileAsync('git', ['clone', '--depth', '1', '--quiet', url, dest], {
          timeout: 120000,
        });
      })
    );
  }
}

function walkFiles(dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '.git' || entry.name === 'node_modules' || entry.name === 'dist') continue;
    const fp = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(fp, acc);
    else acc.push(fp);
  }
  return acc;
}

function detectAtAliasTarget(stagePath) {
  const origVite = path.join(stagePath, 'vite.config.ts');
  if (fs.existsSync(origVite)) {
    const raw = fs.readFileSync(origVite, 'utf8');
    if (/resolve\(__dirname,\s*['"]src['"]\)/.test(raw) || /resolve\(__dirname,\s*['"]\.\/src['"]\)/.test(raw)) {
      return 'src';
    }
  }
  const origTsconfig = path.join(stagePath, 'tsconfig.json');
  if (fs.existsSync(origTsconfig)) {
    const raw = fs.readFileSync(origTsconfig, 'utf8');
    if (/"@\/\*":\s*\[\s*"\.\/src\/\*"/.test(raw)) {
      return 'src';
    }
  }
  return '.';
}

function patchStageFiles(stagePath, slug) {
  const basePath = `/demos/${slug}`;

  // Remove any real .env files so no credentials can leak
  for (const envName of ['.env', '.env.local', '.env.production']) {
    const ep = path.join(stagePath, envName);
    if (fs.existsSync(ep)) fs.unlinkSync(ep);
  }

  const supaUrl = NEEDS_DUMMY_SUPABASE_ENV.has(slug) ? 'https://demo-mode.invalid' : '';
  const supaKey = NEEDS_DUMMY_SUPABASE_ENV.has(slug) ? 'demo-anon-key-disabled-000000' : '';

  fs.writeFileSync(
    path.join(stagePath, '.env'),
    `VITE_DEMO_MODE=true\nVITE_SUPABASE_URL=${supaUrl}\nVITE_SUPABASE_ANON_KEY=${supaKey}\nVITE_SITE_URL=${basePath}\n`,
    'utf8'
  );

  const files = walkFiles(stagePath);
  for (const file of files) {
    if (!/\.(tsx?|jsx?|css|html)$/.test(file)) continue;
    let content = fs.readFileSync(file, 'utf8');
    let changed = false;

    if (/\.(tsx?|jsx?)$/.test(file)) {
      // 1. Inject basename onto <BrowserRouter>
      if (content.includes('<BrowserRouter>') || content.includes('<BrowserRouter ')) {
        content = content.replace(/<BrowserRouter>/g, `<BrowserRouter basename="${basePath}">`);
        content = content.replace(/<BrowserRouter\s+(?!basename)/g, `<BrowserRouter basename="${basePath}" `);
        changed = true;
      }

      // 2. Patch pathname checks in custom context routers (SchoolContext, ExamContext, AppContext)
      if (
        (file.endsWith('SchoolContext.tsx') ||
          file.endsWith('ExamContext.tsx') ||
          file.endsWith('AppContext.tsx')) &&
        content.includes('window.location.pathname')
      ) {
        content = content.replace(
          /window\.location\.pathname/g,
          `(window.location.pathname.startsWith('${basePath}') ? (window.location.pathname.slice(${basePath.length}) || '/') : (window.location.pathname || '/'))`
        );
        changed = true;
      }
    }

    // 3. Rewrite root-relative static asset paths (/src/assets/, /assets/, /images/, /uploads/, /NEET_2026_)
    const assetPrefixes = ['/src/assets/', '/assets/', '/images/', '/uploads/', '/NEET_2026_', '/apple-touch-icon'];
    for (const prefix of assetPrefixes) {
      const escaped = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const re = new RegExp(`(['"\`])${escaped}`, 'g');
      if (re.test(content)) {
        content = content.replace(re, `$1${basePath}${prefix}`);
        changed = true;
      }
    }

    if (changed) {
      fs.writeFileSync(file, content, 'utf8');
    }
  }

  const aliasTarget = detectAtAliasTarget(stagePath);
  const outDir = path.join(OUT_ROOT, slug);
  const demoViteConfig = `
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  root: __dirname,
  base: '${basePath}/',
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'copy-unbundled-assets-demo',
      apply: 'build',
      closeBundle(error) {
        if (error) return;
        const distDir = ${JSON.stringify(outDir)};
        const srcAssets = path.resolve(__dirname, 'src/assets');
        const distAssets = path.join(distDir, 'src/assets');
        if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
          fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
        }
      },
    },
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, ${JSON.stringify(aliasTarget)}),
    },
  },
  define: {
    'import.meta.env.VITE_DEMO_MODE': JSON.stringify('true'),
    'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(${JSON.stringify(supaUrl)}),
    'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify(${JSON.stringify(supaKey)}),
  },
  build: {
    outDir: ${JSON.stringify(outDir)},
    emptyOutDir: true,
    sourcemap: false,
  },
});
`;
  fs.writeFileSync(path.join(stagePath, 'vite.demo.config.mjs'), demoViteConfig, 'utf8');
}

function injectSandboxIntoBuiltHtml(outDir, slug) {
  const htmlPath = path.join(outDir, 'index.html');
  if (!fs.existsSync(htmlPath)) return;
  let html = fs.readFileSync(htmlPath, 'utf8');
  const scriptTag = `<script>window.__DEMO_SLUG__=${JSON.stringify(slug)};\n${SANDBOX_JS}\n</script>`;
  if (html.includes('<head>')) {
    html = html.replace('<head>', `<head>\n${scriptTag}`);
  } else {
    html = `${scriptTag}\n${html}`;
  }
  fs.writeFileSync(htmlPath, html, 'utf8');
}

// Build rjha.website original Next.js frontend components + seeded content via Vite demo adapter
function buildRjhaWebsiteDemo(VITE_BIN) {
  const srcRepo = path.join(GH_REPOS_DIR, 'rjha.website');
  const slug = 'rjha-website';
  const stageRepo = path.join(STAGE_DIR, slug);
  const outDir = path.join(OUT_ROOT, slug);
  const basePath = `/demos/${slug}`;

  if (!fs.existsSync(srcRepo)) {
    return { repoName: 'rjha.website', slug, ok: false, error: 'Source repo not found' };
  }

  fs.rmSync(stageRepo, { recursive: true, force: true });
  fs.cpSync(srcRepo, stageRepo, {
    recursive: true,
    filter: (src) => !src.includes(`${path.sep}.git`) && !src.includes(`${path.sep}node_modules`),
  });
  fs.rmSync(path.join(stageRepo, 'postcss.config.js'), { force: true });
  fs.symlinkSync(SHARED_NODE_MODULES, path.join(stageRepo, 'node_modules'), 'dir');

  const shimDir = path.join(stageRepo, 'demo_shims');
  fs.mkdirSync(shimDir, { recursive: true });

  fs.writeFileSync(
    path.join(shimDir, 'next-link.tsx'),
    `import React from 'react';
import { Link as RouterLink } from 'react-router-dom';
export default function Link({ href, children, ...rest }: any) {
  const to = typeof href === 'string' ? href : href?.pathname || '/';
  return <RouterLink to={to} {...rest}>{children}</RouterLink>;
}
`,
    'utf8'
  );

  fs.writeFileSync(
    path.join(shimDir, 'next-navigation.ts'),
    `import { useNavigate, useLocation } from 'react-router-dom';
export function useRouter() {
  const navigate = useNavigate();
  return {
    push: (to: string) => navigate(to),
    replace: (to: string) => navigate(to, { replace: true }),
    back: () => navigate(-1),
    refresh: () => {},
  };
}
export function usePathname() {
  return useLocation().pathname;
}
`,
    'utf8'
  );

  fs.writeFileSync(
    path.join(shimDir, 'next-auth-react.tsx'),
    `import React, { createContext, useContext, useState } from 'react';
const AuthCtx = createContext<any>({ data: null, status: 'unauthenticated' });
export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<any>(null);
  return <AuthCtx.Provider value={{ session, setSession }}>{children}</AuthCtx.Provider>;
}
export function useSession() {
  const ctx = useContext(AuthCtx);
  return { data: ctx.session, status: ctx.session ? 'authenticated' : 'unauthenticated' };
}
export function signIn() {
  return Promise.resolve({ ok: true });
}
export function signOut() {
  return Promise.resolve();
}
`,
    'utf8'
  );

  const origCss = fs.readFileSync(path.join(stageRepo, 'app/globals.css'), 'utf8');
  const cleanedOrigCss = origCss
    .replace(/@tailwind\s+base;\s*/g, '')
    .replace(/@tailwind\s+components;\s*/g, '')
    .replace(/@tailwind\s+utilities;\s*/g, '');

  fs.writeFileSync(
    path.join(stageRepo, 'demo-entry.css'),
    `@import "tailwindcss";

@theme {
  --color-void: #07090A;
  --color-panel: #0D1113;
  --color-rail: #12181A;
  --color-phosphor: #39FF9C;
  --color-phosphor-dim: #1F7A54;
  --color-amber: #FFB454;
  --color-signal: #4FC3FF;
  --color-ink: #E6EDEC;
  --color-mute: #7A8887;
  --color-wire: #1D2626;
  --font-display: "JetBrains Mono", monospace;
  --font-mono: "IBM Plex Mono", monospace;
  --font-body: "Inter", sans-serif;
}

.bg-grid {
  background-image: linear-gradient(rgba(57, 255, 156, 0.06) 1px, transparent 1px),
    linear-gradient(90deg, rgba(57, 255, 156, 0.06) 1px, transparent 1px);
  background-size: 38px 38px;
}

${cleanedOrigCss}
`,
    'utf8'
  );

  const navPath = path.join(stageRepo, 'components/Navbar.tsx');
  if (fs.existsSync(navPath)) {
    let nav = fs.readFileSync(navPath, 'utf8');
    nav = nav.replace(/href="\/#([a-zA-Z0-9_-]+)"/g, `href="${basePath}/#$1"`);
    fs.writeFileSync(navPath, nav, 'utf8');
  }

  fs.writeFileSync(
    path.join(stageRepo, 'demo-main.tsx'),
    `import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, Navigate, useParams } from 'react-router-dom';
import './demo-entry.css';
import Navbar from './components/Navbar';
import ScrollRail from './components/ScrollRail';
import Hero from './components/sections/Hero';
import WidgetsBar from './components/sections/WidgetsBar';
import About from './components/sections/About';
import Projects from './components/sections/Projects';
import SkillsMatrix from './components/sections/SkillsMatrix';
import Timeline from './components/sections/Timeline';
import BlogPreview from './components/sections/BlogPreview';
import AboutContent from './components/AboutContent';
import BlogGridClient from './components/BlogGridClient';
import ContactPage from './app/contact/page';
import LoginPage from './app/login/page';

const SEED_HERO = {
  eyebrow: 'SYSTEM STATUS: BUILDING',
  line1: 'Hi, I am Ram.',
  line2: 'Something big is coming soon.',
  subtext: 'Just a curious founder, breaking things on purpose so I can learn how they work.',
};
const SEED_ABOUT = {
  heading: 'Background',
  body: "12th pass. Still struggling, still figuring it out — and genuinely okay with that. What I lack in formal credentials I try to make up for in curiosity: I spend my time poking at systems, breaking things on purpose, and learning ethical hacking the hard way.",
  focusAreas: ['Ethical Hacking', 'Still Learning', 'Network Security', 'Figuring It Out'],
};
const SEED_PROJECTS = [
  { title: 'This Website', status: 'In progress', progress: 55, description: 'Replacing the placeholder with the full build — you are looking at it.' },
  { title: 'Cybersecurity Skills', status: 'In progress', progress: 40, description: 'Daily practice: labs, CTFs, and breaking my own test setups.' },
  { title: 'The Big Thing', status: 'Planned', progress: 10, description: "What's actually coming soon. Stay tuned." },
];
const SEED_SKILLS = [
  { name: 'Linux', level: 80 },
  { name: 'Networking', level: 70 },
  { name: 'AWS', level: 55 },
  { name: 'Web App Pentesting', level: 65 },
  { name: 'Still Googling Things', level: 95 },
];
const SEED_TIMELINE = [
  { date: 'Q3 2026', label: 'Placeholder site live', done: true },
  { date: 'Q4 2026', label: 'Full site + blog engine launch', done: false },
  { date: 'Q1 2027', label: 'Admin portal + CMS in production', done: false },
  { date: 'Q2 2027', label: 'The big thing launches', done: false },
];
const SEED_POSTS = [
  {
    slug: 'building-in-public-zero-to-production',
    title: 'Building In Public: Breaking My Own Test Lab',
    excerpt: 'Notes from auditing Express routes, rate limits, and Linux hardening scripts in an isolated sandbox.',
    category: 'Security Log',
    coverImage: null,
    publishedAt: new Date('2026-11-12'),
    contentHtml: '<p>Every vulnerability I uncover starts by mapping assumptions: trust boundaries, rate-limit keys, and session invalidation paths.</p><p>In demo mode, the Prisma/PostgreSQL blog database is cleanly isolated using the exact seed data from <code>prisma/seed.js</code>.</p>',
  },
  {
    slug: 'network-lab-notes-nmap-to-owasp',
    title: 'Field Notes: From Nmap Enumeration to OWASP Validation',
    excerpt: 'Structured checklists for auditing school portals, healthcare dashboards, and REST endpoints before launch.',
    category: 'Engineering',
    coverImage: null,
    publishedAt: new Date('2026-10-28'),
    contentHtml: '<p>Systematic enumeration catches misconfigured CORS headers, leaky error traces, and missing authorization middleware early.</p>',
  },
];

function HomePageDemo() {
  return (
    <main className="relative">
      <Navbar />
      <ScrollRail />
      <Hero content={SEED_HERO} />
      <WidgetsBar />
      <About content={SEED_ABOUT} />
      <Projects content={SEED_PROJECTS} />
      <SkillsMatrix content={SEED_SKILLS} />
      <Timeline content={SEED_TIMELINE} />
      <BlogPreview posts={SEED_POSTS} />
      <footer className="border-t border-wire bg-void py-10 text-center font-mono text-xs text-mute">
        © {new Date().getFullYear()} Ram · Just a curious founder · ramdvdav@gmail.com
      </footer>
    </main>
  );
}

function AboutPageDemo() {
  return (
    <main className="min-h-screen bg-void pb-24 pt-32">
      <Navbar />
      <AboutContent about={SEED_ABOUT} />
    </main>
  );
}

function BlogListDemo() {
  const categories = Array.from(new Set(SEED_POSTS.map((p) => p.category))).sort();
  return (
    <main className="min-h-screen bg-void pb-24 pt-32">
      <Navbar />
      <div className="mx-auto max-w-5xl px-6">
        <p className="mb-3 font-mono text-xs tracking-[0.3em] text-phosphor">BUILD_LOG</p>
        <h1 className="font-display text-4xl font-bold text-ink">All updates</h1>
        <p className="mt-3 max-w-xl text-mute mb-10">
          Notes on being a curious founder, security research, and progress toward the full site launch.
        </p>
        <BlogGridClient posts={SEED_POSTS as any} categories={categories} />
      </div>
    </main>
  );
}

function BlogDetailDemo() {
  const { slug } = useParams();
  const post = SEED_POSTS.find((p) => p.slug === slug) || SEED_POSTS[0];
  return (
    <main className="min-h-screen bg-void pb-24 pt-32">
      <Navbar />
      <article className="mx-auto max-w-2xl px-6">
        <span className="font-mono text-xs tracking-wide text-amber">{post.category.toUpperCase()}</span>
        <h1 className="mt-3 font-display text-3xl font-bold text-ink sm:text-4xl">{post.title}</h1>
        <div className="mt-8 space-y-4 text-mute leading-relaxed" dangerouslySetInnerHTML={{ __html: post.contentHtml }} />
      </article>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(
  <BrowserRouter basename="${basePath}">
    <Routes>
      <Route path="/" element={<HomePageDemo />} />
      <Route path="/about" element={<AboutPageDemo />} />
      <Route path="/blog" element={<BlogListDemo />} />
      <Route path="/blog/:slug" element={<BlogDetailDemo />} />
      <Route path="/contact" element={<ContactPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  </BrowserRouter>
);
`,
    'utf8'
  );

  fs.writeFileSync(
    path.join(stageRepo, 'index.html'),
    `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Ram — Something Big is Coming Soon</title>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;700;800&display=swap" rel="stylesheet" />
  </head>
  <body class="font-body antialiased">
    <div id="root"></div>
    <script type="module" src="/demo-main.tsx"></script>
  </body>
</html>
`,
    'utf8'
  );

  fs.writeFileSync(
    path.join(stageRepo, 'vite.demo.config.mjs'),
    `import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  root: __dirname,
  base: '${basePath}/',
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': __dirname,
      'next/link': path.resolve(__dirname, 'demo_shims/next-link.tsx'),
      'next/navigation': path.resolve(__dirname, 'demo_shims/next-navigation.ts'),
      'next-auth/react': path.resolve(__dirname, 'demo_shims/next-auth-react.tsx'),
    },
  },
  build: {
    outDir: ${JSON.stringify(outDir)},
    emptyOutDir: true,
    sourcemap: false,
  },
});
`,
    'utf8'
  );

  try {
    execSync(`"${VITE_BIN}" build --config "${path.join(stageRepo, 'vite.demo.config.mjs')}"`, {
      cwd: stageRepo,
      stdio: 'pipe',
      timeout: 60000,
    });
    injectSandboxIntoBuiltHtml(outDir, slug);
    console.log(`BUILT [OK] rjha.website -> /demos/${slug}/`);
    return { repoName: 'rjha.website', slug, ok: true };
  } catch (err) {
    const stderr = err.stderr ? err.stderr.toString().slice(-600) : err.message;
    console.error(`BUILD [FAIL] rjha.website: ${stderr}`);
    return { repoName: 'rjha.website', slug, ok: false, error: stderr };
  }
}

async function main() {
  const VITE_BIN = await ensureSharedDependencies();
  if (DEPS_ONLY) {
    console.log('Shared demo dependencies ready.');
    return;
  }

  let targetRepos = Object.entries(REPO_SLUGS).filter(([, slug]) => !onlySlug || slug === onlySlug);
  let buildRjha = !onlySlug || onlySlug === 'rjha-website';

  if (SKIP_EXISTING) {
    targetRepos = targetRepos.filter(([, slug]) => !fs.existsSync(path.join(OUT_ROOT, slug, 'index.html')));
    if (buildRjha && fs.existsSync(path.join(OUT_ROOT, 'rjha-website', 'index.html'))) {
      buildRjha = false;
    }
  }

  const reposToClone = targetRepos.map(([repoName]) => repoName);
  if (buildRjha) {
    reposToClone.push('rjha.website');
  }

  if (SHOULD_CLONE && reposToClone.length > 0) {
    await cloneMissingRepos(reposToClone);
  }

  const results = [];

  for (const [repoName, slug] of targetRepos) {
    const srcRepo = path.join(GH_REPOS_DIR, repoName);
    const stageRepo = path.join(STAGE_DIR, slug);
    const outDir = path.join(OUT_ROOT, slug);

    if (!fs.existsSync(srcRepo)) {
      results.push({ repoName, slug, ok: false, error: 'Source repo not found in /tmp/gh_repos' });
      continue;
    }

    fs.rmSync(stageRepo, { recursive: true, force: true });
    fs.cpSync(srcRepo, stageRepo, {
      recursive: true,
      filter: (src) => !src.includes(`${path.sep}.git`) && !src.includes(`${path.sep}node_modules`),
    });

    const stageNm = path.join(stageRepo, 'node_modules');
    if (!fs.existsSync(stageNm)) {
      fs.symlinkSync(SHARED_NODE_MODULES, stageNm, 'dir');
    }

    patchStageFiles(stageRepo, slug);

    try {
      const cfgPath = path.join(stageRepo, 'vite.demo.config.mjs');
      execSync(`"${VITE_BIN}" build --config "${cfgPath}"`, {
        cwd: stageRepo,
        stdio: 'pipe',
        timeout: 60000,
      });
      injectSandboxIntoBuiltHtml(outDir, slug);
      results.push({ repoName, slug, ok: true });
      console.log(`BUILT [OK] ${repoName} -> /demos/${slug}/`);
    } catch (err) {
      const stderr = err.stderr ? err.stderr.toString().slice(-600) : err.message;
      results.push({ repoName, slug, ok: false, error: stderr });
      console.error(`BUILD [FAIL] ${repoName}: ${stderr}`);
    }
  }

  if (buildRjha) {
    results.push(buildRjhaWebsiteDemo(VITE_BIN));
  }

  fs.writeFileSync('/tmp/demo_build_results.json', JSON.stringify(results, null, 2));
  const okCount = results.filter((r) => r.ok).length;
  console.log(`\nSummary: ${okCount}/${results.length} GitHub repos built cleanly into ${OUT_ROOT}.`);

  if (STRICT_MODE && okCount < results.length) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
