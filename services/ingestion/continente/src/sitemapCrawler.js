import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const ROOT = resolve(new URL('..', import.meta.url).pathname);
const DATA_DIR = resolve(ROOT, 'data');
const RAW_DIR = resolve(DATA_DIR, 'raw');
const NORMALIZED_DIR = resolve(DATA_DIR, 'normalized');
const REPORTS_DIR = resolve(DATA_DIR, 'reports');
const SITEMAP_DIR = resolve(DATA_DIR, 'sitemaps');

const INDEX_URL = 'https://www.continente.pt/sitemap_index.xml';

function tsForFile(date = new Date()) {
  return date.toISOString().replace(/[:.]/g, '-');
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function ensureDirs() {
  await mkdir(RAW_DIR, { recursive: true });
  await mkdir(NORMALIZED_DIR, { recursive: true });
  await mkdir(REPORTS_DIR, { recursive: true });
  await mkdir(SITEMAP_DIR, { recursive: true });
}

async function fetchText(url, timeoutMs = 20000) {
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: {
        'user-agent': 'cabaz.pt-sitemap-crawler/0.1 (+research mode)'
      },
      signal: controller.signal
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} em ${url}`);
    return await res.text();
  } finally {
    clearTimeout(t);
  }
}

async function fetchTextWithRetry(url, timeoutMs = 20000, maxRetries = 3) {
  let lastErr = null;
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const html = await fetchText(url, timeoutMs);
      // Continente devolve por vezes páginas de erro/maintenance com HTTP 200
      if (html.includes('<title>Error | Continente Online</title>') || html.includes('error.maintenance.subtitle')) {
        throw new Error('maintenance_page');
      }
      return html;
    } catch (err) {
      lastErr = err;
      if (attempt < maxRetries) {
        await sleep(400 * attempt);
      }
    }
  }
  throw lastErr || new Error('fetch_failed');
}

function extractLocs(xml) {
  const matches = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)];
  return matches.map((m) => m[1].trim()).filter(Boolean);
}

function getArg(name, fallback = null) {
  const prefix = `--${name}=`;
  const arg = process.argv.find((a) => a.startsWith(prefix));
  return arg ? arg.slice(prefix.length) : fallback;
}

function extractJsonLdBlocks(html) {
  const blocks = [...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  return blocks.map((m) => m[1]);
}

function safeDecodeURIComponent(v) {
  try {
    return decodeURIComponent(v);
  } catch {
    return v;
  }
}

function extractEansFromNutritionUrl(html) {
  // Example in page HTML:
  // Product-ProductNutritionalInfoTab?pid=2597619&ean=2615982000000%7c2815982000000&...
  const m = html.match(/Product-ProductNutritionalInfoTab\?[^"']*?ean=([^"']*?)(?:&amp;|&)supplierid=/i);
  if (!m) return [];
  const raw = (m[1] || '').replace(/&amp;/g, '&');
  const decoded = safeDecodeURIComponent(raw);
  return decoded
    .split('|')
    .map((x) => x.trim())
    .filter((x) => /^[0-9]{13}$/.test(x));
}

function toArray(v) {
  return Array.isArray(v) ? v : [v];
}

function pickProductFromJsonLd(html) {
  const blocks = extractJsonLdBlocks(html);
  for (const rawBlock of blocks) {
    try {
      const data = JSON.parse(rawBlock.trim());
      const nodes = toArray(data);
      for (const node of nodes) {
        if (!node) continue;
        if (node['@type'] === 'Product') return node;
        if (Array.isArray(node['@graph'])) {
          for (const g of node['@graph']) {
            if (g && g['@type'] === 'Product') return g;
          }
        }
      }
    } catch {
      // ignore malformed json-ld block
    }
  }
  return null;
}

function textNorm(v) {
  return String(v || '').replace(/\s+/g, ' ').trim();
}

function priceNum(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(String(v).replace(',', '.'));
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
}

function extractPidFromUrl(url) {
  const m = url.match(/-([0-9]{5,})\.html/);
  return m ? m[1] : null;
}

function productFromPage(url, html) {
  const product = pickProductFromJsonLd(html);
  const eanCandidates = extractEansFromNutritionUrl(html);

  if (!product) {
    return {
      url,
      source_product_id: extractPidFromUrl(url),
      ean_candidates: eanCandidates,
      ean: eanCandidates[0] || null,
      parse_ok: false,
      reason: 'jsonld_product_not_found'
    };
  }

  const offer = Array.isArray(product.offers) ? product.offers[0] : product.offers;
  const brand = typeof product.brand === 'string' ? product.brand : product.brand?.name || null;

  return {
    url,
    source_product_id: extractPidFromUrl(url),
    parse_ok: true,
    name: textNorm(product.name),
    sku: product.sku || null,
    ean: product.gtin13 || product.gtin || eanCandidates[0] || null,
    ean_candidates: eanCandidates,
    brand: brand ? textNorm(brand) : null,
    price: priceNum(offer?.price),
    currency: offer?.priceCurrency || 'EUR',
    availability: offer?.availability || null,
    image: Array.isArray(product.image) ? product.image[0] : product.image || null
  };
}

async function main() {
  await ensureDirs();

  const maxPages = Number(getArg('maxPages', '0')); // 0 = all
  const delayMs = Number(getArg('delayMs', '400'));
  const maxProducts = Number(getArg('maxProducts', '0')); // 0 = all
  const concurrency = Math.max(1, Number(getArg('concurrency', '8')));
  const retries = Math.max(1, Number(getArg('retries', '3')));
  const failStopRatio = Number(getArg('failStopRatio', '0.55'));
  const failStopMinProcessed = Number(getArg('failStopMinProcessed', '3000'));
  const batchSize = Math.max(0, Number(getArg('batchSize', '0'))); // 0 = all
  const batchPauseMs = Math.max(0, Number(getArg('batchPauseMs', '0')));
  const startOffset = Math.max(0, Number(getArg('startOffset', '0')));
  const shuffle = getArg('shuffle', 'false') === 'true';

  console.log('A ler sitemap index...');
  const indexXml = await fetchText(INDEX_URL);
  const sitemapLocs = extractLocs(indexXml).filter((u) => u.includes('-product.xml'));

  const selectedSitemaps = maxPages > 0 ? sitemapLocs.slice(0, maxPages) : sitemapLocs;
  console.log(`Sitemaps de produto: ${selectedSitemaps.length}`);

  const allUrls = [];
  for (const smUrl of selectedSitemaps) {
    console.log(`A ler: ${smUrl}`);
    const xml = await fetchText(smUrl);
    const urls = extractLocs(xml).filter((u) => u.includes('.html'));
    allUrls.push(...urls);
    await sleep(150);
  }

  const uniqueUrls = [...new Set(allUrls)];
  const baseUrls = shuffle
    ? uniqueUrls
        .map((u) => ({ u, r: Math.random() }))
        .sort((a, b) => a.r - b.r)
        .map((x) => x.u)
    : uniqueUrls;

  const slicedFromOffset = baseUrls.slice(startOffset);
  const limitedByMax = maxProducts > 0 ? slicedFromOffset.slice(0, maxProducts) : slicedFromOffset;
  const targetUrls = batchSize > 0 ? limitedByMax.slice(0, batchSize) : limitedByMax;

  const ts = tsForFile();
  await writeFile(resolve(SITEMAP_DIR, `continente_product_urls_${ts}.json`), JSON.stringify(targetUrls, null, 2));
  await writeFile(resolve(SITEMAP_DIR, 'latest_product_urls.json'), JSON.stringify(targetUrls, null, 2));

  console.log(`URLs de produto obtidos: ${targetUrls.length}`);
  console.log('A extrair dados das páginas de produto...');

  const rawProducts = [];
  let parsedOk = 0;
  let failed = 0;
  const failReasons = {};
  let abortedEarly = false;
  let abortReason = null;

  for (let i = 0; i < targetUrls.length; i += concurrency) {
    const chunk = targetUrls.slice(i, i + concurrency);
    const settled = await Promise.allSettled(
      chunk.map(async (url) => {
        const html = await fetchTextWithRetry(url, 20000, retries);
        return productFromPage(url, html);
      })
    );

    for (let j = 0; j < settled.length; j++) {
      const url = chunk[j];
      const r = settled[j];
      if (r.status === 'fulfilled') {
        rawProducts.push(r.value);
        if (r.value.parse_ok) parsedOk += 1;
        else failed += 1;
      } else {
        const reason = `fetch_error: ${r.reason?.message || 'unknown'}`;
        rawProducts.push({ url, parse_ok: false, reason });
        failReasons[reason] = (failReasons[reason] || 0) + 1;
        failed += 1;
      }
    }

    const done = Math.min(i + chunk.length, targetUrls.length);
    if (done % 50 === 0 || done === targetUrls.length) {
      console.log(`Progresso: ${done}/${targetUrls.length}`);
    }

    if (done >= failStopMinProcessed) {
      const failRatio = failed / done;
      if (failRatio >= failStopRatio) {
        abortedEarly = true;
        abortReason = `fail_ratio_too_high (${failRatio.toFixed(3)} >= ${failStopRatio})`;
        console.log(`ABORTAR CRAWL: ${abortReason}`);
        break;
      }
    }

    await sleep(delayMs);
  }

  const report = {
    created_at: new Date().toISOString(),
    source: 'continente sitemap + product pages',
    totals: {
      urls_total: targetUrls.length,
      processed: parsedOk + failed,
      parsed_ok: parsedOk,
      failed
    },
    rates: {
      parsed_ok_rate: targetUrls.length ? Number((parsedOk / targetUrls.length).toFixed(4)) : 0
    },
    failure_top_reasons: Object.entries(failReasons)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([reason, count]) => ({ reason, count }))
    ,
    aborted_early: abortedEarly,
    abort_reason: abortReason,
    cursor: {
      start_offset: startOffset,
      processed: parsedOk + failed,
      next_offset: startOffset + (parsedOk + failed),
      remaining_after_this_batch: Math.max(0, baseUrls.length - (startOffset + (parsedOk + failed))),
      total_unique_urls: baseUrls.length
    }
  };

  await writeFile(resolve(RAW_DIR, `continente_sitemap_products_${ts}.json`), JSON.stringify(rawProducts, null, 2));
  await writeFile(resolve(RAW_DIR, 'latest_sitemap_products.json'), JSON.stringify(rawProducts, null, 2));
  await writeFile(resolve(REPORTS_DIR, `continente_sitemap_report_${ts}.json`), JSON.stringify(report, null, 2));
  await writeFile(resolve(REPORTS_DIR, 'latest_sitemap_report.json'), JSON.stringify(report, null, 2));

  console.log('Concluído.');
  console.log(`Parse OK: ${parsedOk}`);
  console.log(`Falhas: ${failed}`);
  console.log(`Próximo offset sugerido: ${report.cursor.next_offset}`);

  if (batchPauseMs > 0) {
    console.log(`Pausa de ${batchPauseMs}ms antes de terminar lote...`);
    await sleep(batchPauseMs);
  }
}

main().catch((err) => {
  console.error('Erro no crawler:', err.message);
  process.exit(1);
});
