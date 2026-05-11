export function nowSqlDate(d = new Date()) {
  return d.toISOString().slice(0, 19).replace('T', ' ');
}

export function tsKey(d = new Date()) {
  return d.toISOString().replace(/[-:TZ.]/g, '').slice(0, 14);
}

export async function fetchWithTimeout(url, timeoutMs, headers = {}, init = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, headers, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}

export function classifyError(error, httpStatus) {
  if (httpStatus === 404) return { retryable: false, code: 'not_found' };
  const msg = String(error?.message || '').toLowerCase();
  if (msg.includes('redirected_to_non_product_home')) return { retryable: false, code: 'not_found' };
  if (httpStatus === 429) return { retryable: true, code: 'rate_limited' };
  if (httpStatus === 500 || httpStatus === 503) return { retryable: true, code: 'server_error' };

  if (msg.includes('redirected_to_non_product')) return { retryable: true, code: 'redirect_block' };
  if (msg.includes('abort') || msg.includes('timeout')) return { retryable: true, code: 'timeout' };
  if (msg.includes('parse')) return { retryable: true, code: 'parser_error' };
  return { retryable: true, code: 'unknown' };
}
