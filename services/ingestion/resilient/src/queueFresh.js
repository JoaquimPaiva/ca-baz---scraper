import './env.js';
import { pool } from './db.js';
import { config } from './config.js';
import { nowSqlDate, tsKey } from './utils.js';

const runKey = process.env.SCRAPE_RUN_KEY || `fresh_run_${tsKey()}`;
const ts = nowSqlDate();
const limit = Math.max(1, Number(process.env.FRESH_LIMIT || '10'));
const retailer = String(process.env.FRESH_RETAILER || 'continente').trim();

const [runInsert] = await pool.query(
  `INSERT INTO crawl_runs (run_key, started_at, status) VALUES (?, ?, 'running')`,
  [runKey, ts]
);
const runId = runInsert.insertId;

await pool.query(
  `INSERT INTO crawl_jobs
    (run_id, product_url_id, retailer, url, status, attempts, max_retries, created_at, updated_at)
   SELECT ?, p.id, p.retailer, p.url, 'pending', 0, ?, ?, ?
   FROM (
     SELECT id, retailer, url
     FROM product_urls
     WHERE retailer = ?
       AND is_in_latest_sitemap = 1
       AND (blacklist_until IS NULL OR blacklist_until <= NOW())
       AND (last_error IS NULL OR last_error = '' OR last_error NOT LIKE 'not_found:%')
     ORDER BY
       CASE WHEN last_scraped_at IS NULL THEN 0 ELSE 1 END ASC,
       COALESCE(last_scraped_at, '1970-01-01 00:00:00') ASC,
       id ASC
     LIMIT ?
   ) p`,
  [runId, config.worker.maxRetries, ts, ts, retailer, limit]
);

await pool.query(
  `UPDATE product_urls pu
   JOIN crawl_jobs cj ON cj.product_url_id = pu.id AND cj.run_id = ?
   SET pu.status='pending', pu.updated_at=?`,
  [runId, ts]
);

const [[rowCount]] = await pool.query(`SELECT COUNT(*) AS total FROM crawl_jobs WHERE run_id = ?`, [runId]);
const jobs = Number(rowCount?.total || 0);

console.log(`[queue:fresh] run_id=${runId}, run_key=${runKey}, jobs=${jobs}, limit=${limit}, retailer=${retailer}`);
await pool.end();
