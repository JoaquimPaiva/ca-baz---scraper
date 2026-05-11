import './env.js';
import { spawn } from 'node:child_process';

const scripts = [
  ['node', ['src/migrate.js']],
  ['node', ['src/importSitemaps.js']],
  ['node', ['src/fillQueue.js']]
];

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

for (const [command, args] of scripts) {
  console.log(`[scrape:all] a executar: ${command} ${args.join(' ')}`);
  await run(command, args);
}

const runIdOut = await new Promise((resolve, reject) => {
  const child = spawn(
    'node',
    [
      '-e',
      "import('./src/db.js').then(async ({pool}) => { const [rows] = await pool.query('SELECT id FROM crawl_runs ORDER BY id DESC LIMIT 1'); console.log(rows[0].id); await pool.end(); })"
    ],
    {
      stdio: ['inherit', 'pipe', 'inherit'],
      cwd: process.cwd(),
      env: process.env
    }
  );

  let out = '';
  child.stdout.on('data', (d) => {
    out += d.toString();
    process.stdout.write(d);
  });

  child.on('exit', (code) => {
    if (code === 0) resolve(out.trim());
    else reject(new Error('failed to read run id'));
  });
});

const runId = Number(runIdOut);
if (!runId) throw new Error('run id inválido');

console.log(`[scrape:all] run_id selecionado: ${runId}`);
console.log('[scrape:all] a iniciar workers...');
await run('node', ['src/worker.js'], { ...process.env, SCRAPE_RUN_ID: String(runId) });
console.log('[scrape:all] a gerar relatório...');
await run('node', ['src/report.js'], { ...process.env, SCRAPE_RUN_ID: String(runId) });
