import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { normalizeContinenteProduct } from '../../continente/src/normalizer.js';

const ROOT = resolve(new URL('..', import.meta.url).pathname);
const IN_FILE = resolve(ROOT, 'data/raw/latest_products.json');
const OUT_FILE = resolve(ROOT, 'data/normalized/latest_products_normalized.json');
const REPORT_FILE = resolve(ROOT, 'data/reports/latest_normalize_report.json');

const raw = JSON.parse(await readFile(IN_FILE, 'utf-8'));
const parsed = raw.filter((x) => x.parse_ok);

const normalized = parsed.map((p) => {
  const n = normalizeContinenteProduct({
    id: p.source_product_id,
    name: p.name,
    description: p.description,
    brand: p.brand,
    sku: p.sku,
    ean: p.ean,
    price: p.price,
    oldPrice: p.old_price
  });
  n.retailer = 'pingodoce';
  n.raw_extra = {
    old_price: p.old_price ?? null,
    pre_discount_price: p.pre_discount_price ?? null,
    discount: p.discount ?? null,
    measurement_unit: p.measurement_unit ?? null,
    category: p.category ?? null,
    image_url: p.image_url ?? null,
    availability: p.availability ?? null
  };
  return n;
});

const report = {
  created_at: new Date().toISOString(),
  totals: { raw: raw.length, parsed: parsed.length, normalized: normalized.length }
};

await writeFile(OUT_FILE, JSON.stringify(normalized, null, 2));
await writeFile(REPORT_FILE, JSON.stringify(report, null, 2));
console.log('Normalização Pingo Doce concluída:', report.totals);
