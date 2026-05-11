const BASE = '';
const REQUEST_TIMEOUT_MS = 12000;

function withTimeout(ms = REQUEST_TIMEOUT_MS) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(new Error('timeout')), ms);
  return {
    signal: controller.signal,
    clear: () => clearTimeout(timeoutId)
  };
}

async function getJson(url) {
  const request = withTimeout();
  try {
    const res = await fetch(`${BASE}${url}`, { signal: request.signal });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new Error('Pedido demorou demasiado tempo. Tenta novamente.');
    }
    throw err;
  } finally {
    request.clear();
  }
}

async function postJson(url, payload) {
  const request = withTimeout();
  try {
    const res = await fetch(`${BASE}${url}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: request.signal
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new Error('Pedido demorou demasiado tempo. Tenta novamente.');
    }
    throw err;
  } finally {
    request.clear();
  }
}

export function fetchOverview() {
  return getJson('/v1/ingestion/resilient/overview');
}

export function fetchCatalogLite(retailers = ['continente', 'pingodoce', 'auchan', 'aldi'], limit = 50000) {
  const q = encodeURIComponent(retailers.join(','));
  return getJson(`/v1/ingestion/resilient/catalog-lite?retailers=${q}&limit=${limit}`);
}

export function fetchProducts(params = {}) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') search.set(k, String(v));
  });
  return getJson(`/v1/ingestion/resilient/products?${search.toString()}`);
}

export function quoteBasket(payload) {
  return postJson('/v1/baskets/quote', payload);
}

export function runJob(jobKey) {
  return postJson('/v1/jobs/run', { job: jobKey });
}

export function getJobStatus(jobId) {
  return getJson(`/v1/jobs/status?id=${encodeURIComponent(jobId)}`);
}
