import './env.js';
import { pool } from './db.js';
import { config } from './config.js';
import { nowSqlDate, tsKey } from './utils.js';

const runKey = process.env.SCRAPE_RUN_KEY || `run_${tsKey()}`;
const ts = nowSqlDate();

const [runInsert] = await pool.query(
  `INSERT INTO crawl_runs (run_key, started_at, status) VALUES (?, ?, 'running')`,
  [runKey, ts]
);
const runId = runInsert.insertId;

console.log('[queue] a preparar seleção de URLs elegíveis...');
await pool.query(
  `INSERT INTO crawl_jobs
    (run_id, product_url_id, retailer, url, status, attempts, max_retries, created_at, updated_at)
   SELECT
    ?, id, retailer, url, 'pending', 0, ?, ?, ?
   FROM product_urls
   WHERE status IN ('pending','failed')
     AND is_in_latest_sitemap = 1
     AND (blacklist_until IS NULL OR blacklist_until <= NOW())
     AND (last_error IS NULL OR last_error NOT LIKE 'not_found:%')
   ON DUPLICATE KEY UPDATE updated_at = VALUES(updated_at)`,
  [runId, config.worker.maxRetries, ts, ts]
);

const [[jobsRow]] = await pool.query(`SELECT COUNT(*) AS total FROM crawl_jobs WHERE run_id = ?`, [runId]);
const jobs = Number(jobsRow?.total || 0);

console.log(`[queue] run_id=${runId}, run_key=${runKey}, jobs=${jobs}`);
await pool.end();
