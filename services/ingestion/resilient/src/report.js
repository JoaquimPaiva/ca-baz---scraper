import { pool } from './db.js';
import { nowSqlDate } from './utils.js';

const runId = Number(process.env.SCRAPE_RUN_ID || '0');
if (!runId) {
  console.error('SCRAPE_RUN_ID é obrigatório para o relatório.');
  process.exit(1);
}

const [[totals]] = await pool.query(
  `SELECT
      COUNT(*) AS total,
      SUM(CASE WHEN status='done' THEN 1 ELSE 0 END) AS done_count,
      SUM(CASE WHEN status='failed' THEN 1 ELSE 0 END) AS failed_count,
      SUM(CASE WHEN status='pending' THEN 1 ELSE 0 END) AS pending_count,
      SUM(
        CASE
          WHEN last_http_status=404 OR last_error LIKE 'not_found:%' THEN 1
          ELSE 0
        END
      ) AS not_found_count
   FROM crawl_jobs
   WHERE run_id=?`,
  [runId]
);

const successRate = totals.total ? Number(((totals.done_count / totals.total) * 100).toFixed(2)) : 0;
const actionableTotal = Math.max(0, Number(totals.total || 0) - Number(totals.not_found_count || 0));
const actionableSuccessRate = actionableTotal
  ? Number(((totals.done_count / actionableTotal) * 100).toFixed(2))
  : 0;

const summary = {
  runId,
  generatedAt: new Date().toISOString(),
  totals: {
    urls: Number(totals.total || 0),
    done: Number(totals.done_count || 0),
    failed: Number(totals.failed_count || 0),
    pending: Number(totals.pending_count || 0),
    notFound: Number(totals.not_found_count || 0)
  },
  successRate,
  actionableSuccessRate
};

await pool.query(
  `UPDATE crawl_runs
   SET status = ?, finished_at = ?, summary_json = CAST(? AS JSON)
   WHERE id = ?`,
  [summary.totals.pending > 0 ? 'failed' : 'done', nowSqlDate(), JSON.stringify(summary), runId]
);

console.log(JSON.stringify(summary, null, 2));

const keepRuns = Math.max(0, Math.trunc(Number(process.env.SCRAPER_RETENTION_KEEP_RUNS || '20')));
const keepDays = Math.max(0, Math.trunc(Number(process.env.SCRAPER_RETENTION_KEEP_DAYS || '21')));
if (keepRuns > 0 || keepDays > 0) {
  const params = [];
  const clauses = [`status <> 'running'`];

  if (keepDays > 0) {
    clauses.push(`finished_at IS NOT NULL AND finished_at < DATE_SUB(NOW(), INTERVAL ? DAY)`);
    params.push(keepDays);
  }

  if (keepRuns > 0) {
    const offset = Math.max(0, keepRuns - 1);
    const [[cutoffRow]] = await pool.query(`SELECT id FROM crawl_runs ORDER BY id DESC LIMIT ?, 1`, [offset]);
    if (cutoffRow?.id) {
      clauses.push(`id < ?`);
      params.push(Number(cutoffRow.id));
    }
  }

  const where = clauses.length ? `WHERE ${clauses.map((c) => `(${c})`).join(' AND ')}` : '';
  const [oldRuns] = await pool.query(`SELECT id FROM crawl_runs ${where} ORDER BY id ASC LIMIT 500`, params);
  const ids = (Array.isArray(oldRuns) ? oldRuns : []).map((r) => Number(r.id)).filter(Boolean);
  if (ids.length) {
    const placeholders = ids.map(() => '?').join(',');
    await pool.query(`DELETE FROM crawl_job_events WHERE run_id IN (${placeholders})`, ids);
    await pool.query(`DELETE FROM failed_payloads WHERE run_id IN (${placeholders})`, ids);
    await pool.query(`DELETE FROM crawl_jobs WHERE run_id IN (${placeholders})`, ids);
    await pool.query(`DELETE FROM crawl_runs WHERE id IN (${placeholders})`, ids);
    console.log(`[retention] removidos ${ids.length} runs antigos (keepRuns=${keepRuns || '-'}, keepDays=${keepDays || '-'})`);
  }
}
await pool.end();
