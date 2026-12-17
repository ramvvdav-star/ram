import fs from 'fs';
import path from 'path';
import { Pool } from 'pg';
import { SEED_PORTFOLIO_DATA } from '../src/data/seedPortfolio.ts';
import type { EnquiryItem, EnquiryStatus, PortfolioDataState } from '../src/types/portfolio.ts';

export interface AdminCredentialRecord {
  salt: string;
  hash: string;
  createdAt: string;
}

export interface StoreSchema extends PortfolioDataState {
  enquiries: EnquiryItem[];
  adminAuth: AdminCredentialRecord | null;
}

export type StorageMode = 'postgres' | 'kv' | 'ephemeral-tmp' | 'local-file';

const KV_KEY = 'ram_portfolio_store_v1';

function getPostgresUrl(): string | null {
  const url = (
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    ''
  ).trim();
  return url || null;
}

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

export function getStoreStorageInfo(): { mode: StorageMode; isPersistent: boolean } {
  if (getPostgresUrl()) return { mode: 'postgres', isPersistent: true };
  if (getKvConfig()) return { mode: 'kv', isPersistent: true };
  const filePaths = getFileStorePaths();
  return {
    mode: filePaths.isEphemeral ? 'ephemeral-tmp' : 'local-file',
    isPersistent: !filePaths.isEphemeral,
  };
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

  const projects =
    Array.isArray(parsed.projects) && parsed.projects.length > 0
      ? parsed.projects.map((p) => {
          const isLegacyUnavailable = p.demoEngine === 'unavailable' || !p.demoUrl;
          return {
            ...p,
            githubUrl: '',
            visible: isLegacyUnavailable ? false : p.visible,
          };
        })
      : initial.projects;

  const mergedSiteContent = parsed.siteContent
    ? {
        ...initial.siteContent,
        ...parsed.siteContent,
        contactPhoneNumber:
          parsed.siteContent.contactPhoneNumber?.trim() || initial.siteContent.contactPhoneNumber,
        whatsappNumber: parsed.siteContent.whatsappNumber?.trim() || initial.siteContent.whatsappNumber,
        whatsappCountryCode:
          parsed.siteContent.whatsappCountryCode?.trim() || initial.siteContent.whatsappCountryCode,
        whatsappDefaultMessage:
          parsed.siteContent.whatsappDefaultMessage !== undefined
            ? parsed.siteContent.whatsappDefaultMessage
            : initial.siteContent.whatsappDefaultMessage,
        whatsappNumberDisplay:
          parsed.siteContent.whatsappNumberDisplay && !parsed.siteContent.whatsappNumberDisplay.includes('98XXX')
            ? parsed.siteContent.whatsappNumberDisplay
            : initial.siteContent.whatsappNumberDisplay,
      }
    : initial.siteContent;

  return {
    projects,
    services: Array.isArray(parsed.services) && parsed.services.length > 0 ? parsed.services : initial.services,
    calculatorOptions:
      Array.isArray(parsed.calculatorOptions) && parsed.calculatorOptions.length > 0
        ? parsed.calculatorOptions
        : initial.calculatorOptions,
    siteContent: mergedSiteContent,
    enquiries: Array.isArray(parsed.enquiries) ? parsed.enquiries : [],
    adminAuth: parsed.adminAuth ?? null,
  };
}

// ---------- PostgreSQL Backend ----------
let pgPool: Pool | null = null;
let pgSchemaPromise: Promise<void> | null = null;

function getPgPool(): Pool | null {
  const connStr = getPostgresUrl();
  if (!connStr) return null;
  if (!pgPool) {
    const isLocal = connStr.includes('localhost') || connStr.includes('127.0.0.1');
    pgPool = new Pool({
      connectionString: connStr,
      max: 5,
      ssl: isLocal ? false : { rejectUnauthorized: false },
    });
  }
  return pgPool;
}

async function ensurePgSchema(pool: Pool): Promise<void> {
  if (!pgSchemaPromise) {
    pgSchemaPromise = (async () => {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS portfolio_store (
          id TEXT PRIMARY KEY,
          payload JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS portfolio_enquiries (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          organization TEXT NOT NULL,
          email TEXT NOT NULL,
          phone TEXT NOT NULL DEFAULT '',
          project_type TEXT NOT NULL,
          estimated_budget TEXT NOT NULL,
          description TEXT NOT NULL,
          selected_services JSONB NOT NULL DEFAULT '[]'::jsonb,
          calculated_estimate_inr INTEGER,
          status TEXT NOT NULL DEFAULT 'new',
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `);
    })();
  }
  return pgSchemaPromise;
}

async function readFromPostgres(pool: Pool): Promise<StoreSchema> {
  await ensurePgSchema(pool);
  const storeRes = await pool.query<{ payload: Partial<StoreSchema> }>(
    'SELECT payload FROM portfolio_store WHERE id = $1 LIMIT 1',
    ['main']
  );

  let base: StoreSchema;
  if (storeRes.rows.length > 0 && storeRes.rows[0].payload) {
    base = normalizeStore(storeRes.rows[0].payload);
  } else {
    base = buildInitialStore();
    await pool.query(
      'INSERT INTO portfolio_store (id, payload, updated_at) VALUES ($1, $2::jsonb, NOW()) ON CONFLICT (id) DO NOTHING',
      ['main', JSON.stringify({ ...base, enquiries: [] })]
    );
  }

  const enqRes = await pool.query<{
    id: string;
    name: string;
    organization: string;
    email: string;
    phone: string;
    project_type: string;
    estimated_budget: string;
    description: string;
    selected_services: string[];
    calculated_estimate_inr: number | null;
    status: EnquiryStatus;
    created_at: Date | string;
  }>(
    `SELECT id, name, organization, email, phone, project_type, estimated_budget, description,
            selected_services, calculated_estimate_inr, status, created_at
       FROM portfolio_enquiries
      ORDER BY created_at DESC
      LIMIT 500`
  );

  base.enquiries = enqRes.rows.map((r) => ({
    id: r.id,
    name: r.name,
    organization: r.organization,
    email: r.email,
    phone: r.phone || '',
    projectType: r.project_type,
    estimatedBudget: r.estimated_budget,
    description: r.description,
    selectedServices: Array.isArray(r.selected_services) ? r.selected_services : [],
    calculatedEstimateInr: r.calculated_estimate_inr ?? undefined,
    status: r.status || 'new',
    createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
  }));

  return base;
}

async function writeToPostgres(pool: Pool, next: StoreSchema): Promise<void> {
  await ensurePgSchema(pool);
  const payloadWithoutEnquiries = {
    projects: next.projects,
    services: next.services,
    calculatorOptions: next.calculatorOptions,
    siteContent: next.siteContent,
    adminAuth: next.adminAuth,
  };
  await pool.query(
    `INSERT INTO portfolio_store (id, payload, updated_at)
     VALUES ($1, $2::jsonb, NOW())
     ON CONFLICT (id) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()`,
    ['main', JSON.stringify(payloadWithoutEnquiries)]
  );
}

export async function insertEnquiryRecord(enquiry: EnquiryItem): Promise<void> {
  const pool = getPgPool();
  if (pool) {
    await ensurePgSchema(pool);
    await pool.query(
      `INSERT INTO portfolio_enquiries (
        id, name, organization, email, phone, project_type, estimated_budget,
        description, selected_services, calculated_estimate_inr, status, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10, $11, $12::timestamptz)`,
      [
        enquiry.id,
        enquiry.name,
        enquiry.organization,
        enquiry.email,
        enquiry.phone,
        enquiry.projectType,
        enquiry.estimatedBudget,
        enquiry.description,
        JSON.stringify(enquiry.selectedServices || []),
        enquiry.calculatedEstimateInr ?? null,
        enquiry.status,
        enquiry.createdAt,
      ]
    );
    return;
  }
  const store = await readStore();
  store.enquiries.unshift(enquiry);
  await writeStore(store);
}

export async function updateEnquiryStatusRecord(id: string, status: EnquiryStatus): Promise<EnquiryItem | null> {
  const pool = getPgPool();
  if (pool) {
    await ensurePgSchema(pool);
    const res = await pool.query<{ id: string }>(
      'UPDATE portfolio_enquiries SET status = $2 WHERE id = $1 RETURNING id',
      [id, status]
    );
    if (res.rows.length === 0) return null;
    const store = await readFromPostgres(pool);
    return store.enquiries.find((e) => e.id === id) || null;
  }
  const store = await readStore();
  const enq = store.enquiries.find((e) => e.id === id);
  if (!enq) return null;
  enq.status = status;
  await writeStore(store);
  return enq;
}

export async function deleteEnquiryRecord(id: string): Promise<void> {
  const pool = getPgPool();
  if (pool) {
    await ensurePgSchema(pool);
    await pool.query('DELETE FROM portfolio_enquiries WHERE id = $1', [id]);
    return;
  }
  const store = await readStore();
  store.enquiries = store.enquiries.filter((e) => e.id !== id);
  await writeStore(store);
}

// ---------- KV Backend ----------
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

let cachedLocalStore: StoreSchema | null = null;

export async function readStore(): Promise<StoreSchema> {
  const pool = getPgPool();
  if (pool) {
    return readFromPostgres(pool);
  }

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
  const pool = getPgPool();
  if (pool) {
    await writeToPostgres(pool, next);
    return;
  }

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
