const output = document.getElementById('output');
const runBtn = document.getElementById('run');
const jobOutput = document.getElementById('jobOutput');
const jobBar = document.getElementById('jobBar');
const jobMeta = document.getElementById('jobMeta');

let activeJobId = null;
let pollTimer = null;

function extractProgress(outputText) {
  const m = String(outputText || '').match(/Progresso:\s*(\d+)\/(\d+)/g) ||
            String(outputText || '').match(/Produtos:\s*(\d+)\/(\d+)/g);
  if (!m || !m.length) return null;
  const last = m[m.length - 1].match(/(\d+)\/(\d+)/);
  if (!last) return null;
  const done = Number(last[1]);
  const total = Number(last[2]);
  if (!total) return null;
  return { done, total, percent: Math.min(100, Math.round((done / total) * 100)) };
}

async function runJob(jobKey) {
  jobOutput.textContent = `A iniciar job: ${jobKey}...`;
  jobBar.style.width = '0%';
  jobMeta.textContent = `A iniciar job: ${jobKey}...`;

  const res = await fetch('/v1/jobs/run', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ job: jobKey })
  });

  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Falha ao iniciar job');

  activeJobId = data.job_id;
  pollJob();
}

async function pollJob() {
  if (!activeJobId) return;

  try {
    const res = await fetch(`/v1/jobs/status?id=${encodeURIComponent(activeJobId)}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Erro ao obter estado do job');

    const progress = extractProgress(data.output);
    if (progress) {
      jobBar.style.width = `${progress.percent}%`;
      jobMeta.textContent = `Progresso: ${progress.done}/${progress.total} (${progress.percent}%)`;
    } else if (data.status === 'running') {
      jobMeta.textContent = 'Em execução...';
    } else if (data.status === 'done') {
      jobBar.style.width = '100%';
      jobMeta.textContent = 'Concluído com sucesso.';
    } else if (data.status === 'failed') {
      jobMeta.textContent = 'Falhou.';
    }

    jobOutput.textContent = JSON.stringify({
      id: data.id,
      status: data.status,
      started_at: data.started_at,
      ended_at: data.ended_at,
      code: data.code,
      output: data.output
    }, null, 2);

    if (data.status === 'running') {
      clearTimeout(pollTimer);
      pollTimer = setTimeout(pollJob, 1200);
    }
  } catch (err) {
    jobOutput.textContent = `Erro no estado do job: ${err.message}`;
  }
}

async function runPingoQuickFlow() {
  await runJob('pingodoce_crawl_test');
  const waitUntilDone = async () => {
    while (activeJobId) {
      const res = await fetch(`/v1/jobs/status?id=${encodeURIComponent(activeJobId)}`);
      const d = await res.json();
      if (d.status === 'done') break;
      if (d.status === 'failed') throw new Error('Crawl Pingo Doce falhou');
      await new Promise((r) => setTimeout(r, 1200));
    }
  };
  await waitUntilDone();
  await runJob('pingodoce_normalize');
}

// Navegação

document.getElementById('btnOpenIngestion').addEventListener('click', () => {
  window.location.href = '/ingestion.html';
});

document.getElementById('btnOpenBasket').addEventListener('click', () => {
  window.location.href = '/basket.html';
});

// Ações utilitárias

document.getElementById('btnHealth').addEventListener('click', async () => {
  const res = await fetch('/health');
  const data = await res.json();
  output.textContent = JSON.stringify(data, null, 2);
});

document.getElementById('btnClearJob').addEventListener('click', () => {
  activeJobId = null;
  clearTimeout(pollTimer);
  jobBar.style.width = '0%';
  jobMeta.textContent = 'Sem job ativo.';
  jobOutput.textContent = 'Sem job ativo.';
});

// Continente

document.getElementById('btnCrawlTest').addEventListener('click', () => runJob('crawl_test'));
document.getElementById('btnCrawlAll').addEventListener('click', () => runJob('crawl_all_safe'));
document.getElementById('btnNormalize').addEventListener('click', () => runJob('normalize_sitemap'));
document.getElementById('btnNutri').addEventListener('click', () => runJob('enrich_nutri_test'));

// Pingo Doce

document.getElementById('btnPingoCrawlTest').addEventListener('click', () => runJob('pingodoce_crawl_test'));
document.getElementById('btnPingoCrawlAll').addEventListener('click', () => runJob('pingodoce_crawl_all'));
document.getElementById('btnPingoNormalize').addEventListener('click', () => runJob('pingodoce_normalize'));
document.getElementById('btnPingoQuickFlow').addEventListener('click', async () => {
  try {
    await runPingoQuickFlow();
  } catch (err) {
    jobMeta.textContent = `Fluxo rápido falhou: ${err.message}`;
  }
});

// Simulação cabaz

runBtn.addEventListener('click', async () => {
  const postal = document.getElementById('postal').value.trim();
  const maxStores = Number(document.getElementById('maxStores').value);
  const lines = document.getElementById('items').value.split('\n').map((l) => l.trim()).filter(Boolean);

  const payload = {
    postal_code: postal,
    items: lines.map((q) => ({ query: q, qty: 1, policy: 'exact_or_near' })),
    constraints: { max_retailers: maxStores, include_card_discounts: false }
  };

  output.textContent = 'A calcular...';

  try {
    const res = await fetch('/v1/baskets/quote', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    output.textContent = JSON.stringify(data, null, 2);
  } catch (err) {
    output.textContent = `Erro: ${err.message}`;
  }
});
