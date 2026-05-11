import './env.js';
import { pool } from './db.js';

const runId = Number(process.env.SCRAPE_RUN_ID || '0');
if (!runId) {
  console.error('SCRAPE_RUN_ID é obrigatório para qualityReport.');
  process.exit(1);
}

const [[totals]] = await pool.query(
  `SELECT COUNT(*) total,
          SUM(CASE WHEN status='done' THEN 1 ELSE 0 END) done_count,
          SUM(CASE WHEN status='failed' THEN 1 ELSE 0 END) failed_count
   FROM crawl_jobs
   WHERE run_id=?`,
  [runId]
);

const [[quality]] = await pool.query(
  `SELECT
      SUM(CASE WHEN p.ean IS NOT NULL AND p.ean <> '' THEN 1 ELSE 0 END) with_ean,
      SUM(CASE WHEN p.category IS NOT NULL AND p.category <> '' THEN 1 ELSE 0 END) with_category,
      SUM(CASE WHEN p.subcategory IS NOT NULL AND p.subcategory <> '' THEN 1 ELSE 0 END) with_subcategory
   FROM crawl_jobs j
   LEFT JOIN products p ON p.retailer = j.retailer AND p.url = j.url
   WHERE j.run_id = ? AND j.status='done'`,
  [runId]
);

const done = Number(totals.done_count || 0);
const pct = (n) => (done ? Number(((Number(n || 0) / done) * 100).toFixed(2)) : 0);

const report = {
  runId,
  totals: {
    total: Number(totals.total || 0),
    done,
    failed: Number(totals.failed_count || 0)
  },
  completeness: {
    withEan: Number(quality.with_ean || 0),
    withCategory: Number(quality.with_category || 0),
    withSubcategory: Number(quality.with_subcategory || 0),
    eanRate: pct(quality.with_ean),
    categoryRate: pct(quality.with_category),
    subcategoryRate: pct(quality.with_subcategory)
  }
};

console.log(JSON.stringify(report, null, 2));
await pool.end();
