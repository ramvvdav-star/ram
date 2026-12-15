import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export const VALID_DEMO_SLUGS = new Set([
  'royal-school',
  'sunand-hospital',
  'vikas-valley-school',
  'eye-wear',
  'papa',
  'ram-potfolio',
  'ips',
  'st-school',
  'st-sc',
  'new-dreamland',
  'playsschool2',
  'puffins',
  'hospital',
  'srg-hospital',
  'nursing-home',
  'storage',
  'testbank',
  'paper',
  'dhruv',
  'tsugi',
  'sumit-sir',
  'esecurityin',
  'management',
  'esecurity-management',
  'testtry',
  'rjha-website',
]);

const BUILD_SCRIPT = path.resolve(process.cwd(), 'scripts', 'build_demos.mjs');
const SHARED_VITE = '/tmp/gh_repos/node_modules/.bin/vite';

let depsPromise: Promise<void> | null = null;
const inFlightBuilds = new Map<string, Promise<boolean>>();
let backgroundStarted = false;

function ensureDepsReady(): Promise<void> {
  if (fs.existsSync(SHARED_VITE)) {
    return Promise.resolve();
  }
  if (!depsPromise) {
    depsPromise = execFileAsync('node', [BUILD_SCRIPT, '--deps-only'], {
      cwd: process.cwd(),
      timeout: 300000,
    })
      .then(() => undefined)
      .catch((err) => {
        depsPromise = null;
        throw err;
      });
  }
  return depsPromise;
}

export function isValidDemoSlug(slug: string): boolean {
  return VALID_DEMO_SLUGS.has(slug);
}

export function isDemoBuilt(demosRoot: string, slug: string): boolean {
  return fs.existsSync(path.join(demosRoot, slug, 'index.html'));
}

export async function ensureDemoBuilt(demosRoot: string, slug: string): Promise<boolean> {
  if (!isValidDemoSlug(slug)) return false;
  if (isDemoBuilt(demosRoot, slug)) return true;
  if (!fs.existsSync(BUILD_SCRIPT)) return false;

  const existing = inFlightBuilds.get(slug);
  if (existing) return existing;

  const promise = (async () => {
    try {
      await ensureDepsReady();
      if (isDemoBuilt(demosRoot, slug)) return true;
      await execFileAsync(
        'node',
        [BUILD_SCRIPT, '--clone', `--only=${slug}`, `--out=${demosRoot}`],
        {
          cwd: process.cwd(),
          timeout: 180000,
        }
      );
      return isDemoBuilt(demosRoot, slug);
    } catch (err) {
      console.error(`Auto-build failed for demo "${slug}":`, err instanceof Error ? err.message : err);
      return false;
    } finally {
      inFlightBuilds.delete(slug);
    }
  })();

  inFlightBuilds.set(slug, promise);
  return promise;
}

export function warmAllDemosInBackground(demosRoot: string): void {
  if (backgroundStarted || !fs.existsSync(BUILD_SCRIPT)) return;
  backgroundStarted = true;

  const missing = [...VALID_DEMO_SLUGS].filter((slug) => !isDemoBuilt(demosRoot, slug));
  if (missing.length === 0) return;

  setTimeout(async () => {
    try {
      await ensureDepsReady();
      for (const slug of missing) {
        if (!isDemoBuilt(demosRoot, slug)) {
          await ensureDemoBuilt(demosRoot, slug);
        }
      }
    } catch (err) {
      console.error('Background demo warm-up error:', err instanceof Error ? err.message : err);
    }
  }, 1000);
}
