import './env.js';
import { pool } from './db.js';
import { config } from './config.js';
import { nowSqlDate, tsKey } from './utils.js';

const runKey = process.env.SCRAPE_RUN_KEY || `products_run_${tsKey()}`;
const ts = nowSqlDate();
const limit = Math.max(0, Number(process.env.PRODUCTS_LIMIT || '0'));
const retailer = String(process.env.PRODUCTS_RETAILER || '').trim();

const [runInsert] = await pool.query(
  `INSERT INTO crawl_runs (run_key, started_at, status) VALUES (?, ?, 'running')`,
  [runKey, ts]
);
const runId = runInsert.insertId;

const retailerFilterSql = retailer ? 'AND p.retailer = ?' : '';
const limitSql = limit > 0 ? `LIMIT ${limit}` : '';

await pool.query(
  `INSERT INTO product_urls
    (retailer, url, status, is_in_latest_sitemap, retry_count, created_at, updated_at, first_seen_at, last_seen_at)
   SELECT p.retailer, p.url, 'pending', 1, 0, ?, ?, ?, ?
   FROM products p
   WHERE p.url IS NOT NULL
     AND p.url <> ''
     ${retailerFilterSql}
   GROUP BY p.retailer, p.url
   ON DUPLICATE KEY UPDATE
     is_in_latest_sitemap = VALUES(is_in_latest_sitemap),
     last_seen_at = VALUES(last_seen_at),
     updated_at = VALUES(updated_at)`,
  retailer ? [ts, ts, ts, ts, retailer] : [ts, ts, ts, ts]
);

const [urls] = await pool.query(
  `SELECT pu.id, pu.retailer, pu.url, pu.last_scraped_at
   FROM product_urls pu
   INNER JOIN products p ON p.retailer = pu.retailer AND p.url = pu.url
   WHERE pu.url IS NOT NULL
     AND pu.url <> ''
     AND (pu.blacklist_until IS NULL OR pu.blacklist_until <= NOW())
     AND (pu.last_error IS NULL OR pu.last_error = '' OR pu.last_error NOT LIKE 'not_found:%')
     ${retailer ? 'AND pu.retailer = ?' : ''}
   GROUP BY pu.id, pu.retailer, pu.url, pu.last_scraped_at
   ORDER BY
     CASE WHEN pu.last_scraped_at IS NULL THEN 0 ELSE 1 END ASC,
     COALESCE(pu.last_scraped_at, '1970-01-01 00:00:00') ASC,
     pu.id ASC
   ${limitSql}`,
  retailer ? [retailer] : []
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
  `[queue:products] run_id=${runId}, run_key=${runKey}, jobs=${jobs}, limit=${limit || 'all'}, retailer=${retailer || 'all'}`
);
await pool.end();
