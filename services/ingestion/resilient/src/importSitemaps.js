import './env.js';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool } from './db.js';
import { nowSqlDate, fetchWithTimeout } from './utils.js';

const CONTINENTE_SITEMAP_INDEX = 'https://www.continente.pt/sitemap_index.xml';
const PINGODOCE_SITEMAP_INDEX = 'https://www.pingodoce.pt/home/sitemap_index.xml';
const AUCHAN_SITEMAP_INDEX = 'https://www.auchan.pt/sitemap_index.xml';
const ALDI_SITEMAP_INDEX = 'https://www.aldi.pt/.aldi-nord-sitemap.xml';
const IMPORT_BATCH_SIZE = Number(process.env.SITEMAP_IMPORT_BATCH_SIZE || '1000');
const SITEMAP_FETCH_CONCURRENCY = Number(process.env.SITEMAP_FETCH_CONCURRENCY || '4');

function extractLocs(xml) {
  return [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => String(m[1] || '').trim()).filter(Boolean);
}

async function fetchText(url, timeoutMs = 25000) {
  const res = await fetchWithTimeout(url, timeoutMs, {
    'user-agent':
      'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
    'accept-language': 'pt-PT,pt;q=0.9,en;q=0.8'
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} em ${url}`);
  return res.text();
}

async function loadContinenteUrlsFromLiveSitemap(maxSitemaps = 12) {
  const indexXml = await fetchText(CONTINENTE_SITEMAP_INDEX);
  const sitemapLocs = extractLocs(indexXml).filter((u) => u.includes('-product.xml'));
  const selected = sitemapLocs.slice(0, maxSitemaps);

  const out = [];
  let cursor = 0;

  async function worker() {
    while (true) {
      const idx = cursor++;
      if (idx >= selected.length) return;
      const smUrl = selected[idx];
      const xml = await fetchText(smUrl);
      const urls = extractLocs(xml).filter((u) => /\/produto\/.*\.html$/i.test(u));
      out.push(...urls);
      console.log(`[import] sitemap ${idx + 1}/${selected.length}: +${urls.length} urls`);
    }
  }

  const workers = Array.from(
    { length: Math.min(SITEMAP_FETCH_CONCURRENCY, Math.max(1, selected.length)) },
    () => worker()
  );
  await Promise.all(workers);

  return [...new Set(out)];
}

async function loadPingodoceUrlsFromFile() {
  const file = resolve(fileURLToPath(new URL('../../pingodoce/data/sitemaps/latest_product_urls.json', import.meta.url)));
  const raw = await readFile(file, 'utf8');
  const urls = JSON.parse(raw);
  return Array.isArray(urls) ? urls : [];
}

async function loadPingodoceUrlsFromLiveSitemap() {
  const indexXml = await fetchText(PINGODOCE_SITEMAP_INDEX);
  const sitemapLocs = extractLocs(indexXml).filter((u) => u.includes('-product.xml'));
  if (!sitemapLocs.length) return [];

  const out = [];
  let cursor = 0;
  async function worker() {
    while (true) {
      const idx = cursor++;
      if (idx >= sitemapLocs.length) return;
      const smUrl = sitemapLocs[idx];
      const xml = await fetchText(smUrl);
      const urls = extractLocs(xml).filter((u) => /\/home\/produtos\/.*\.html$/i.test(u));
      out.push(...urls);
      console.log(`[import] pingodoce sitemap ${idx + 1}/${sitemapLocs.length}: +${urls.length} urls`);
    }
  }

  const workers = Array.from(
    { length: Math.min(SITEMAP_FETCH_CONCURRENCY, Math.max(1, sitemapLocs.length)) },
    () => worker()
  );
  await Promise.all(workers);
  return [...new Set(out)];
}

async function loadAuchanUrlsFromLiveSitemap(maxSitemaps = 8) {
  const indexXml = await fetchText(AUCHAN_SITEMAP_INDEX);
  const sitemapLocs = extractLocs(indexXml).filter((u) => u.includes('-product.xml'));
  const selected = sitemapLocs.slice(0, maxSitemaps);
  if (!selected.length) return [];

  const out = [];
  let cursor = 0;
  async function worker() {
    while (true) {
      const idx = cursor++;
      if (idx >= selected.length) return;
      const smUrl = selected[idx];
      const xml = await fetchText(smUrl);
      const urls = extractLocs(xml).filter((u) => /\/pt\/.*\/\d+\.html$/i.test(u));
      out.push(...urls);
      console.log(`[import] auchan sitemap ${idx + 1}/${selected.length}: +${urls.length} urls`);
    }
  }

  const workers = Array.from(
    { length: Math.min(SITEMAP_FETCH_CONCURRENCY, Math.max(1, selected.length)) },
    () => worker()
  );
  await Promise.all(workers);
  return [...new Set(out)];
}

async function loadAldiUrlsFromLiveSitemap() {
  const indexXml = await fetchText(ALDI_SITEMAP_INDEX);
  const sitemapLocs = extractLocs(indexXml);
  const pagesSitemap = sitemapLocs.find((u) => u.includes('-sitemap-pages.xml'));
  if (!pagesSitemap) return [];

  const pagesXml = await fetchText(pagesSitemap);
  const urls = extractLocs(pagesXml).filter((u) => {
    const isArticle = /\.article\.html$/i.test(u);
    const isProductLike = /\/(produtos|oportunidades-da-semana)\//i.test(u);
    const isRecipe = /\/receitas-aldi\//i.test(u);
    return isArticle && isProductLike && !isRecipe;
  });
  return [...new Set(urls)];
}

async function importRetailerUrls(retailer, urls) {
  const ts = nowSqlDate();
  const uniqueUrls = [...new Set(urls)];

  const [[beforeCountRow]] = await pool.query(
    `SELECT COUNT(*) AS total FROM product_urls WHERE retailer = ?`,
    [retailer]
  );
  const beforeCount = Number(beforeCountRow?.total || 0);

  await pool.query(
    `UPDATE product_urls
     SET is_in_latest_sitemap = 0, updated_at = ?
     WHERE retailer = ?`,
    [ts, retailer]
  );

  for (let i = 0; i < uniqueUrls.length; i += IMPORT_BATCH_SIZE) {
    const chunk = uniqueUrls.slice(i, i + IMPORT_BATCH_SIZE);
    const placeholders = chunk.map(() => '(?, ?, \'pending\', 1, 0, ?, ?, ?, ?)').join(',');
    const values = [];
    for (const url of chunk) {
      values.push(retailer, url, ts, ts, ts, ts);
    }

    await pool.query(
      `INSERT INTO product_urls
        (retailer, url, status, is_in_latest_sitemap, retry_count, created_at, updated_at, first_seen_at, last_seen_at)
       VALUES ${placeholders}
       ON DUPLICATE KEY UPDATE
         updated_at = VALUES(updated_at),
         is_in_latest_sitemap = 1,
         last_seen_at = VALUES(last_seen_at),
         status = CASE
           WHEN status IN ('done', 'processing') THEN status
           WHEN last_error LIKE 'not_found:%' THEN 'failed'
           ELSE 'pending'
         END`,
      values
    );

    if ((i / IMPORT_BATCH_SIZE) % 10 === 0) {
      console.log(`[import] ${retailer}: ${Math.min(i + chunk.length, uniqueUrls.length)}/${uniqueUrls.length}`);
    }
  }

  const [[afterCountRow]] = await pool.query(
    `SELECT COUNT(*) AS total FROM product_urls WHERE retailer = ?`,
    [retailer]
  );
  const afterCount = Number(afterCountRow?.total || 0);
  const inserted = Math.max(0, afterCount - beforeCount);
  const updated = Math.max(0, uniqueUrls.length - inserted);

  return { inserted, updated };
}

let totalInserted = 0;
let totalUpdated = 0;

try {
  const continenteUrls = await loadContinenteUrlsFromLiveSitemap(Number(process.env.CONTINENTE_SITEMAP_PAGES || '12'));
  const r1 = await importRetailerUrls('continente', continenteUrls);
  totalInserted += r1.inserted;
  totalUpdated += r1.updated;
  console.log(`[import] continente(live sitemap): ${continenteUrls.length} urls processadas`);
} catch (err) {
  console.warn(`[import] falha ao carregar sitemap live do continente: ${err.message}`);
}

try {
  let pingoUrls = [];
  let source = 'file';
  try {
    pingoUrls = await loadPingodoceUrlsFromLiveSitemap();
    source = 'live sitemap';
  } catch (err) {
    console.warn(`[import] falha ao carregar sitemap live do pingodoce: ${err.message}`);
    pingoUrls = await loadPingodoceUrlsFromFile();
    source = 'file fallback';
  }
  const r2 = await importRetailerUrls('pingodoce', pingoUrls);
  totalInserted += r2.inserted;
  totalUpdated += r2.updated;
  console.log(`[import] pingodoce(${source}): ${pingoUrls.length} urls processadas`);
} catch (err) {
  console.warn(`[import] falha pingo doce file: ${err.message}`);
}

try {
  const auchanUrls = await loadAuchanUrlsFromLiveSitemap(Number(process.env.AUCHAN_SITEMAP_PAGES || '8'));
  const r3 = await importRetailerUrls('auchan', auchanUrls);
  totalInserted += r3.inserted;
  totalUpdated += r3.updated;
  console.log(`[import] auchan(live sitemap): ${auchanUrls.length} urls processadas`);
} catch (err) {
  console.warn(`[import] falha ao carregar sitemap live do auchan: ${err.message}`);
}

try {
  const aldiUrls = await loadAldiUrlsFromLiveSitemap();
  const r4 = await importRetailerUrls('aldi', aldiUrls);
  totalInserted += r4.inserted;
  totalUpdated += r4.updated;
  console.log(`[import] aldi(live sitemap): ${aldiUrls.length} urls processadas`);
} catch (err) {
  console.warn(`[import] falha ao carregar sitemap live do aldi: ${err.message}`);
}

console.log(`[import] concluído. inseridas=${totalInserted}, atualizadas=${totalUpdated}`);
await pool.end();
