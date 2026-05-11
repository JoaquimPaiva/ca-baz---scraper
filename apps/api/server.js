import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import mysql from 'mysql2/promise';
import { createClient } from '@supabase/supabase-js';

const PORT = Number(process.env.PORT || 3002);
const HOST = process.env.HOST || '0.0.0.0';
const __filename = fileURLToPath(import.meta.url);
const __dirname = resolve(__filename, '..');
const PROJECT_ROOT = resolve(__dirname, '..', '..');
const ADMIN_DIST_DIR = resolve(PROJECT_ROOT, 'apps', 'admin', 'dist');
const ADMIN_PUBLIC_DIR = resolve(PROJECT_ROOT, 'apps', 'admin', 'public');
const INGESTION_DIR = resolve(PROJECT_ROOT, 'services', 'ingestion', 'continente', 'data');
const CONTINENTE_WORKDIR = resolve(PROJECT_ROOT, 'services', 'ingestion', 'continente');
const PINGODOCE_WORKDIR = resolve(PROJECT_ROOT, 'services', 'ingestion', 'pingodoce');
const RESILIENT_WORKDIR = resolve(PROJECT_ROOT, 'services', 'ingestion', 'resilient');
const jobs = new Map();
let dbPool = null;
let supabaseAdminClient = null;

function loadProjectEnv() {
  const envPath = resolve(PROJECT_ROOT, '.env');
  if (!existsSync(envPath)) return;
  const content = readFileSync(envPath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    process.env[key] = value;
  }
}

function getDbPool() {
  if (dbPool) return dbPool;
  loadProjectEnv();
  dbPool = mysql.createPool({
    host: process.env.MYSQL_HOST || '127.0.0.1',
    port: Number(process.env.MYSQL_PORT || '3306'),
    user: process.env.MYSQL_USER || 'root',
    password: process.env.MYSQL_PASSWORD || 'root',
    database: process.env.MYSQL_DATABASE || 'cabaz',
    waitForConnections: true,
    connectionLimit: Number(process.env.MYSQL_POOL_SIZE || '10')
  });
  return dbPool;
}

function getSupabaseAdminClient() {
  if (supabaseAdminClient) return supabaseAdminClient;
  loadProjectEnv();
  const url = String(process.env.SUPABASE_URL || '').trim();
  const key = String(process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY || '').trim();
  if (!url || !key) return null;
  supabaseAdminClient = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return supabaseAdminClient;
}

function requireAdmin(req) {
  loadProjectEnv();
  const expected = String(process.env.ADMIN_API_KEY || '').trim();
  if (!expected) return { error: 'ADMIN_API_KEY em falta no .env' };
  const token = readBearerToken(req);
  if (!token || token !== expected) return { error: 'Sem permissões.' };
  return { ok: true };
}

function toNull(v) {
  const s = String(v ?? '').trim();
  return s ? s : null;
}

function toNumOrNull(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function toIsoOrNull(v) {
  if (!v) return null;
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

async function syncProductsToSupabase({ retailers, since, batchSize, maxBatches }) {
  const supabase = getSupabaseAdminClient();
  if (!supabase) throw new Error('SUPABASE_URL ou SUPABASE_SERVICE_ROLE_KEY em falta no .env');

  const pool = getDbPool();
  const where = [];
  const params = [];
  if (Array.isArray(retailers) && retailers.length) {
    where.push(`retailer IN (${retailers.map(() => '?').join(',')})`);
    params.push(...retailers);
  }
  if (since) {
    where.push(`scraped_at >= ?`);
    params.push(since);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const size = Math.min(1000, Math.max(50, Number(batchSize || 500)));
  const batches = Math.min(5000, Math.max(1, Number(maxBatches || 999999)));

  let offset = 0;
  let upserted = 0;
  let scanned = 0;
  let lastScrapedAt = null;

  for (let i = 0; i < batches; i++) {
    const [rows] = await pool.query(
      `SELECT
        retailer,url,source_product_id,sku,ean,name,description,brand,
        category,subcategory,category_l1,category_l2,category_l3,
        price,old_price,discount,pre_discount_price,unit_price,measurement_unit,currency,image_url,availability,
        scraped_at,created_at,updated_at
       FROM products
       ${whereSql}
       ORDER BY scraped_at DESC
       LIMIT ? OFFSET ?`,
      [...params, size, offset]
    );
    const list = Array.isArray(rows) ? rows : [];
    if (!list.length) break;

    scanned += list.length;
    offset += list.length;
    lastScrapedAt = list[0]?.scraped_at ?? lastScrapedAt;

    const payload = list.map((r) => ({
      retailer: toNull(r.retailer),
      url: toNull(r.url),
      source_product_id: toNull(r.source_product_id),
      sku: toNull(r.sku),
      ean: toNull(r.ean),
      name: toNull(r.name),
      description: toNull(r.description),
      brand: toNull(r.brand),
      category: toNull(r.category),
      subcategory: toNull(r.subcategory),
      category_l1: toNull(r.category_l1),
      category_l2: toNull(r.category_l2),
      category_l3: toNull(r.category_l3),
      price: toNumOrNull(r.price),
      old_price: toNumOrNull(r.old_price),
      discount: toNumOrNull(r.discount),
      pre_discount_price: toNumOrNull(r.pre_discount_price),
      unit_price: toNumOrNull(r.unit_price),
      measurement_unit: toNull(r.measurement_unit),
      currency: toNull(r.currency),
      image_url: toNull(r.image_url),
      availability: toNull(r.availability),
      scraped_at: toIsoOrNull(r.scraped_at),
      created_at: toIsoOrNull(r.created_at),
      updated_at: toIsoOrNull(r.updated_at),
    }));

    const { error } = await supabase.from('products').upsert(payload, { onConflict: 'retailer,url' });
    if (error) throw new Error(error.message);
    upserted += payload.length;
  }

  return {
    scanned,
    upserted,
    last_scraped_at: toIsoOrNull(lastScrapedAt),
  };
}

const RETAILERS = [
  { id: 'continente', priceFactor: 1.0 },
  { id: 'pingodoce', priceFactor: 1.03 },
  { id: 'auchan', priceFactor: 0.98 },
  { id: 'aldi', priceFactor: 1.01 }
];

function json(res, statusCode, data) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization'
  });
  res.end(JSON.stringify(data, null, 2));
}

async function ensureAuthTables(pool) {
  await pool.query(
    `CREATE TABLE IF NOT EXISTS users (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      email VARCHAR(255) NOT NULL,
      name VARCHAR(120) NULL,
      password_hash VARCHAR(255) NOT NULL,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uniq_users_email (email)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`
  );

  await pool.query(
    `CREATE TABLE IF NOT EXISTS user_sessions (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      user_id BIGINT UNSIGNED NOT NULL,
      token_hash BINARY(32) NOT NULL,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      last_seen_at DATETIME NULL DEFAULT NULL,
      expires_at DATETIME NOT NULL,
      revoked_at DATETIME NULL DEFAULT NULL,
      PRIMARY KEY (id),
      UNIQUE KEY uniq_user_sessions_token_hash (token_hash),
      KEY idx_user_sessions_user_id (user_id),
      KEY idx_user_sessions_expires_at (expires_at),
      CONSTRAINT fk_user_sessions_user_id FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`
  );
}

async function ensureShoppingListTables(pool) {
  await ensureAuthTables(pool);
  await pool.query(
    `CREATE TABLE IF NOT EXISTS shopping_list_items (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      user_id BIGINT UNSIGNED NOT NULL,
      retailer VARCHAR(32) NOT NULL,
      url VARCHAR(1024) NOT NULL,
      name VARCHAR(512) NOT NULL,
      brand VARCHAR(255) NULL,
      ean VARCHAR(64) NULL,
      sku VARCHAR(64) NULL,
      image_url VARCHAR(1024) NULL,
      price DECIMAL(10,2) NULL,
      qty INT NOT NULL DEFAULT 1,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uniq_shopping_list_user_item (user_id, retailer, url(700)),
      KEY idx_shopping_list_user (user_id),
      CONSTRAINT fk_shopping_list_user_id FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`
  );
}

function normalizeEmail(raw) {
  return String(raw || '').trim().toLowerCase();
}

function validateEmail(email) {
  if (!email) return false;
  if (email.length > 254) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function validatePassword(password) {
  const p = String(password || '');
  return p.length >= 8 && p.length <= 128;
}

function scryptHash(password, salt, opts) {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, 32, opts, (err, derivedKey) => {
      if (err) return reject(err);
      resolve(derivedKey);
    });
  });
}

async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const cost = 16384;
  const blockSize = 8;
  const parallelization = 1;
  const derivedKey = await scryptHash(password, salt, { cost, blockSize, parallelization, maxmem: 64 * 1024 * 1024 });
  const saltB64 = Buffer.from(salt).toString('base64');
  const hashB64 = Buffer.from(derivedKey).toString('base64');
  return `scrypt$${cost}$${blockSize}$${parallelization}$${saltB64}$${hashB64}`;
}

async function verifyPassword(password, stored) {
  const raw = String(stored || '');
  const parts = raw.split('$');
  if (parts.length !== 6) return false;
  const [algo, costRaw, blockRaw, parRaw, saltB64, hashB64] = parts;
  if (algo !== 'scrypt') return false;
  const cost = Number(costRaw);
  const blockSize = Number(blockRaw);
  const parallelization = Number(parRaw);
  if (!Number.isFinite(cost) || !Number.isFinite(blockSize) || !Number.isFinite(parallelization)) return false;
  const salt = Buffer.from(saltB64, 'base64');
  const expected = Buffer.from(hashB64, 'base64');
  const derivedKey = await scryptHash(password, salt, { cost, blockSize, parallelization, maxmem: 64 * 1024 * 1024 });
  if (expected.length !== derivedKey.length) return false;
  return crypto.timingSafeEqual(expected, derivedKey);
}

function createToken() {
  return crypto.randomBytes(32).toString('base64url');
}

function tokenHash(token) {
  return crypto.createHash('sha256').update(String(token)).digest();
}

function readBearerToken(req) {
  const header = String(req.headers?.authorization || '').trim();
  if (!header) return '';
  const m = header.match(/^Bearer\s+(.+)$/i);
  return m ? String(m[1] || '').trim() : '';
}

async function requireUser(req) {
  const token = readBearerToken(req);
  if (!token) return { error: 'Sem autenticação.' };
  const pool = getDbPool();
  await ensureAuthTables(pool);
  const hash = tokenHash(token);
  const [rows] = await pool.query(
    `SELECT s.id AS session_id, s.user_id, s.expires_at, s.revoked_at, u.email, u.name
     FROM user_sessions s
     INNER JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ?
     LIMIT 1`,
    [hash]
  );
  const row = Array.isArray(rows) ? rows[0] : null;
  if (!row) return { error: 'Sessão inválida.' };
  if (row.revoked_at) return { error: 'Sessão terminada.' };
  if (row.expires_at && new Date(row.expires_at).getTime() <= Date.now()) return { error: 'Sessão expirada.' };
  await pool.query(`UPDATE user_sessions SET last_seen_at = NOW() WHERE id = ?`, [row.session_id]);
  return {
    user: { id: Number(row.user_id), email: row.email, name: row.name || null },
    session: { id: Number(row.session_id) }
  };
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1_000_000) {
        reject(new Error('Payload demasiado grande'));
      }
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('JSON inválido'));
      }
    });
    req.on('error', reject);
  });
}

function createJob(command, args, cwd = CONTINENTE_WORKDIR) {
  const id = `job_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  const meta = {
    id,
    command,
    args,
    status: 'running',
    started_at: new Date().toISOString(),
    ended_at: null,
    code: null,
    output: '',
    phase: null
  };
  jobs.set(id, meta);

  const child = spawn(command, args, { cwd, shell: false });
  child.stdout.on('data', (d) => {
    meta.output += d.toString();
    if (meta.output.length > 20000) meta.output = meta.output.slice(-20000);
  });
  child.stderr.on('data', (d) => {
    meta.output += d.toString();
    if (meta.output.length > 20000) meta.output = meta.output.slice(-20000);
  });
  child.on('close', (code) => {
    meta.status = code === 0 ? 'done' : 'failed';
    meta.code = code;
    meta.ended_at = new Date().toISOString();
  });

  return meta;
}

function createScrapeAllToSupabaseJob(opts = {}) {
  const id = `job_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  const meta = {
    id,
    command: 'scrape:all->supabase',
    args: [],
    status: 'running',
    started_at: new Date().toISOString(),
    ended_at: null,
    code: null,
    output: '',
    phase: 'scrape'
  };
  jobs.set(id, meta);

  const since = String(opts?.since || '').trim() || null;
  const retailers = Array.isArray(opts?.retailers) ? opts.retailers : null;
  const batchSize = Number(opts?.batchSize || 500);
  const maxBatches = Number(opts?.maxBatches || 999999);

  const child = spawn('npm', ['run', 'scrape:all'], { cwd: RESILIENT_WORKDIR, shell: false });
  child.stdout.on('data', (d) => {
    meta.output += d.toString();
    if (meta.output.length > 20000) meta.output = meta.output.slice(-20000);
  });
  child.stderr.on('data', (d) => {
    meta.output += d.toString();
    if (meta.output.length > 20000) meta.output = meta.output.slice(-20000);
  });

  child.on('close', async (code) => {
    if (code !== 0) {
      meta.status = 'failed';
      meta.code = code;
      meta.ended_at = new Date().toISOString();
      meta.phase = 'scrape';
      return;
    }

    meta.phase = 'sync';
    try {
      const out = await syncProductsToSupabase({ retailers, since, batchSize, maxBatches });
      meta.output += `\n[supabase] sync ok: upserted=${out.upserted} scanned=${out.scanned} last_scraped_at=${out.last_scraped_at || ''}\n`;
      meta.status = 'done';
      meta.code = 0;
      meta.ended_at = new Date().toISOString();
    } catch (err) {
      meta.output += `\n[supabase] sync failed: ${err?.message || err}\n`;
      meta.status = 'failed';
      meta.code = 1;
      meta.ended_at = new Date().toISOString();
    }
  });

  return meta;
}

function createSyncProductsToSupabaseJob(opts = {}) {
  const id = `job_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  const meta = {
    id,
    command: 'sync:products->supabase',
    args: [],
    status: 'running',
    started_at: new Date().toISOString(),
    ended_at: null,
    code: null,
    output: '',
    phase: 'sync'
  };
  jobs.set(id, meta);

  const since = String(opts?.since || '').trim() || null;
  const retailers = Array.isArray(opts?.retailers) ? opts.retailers : null;
  const batchSize = Number(opts?.batchSize || 500);
  const maxBatches = Number(opts?.maxBatches || 999999);

  (async () => {
    try {
      const out = await syncProductsToSupabase({ retailers, since, batchSize, maxBatches });
      meta.output += `[supabase] sync ok: upserted=${out.upserted} scanned=${out.scanned} last_scraped_at=${out.last_scraped_at || ''}\n`;
      meta.status = 'done';
      meta.code = 0;
      meta.ended_at = new Date().toISOString();
    } catch (err) {
      meta.output += `[supabase] sync failed: ${err?.message || err}\n`;
      meta.status = 'failed';
      meta.code = 1;
      meta.ended_at = new Date().toISOString();
    }
  })();

  return meta;
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

function unitPriceFromText(text = '') {
  const normalized = String(text).toLowerCase();
  const base = 1.5 + (normalized.length % 8) * 0.45;
  return round2(base);
}

function calculateQuote(input) {
  const postalCode = input.postal_code || '1000-001';
  const items = Array.isArray(input.items) ? input.items : [];
  const constraints = input.constraints || {};
  const maxRetailers = Number(constraints.max_retailers || 2);

  if (!items.length) {
    return { error: 'Tens de enviar pelo menos 1 item no cabaz.' };
  }

  const estimated = items.map((item, i) => {
    const label = item.query || item.ean || `item_${i + 1}`;
    const qty = Number(item.qty || 1);
    const base = unitPriceFromText(label);
    return {
      requested: label,
      qty,
      base,
      match_type: item.ean ? 'exact_ean' : 'exact_or_near',
      confidence: item.ean ? 0.99 : 0.92
    };
  });

  const totals = RETAILERS.map((r) => {
    const total = estimated.reduce((sum, it) => sum + it.base * it.qty * r.priceFactor, 0);
    return { retailer_id: r.id, total: round2(total) };
  }).sort((a, b) => a.total - b.total);

  const bestSingle = totals[0];
  const secondBest = totals[1] || totals[0];
  const splitTotal = round2(bestSingle.total * 0.96);

  return {
    quote_id: `q_${Date.now()}`,
    currency: 'EUR',
    postal_code: postalCode,
    best_single_retailer: {
      retailer_id: bestSingle.retailer_id,
      total: bestSingle.total,
      confidence: 0.91
    },
    best_split: {
      retailers: maxRetailers >= 2 ? [bestSingle.retailer_id, secondBest.retailer_id] : [bestSingle.retailer_id],
      total: maxRetailers >= 2 ? splitTotal : bestSingle.total,
      savings_vs_single: maxRetailers >= 2 ? round2(bestSingle.total - splitTotal) : 0,
      confidence: maxRetailers >= 2 ? 0.88 : 0.91
    },
    items: estimated,
    freshness: {
      max_age_minutes: 180,
      checked_at: new Date().toISOString()
    }
  };
}

async function serveFile(res, path) {
  try {
    const distPath = join(ADMIN_DIST_DIR, path);
    const publicPath = join(ADMIN_PUBLIC_DIR, path);
    const fullPath = existsSync(distPath) ? distPath : publicPath;
    const data = await readFile(fullPath);
    const ext = extname(fullPath);
    const contentType =
      ext === '.html' ? 'text/html; charset=utf-8' :
      ext === '.js' ? 'application/javascript; charset=utf-8' :
      ext === '.css' ? 'text/css; charset=utf-8' :
      'text/plain; charset=utf-8';
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(data);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
  }
}

async function readJsonFile(path) {
  const content = await readFile(path, 'utf-8');
  return JSON.parse(content);
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization'
    });
    return res.end();
  }

  const pathname = String(req.url || '/')
    .split('?')[0]
    .replace(/\/+$/, '') || '/';

  if (req.method === 'GET' && pathname === '/health') {
    return json(res, 200, {
      ok: true,
      service: 'cabaz-api',
      now: new Date().toISOString()
    });
  }

  if (req.method === 'GET' && pathname === '/v1/admin/supabase/status') {
    const auth = requireAdmin(req);
    if (auth.error) return json(res, 401, { error: auth.error });
    const supabase = getSupabaseAdminClient();
    if (!supabase) return json(res, 500, { error: 'SUPABASE_URL ou SUPABASE_SERVICE_ROLE_KEY em falta no .env' });
    try {
      const { count, error } = await supabase.from('products').select('*', { count: 'exact', head: true });
      if (error) throw new Error(error.message);
      return json(res, 200, { ok: true, supabase_products_count: Number(count ?? 0) });
    } catch (err) {
      return json(res, 500, { error: err.message || 'Falha ao validar Supabase.' });
    }
  }

  if (req.method === 'POST' && pathname === '/v1/admin/supabase/sync-products') {
    const auth = requireAdmin(req);
    if (auth.error) return json(res, 401, { error: auth.error });
    try {
      const body = await parseBody(req);
      const retailersRaw = String(body?.retailers || '').trim();
      const retailers = retailersRaw
        ? retailersRaw
            .split(',')
            .map((x) => x.trim())
            .filter(Boolean)
        : null;
      const since = String(body?.since || '').trim() || null;
      const batchSize = Number(body?.batchSize || 500);
      const maxBatches = Number(body?.maxBatches || 999999);
      const out = await syncProductsToSupabase({ retailers, since, batchSize, maxBatches });
      return json(res, 200, { ok: true, ...out });
    } catch (err) {
      return json(res, 500, { error: err.message || 'Falha a sincronizar products para Supabase.' });
    }
  }

  if (req.method === 'POST' && pathname === '/v1/admin/supabase/sync-products-job') {
    const auth = requireAdmin(req);
    if (auth.error) return json(res, 401, { error: auth.error });
    try {
      const body = await parseBody(req);
      const retailersRaw = String(body?.retailers || '').trim();
      const retailers = retailersRaw
        ? retailersRaw
            .split(',')
            .map((x) => x.trim())
            .filter(Boolean)
        : null;
      const since = String(body?.since || '').trim() || null;
      const batchSize = Number(body?.batchSize || 500);
      const maxBatches = Number(body?.maxBatches || 999999);
      const job = createSyncProductsToSupabaseJob({ retailers, since, batchSize, maxBatches });
      return json(res, 200, { ok: true, job_id: job.id, status: job.status });
    } catch (err) {
      return json(res, 500, { error: err.message || 'Falha ao iniciar sync-products-job.' });
    }
  }

  if (req.method === 'POST' && pathname === '/v1/admin/supabase/scrape-all') {
    const auth = requireAdmin(req);
    if (auth.error) return json(res, 401, { error: auth.error });
    try {
      const body = await parseBody(req);
      const retailersRaw = String(body?.retailers || '').trim();
      const retailers = retailersRaw
        ? retailersRaw
            .split(',')
            .map((x) => x.trim())
            .filter(Boolean)
        : null;
      const since = String(body?.since || '').trim() || null;
      const batchSize = Number(body?.batchSize || 500);
      const maxBatches = Number(body?.maxBatches || 999999);
      const job = createScrapeAllToSupabaseJob({ retailers, since, batchSize, maxBatches });
      return json(res, 200, { ok: true, job_id: job.id, status: job.status });
    } catch (err) {
      return json(res, 400, { error: err.message || 'Falha ao iniciar scrape:all->supabase.' });
    }
  }

  if (req.method === 'POST' && pathname === '/v1/auth/register') {
    try {
      const pool = getDbPool();
      await ensureAuthTables(pool);
      const body = await parseBody(req);
      const email = normalizeEmail(body?.email);
      const name = String(body?.name || '').trim() || null;
      const password = String(body?.password || '');
      if (!validateEmail(email)) return json(res, 400, { error: 'Email inválido.' });
      if (!validatePassword(password)) return json(res, 400, { error: 'Password inválida (mínimo 8 caracteres).' });

      const password_hash = await hashPassword(password);
      let userId;
      try {
        const [result] = await pool.query(`INSERT INTO users (email, name, password_hash) VALUES (?, ?, ?)`, [
          email,
          name,
          password_hash
        ]);
        userId = Number(result?.insertId || 0);
      } catch (err) {
        if (err?.code === 'ER_DUP_ENTRY') return json(res, 409, { error: 'Este email já está registado.' });
        throw err;
      }

      const token = createToken();
      const hash = tokenHash(token);
      await pool.query(
        `INSERT INTO user_sessions (user_id, token_hash, expires_at) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 30 DAY))`,
        [userId, hash]
      );

      return json(res, 200, { token, user: { id: userId, email, name } });
    } catch (err) {
      return json(res, 500, { error: err.message || 'Falha ao registar.' });
    }
  }

  if (req.method === 'POST' && pathname === '/v1/auth/login') {
    try {
      const pool = getDbPool();
      await ensureAuthTables(pool);
      const body = await parseBody(req);
      const email = normalizeEmail(body?.email);
      const password = String(body?.password || '');
      if (!validateEmail(email)) return json(res, 400, { error: 'Email inválido.' });
      if (!password) return json(res, 400, { error: 'Password em falta.' });

      const [rows] = await pool.query(`SELECT id, email, name, password_hash FROM users WHERE email = ? LIMIT 1`, [email]);
      const user = Array.isArray(rows) ? rows[0] : null;
      if (!user) return json(res, 401, { error: 'Credenciais inválidas.' });
      const ok = await verifyPassword(password, user.password_hash);
      if (!ok) return json(res, 401, { error: 'Credenciais inválidas.' });

      const token = createToken();
      const hash = tokenHash(token);
      await pool.query(
        `INSERT INTO user_sessions (user_id, token_hash, expires_at) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 30 DAY))`,
        [Number(user.id), hash]
      );

      return json(res, 200, { token, user: { id: Number(user.id), email: user.email, name: user.name || null } });
    } catch (err) {
      return json(res, 500, { error: err.message || 'Falha ao autenticar.' });
    }
  }

  if (req.method === 'GET' && pathname === '/v1/auth/me') {
    try {
      const auth = await requireUser(req);
      if (auth.error) return json(res, 401, { error: auth.error });
      return json(res, 200, { user: auth.user });
    } catch (err) {
      return json(res, 500, { error: err.message || 'Falha ao obter utilizador.' });
    }
  }

  if (req.method === 'POST' && pathname === '/v1/auth/logout') {
    try {
      const token = readBearerToken(req);
      if (!token) return json(res, 200, { ok: true });
      const pool = getDbPool();
      await ensureAuthTables(pool);
      const hash = tokenHash(token);
      await pool.query(`UPDATE user_sessions SET revoked_at = NOW() WHERE token_hash = ?`, [hash]);
      return json(res, 200, { ok: true });
    } catch (err) {
      return json(res, 500, { error: err.message || 'Falha ao terminar sessão.' });
    }
  }

  if (req.method === 'POST' && pathname === '/v1/users/me') {
    try {
      const auth = await requireUser(req);
      if (auth.error) return json(res, 401, { error: auth.error });
      const pool = getDbPool();
      await ensureAuthTables(pool);
      const body = await parseBody(req);
      const name = String(body?.name || '').trim();
      if (name && name.length > 120) return json(res, 400, { error: 'Nome demasiado longo.' });
      await pool.query(`UPDATE users SET name = ? WHERE id = ?`, [name || null, auth.user.id]);
      return json(res, 200, { user: { ...auth.user, name: name || null } });
    } catch (err) {
      return json(res, 500, { error: err.message || 'Falha ao atualizar perfil.' });
    }
  }

  if (req.method === 'POST' && pathname === '/v1/users/me/password') {
    try {
      const auth = await requireUser(req);
      if (auth.error) return json(res, 401, { error: auth.error });
      const pool = getDbPool();
      await ensureAuthTables(pool);
      const body = await parseBody(req);
      const currentPassword = String(body?.current_password || '');
      const nextPassword = String(body?.new_password || '');
      if (!currentPassword) return json(res, 400, { error: 'Password atual em falta.' });
      if (!validatePassword(nextPassword)) return json(res, 400, { error: 'Nova password inválida (mínimo 8 caracteres).' });

      const [rows] = await pool.query(`SELECT password_hash FROM users WHERE id = ? LIMIT 1`, [auth.user.id]);
      const row = Array.isArray(rows) ? rows[0] : null;
      if (!row) return json(res, 404, { error: 'Utilizador não encontrado.' });
      const ok = await verifyPassword(currentPassword, row.password_hash);
      if (!ok) return json(res, 401, { error: 'Password atual incorreta.' });

      const password_hash = await hashPassword(nextPassword);
      await pool.query(`UPDATE users SET password_hash = ? WHERE id = ?`, [password_hash, auth.user.id]);
      return json(res, 200, { ok: true });
    } catch (err) {
      return json(res, 500, { error: err.message || 'Falha ao alterar password.' });
    }
  }

  if (req.method === 'GET' && pathname === '/v1/shopping-list') {
    try {
      const auth = await requireUser(req);
      if (auth.error) return json(res, 401, { error: auth.error });
      const pool = getDbPool();
      await ensureShoppingListTables(pool);
      const [rows] = await pool.query(
        `SELECT retailer, url, name, brand, ean, sku, image_url, price, qty, created_at, updated_at
         FROM shopping_list_items
         WHERE user_id = ?
         ORDER BY COALESCE(updated_at, created_at) DESC
         LIMIT 500`,
        [auth.user.id]
      );
      return json(res, 200, { items: Array.isArray(rows) ? rows : [] });
    } catch (err) {
      return json(res, 500, { error: err.message || 'Falha ao carregar lista de compras.' });
    }
  }

  if (req.method === 'POST' && pathname === '/v1/shopping-list/items') {
    try {
      const auth = await requireUser(req);
      if (auth.error) return json(res, 401, { error: auth.error });
      const pool = getDbPool();
      await ensureShoppingListTables(pool);
      const body = await parseBody(req);
      const item = body?.item && typeof body.item === 'object' ? body.item : {};
      const retailer = String(item?.retailer || '').trim();
      const url = String(item?.url || '').trim();
      const name = String(item?.name || '').trim();
      const brand = item?.brand ? String(item.brand).trim() : null;
      const ean = item?.ean ? String(item.ean).trim() : null;
      const sku = item?.sku ? String(item.sku).trim() : null;
      const image_url = item?.image_url ? String(item.image_url).trim() : null;
      const price = Number(item?.price);
      const qty = Math.max(1, Math.min(99, Number(body?.qty || 1)));

      if (!retailer) return json(res, 400, { error: 'Retalhista em falta.' });
      if (!url) return json(res, 400, { error: 'URL em falta.' });
      if (!name) return json(res, 400, { error: 'Nome em falta.' });

      await pool.query(
        `INSERT INTO shopping_list_items
          (user_id, retailer, url, name, brand, ean, sku, image_url, price, qty)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           qty = LEAST(99, qty + VALUES(qty)),
           name = VALUES(name),
           brand = VALUES(brand),
           ean = VALUES(ean),
           sku = VALUES(sku),
           image_url = VALUES(image_url),
           price = VALUES(price),
           updated_at = NOW()`,
        [
          auth.user.id,
          retailer,
          url,
          name,
          brand,
          ean,
          sku,
          image_url,
          Number.isFinite(price) ? price : null,
          qty
        ]
      );
      return json(res, 200, { ok: true });
    } catch (err) {
      return json(res, 500, { error: err.message || 'Falha ao adicionar item.' });
    }
  }

  if (req.method === 'POST' && pathname === '/v1/shopping-list/items/remove') {
    try {
      const auth = await requireUser(req);
      if (auth.error) return json(res, 401, { error: auth.error });
      const pool = getDbPool();
      await ensureShoppingListTables(pool);
      const body = await parseBody(req);
      const retailer = String(body?.retailer || '').trim();
      const url = String(body?.url || '').trim();
      if (!retailer || !url) return json(res, 400, { error: 'Parâmetros inválidos.' });
      await pool.query(`DELETE FROM shopping_list_items WHERE user_id = ? AND retailer = ? AND url = ?`, [
        auth.user.id,
        retailer,
        url
      ]);
      return json(res, 200, { ok: true });
    } catch (err) {
      return json(res, 500, { error: err.message || 'Falha ao remover item.' });
    }
  }

  if (req.method === 'POST' && pathname === '/v1/shopping-list/items/qty') {
    try {
      const auth = await requireUser(req);
      if (auth.error) return json(res, 401, { error: auth.error });
      const pool = getDbPool();
      await ensureShoppingListTables(pool);
      const body = await parseBody(req);
      const retailer = String(body?.retailer || '').trim();
      const url = String(body?.url || '').trim();
      const qty = Math.max(1, Math.min(99, Number(body?.qty || 1)));
      if (!retailer || !url) return json(res, 400, { error: 'Parâmetros inválidos.' });
      await pool.query(`UPDATE shopping_list_items SET qty = ?, updated_at = NOW() WHERE user_id = ? AND retailer = ? AND url = ?`, [
        qty,
        auth.user.id,
        retailer,
        url
      ]);
      return json(res, 200, { ok: true });
    } catch (err) {
      return json(res, 500, { error: err.message || 'Falha ao atualizar quantidade.' });
    }
  }

  if (req.method === 'POST' && pathname === '/v1/baskets/quote') {
    try {
      const body = await parseBody(req);
      const quote = calculateQuote(body);
      if (quote.error) return json(res, 400, { error: quote.error });
      return json(res, 200, quote);
    } catch (err) {
      return json(res, 400, { error: err.message || 'Pedido inválido' });
    }
  }

  if (req.method === 'POST' && req.url === '/v1/jobs/run') {
    try {
      const body = await parseBody(req);
      const key = body?.job;
      const allowed = {
        crawl_test: ['npm', ['run', 'crawl:sitemap:test'], CONTINENTE_WORKDIR],
        crawl_all_safe: ['npm', ['run', 'crawl:sitemap:batch:safe'], CONTINENTE_WORKDIR],
        crawl_all_fast: ['npm', ['run', 'crawl:sitemap:all:fast'], CONTINENTE_WORKDIR],
        normalize_sitemap: ['npm', ['run', 'normalize:sitemap'], CONTINENTE_WORKDIR],
        enrich_nutri_test: ['npm', ['run', 'enrich:nutri:test'], CONTINENTE_WORKDIR],
        pingodoce_crawl_test: ['npm', ['run', 'crawl:test'], PINGODOCE_WORKDIR],
        pingodoce_crawl_all: ['npm', ['run', 'crawl:all'], PINGODOCE_WORKDIR],
        pingodoce_normalize: ['npm', ['run', 'normalize'], PINGODOCE_WORKDIR],
        resilient_scrape_all: ['npm', ['run', 'scrape:all'], RESILIENT_WORKDIR],
        resilient_recover_failed: ['npm', ['run', 'recover:failed'], RESILIENT_WORKDIR],
        resilient_recover_products: ['npm', ['run', 'recover:products'], RESILIENT_WORKDIR]
      };
      if (!allowed[key]) {
        return json(res, 400, { error: 'Job inválido.' });
      }
      const [cmd, args, cwd] = allowed[key];
      const job = createJob(cmd, args, cwd);
      return json(res, 200, { ok: true, job_id: job.id, status: job.status });
    } catch (err) {
      return json(res, 400, { error: err.message || 'Falha ao iniciar job.' });
    }
  }

  if (req.method === 'GET' && req.url.startsWith('/v1/jobs/status?')) {
    const urlObj = new URL(req.url, 'http://localhost');
    const id = urlObj.searchParams.get('id');
    if (!id || !jobs.has(id)) return json(res, 404, { error: 'Job não encontrado.' });
    return json(res, 200, jobs.get(id));
  }

  if (req.method === 'GET' && req.url === '/v1/ingestion/continente/latest') {
    try {
      const latest = await readJsonFile(
        join(INGESTION_DIR, 'normalized', 'latest_sitemap_products_normalized.json')
      );
      return json(res, 200, latest);
    } catch {
      return json(res, 404, {
        error: 'Ainda não existe ingestão normalizada. Corre: npm run crawl:sitemap:test e npm run normalize:sitemap.'
      });
    }
  }

  if (req.method === 'GET' && req.url === '/v1/ingestion/continente/report') {
    try {
      const report = await readJsonFile(
        join(INGESTION_DIR, 'reports', 'latest_sitemap_report.json')
      );
      return json(res, 200, report);
    } catch {
      return json(res, 404, {
        error: 'Ainda não existe relatório. Corre: npm run crawl:sitemap:test.'
      });
    }
  }

  if (req.method === 'GET' && req.url === '/v1/ingestion/continente/enriched') {
    try {
      const enriched = await readJsonFile(
        join(INGESTION_DIR, 'raw', 'latest_sitemap_products_enriched.json')
      );
      return json(res, 200, enriched);
    } catch {
      return json(res, 404, {
        error: 'Ainda não existe ficheiro enriquecido. Corre: npm run enrich:nutri:test.'
      });
    }
  }


  if (req.method === 'GET' && req.url === '/v1/ingestion/pingodoce/latest') {
    try {
      const latest = await readJsonFile(
        join(PROJECT_ROOT, 'services', 'ingestion', 'pingodoce', 'data', 'normalized', 'latest_products_normalized.json')
      );
      return json(res, 200, latest);
    } catch {
      return json(res, 404, {
        error: 'Ainda não existe ingestão normalizada do Pingo Doce. Corre: crawl:test e normalize em services/ingestion/pingodoce.'
      });
    }
  }

  if (req.method === 'GET' && req.url === '/v1/ingestion/continente/nutri-report') {
    try {
      const report = await readJsonFile(
        join(INGESTION_DIR, 'reports', 'latest_nutri_enrichment_report.json')
      );
      return json(res, 200, report);
    } catch {
      return json(res, 404, {
        error: 'Ainda não existe relatório nutricional. Corre: npm run enrich:nutri:test.'
      });
    }
  }

  if (req.method === 'GET' && req.url === '/v1/ingestion/resilient/overview') {
    try {
      const pool = getDbPool();
      const [[urlStats]] = await pool.query(
        `SELECT
          COUNT(*) AS total,
          SUM(CASE WHEN status='pending' THEN 1 ELSE 0 END) AS pending_count,
          SUM(CASE WHEN status='processing' THEN 1 ELSE 0 END) AS processing_count,
          SUM(CASE WHEN status='done' THEN 1 ELSE 0 END) AS done_count,
          SUM(CASE WHEN status='failed' THEN 1 ELSE 0 END) AS failed_count
        FROM product_urls`
      );
      const [[productsStats]] = await pool.query(
        `SELECT
          COUNT(*) AS total,
          SUM(CASE WHEN ean IS NOT NULL AND ean <> '' THEN 1 ELSE 0 END) AS with_ean,
          SUM(CASE WHEN category IS NOT NULL AND category <> '' THEN 1 ELSE 0 END) AS with_category,
          SUM(CASE WHEN subcategory IS NOT NULL AND subcategory <> '' THEN 1 ELSE 0 END) AS with_subcategory
        FROM products`
      );
      const [runs] = await pool.query(
        `SELECT id, run_key, status, started_at, finished_at
         FROM crawl_runs
         ORDER BY id DESC
         LIMIT 10`
      );
      const [recentFails] = await pool.query(
        `SELECT retailer, url, status, retry_count, http_status, last_error, updated_at
         FROM product_urls
         WHERE status='failed'
         ORDER BY updated_at DESC
         LIMIT 40`
      );
      return json(res, 200, { url_stats: urlStats, products_stats: productsStats, recent_runs: runs, recent_failed: recentFails });
    } catch (err) {
      return json(res, 500, { error: err.message || 'Falha ao ler overview resiliente.' });
    }
  }

  if (req.method === 'GET' && req.url.startsWith('/v1/ingestion/resilient/products')) {
    try {
      const pool = getDbPool();
      const urlObj = new URL(req.url, 'http://localhost');
      const retailer = (urlObj.searchParams.get('retailer') || '').trim();
      const retailersCsv = (urlObj.searchParams.get('retailers') || '').trim();
      const status = (urlObj.searchParams.get('status') || '').trim();
      const q = (urlObj.searchParams.get('q') || '').trim();
      const categoriesCsv = (urlObj.searchParams.get('categories') || '').trim();
      const minPrice = Number(urlObj.searchParams.get('minPrice') || '');
      const maxPrice = Number(urlObj.searchParams.get('maxPrice') || '');
      const onlyDiscount = urlObj.searchParams.get('onlyDiscount') === '1';
      const sort = (urlObj.searchParams.get('sort') || 'relevance').trim();
      const page = Math.max(1, Number(urlObj.searchParams.get('page') || '1'));
      const pageSize = Math.min(100, Math.max(1, Number(urlObj.searchParams.get('pageSize') || '20')));
      const offset = (page - 1) * pageSize;

      const where = [];
      const params = [];

      if (retailer && retailer !== 'all') {
        where.push('p.retailer = ?');
        params.push(retailer);
      }
      if (retailersCsv) {
        const retailers = retailersCsv
          .split(',')
          .map((x) => x.trim())
          .filter(Boolean);
        if (retailers.length) {
          where.push(`p.retailer IN (${retailers.map(() => '?').join(',')})`);
          params.push(...retailers);
        }
      }
      if (status && status !== 'all') {
        where.push('u.status = ?');
        params.push(status);
      }
      if (categoriesCsv) {
        const categories = categoriesCsv
          .split(',')
          .map((x) => x.trim())
          .filter(Boolean);
        if (categories.length) {
          where.push(
            `COALESCE(NULLIF(p.category_l1, ''), NULLIF(p.category, ''), NULLIF(p.subcategory, ''), 'Outros') IN (${categories
              .map(() => '?')
              .join(',')})`
          );
          params.push(...categories);
        }
      }
      if (Number.isFinite(minPrice) && minPrice > 0) {
        where.push('p.price >= ?');
        params.push(minPrice);
      }
      if (Number.isFinite(maxPrice) && maxPrice > 0) {
        where.push('p.price <= ?');
        params.push(maxPrice);
      }
      if (onlyDiscount) {
        where.push('p.old_price IS NOT NULL AND p.price IS NOT NULL AND p.old_price > p.price');
      }
      if (q) {
        where.push('(p.name LIKE ? OR p.url LIKE ? OR p.brand LIKE ? OR p.ean LIKE ? OR p.sku LIKE ? OR p.source_product_id LIKE ?)');
        const like = `%${q}%`;
        params.push(like, like, like, like, like, like);
      }

      const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
      const orderBySql =
        sort === 'name_asc'
          ? 'ORDER BY p.name ASC'
          : sort === 'price_asc'
            ? 'ORDER BY p.price ASC'
            : sort === 'price_desc'
              ? 'ORDER BY p.price DESC'
              : sort === 'discount_desc'
                ? 'ORDER BY (COALESCE(p.old_price,0) - COALESCE(p.price,0)) DESC'
                : 'ORDER BY p.scraped_at DESC, p.updated_at DESC';

      const [[countRow]] = await pool.query(
        `SELECT COUNT(*) AS total
         FROM products p
         LEFT JOIN product_urls u ON u.url = p.url AND u.retailer = p.retailer
         ${whereSql}`,
        params
      );

      const [rows] = await pool.query(
        `SELECT
          p.retailer, p.url, p.source_product_id, p.sku, p.ean, p.name, p.description, p.brand,
          p.category, p.subcategory, p.category_l1, p.category_l2, p.category_l3,
          p.price, p.old_price, p.discount, p.pre_discount_price, p.unit_price,
          p.measurement_unit, p.item_list_id, p.currency, p.image_url, p.images_json,
          p.availability, p.scraped_at, p.updated_at,
          u.status AS url_status, u.retry_count, u.http_status, u.last_error, u.last_scraped_at
         FROM products p
         LEFT JOIN product_urls u ON u.url = p.url AND u.retailer = p.retailer
         ${whereSql}
         ${orderBySql}
         LIMIT ? OFFSET ?`,
        [...params, pageSize, offset]
      );

      const normalized = rows.map((row) => {
        let images = [];
        try {
          if (row.images_json) images = JSON.parse(row.images_json);
        } catch {
          images = [];
        }
        return { ...row, images };
      });

      return json(res, 200, {
        total: Number(countRow?.total || 0),
        page,
        pageSize,
        totalPages: Math.max(1, Math.ceil(Number(countRow?.total || 0) / pageSize)),
        items: normalized
      });
    } catch (err) {
      return json(res, 500, { error: err.message || 'Falha ao listar produtos resilientes.' });
    }
  }

  if (req.method === 'GET' && req.url.startsWith('/v1/ingestion/resilient/catalog-lite')) {
    try {
      const pool = getDbPool();
      const urlObj = new URL(req.url, 'http://localhost');
      const retailersRaw = (urlObj.searchParams.get('retailers') || 'continente,pingodoce').trim();
      const retailers = retailersRaw
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean);
      const maxRows = Math.min(50000, Math.max(100, Number(urlObj.searchParams.get('limit') || '25000')));

      const placeholders = retailers.map(() => '?').join(',');
      const [rows] = await pool.query(
        `SELECT
          p.retailer, p.url, p.name, p.description, p.brand, p.price, p.old_price, p.ean,
          p.image_url, p.images_json,
          p.category, p.subcategory, p.category_l1, p.category_l2, p.category_l3
         FROM products p
         WHERE p.retailer IN (${placeholders})
         ORDER BY p.scraped_at DESC
         LIMIT ?`,
        [...retailers, maxRows]
      );

      return json(res, 200, {
        total: rows.length,
        items: rows
      });
    } catch (err) {
      return json(res, 500, { error: err.message || 'Falha ao carregar catálogo simplificado.' });
    }
  }

  if (req.method === 'GET' && (req.url === '/' || req.url === '/index.html')) {
    return serveFile(res, 'index.html');
  }

  if (req.method === 'GET' && req.url === '/app.js') {
    return serveFile(res, 'app.js');
  }

  if (req.method === 'GET' && req.url === '/ingestion.html') {
    return serveFile(res, 'ingestion.html');
  }

  if (req.method === 'GET' && req.url === '/ingestion.js') {
    return serveFile(res, 'ingestion.js');
  }

  if (req.method === 'GET' && req.url === '/products.html') {
    return serveFile(res, 'products.html');
  }

  if (req.method === 'GET' && req.url === '/products.js') {
    return serveFile(res, 'products.js');
  }

  if (req.method === 'GET' && req.url === '/basket.html') {
    return serveFile(res, 'basket.html');
  }

  if (req.method === 'GET' && req.url === '/basket.js') {
    return serveFile(res, 'basket.js');
  }

  return json(res, 404, { error: 'Rota não encontrada' });
});

server.on('error', (err) => {
  if (err?.code === 'EADDRINUSE') {
    console.error(`[cabaz-api] Porta ${PORT} já está em uso. Fecha o processo que ocupa a porta ou usa PORT=<nova_porta>.`);
    process.exit(1);
  }

  if (err?.code === 'EACCES' || err?.code === 'EPERM') {
    console.error(`[cabaz-api] Sem permissões para escutar em ${HOST}:${PORT}. Tenta outra porta com PORT=<nova_porta>.`);
    process.exit(1);
  }

  console.error('[cabaz-api] Erro no servidor:', err);
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  console.log(`Cabaz API a correr em http://${HOST}:${PORT}`);
});
