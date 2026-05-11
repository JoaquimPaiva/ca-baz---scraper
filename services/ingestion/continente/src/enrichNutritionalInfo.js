import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const ROOT = resolve(new URL('..', import.meta.url).pathname);
const RAW_PRODUCTS_FILE = resolve(ROOT, 'data/raw/latest_sitemap_products.json');
const OUT_FILE = resolve(ROOT, 'data/raw/latest_sitemap_products_enriched.json');
const REPORT_FILE = resolve(ROOT, 'data/reports/latest_nutri_enrichment_report.json');

function getArg(name, fallback = null) {
  const prefix = `--${name}=`;
  const arg = process.argv.find((a) => a.startsWith(prefix));
  return arg ? arg.slice(prefix.length) : fallback;
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function decodeHtmlBasic(s = '') {
  return String(s)
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&ccedil;/g, 'ç')
    .replace(/&atilde;/g, 'ã')
    .replace(/&aacute;/g, 'á')
    .replace(/&eacute;/g, 'é')
    .replace(/&iacute;/g, 'í')
    .replace(/&oacute;/g, 'ó')
    .replace(/&uacute;/g, 'ú')
    .replace(/&ordf;/g, 'ª')
    .replace(/&deg;/g, 'º')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractBlockText(html, className) {
  const rgx = new RegExp(`<div class=\\"${className}\\">([\\s\\S]*?)<\\/div>`, 'i');
  const m = html.match(rgx);
  if (!m) return null;
  const text = decodeHtmlBasic(m[1]);
  return text || null;
}

function extractNutrients(html) {
  const rows = [...html.matchAll(/<div class="nutrients-row row">([\s\S]*?)<\/div>\s*<\/div>?/g)];
  const nutrients = [];

  for (const r of rows) {
    const cells = [...r[1].matchAll(/<div class="nutriInfo-details[^>]*>([\s\S]*?)<\/div>/g)]
      .map((x) => decodeHtmlBasic(x[1]));
    if (cells.length >= 3 && cells[0].toLowerCase() !== 'nutriente') {
      nutrients.push({
        nutrient: cells[0],
        quantity: cells[1],
        unit: cells[2]
      });
    }
  }

  return nutrients;
}

async function fetchText(url, timeoutMs = 20000) {
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: { 'user-agent': 'cabaz.pt-nutri-enricher/0.1 (+research mode)' },
      signal: controller.signal
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } finally {
    clearTimeout(t);
  }
}

function buildNutriUrl(pid, ean) {
  const base = 'https://www.continente.pt/on/demandware.store/Sites-continente-Site/default/Product-ProductNutritionalInfoTab';
  const eanParam = ean ? encodeURIComponent(ean) : '';
  return `${base}?pid=${encodeURIComponent(pid)}&ean=${eanParam}&supplierid=&enabledce=true`;
}

async function main() {
  const maxProducts = Number(getArg('maxProducts', '25'));
  const delayMs = Number(getArg('delayMs', '350'));

  const raw = JSON.parse(await readFile(RAW_PRODUCTS_FILE, 'utf-8'));
  const parsed = raw.filter((p) => p.parse_ok && p.source_product_id);
  const target = parsed.slice(0, maxProducts > 0 ? maxProducts : parsed.length);

  let ok = 0;
  let fail = 0;

  for (let i = 0; i < target.length; i++) {
    const p = target[i];
    const eanForRequest = Array.isArray(p.ean_candidates) && p.ean_candidates.length
      ? p.ean_candidates.join('|')
      : (p.ean || '');
    const url = buildNutriUrl(p.source_product_id, eanForRequest);

    try {
      const html = await fetchText(url);
      p.nutrition_source_url = url;
      p.nutrition = {
        regulated_name: extractBlockText(html, 'regulated-product-name'),
        producer_name: extractBlockText(html, 'contact-information--name'),
        producer_address: extractBlockText(html, 'contact-information--address'),
        ingredients: extractBlockText(html, 'ingredients'),
        allergens: extractBlockText(html, 'allergen-statement'),
        country_origin: extractBlockText(html, 'country-origin'),
        daily_reference: extractBlockText(html, 'daily-value-intake-reference'),
        nutrients: extractNutrients(html)
      };
      ok += 1;
    } catch (err) {
      p.nutrition_source_url = url;
      p.nutrition_error = err.message;
      fail += 1;
    }

    if ((i + 1) % 10 === 0 || i === target.length - 1) {
      console.log(`Enriquecimento: ${i + 1}/${target.length}`);
    }
    await sleep(delayMs);
  }

  await writeFile(OUT_FILE, JSON.stringify(raw, null, 2));

  const report = {
    created_at: new Date().toISOString(),
    totals: {
      source_products: raw.length,
      attempted: target.length,
      enriched_ok: ok,
      failed: fail
    }
  };

  await writeFile(REPORT_FILE, JSON.stringify(report, null, 2));

  console.log('Enriquecimento concluído.');
  console.log(report.totals);
  console.log(`Output: ${OUT_FILE}`);
}

main().catch((err) => {
  console.error('Erro:', err.message);
  process.exit(1);
});
