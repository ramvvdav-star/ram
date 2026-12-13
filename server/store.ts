import fs from 'fs';
import path from 'path';
import { SEED_PORTFOLIO_DATA } from '../src/data/seedPortfolio.ts';
import type { EnquiryItem, PortfolioDataState } from '../src/types/portfolio.ts';

export interface AdminCredentialRecord {
  salt: string;
  hash: string;
  createdAt: string;
}

export interface StoreSchema extends PortfolioDataState {
  enquiries: EnquiryItem[];
  adminAuth: AdminCredentialRecord | null;
}

export type StorageMode = 'kv' | 'ephemeral-tmp' | 'local-file';

const KV_KEY = 'ram_portfolio_store_v1';

function getKvConfig(): { url: string; token: string } | null {
  const url = (process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '').trim();
  const token = (process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '').trim();
  if (url && token) {
    return { url: url.replace(/\/+$/, ''), token };
  }
  return null;
}

function getFileStorePaths(): { dataDir: string; storePath: string; isEphemeral: boolean } {
  const isVercel = Boolean(process.env.VERCEL);
  if (isVercel) {
    const dataDir = '/tmp/ram_portfolio_data';
    return { dataDir, storePath: path.join(dataDir, 'portfolio_store.json'), isEphemeral: true };
  }
  const dataDir = path.resolve(process.cwd(), 'data');
  return { dataDir, storePath: path.join(dataDir, 'portfolio_store.json'), isEphemeral: false };
}

export function getStoreStorageInfo(): { mode: StorageMode } {
  if (getKvConfig()) return { mode: 'kv' };
  return { mode: getFileStorePaths().isEphemeral ? 'ephemeral-tmp' : 'local-file' };
}

function buildInitialStore(): StoreSchema {
  return {
    projects: structuredClone(SEED_PORTFOLIO_DATA.projects),
    services: structuredClone(SEED_PORTFOLIO_DATA.services),
    calculatorOptions: structuredClone(SEED_PORTFOLIO_DATA.calculatorOptions),
    siteContent: structuredClone(SEED_PORTFOLIO_DATA.siteContent),
    enquiries: [],
    adminAuth: null,
  };
}

function normalizeStore(parsed: Partial<StoreSchema> | null | undefined): StoreSchema {
  const initial = buildInitialStore();
  if (!parsed || typeof parsed !== 'object') return initial;
  return {
    projects: Array.isArray(parsed.projects) && parsed.projects.length > 0 ? parsed.projects : initial.projects,
    services: Array.isArray(parsed.services) && parsed.services.length > 0 ? parsed.services : initial.services,
    calculatorOptions:
      Array.isArray(parsed.calculatorOptions) && parsed.calculatorOptions.length > 0
        ? parsed.calculatorOptions
        : initial.calculatorOptions,
    siteContent: parsed.siteContent ? parsed.siteContent : initial.siteContent,
    enquiries: Array.isArray(parsed.enquiries) ? parsed.enquiries : [],
    adminAuth: parsed.adminAuth ?? null,
  };
}

let cachedLocalStore: StoreSchema | null = null;

async function readFromKv(kv: { url: string; token: string }): Promise<StoreSchema | null> {
  try {
    const res = await fetch(`${kv.url}/get/${encodeURIComponent(KV_KEY)}`, {
      headers: { Authorization: `Bearer ${kv.token}` },
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { result?: string | StoreSchema | null };
    if (!data || data.result === null || data.result === undefined) {
      return null;
    }
    const parsed = typeof data.result === 'string' ? (JSON.parse(data.result) as Partial<StoreSchema>) : data.result;
    return normalizeStore(parsed);
  } catch {
    return null;
  }
}

async function writeToKv(kv: { url: string; token: string }, next: StoreSchema): Promise<boolean> {
  try {
    const res = await fetch(`${kv.url}/set/${encodeURIComponent(KV_KEY)}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${kv.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(JSON.stringify(next)),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function readStore(): Promise<StoreSchema> {
  const kv = getKvConfig();
  if (kv) {
    const remote = await readFromKv(kv);
    if (remote) return remote;
    const initial = buildInitialStore();
    await writeToKv(kv, initial);
    return initial;
  }

  if (cachedLocalStore) {
    return cachedLocalStore;
  }

  const { dataDir, storePath } = getFileStorePaths();
  try {
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    if (!fs.existsSync(storePath)) {
      const initial = buildInitialStore();
      fs.writeFileSync(storePath, JSON.stringify(initial, null, 2), 'utf8');
      cachedLocalStore = initial;
      return cachedLocalStore;
    }
    const raw = fs.readFileSync(storePath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreSchema>;
    cachedLocalStore = normalizeStore(parsed);
    return cachedLocalStore;
  } catch {
    const fallback = buildInitialStore();
    cachedLocalStore = fallback;
    return cachedLocalStore;
  }
}

export async function writeStore(next: StoreSchema): Promise<void> {
  const kv = getKvConfig();
  if (kv) {
    const ok = await writeToKv(kv, next);
    if (ok) return;
  }

  cachedLocalStore = next;
  const { dataDir, storePath } = getFileStorePaths();
  try {
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    const tmpPath = `${storePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(next, null, 2), 'utf8');
    fs.renameSync(tmpPath, storePath);
  } catch {
    // Keep cachedLocalStore updated even if underlying filesystem is read-only
  }
}
