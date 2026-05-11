import './env.js';
import { spawn } from 'node:child_process';

function run(command, args, env = process.env) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      stdio: 'inherit',
      cwd: process.cwd(),
      env
    });
    child.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`${command} ${args.join(' ')} failed with ${code}`))));
  });
}

async function getLastRunId() {
  return new Promise((resolve, reject) => {
    const child = spawn(
      'node',
      [
        '-e',
        "import('./src/db.js').then(async ({pool}) => { const [rows] = await pool.query('SELECT id FROM crawl_runs ORDER BY id DESC LIMIT 1'); console.log(rows[0]?.id || 0); await pool.end(); })"
      ],
      { stdio: ['inherit', 'pipe', 'inherit'], cwd: process.cwd(), env: process.env }
    );

    let out = '';
    child.stdout.on('data', (d) => {
      out += d.toString();
      process.stdout.write(d);
    });

    child.on('exit', (code) => {
      if (code === 0) resolve(Number(out.trim() || '0'));
      else reject(new Error('failed to read last run id'));
    });
  });
}

await run('node', ['src/migrate.js']);
await run('node', ['src/queueProducts.js']);

const runId = await getLastRunId();
if (!runId) throw new Error('run id inválido para recoverProducts');

await run('node', ['src/worker.js'], { ...process.env, SCRAPE_RUN_ID: String(runId) });
await run('node', ['src/report.js'], { ...process.env, SCRAPE_RUN_ID: String(runId) });
await run('node', ['src/qualityReport.js'], { ...process.env, SCRAPE_RUN_ID: String(runId) });
