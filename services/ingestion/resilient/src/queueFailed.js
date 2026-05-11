import './env.js';
import { pool } from './db.js';
import { config } from './config.js';
import { nowSqlDate, tsKey } from './utils.js';

const runKey = process.env.SCRAPE_RUN_KEY || `failed_run_${tsKey()}`;
const ts = nowSqlDate();
const limit = Math.max(0, Number(process.env.FAILED_LIMIT || '0'));
const includePendingWithError = process.env.FAILED_INCLUDE_PENDING_WITH_ERROR === '1';

const [runInsert] = await pool.query(
  `INSERT INTO crawl_runs (run_key, started_at, status) VALUES (?, ?, 'running')`,
  [runKey, ts]
);
const runId = runInsert.insertId;

const limitSql = limit > 0 ? `LIMIT ${limit}` : '';
const whereClause = includePendingWithError
  ? `WHERE (status = 'failed' OR (status = 'pending' AND last_error IS NOT NULL AND retry_count > 0))
       AND is_in_latest_sitemap = 1
       AND (blacklist_until IS NULL OR blacklist_until <= NOW())
       AND (last_error IS NULL OR last_error NOT LIKE 'not_found:%')`
  : `WHERE status = 'failed'
       AND is_in_latest_sitemap = 1
       AND (blacklist_until IS NULL OR blacklist_until <= NOW())
       AND (last_error IS NULL OR last_error NOT LIKE 'not_found:%')`;

const [urls] = await pool.query(
  `SELECT id, retailer, url, retry_count
   FROM product_urls
   ${whereClause}
   ORDER BY retry_count ASC, updated_at ASC
   ${limitSql}`
);

let jobs = 0;
if (urls.length) {
  const placeholders = urls.map(() => '(?, ?, ?, ?, \'pending\', 0, ?, ?, ?)').join(',');
  const values = [];
  for (const row of urls) {
    values.push(runId, row.id, row.retailer, row.url, config.worker.maxRetries, ts, ts);
  }

  await pool.query(
    `INSERT INTO crawl_jobs
      (run_id, product_url_id, retailer, url, status, attempts, max_retries, created_at, updated_at)
     VALUES ${placeholders}`,
    values
  );

  const idPlaceholders = urls.map(() => '?').join(',');
  await pool.query(
    `UPDATE product_urls
     SET status='pending', updated_at=?
     WHERE id IN (${idPlaceholders})`,
    [ts, ...urls.map((u) => u.id)]
  );

  jobs = urls.length;
}

console.log(
  `[queue:failed] run_id=${runId}, run_key=${runKey}, jobs=${jobs}, limit=${limit || 'all'}, includePendingWithError=${includePendingWithError}`
);
await pool.end();
