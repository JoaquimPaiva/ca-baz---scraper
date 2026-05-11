import './env.js';
import { pool, withTransaction, getSupabase } from './db.js';
import { config, retryDelayMs } from './config.js';
import { nowSqlDate, fetchWithTimeout, classifyError } from './utils.js';
import { parseProductFromHtml } from './parsers.js';
import { fetchHtmlWithPlaywright } from './playwrightFallback.js';

const runId = Number(process.env.SCRAPE_RUN_ID || '0');
if (!runId) {
  console.error('SCRAPE_RUN_ID é obrigatório para o worker.');
  process.exit(1);
}

let warnedMissingSupabase = false;
let warnedSupabaseSchema = false;
let warnedSupabaseBreaker = false;

const supabaseWriteState = {
  schemaDisabled: false,
  breakerUntilMs: 0,
  consecutiveFails: 0,
};

function isTransientSupabaseErrorMessage(msg) {
  const m = String(msg || '').toLowerCase();
  return (
    m.includes('fetch failed') ||
    m.includes('network') ||
    m.includes('timeout') ||
    m.includes('timed out') ||
    m.includes('econnreset') ||
    m.includes('enotfound') ||
    m.includes('eai_again') ||
    m.includes('socket') ||
    m.includes('aborted')
  );
}

function isSupabaseOnConflictSchemaErrorMessage(msg) {
  return String(msg || '').toLowerCase().includes('no unique or exclusion constraint matching the on conflict specification');
}

async function tryUpsertSupabaseProduct(product) {
  const rawSink = String(process.env.SCRAPER_PRODUCTS_SINK || 'mysql').trim().toLowerCase();
  const sink = rawSink === 'supabase' || rawSink === 'both' || rawSink === 'mysql' ? rawSink : 'mysql';
  const wantsSupabase = sink === 'supabase' || sink === 'both';
  if (!wantsSupabase) return;

  if (supabaseWriteState.schemaDisabled) return;

  const now = Date.now();
  if (supabaseWriteState.breakerUntilMs && now < supabaseWriteState.breakerUntilMs) {
    if (!warnedSupabaseBreaker) {
      warnedSupabaseBreaker = true;
      console.warn('[supabase] em pausa temporária por falhas de rede. A gravar em MySQL e a tentar mais tarde.');
    }
    return;
  }

  const supabase = getSupabase();
  if (!supabase) {
    if (sink === 'supabase') {
      throw new Error('SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY são obrigatórios para SCRAPER_PRODUCTS_SINK=supabase.');
    }
    if (!warnedMissingSupabase) {
      warnedMissingSupabase = true;
      console.warn('[supabase] ignorado (faltam SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY). A gravar apenas em MySQL.');
    }
    return;
  }

  const nowIso = new Date().toISOString();
  const payload = {
    retailer: product.retailer,
    url: product.url,
    source_product_id: product.sourceProductId ?? null,
    sku: product.sku ?? null,
    ean: product.ean ?? null,
    ean_candidates: product.eanCandidates || [],
    name: product.name,
    description: product.description ?? null,
    brand: product.brand ?? null,
    category: product.category ?? null,
    subcategory: product.subcategory ?? null,
    category_l1: product.categoryL1 ?? null,
    category_l2: product.categoryL2 ?? null,
    category_l3: product.categoryL3 ?? null,
    price: product.price ?? null,
    old_price: product.oldPrice ?? null,
    discount: product.discount ?? null,
    pre_discount_price: product.preDiscountPrice ?? null,
    unit_price: product.unitPrice ?? null,
    measurement_unit: product.measurementUnit ?? null,
    item_list_id: product.itemListId ?? null,
    currency: product.currency ?? null,
    image_url: product.imageUrl ?? null,
    images_json: product.images || [],
    availability: product.availability ?? null,
    raw_json: product.rawJson || {},
    scraped_at: nowIso,
    updated_at: nowIso,
    created_at: nowIso,
  };

  const maxAttempts = 3;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const { error } = await supabase.from('products').upsert(payload, { onConflict: 'retailer,url' });
      if (error) throw new Error(error.message);
      supabaseWriteState.consecutiveFails = 0;
      warnedSupabaseBreaker = false;
      return;
    } catch (e) {
      const msg = String(e?.message || e);

      if (isSupabaseOnConflictSchemaErrorMessage(msg)) {
        supabaseWriteState.schemaDisabled = true;
        if (!warnedSupabaseSchema) {
          warnedSupabaseSchema = true;
          console.error(
            "[supabase] A tabela public.products não tem um UNIQUE em (retailer, url). " +
              "Cria esse constraint e volta a correr (ou usa sync do MySQL -> Supabase)."
          );
        }
        return;
      }

      const transient = isTransientSupabaseErrorMessage(msg);
      if (!transient || attempt === maxAttempts) {
        supabaseWriteState.consecutiveFails += 1;
        if (supabaseWriteState.consecutiveFails >= 10) {
          supabaseWriteState.breakerUntilMs = Date.now() + 60_000;
        }
        const line = `[supabase] falha ao upsert product retailer=${product.retailer} url=${product.url}: ${msg}`;
        if (sink === 'supabase') {
          console.warn(line);
          return;
        }
        console.warn(line);
        return;
      }

      await sleep(250 * attempt);
    }
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function headers() {
  return {
    'user-agent': config.worker.userAgent,
    'accept-language': config.worker.acceptLanguage,
    accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    referer: 'https://www.google.com/'
  };
}

const retailerSessions = new Map();

function parseSetCookie(setCookieValue) {
  const first = String(setCookieValue || '').split(';')[0];
  const eq = first.indexOf('=');
  if (eq <= 0) return null;
  return {
    key: first.slice(0, eq).trim(),
    value: first.slice(eq + 1).trim()
  };
}

function cookiesToHeader(cookieMap) {
  return [...cookieMap.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
}

async function primeRetailerSession(retailer) {
  if (retailer !== 'continente') return null;

  const current = retailerSessions.get(retailer);
  const freshEnough = current && Date.now() - current.createdAt < 10 * 60 * 1000;
  if (freshEnough) return current;

  const cookieMap = new Map();
  const homeRes = await fetchWithTimeout('https://www.continente.pt/', config.worker.timeoutMs, headers());

  const setCookies = homeRes.headers.getSetCookie ? homeRes.headers.getSetCookie() : [];
  for (const raw of setCookies) {
    const kv = parseSetCookie(raw);
    if (kv) cookieMap.set(kv.key, kv.value);
  }

  const session = {
    createdAt: Date.now(),
    cookieHeader: cookiesToHeader(cookieMap)
  };
  retailerSessions.set(retailer, session);
  return session;
}

async function logEvent(conn, job, eventType, payload = {}) {
  const ts = nowSqlDate();
  await conn.query(
    `INSERT INTO crawl_job_events
      (run_id, crawl_job_id, product_url_id, retailer, url, attempt, event_type, http_status, duration_ms, error_code, error_message, happened_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      runId,
      job.id,
      job.product_url_id,
      job.retailer,
      job.url,
      job.attempts,
      eventType,
      payload.httpStatus ?? null,
      payload.durationMs ?? null,
      payload.errorCode ?? null,
      payload.errorMessage ?? null,
      ts
    ]
  );
}

async function claimNextJob(retailer = null) {
  return withTransaction(async (conn) => {
    const whereRetailer = retailer ? 'AND cj.retailer = ?' : '';
    const params = retailer ? [runId, retailer] : [runId];

    const [rows] = await conn.query(
      `SELECT cj.id, cj.product_url_id, cj.retailer, cj.url, cj.attempts, cj.max_retries
       FROM crawl_jobs cj
       JOIN product_urls pu ON pu.id = cj.product_url_id
       WHERE run_id = ?
         ${whereRetailer}
         AND cj.status = 'pending'
         AND (cj.next_retry_at IS NULL OR cj.next_retry_at <= NOW())
         AND (pu.blacklist_until IS NULL OR pu.blacklist_until <= NOW())
       ORDER BY cj.id ASC
       LIMIT 1
       FOR UPDATE SKIP LOCKED`,
      params
    );

    if (!rows.length) return null;

    const job = rows[0];
    const ts = nowSqlDate();

    await conn.query(
      `UPDATE crawl_jobs
       SET status = 'processing', started_at = ?, updated_at = ?, attempts = attempts + 1
       WHERE id = ?`,
      [ts, ts, job.id]
    );

    await conn.query(
      `UPDATE product_urls
       SET status = 'processing', updated_at = ?
       WHERE id = ?`,
      [ts, job.product_url_id]
    );

    job.attempts += 1;
    await logEvent(conn, job, 'claimed');
    return job;
  });
}

async function getRunQueueState() {
  const [[row]] = await pool.query(
    `SELECT
       SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending_count,
       SUM(CASE WHEN status = 'processing' THEN 1 ELSE 0 END) AS processing_count,
       MIN(CASE WHEN status = 'pending' AND next_retry_at > NOW() THEN next_retry_at ELSE NULL END) AS next_retry_at
     FROM crawl_jobs
     WHERE run_id = ?`,
    [runId]
  );

  return {
    pendingCount: Number(row.pending_count || 0),
    processingCount: Number(row.processing_count || 0),
    nextRetryAt: row.next_retry_at ? new Date(row.next_retry_at) : null
  };
}

function computeIdleSleepMs(state) {
  if (state.nextRetryAt) {
    const msUntil = state.nextRetryAt.getTime() - Date.now();
    const bounded = Math.max(250, Math.min(msUntil, config.queue.maxFutureRetrySleepMs));
    return bounded;
  }
  return config.queue.idleSleepMs;
}

async function storeFailedPayload(conn, job, info) {
  const sample = String(info.html || '').slice(0, config.worker.sampleFailedHtmlChars);
  if (!sample) return;

  await conn.query(
    `INSERT INTO failed_payloads
      (run_id, crawl_job_id, retailer, url, attempt, final_url, http_status, payload_html, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [runId, job.id, job.retailer, job.url, job.attempts, info.finalUrl || null, info.httpStatus || null, sample, nowSqlDate()]
  );
}

async function markDone(job, product, httpStatus, durationMs) {
  const ts = nowSqlDate();
  const rawSink = String(process.env.SCRAPER_PRODUCTS_SINK || 'mysql').trim().toLowerCase();
  const sink = rawSink === 'supabase' || rawSink === 'both' || rawSink === 'mysql' ? rawSink : 'mysql';
  const wantsMysql = true;
  await withTransaction(async (conn) => {
    if (wantsMysql) {
      await conn.query(
        `INSERT INTO products
          (retailer, url, source_product_id, sku, ean, ean_candidates, name, description, brand, category, subcategory, category_l1, category_l2, category_l3, price, old_price, discount, pre_discount_price, unit_price, measurement_unit, item_list_id, currency, image_url, images_json, availability, raw_json, scraped_at, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, CAST(? AS JSON), ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CAST(? AS JSON), ?, CAST(? AS JSON), ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           source_product_id = VALUES(source_product_id),
           sku = VALUES(sku),
           ean = VALUES(ean),
           ean_candidates = VALUES(ean_candidates),
           name = VALUES(name),
           description = VALUES(description),
           brand = VALUES(brand),
           category = VALUES(category),
           subcategory = VALUES(subcategory),
           category_l1 = VALUES(category_l1),
           category_l2 = VALUES(category_l2),
           category_l3 = VALUES(category_l3),
           price = VALUES(price),
           old_price = VALUES(old_price),
           discount = VALUES(discount),
           pre_discount_price = VALUES(pre_discount_price),
           unit_price = VALUES(unit_price),
           measurement_unit = VALUES(measurement_unit),
           item_list_id = VALUES(item_list_id),
           currency = VALUES(currency),
           image_url = VALUES(image_url),
           images_json = VALUES(images_json),
           availability = VALUES(availability),
           raw_json = VALUES(raw_json),
           scraped_at = VALUES(scraped_at),
           updated_at = VALUES(updated_at)`,
        [
          product.retailer,
          product.url,
          product.sourceProductId,
          product.sku,
          product.ean,
          JSON.stringify(product.eanCandidates || []),
          product.name,
          product.description,
          product.brand,
          product.category,
          product.subcategory,
          product.categoryL1,
          product.categoryL2,
          product.categoryL3,
          product.price,
          product.oldPrice,
          product.discount,
          product.preDiscountPrice,
          product.unitPrice,
          product.measurementUnit,
          product.itemListId,
          product.currency,
          product.imageUrl,
          JSON.stringify(product.images || []),
          product.availability,
          JSON.stringify(product.rawJson || {}),
          ts,
          ts,
          ts
        ]
      );
    }

    if (sink === 'supabase' || sink === 'both') {
      try {
        await tryUpsertSupabaseProduct(product);
      } catch (e) {
        const msg = `[supabase] falha ao upsert product retailer=${product.retailer} url=${product.url}: ${String(e?.message || e)}`;
        if (sink === 'supabase') console.warn(msg);
        else console.warn(msg);
      }
    }

    await conn.query(
      `UPDATE crawl_jobs
       SET status='done', finished_at=?, updated_at=?, duration_ms=?, last_http_status=?
       WHERE id=?`,
      [ts, ts, durationMs, httpStatus, job.id]
    );

    await conn.query(
      `UPDATE product_urls
       SET status='done',
           retry_count=?,
           last_error=NULL,
           http_status=?,
           duration_ms=?,
           last_scraped_at=?,
           blacklist_until=NULL,
           blacklist_reason=NULL,
           updated_at=?
       WHERE id=?`,
      [job.attempts - 1, httpStatus, durationMs, ts, ts, job.product_url_id]
    );

    await logEvent(conn, job, 'done', { httpStatus, durationMs });
  });
}

function computeBlacklistUntilDate(errorInfo) {
  if (!config.blacklist.enabled) return null;
  const hours = errorInfo.retryable ? config.blacklist.retryableFailureHours : config.blacklist.nonRetryableFailureHours;
  if (!Number.isFinite(hours) || hours <= 0) return null;
  return nowSqlDate(new Date(Date.now() + hours * 60 * 60 * 1000));
}

async function markFailure(job, error, httpStatus, durationMs, info = {}) {
  const ts = nowSqlDate();
  const errorInfo = classifyError(error, httpStatus);
  const canRetry = errorInfo.retryable && job.attempts < job.max_retries;
  const safeError = `${errorInfo.code}: ${String(error.message || error)}`.slice(0, 65000);

  await withTransaction(async (conn) => {
    if (canRetry) {
      const delay = retryDelayMs(job.attempts, httpStatus);
      await conn.query(
        `UPDATE crawl_jobs
         SET status='pending',
             next_retry_at=DATE_ADD(NOW(), INTERVAL ? MICROSECOND),
             last_error=?,
             last_http_status=?,
             duration_ms=?,
             updated_at=?
         WHERE id=?`,
        [delay * 1000, safeError, httpStatus, durationMs, ts, job.id]
      );

      await conn.query(
        `UPDATE product_urls
         SET status='pending', retry_count=?, last_error=?, http_status=?, duration_ms=?, last_scraped_at=?, updated_at=?
         WHERE id=?`,
        [job.attempts, safeError, httpStatus, durationMs, ts, ts, job.product_url_id]
      );

      await logEvent(conn, job, 'retry_scheduled', {
        httpStatus,
        durationMs,
        errorCode: errorInfo.code,
        errorMessage: safeError
      });

      if (errorInfo.code === 'parser_error' || errorInfo.code === 'redirect_block') {
        await storeFailedPayload(conn, job, { ...info, httpStatus });
      }
    } else {
      const blacklistUntil = computeBlacklistUntilDate(errorInfo);
      const blacklistReason = config.blacklist.enabled ? `${errorInfo.code}:${httpStatus || '-'}`.slice(0, 128) : null;
      await conn.query(
        `UPDATE crawl_jobs
         SET status='failed', finished_at=?, updated_at=?, last_error=?, last_http_status=?, duration_ms=?
         WHERE id=?`,
        [ts, ts, safeError, httpStatus, durationMs, job.id]
      );

      await conn.query(
        `UPDATE product_urls
         SET status='failed',
             retry_count=?,
             last_error=?,
             http_status=?,
             duration_ms=?,
             last_scraped_at=?,
             blacklist_hits = blacklist_hits + 1,
             blacklist_until = ?,
             blacklist_reason = ?,
             updated_at=?
         WHERE id=?`,
        [job.attempts, safeError, httpStatus, durationMs, ts, blacklistUntil, blacklistReason, ts, job.product_url_id]
      );

      await logEvent(conn, job, 'failed_final', {
        httpStatus,
        durationMs,
        errorCode: errorInfo.code,
        errorMessage: safeError
      });

      await storeFailedPayload(conn, job, { ...info, httpStatus });
    }
  });
}

async function processJob(job) {
  const started = Date.now();
  let httpStatus = null;
  let finalUrl = null;
  let html = null;

  try {
    const session = await primeRetailerSession(job.retailer);
    const requestHeaders = headers();
    if (session?.cookieHeader) requestHeaders.cookie = session.cookieHeader;

    const useManualRedirect = job.retailer === 'continente';
    const res = await fetchWithTimeout(job.url, config.worker.timeoutMs, requestHeaders, {
      redirect: useManualRedirect ? 'manual' : 'follow'
    });
    httpStatus = res.status;
    finalUrl = res.url || job.url;

    if (useManualRedirect && [301, 302, 303, 307, 308].includes(res.status)) {
      const location = res.headers.get('location') || '';
      const nextUrl = new URL(location || '/', job.url).toString();
      finalUrl = nextUrl;

      if (!nextUrl.includes('/produto/')) {
        throw new Error(`redirected_to_non_product_home:${nextUrl}`);
      }

      const followRes = await fetchWithTimeout(nextUrl, config.worker.timeoutMs, requestHeaders, { redirect: 'follow' });
      httpStatus = followRes.status;
      finalUrl = followRes.url || nextUrl;
      if (!followRes.ok) throw new Error(`HTTP ${followRes.status}`);
      html = await followRes.text();
    } else {
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      if (job.url.includes('/produto/') && !String(res.url || '').includes('/produto/')) {
        throw new Error(`redirected_to_non_product:${res.url || ''}`);
      }
      html = await res.text();
    }
    const product = parseProductFromHtml(job.retailer, job.url, html);
    const durationMs = Date.now() - started;
    await markDone(job, product, httpStatus, durationMs);

    console.log(`[done] ${job.retailer} ${job.url} status=${httpStatus} duration=${durationMs}ms attempt=${job.attempts}`);
  } catch (error) {
    const msg = String(error?.message || '');
    const shouldTryPlaywright =
      config.worker.playwrightFallback &&
      job.retailer === 'continente' &&
      msg.includes('redirected_to_non_product') && !msg.includes('redirected_to_non_product_home');

    if (shouldTryPlaywright) {
      try {
        const pw = await fetchHtmlWithPlaywright(job.url, config.worker.playwrightTimeoutMs);
        if (String(pw.finalUrl || '').includes('/produto/')) {
          const product = parseProductFromHtml(job.retailer, job.url, pw.html || '');
          const durationMs = Date.now() - started;
          await markDone(job, product, pw.httpStatus || httpStatus, durationMs);
          console.log(`[done:fallback] ${job.retailer} ${job.url} status=${pw.httpStatus || httpStatus || '-'} duration=${durationMs}ms attempt=${job.attempts}`);
          return;
        }
      } catch (fallbackErr) {
        error = new Error(`${msg} | playwright_fallback_failed:${String(fallbackErr?.message || fallbackErr)}`);
      }
    }

    const durationMs = Date.now() - started;
    await markFailure(job, error, httpStatus, durationMs, { html, finalUrl });

    console.log(
      `[fail] ${job.retailer} ${job.url} status=${httpStatus || '-'} duration=${durationMs}ms attempt=${job.attempts} err=${String(error.message || error)}`
    );
  }
}

async function workerLoop(retailer = null) {
  while (true) {
    const job = await claimNextJob(retailer);
    if (job) {
      await processJob(job);
      continue;
    }

    const state = await getRunQueueState();
    const runFinished = state.pendingCount === 0 && state.processingCount === 0;
    if (runFinished) return;

    await sleep(computeIdleSleepMs(state));
  }
}

const retailerLoops = [];
for (const [retailer, slots] of Object.entries(config.retailerConcurrency)) {
  for (let i = 0; i < Math.max(0, slots); i += 1) {
    retailerLoops.push(workerLoop(retailer));
  }
}

const configuredRetailerWorkers = retailerLoops.length;
const extraGlobalWorkers = Math.max(0, config.worker.concurrency - configuredRetailerWorkers);
const globalLoops = Array.from({ length: extraGlobalWorkers }, () => workerLoop(null));

await Promise.all([...retailerLoops, ...globalLoops]);
console.log(`[worker] run ${runId} finalizado`);
await pool.end();
