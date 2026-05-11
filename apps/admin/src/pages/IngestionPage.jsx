import { useEffect, useMemo, useRef, useState } from 'react';
import { fetchOverview, getJobStatus, runJob } from '../lib/api.js';

const JOBS = [
  { key: 'resilient_scrape_all', label: 'Scrape All (resilient)' },
  { key: 'resilient_recover_failed', label: 'Recover Failed' },
  { key: 'resilient_recover_products', label: 'Recover Products (from products.url)' },
  { key: 'pingodoce_crawl_test', label: 'Pingo Doce Crawl Test' },
  { key: 'normalize_sitemap', label: 'Continente Normalize Sitemap' }
];

export default function IngestionPage() {
  const [overview, setOverview] = useState(null);
  const [selectedJob, setSelectedJob] = useState(JOBS[0].key);
  const [jobId, setJobId] = useState('');
  const [jobStatus, setJobStatus] = useState(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');
  const timerRef = useRef(null);

  useEffect(() => {
    fetchOverview().then(setOverview).catch((e) => setError(e.message || 'Falha ao carregar overview'));
    return () => clearTimeout(timerRef.current);
  }, []);

  async function poll(id) {
    try {
      const status = await getJobStatus(id);
      setJobStatus(status);
      if (status.status === 'running') {
        timerRef.current = setTimeout(() => poll(id), 1200);
      } else {
        setRunning(false);
      }
    } catch (err) {
      setError(err.message || 'Falha ao ler status do job');
      setRunning(false);
    }
  }

  async function onRun() {
    setRunning(true);
    setError('');
    setJobStatus(null);
    try {
      const started = await runJob(selectedJob);
      setJobId(started.job_id);
      poll(started.job_id);
    } catch (err) {
      setError(err.message || 'Falha ao iniciar job');
      setRunning(false);
    }
  }

  const barWidth = useMemo(() => {
    if (!jobStatus?.output) return 0;
    const lines = String(jobStatus.output).match(/(Progresso|Produtos):\s*(\d+)\/(\d+)/g) || [];
    if (!lines.length) return 20;
    const last = lines[lines.length - 1].match(/(\d+)\/(\d+)/);
    if (!last) return 20;
    const done = Number(last[1]);
    const total = Number(last[2]);
    if (!total) return 20;
    return Math.min(100, Math.round((done / total) * 100));
  }, [jobStatus]);

  return (
    <section className="page-shell -mt-20 pt-20 space-y-6">
      <article className="page-hero">
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 md:text-4xl">Operações</h1>
        <p className="mt-2 text-slate-600">Controla jobs de ingestão e monitoriza o estado do pipeline de dados em tempo real.</p>
      </article>

      <article className="card">
        <h2 className="text-xl font-semibold">Pipeline de Ingestion</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-[1fr_auto]">
          <select className="input" value={selectedJob} onChange={(e) => setSelectedJob(e.target.value)}>
            {JOBS.map((j) => <option key={j.key} value={j.key}>{j.label}</option>)}
          </select>
          <button className="btn-primary" onClick={onRun} disabled={running}>{running ? 'A executar...' : 'Executar job'}</button>
        </div>
        {!!error && <p className="mt-3 text-sm text-red-600">{error}</p>}
      </article>

      <article className="card">
        <h3 className="text-lg font-semibold">Estado do Job</h3>
        <div className="mt-3 h-3 overflow-hidden rounded-full bg-slate-200">
          <div className="h-full bg-brand transition-all" style={{ width: `${barWidth}%` }} />
        </div>
        <p className="mt-2 text-sm text-slate-600">Job ID: {jobId || '-'}</p>
        <p className="mt-1 text-sm text-slate-600">Estado: {jobStatus?.status || '-'}</p>
        <pre className="mt-3 max-h-80 overflow-auto rounded-xl bg-slate-950 p-4 text-xs text-green-200">
{jobStatus ? JSON.stringify(jobStatus, null, 2) : 'Sem execução recente'}
        </pre>
      </article>

      <article className="card">
        <h3 className="text-lg font-semibold">Overview scraping resiliente</h3>
        <pre className="mt-3 max-h-96 overflow-auto rounded-xl bg-slate-950 p-4 text-xs text-green-200">
{overview ? JSON.stringify(overview, null, 2) : 'A carregar...'}
        </pre>
      </article>
    </section>
  );
}
