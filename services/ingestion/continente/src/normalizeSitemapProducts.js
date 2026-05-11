import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { normalizeContinenteProduct } from './normalizer.js';

const ROOT = resolve(new URL('..', import.meta.url).pathname);
const RAW_FILE = resolve(ROOT, 'data/raw/latest_sitemap_products.json');
const OUT_FILE = resolve(ROOT, 'data/normalized/latest_sitemap_products_normalized.json');

const raw = JSON.parse(await readFile(RAW_FILE, 'utf-8'));
const onlyParsed = raw.filter((p) => p.parse_ok);

const normalized = onlyParsed.map((p) =>
  normalizeContinenteProduct({
    id: p.source_product_id,
    name: p.name,
    brand: p.brand,
    sku: p.sku,
    ean: p.ean,
    price: p.price,
    description: '',
    url: p.url
  })
);

await writeFile(OUT_FILE, JSON.stringify(normalized, null, 2));

console.log('Produtos de sitemap normalizados:', normalized.length);
console.log('Ficheiro:', OUT_FILE);
