const refreshBtn = document.getElementById('refresh');
const runAllBtn = document.getElementById('runAll');
const recoverBtn = document.getElementById('recoverFailed');
const openProductsBtn = document.getElementById('openProducts');
const jobsEl = document.getElementById('jobs');
const kpisEl = document.getElementById('kpis');
const runsRows = document.getElementById('runsRows');
const failedRows = document.getElementById('failedRows');

const activeJobs = new Map();

function safe(v) {
  return String(v ?? '-')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

async function runJob(jobKey) {
  const res = await fetch('/v1/jobs/run', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ job: jobKey })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Falha ao iniciar job');
  activeJobs.set(data.job_id, { id: data.job_id, status: 'running', output: '' });
  renderJobs();
}

async function pollJobs() {
  for (const [jobId, meta] of activeJobs.entries()) {
    try {
      const res = await fetch(`/v1/jobs/status?id=${encodeURIComponent(jobId)}`);
      const data = await res.json();
      if (!res.ok) continue;
      activeJobs.set(jobId, data);
      if (data.status === 'done' || data.status === 'failed') {
        setTimeout(() => activeJobs.delete(jobId), 15000);
      }
    } catch {
      // ignore polling errors
    }
  }
  renderJobs();
}

function renderJobs() {
  const list = [...activeJobs.values()];
  if (!list.length) {
    jobsEl.textContent = 'Sem jobs ativos.';
    return;
  }
  jobsEl.textContent = JSON.stringify(list, null, 2);
}

function renderKpis(overview) {
  const url = overview?.url_stats || {};
  const p = overview?.products_stats || {};

  const cards = [
    ['URLs total', url.total || 0],
    ['Pending', url.pending_count || 0],
    ['Processing', url.processing_count || 0],
    ['Done', url.done_count || 0],
    ['Failed', url.failed_count || 0],
    ['Produtos', p.total || 0],
    ['Com EAN', p.with_ean || 0],
    ['Com Categoria', p.with_category || 0],
    ['Com Subcategoria', p.with_subcategory || 0]
  ];

  kpisEl.innerHTML = cards
    .map(([label, val]) => `<div class="kpi"><span>${safe(label)}</span><b>${safe(val)}</b></div>`)
    .join('');
}

function renderRuns(rows) {
  runsRows.innerHTML = '';
  for (const row of rows || []) {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${safe(row.id)}</td>
      <td>${safe(row.run_key)}</td>
      <td>${safe(row.status)}</td>
      <td>${safe(row.started_at)}</td>
      <td>${safe(row.finished_at || '-')}</td>
    `;
    runsRows.appendChild(tr);
  }
}

function renderFailed(rows) {
  failedRows.innerHTML = '';
  for (const row of rows || []) {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${safe(row.retailer)}</td>
      <td style="max-width:520px;word-break:break-all">${safe(row.url)}</td>
      <td>${safe(row.retry_count)}</td>
      <td>${safe(row.http_status || '-')}</td>
      <td style="max-width:420px;word-break:break-word">${safe(row.last_error || '-')}</td>
      <td>${safe(row.updated_at)}</td>
    `;
    failedRows.appendChild(tr);
  }
}

async function refreshOverview() {
  const res = await fetch('/v1/ingestion/resilient/overview');
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Falha ao carregar overview');
  renderKpis(data);
  renderRuns(data.recent_runs);
  renderFailed(data.recent_failed);
}

runAllBtn.addEventListener('click', async () => {
  runAllBtn.disabled = true;
  try {
    await runJob('resilient_scrape_all');
    await refreshOverview();
  } catch (err) {
    alert(err.message);
  } finally {
    runAllBtn.disabled = false;
  }
});

recoverBtn.addEventListener('click', async () => {
  recoverBtn.disabled = true;
  try {
    await runJob('resilient_recover_failed');
    await refreshOverview();
  } catch (err) {
    alert(err.message);
  } finally {
    recoverBtn.disabled = false;
  }
});

refreshBtn.addEventListener('click', refreshOverview);
openProductsBtn.addEventListener('click', () => {
  window.location.href = '/products.html';
});

setInterval(pollJobs, 2500);
setInterval(refreshOverview, 5000);
refreshOverview();
renderJobs();
