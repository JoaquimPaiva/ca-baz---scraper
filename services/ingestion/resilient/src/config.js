import './env.js';

export const config = {
  mysql: {
    host: process.env.MYSQL_HOST || '127.0.0.1',
    port: Number(process.env.MYSQL_PORT || '3306'),
    user: process.env.MYSQL_USER || 'root',
    password: process.env.MYSQL_PASSWORD || 'root',
    database: process.env.MYSQL_DATABASE || 'cabaz',
    connectionLimit: Number(process.env.MYSQL_POOL_SIZE || '10')
  },
  worker: {
    concurrency: Number(process.env.SCRAPER_CONCURRENCY || '5'),
    timeoutMs: Number(process.env.SCRAPER_TIMEOUT_MS || '30000'),
    maxRetries: Number(process.env.SCRAPER_MAX_RETRIES || '3'),
    playwrightFallback: process.env.SCRAPER_PLAYWRIGHT_FALLBACK !== '0',
    playwrightTimeoutMs: Number(process.env.SCRAPER_PLAYWRIGHT_TIMEOUT_MS || '45000'),
    sampleFailedHtmlChars: Number(process.env.SCRAPER_FAILED_HTML_SAMPLE_CHARS || '60000'),
    userAgent:
      process.env.SCRAPER_USER_AGENT ||
      'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
    acceptLanguage: process.env.SCRAPER_ACCEPT_LANGUAGE || 'pt-PT,pt;q=0.9,en;q=0.8'
  },
  retailerConcurrency: {
    continente: Number(process.env.CONCURRENCY_CONTINENTE || '5'),
    auchan: Number(process.env.CONCURRENCY_AUCHAN || '8'),
    pingodoce: Number(process.env.CONCURRENCY_PINGODOCE || '3'),
    aldi: Number(process.env.CONCURRENCY_ALDI || '3'),
    mercadona: Number(process.env.CONCURRENCY_MERCADONA || '3')
  },
  queue: {
    idleSleepMs: Number(process.env.SCRAPER_IDLE_SLEEP_MS || '1500'),
    maxFutureRetrySleepMs: Number(process.env.SCRAPER_MAX_FUTURE_RETRY_SLEEP_MS || '5000')
  },
  blacklist: {
    enabled: process.env.SCRAPER_BLACKLIST_ENABLED !== '0',
    retryableFailureHours: Number(process.env.SCRAPER_BLACKLIST_RETRYABLE_HOURS || '72'),
    nonRetryableFailureHours: Number(process.env.SCRAPER_BLACKLIST_NONRETRYABLE_HOURS || '720')
  }
};

export function retryDelayMs(attempt, httpStatus) {
  if (httpStatus === 429) return 120000;
  if (attempt <= 1) return 30000;
  if (attempt === 2) return 120000;
  return 600000;
}
