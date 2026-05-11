import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const ROOT = resolve(new URL('..', import.meta.url).pathname);
const DATA_DIR = resolve(ROOT, 'data');
const RAW_DIR = resolve(DATA_DIR, 'raw');
const REPORTS_DIR = resolve(DATA_DIR, 'reports');
const SITEMAPS_DIR = resolve(DATA_DIR, 'sitemaps');
const BASE = 'https://www.pingodoce.pt';
const SEED = `${BASE}/home/produtos/`;

function sleep(ms){ return new Promise(r=>setTimeout(r,ms)); }
function ts(){ return new Date().toISOString().replace(/[:.]/g,'-'); }
function getArg(name, fallback=null){
  const p=`--${name}=`;
  const a=process.argv.find(x=>x.startsWith(p));
  return a ? a.slice(p.length) : fallback;
}

async function ensure(){
  await mkdir(RAW_DIR,{recursive:true});
  await mkdir(REPORTS_DIR,{recursive:true});
  await mkdir(SITEMAPS_DIR,{recursive:true});
}

async function fetchText(url, timeoutMs=20000){
  const c=new AbortController();
  const t=setTimeout(()=>c.abort(),timeoutMs);
  try{
    const r=await fetch(url,{headers:{'user-agent':'cabaz.pt-pingodoce-crawler/0.1'},signal:c.signal});
    if(!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.text();
  } finally { clearTimeout(t); }
}

function abs(href){
  if(!href) return null;
  if(href.startsWith('http')) return href;
  if(href.startsWith('/')) return `${BASE}${href}`;
  return null;
}

function extractLinks(html){
  const out=[];
  const matches=[...html.matchAll(/href=["']([^"']+)["']/gi)];
  for(const m of matches){
    const u=abs(m[1]);
    if(!u) continue;
    if(!u.includes('/home/produtos/')) continue;
    out.push(u.split('#')[0]);
  }
  return [...new Set(out)];
}

function isProductUrl(u){
  return /-\d+\.html\??$/.test(u);
}

function decodeHtml(s=''){
  return String(s)
    .replace(/&quot;/g,'"').replace(/&amp;/g,'&').replace(/&nbsp;/g,' ')
    .replace(/&ccedil;/g,'ç').replace(/&atilde;/g,'ã').replace(/&aacute;/g,'á').replace(/&eacute;/g,'é')
    .replace(/&iacute;/g,'í').replace(/&oacute;/g,'ó').replace(/&uacute;/g,'ú').replace(/&#39;/g,"'")
    .replace(/\s+/g,' ').trim();
}

function extractJsonLdProduct(html){
  const blocks=[...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  for(const b of blocks){
    try{
      const data=JSON.parse(b[1].trim());
      const arr=Array.isArray(data)?data:[data];
      for(const n of arr){ if(n && n['@type']==='Product') return n; }
    }catch{}
  }
  return null;
}

function toMoney(v){
  if (v === null || v === undefined || v === '') return null;
  const n = Number(String(v).replace(',', '.'));
  if (!Number.isFinite(n)) return null;
  return Math.round(n * 100) / 100;
}

function extractProductGtmInfo(html){
  const wrapperMatch = html.match(/<div[^>]*class="[^"]*product-detail[^"]*product-wrapper[^"]*"[^>]*data-gtm-info="([^"]+)"/i);
  const raw = wrapperMatch?.[1];
  if (!raw) return null;
  try{
    const parsed = JSON.parse(decodeHtml(raw));
    const item = Array.isArray(parsed?.items) ? parsed.items[0] : null;
    return { root: parsed || null, item: item || null };
  }catch{
    return null;
  }
}

function extractPrice(html, gtm){
  const fromItem = toMoney(gtm?.item?.price);
  const fromRoot = toMoney(gtm?.root?.value);
  if (fromItem !== null) return fromItem;
  if (fromRoot !== null) return fromRoot;

  const contentMatch = html.match(/<span[^>]*class="[^"]*sales[^"]*"[\s\S]*?<span[^>]*class="[^"]*value[^"]*"[^>]*content="([0-9]+(?:\.[0-9]+)?)"/i);
  const fromContent = toMoney(contentMatch?.[1]);
  if (fromContent !== null) return fromContent;

  const fromText = html.match(/class="[^"]*sales[^"]*"[\s\S]*?([0-9]+,[0-9]{2})\s*€/i);
  return toMoney(fromText?.[1] || null);
}

function extractOldPrice(html){
  const fromContent = html.match(/class="[^"]*strike-through[^"]*"[\s\S]*?<span[^>]*class="[^"]*value[^"]*"[^>]*content="([0-9]+(?:\.[0-9]+)?)"/i);
  const oldFromContent = toMoney(fromContent?.[1]);
  if (oldFromContent !== null) return oldFromContent;

  const fromText = html.match(/class="[^"]*strike-through[^"]*"[\s\S]*?([0-9]+,[0-9]{2})\s*€/i);
  return toMoney(fromText?.[1] || null);
}

function extractDiscountPercent(html){
  const m = html.match(/(?:Poupe|Desconto)[^0-9]{0,25}([0-9]{1,3})\s*%/i);
  const n = toMoney(m?.[1] || null);
  return n === null ? null : Math.abs(n);
}

function extractMeasurementUnit(html){
  const m = html.match(/<h1[^>]*class="[^"]*product-unit-measure[^"]*"[^>]*>([\s\S]*?)<\/h1>/i);
  if (!m?.[1]) return null;
  return decodeHtml(m[1]).replace(/<[^>]+>/g, '').trim() || null;
}

function extractCategoryFromBreadcrumb(html){
  const matches = [...html.matchAll(/<a[^>]*href="\/home\/produtos\/[^"]*"[^>]*>([^<]+)<\/a>/gi)];
  if (!matches.length) return null;
  for (let i = matches.length - 1; i >= 0; i -= 1) {
    const name = decodeHtml(matches[i][1] || '').replace(/\//g, '').trim();
    if (name && name.toLowerCase() !== 'produtos') return name;
  }
  return null;
}

function extractAvailability(html){
  const outOfStock = html.match(/data-is-product-out-of-stock="(true|false)"/i)?.[1];
  if (outOfStock === 'true') return 'http://schema.org/OutOfStock';
  if (outOfStock === 'false') return 'http://schema.org/InStock';
  return null;
}

function extractImages(html, product){
  const set = new Set();
  const rawImgs = Array.isArray(product?.image) ? product.image : (product?.image ? [product.image] : []);
  for (const img of rawImgs) if (img) set.add(String(img));

  const matches = [...html.matchAll(/<img[^>]+itemprop="image"[^>]+src="([^"]+)"/gi)];
  for (const m of matches) if (m?.[1]) set.add(m[1]);
  return [...set];
}

function extractEanCandidates(html, product){
  const set = new Set();
  const gtin = product?.gtin13 || product?.gtin;
  if (gtin) set.add(String(gtin));
  for (const m of html.matchAll(/(?:gtin13|gtin|ean|ean13)"\s*:\s*"([0-9]{8,14})"/gi)) set.add(String(m[1]));
  for (const m of html.matchAll(/Product-ProductNutritionalInfoTab\?[^"']*?ean=([^"']*?)(?:&amp;|&)supplierid=/gi)) {
    let decoded = (m[1] || '').replace(/&amp;/g, '&');
    try { decoded = decodeURIComponent(decoded); } catch {}
    for (const ean of decoded.split('|')) {
      const clean = ean.trim();
      if (/^[0-9]{8,14}$/.test(clean)) set.add(clean);
    }
  }
  return [...set];
}

function productFromPage(url, html){
  const p=extractJsonLdProduct(html);
  if(!p) return { url, parse_ok:false, reason:'jsonld_product_not_found' };
  const gtm = extractProductGtmInfo(html);
  const price = extractPrice(html, gtm);
  const old_price = extractOldPrice(html);
  const normalizedOld = old_price !== null && price !== null && old_price <= price ? null : old_price;
  const discount = extractDiscountPercent(html);
  const pid=(p.sku||p.mpn||url.match(/-(\d+)\.html/)?.[1]||'').toString();
  const brand=typeof p.brand==='string' ? p.brand : p.brand?.name || null;
  const eanCandidates = extractEanCandidates(html, p);
  const images = extractImages(html, p);
  const category = extractCategoryFromBreadcrumb(html);
  return {
    url,
    parse_ok:true,
    source_product_id: pid || null,
    name: decodeHtml(p.name||''),
    description: decodeHtml(p.description || ''),
    sku: p.sku || p.mpn || pid || null,
    brand: brand ? decodeHtml(brand) : null,
    ean: eanCandidates[0] || null,
    ean_candidates: eanCandidates,
    category,
    price,
    old_price: normalizedOld,
    pre_discount_price: normalizedOld,
    discount,
    measurement_unit: extractMeasurementUnit(html),
    item_list_id: gtm?.item?.item_list_id || null,
    currency: gtm?.root?.currency || 'EUR',
    image_url: images[0] || null,
    images,
    availability: extractAvailability(html)
  };
}

async function main(){
  await ensure();

  const maxPages=Math.max(1, Number(getArg('maxPages','1200')));
  const concurrency=Math.max(1, Number(getArg('concurrency','6')));
  const delayMs=Math.max(0, Number(getArg('delayMs','220')));

  const queue=[SEED];
  const visited=new Set();
  const productUrls=new Set();

  while(queue.length && visited.size < maxPages){
    const batch=queue.splice(0, concurrency).filter(u=>!visited.has(u));
    const settled=await Promise.allSettled(batch.map(async (u)=>({u, html: await fetchText(u)})));

    for(const r of settled){
      if(r.status!=='fulfilled') continue;
      const {u, html}=r.value;
      visited.add(u);
      const links=extractLinks(html);
      for(const l of links){
        if(isProductUrl(l)) productUrls.add(l);
        else if(!visited.has(l) && queue.length < maxPages*2) queue.push(l);
      }
    }

    if(visited.size % 100 === 0) console.log(`Descoberta: ${visited.size} páginas, ${productUrls.size} produtos`);
    await sleep(delayMs);
  }

  const products=[];
  const pUrls=[...productUrls];
  let ok=0, fail=0;

  for(let i=0;i<pUrls.length;i+=concurrency){
    const chunk=pUrls.slice(i,i+concurrency);
    const settled=await Promise.allSettled(chunk.map(async (u)=>({u, html:await fetchText(u)})));
    for(const r of settled){
      if(r.status==='fulfilled'){
        const parsed=productFromPage(r.value.u,r.value.html);
        products.push(parsed);
        if(parsed.parse_ok) ok++; else fail++;
      } else {
        products.push({url:chunk[settled.indexOf(r)], parse_ok:false, reason:`fetch_error: ${r.reason?.message||'unknown'}`});
        fail++;
      }
    }
    if((i+chunk.length)%100===0 || i+chunk.length>=pUrls.length){
      console.log(`Produtos: ${Math.min(i+chunk.length,pUrls.length)}/${pUrls.length}`);
    }
    await sleep(delayMs);
  }

  const T=ts();
  const report={
    created_at:new Date().toISOString(),
    source:'pingodoce /home/produtos discovery crawl',
    totals:{visited_pages:visited.size, product_urls:pUrls.length, parsed_ok:ok, failed:fail},
    rates:{parsed_ok_rate:pUrls.length?Number((ok/pUrls.length).toFixed(4)):0}
  };

  await writeFile(resolve(SITEMAPS_DIR, `pingodoce_product_urls_${T}.json`), JSON.stringify(pUrls,null,2));
  await writeFile(resolve(SITEMAPS_DIR, 'latest_product_urls.json'), JSON.stringify(pUrls,null,2));
  await writeFile(resolve(RAW_DIR, `pingodoce_products_${T}.json`), JSON.stringify(products,null,2));
  await writeFile(resolve(RAW_DIR, 'latest_products.json'), JSON.stringify(products,null,2));
  await writeFile(resolve(REPORTS_DIR, `pingodoce_report_${T}.json`), JSON.stringify(report,null,2));
  await writeFile(resolve(REPORTS_DIR, 'latest_report.json'), JSON.stringify(report,null,2));

  console.log('Concluído Pingo Doce.');
  console.log(report.totals);
}

main().catch((err)=>{ console.error('Erro crawler pingodoce:', err.message); process.exit(1); });
