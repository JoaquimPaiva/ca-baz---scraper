import * as cheerio from 'cheerio';

function normalizeText(v) {
  return String(v || '').replace(/\s+/g, ' ').trim();
}

function normalizeForCompare(v) {
  return normalizeText(v)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function slugToLabel(slug = '') {
  return normalizeText(
    decodeURIComponent(String(slug || ''))
      .replace(/%E2%80%8B/gi, '')
      .replace(/%26/gi, '&')
      .replace(/-/g, ' ')
  );
}

function toNumber(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(String(v).replace(',', '.'));
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
}

function isValidEanChecksum(digits) {
  if (!/^[0-9]{8,14}$/.test(digits)) return false;
  if (digits.length !== 13) return true;
  const base = digits.slice(0, 12).split('').map(Number);
  const check = Number(digits[12]);
  let sum = 0;
  for (let i = 0; i < base.length; i += 1) {
    sum += base[i] * (i % 2 === 0 ? 1 : 3);
  }
  const expected = (10 - (sum % 10)) % 10;
  return check === expected;
}

function pickBestEan(candidates = []) {
  const clean = candidates
    .map((v) => String(v || '').trim())
    .filter((v) => /^[0-9]{8,14}$/.test(v));
  if (!clean.length) return null;
  const valid13 = clean.find((v) => v.length === 13 && isValidEanChecksum(v));
  if (valid13) return valid13;
  const any13 = clean.find((v) => v.length === 13);
  if (any13) return any13;
  return clean[0] || null;
}

function asArray(v) {
  return Array.isArray(v) ? v : [v];
}

function extractJsonLdBlocks($) {
  const blocks = [];
  $('script[type="application/ld+json"]').each((_, el) => {
    const t = $(el).text().trim();
    if (t) blocks.push(t);
  });
  return blocks;
}

function extractFromJsonLd($) {
  const blocks = extractJsonLdBlocks($);
  let product = null;
  let breadcrumb = null;

  for (const block of blocks) {
    try {
      const data = JSON.parse(block);
      const nodes = asArray(data);
      for (const node of nodes) {
        if (!node) continue;
        if (!product && node['@type'] === 'Product') product = node;
        if (!breadcrumb && node['@type'] === 'BreadcrumbList') breadcrumb = node;
        if (Array.isArray(node['@graph'])) {
          for (const sub of node['@graph']) {
            if (!product && sub?.['@type'] === 'Product') product = sub;
            if (!breadcrumb && sub?.['@type'] === 'BreadcrumbList') breadcrumb = sub;
          }
        }
      }
    } catch {
      // ignore malformed block
    }
  }

  return { product, breadcrumb };
}

function decodeHtmlEntities(raw = '') {
  return String(raw)
    .replaceAll('&quot;', '"')
    .replaceAll('&#34;', '"')
    .replaceAll('&amp;', '&')
    .replaceAll('&#39;', "'")
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>');
}

function extractProductImpression($) {
  const raw = $('[data-product-detail-impression]').first().attr('data-product-detail-impression');
  if (!raw) return null;
  try {
    const decoded = decodeHtmlEntities(raw);
    const parsed = JSON.parse(decoded);
    const item = Array.isArray(parsed?.items) ? parsed.items[0] : null;
    return item || null;
  } catch {
    return null;
  }
}

function extractProductGtmInfo($) {
  const raw = $('.product-wrapper[data-gtm-info]').first().attr('data-gtm-info');
  if (!raw) return null;
  try {
    const decoded = decodeHtmlEntities(raw);
    const parsed = JSON.parse(decoded);
    const item = Array.isArray(parsed?.items) ? parsed.items[0] : null;
    return {
      root: parsed || null,
      item: item || null
    };
  } catch {
    return null;
  }
}

function extractGalleryImages($) {
  const set = new Set();
  const og = $('meta[property="og:image"]').attr('content');
  if (og) set.add(og);

  $('.ct-product-image').each((_, el) => {
    const src = $(el).attr('data-src') || $(el).attr('src');
    if (src) set.add(src);
  });

  $('[itemprop="image"], .carousel-item img').each((_, el) => {
    const src = $(el).attr('data-src') || $(el).attr('src');
    if (src) set.add(src);
  });

  return [...set];
}

function extractBreadcrumbLevels($, breadcrumb) {
  const isHome = (name) => {
    const n = normalizeForCompare(name);
    return ['home', 'inicio', 'pagina inicial'].includes(n);
  };

  if (breadcrumb?.itemListElement && Array.isArray(breadcrumb.itemListElement)) {
    const names = breadcrumb.itemListElement
      .map((x) => normalizeText(x?.name || x?.item?.name || ''))
      .filter(Boolean)
      .filter((n) => !isHome(n));

    if (names.length) {
      return {
        categoryL1: names[0] || null,
        categoryL2: names[1] || null,
        categoryL3: names[2] || names[names.length - 1] || null
      };
    }
  }

  const crumb =
    $('.product_breadcrumbs .breadcrumbs [itemprop="name"], .breadcrumbs .breadcrumb-fill')
      .map((_, el) => normalizeText($(el).text()))
      .get()
      .filter(Boolean)
      .filter((n) => !isHome(n));

  return {
    categoryL1: crumb[0] || null,
    categoryL2: crumb[1] || null,
    categoryL3: crumb[2] || crumb[crumb.length - 1] || null
  };
}

function extractLevelsFromProductUrl(url) {
  try {
    const u = new URL(url);
    const parts = u.pathname.split('/').filter(Boolean);
    let categories = [];

    const productsIdx = parts.findIndex((p) => p === 'produtos');
    if (productsIdx >= 0) {
      const tail = parts.slice(productsIdx + 1);
      categories = tail.slice(0, -1).map(slugToLabel).filter(Boolean);
    } else if (parts[0] === 'pt' && parts.length >= 3) {
      // Auchan format: /pt/<cat1>/<cat2>/.../<slug>/<id>.html
      categories = parts.slice(1, -2).map(slugToLabel).filter(Boolean);
    }

    if (!categories.length) return null;

    return {
      categoryL1: categories[0] || null,
      categoryL2: categories[1] || categories[0] || null,
      categoryL3: categories[2] || categories[categories.length - 1] || null
    };
  } catch {
    return null;
  }
}

function extractOldPrice($) {
  const scopedRoots = [
    '.product-detail.product-wrapper',
    '.product-wrapper',
    'main',
    'body'
  ];

  const scopedSelectorCandidates = [
    '.prices .price .strike-through.list .value[content]',
    '.prices .price .strike-through .value[content]',
    '.price .strike-through.list .value[content]',
    '.price .strike-through .value[content]',
    '.auc-price__stricked .strike-through.value[content]',
    '.strike-through .value[content]',
    '.regular-price .value[content]'
  ];

  for (const rootSel of scopedRoots) {
    const root = $(rootSel).first();
    if (!root.length) continue;
    for (const sel of scopedSelectorCandidates) {
      const el = root.find(sel).first();
      if (!el.length) continue;
      const fromContent = toNumber(el.attr('content'));
      if (fromContent !== null) return fromContent;
      const fromText = toNumber(el.text().match(/([0-9]+(?:[\.,][0-9]+)?)/)?.[1]);
      if (fromText !== null) return fromText;
    }
  }

  const selectorCandidates = [
    '.auc-price__stricked .strike-through.value',
    '.strike-through .value',
    '.price .strike-through.value',
    '.price .strike-through.list .value',
    '.regular-price .value'
  ];

  for (const sel of selectorCandidates) {
    const el = $(sel).first();
    if (!el.length) continue;
    const fromContent = toNumber(el.attr('content'));
    if (fromContent !== null) return fromContent;
    const fromText = toNumber(el.text().match(/([0-9]+(?:[\.,][0-9]+)?)/)?.[1]);
    if (fromText !== null) return fromText;
  }

  const html = $.html();
  const rx =
    /class="(?:[^"]*\s)?strike-through(?:\s[^"]*)?">\s*<span[^>]*class="[^"]*value[^"]*"[^>]*content="([0-9]+(?:\.[0-9]+)?)"/i;
  const m = html.match(rx);
  return m ? toNumber(m[1]) : null;
}

function extractPromoPercentFromBadge($) {
  const promoText = normalizeText($('.product-promotion-info').first().text() || '');
  if (!promoText) return null;
  const match = promoText.match(/([0-9]{1,3})\s*%/);
  if (!match) return null;
  const pct = toNumber(match[1]);
  if (pct === null) return null;
  return Math.abs(pct);
}

function extractPromoPercentFromHtml(html = '') {
  const match = String(html).match(/poupe[^<]{0,40}?([0-9]{1,3})\s*%/i);
  if (!match) return null;
  const pct = toNumber(match[1]);
  if (pct === null) return null;
  return Math.abs(pct);
}

function extractAldiArticleData($) {
  const raw = $('.mod-article-intro[data-article]').first().attr('data-article');
  if (!raw) return null;
  try {
    return JSON.parse(decodeHtmlEntities(raw));
  } catch {
    return null;
  }
}

function extractAldiPricing($, aldiArticle) {
  const oldPrice = toNumber($('.mod-article-intro .price__previous').first().text());
  const mainWrap = $('.mod-article-intro .price__wrapper').first().clone();
  mainWrap.find('.price__sub').remove();
  const currentFromBlock = toNumber(mainWrap.text());
  const currentFromData = toNumber(aldiArticle?.productInfo?.priceWithTax);
  const discountRaw = toNumber($('.mod-article-intro .price__previous-percentage').first().text().replace('%', ''));
  const discountPct = discountRaw === null ? null : Math.abs(discountRaw);
  const unitPrice = normalizeText($('.mod-article-intro .price__base').first().text() || '');
  const measure = normalizeText($('.mod-article-intro .price__unit').first().text() || '');

  return {
    price: currentFromData ?? currentFromBlock,
    oldPrice: oldPrice ?? null,
    discount: discountPct,
    unitPrice: unitPrice || null,
    measurementUnit: measure || null
  };
}

function extractSourceProductId(url, product, $) {
  if (product?.sku) return String(product.sku);
  if (product?.mpn) return String(product.mpn);

  const pid = $('.product-wrapper[data-pid]').first().attr('data-pid');
  if (pid) return String(pid);

  const idFromUrl = url.match(/-([0-9]{5,})\.html/);
  if (idFromUrl) return idFromUrl[1];

  return null;
}

function extractEanCandidates(html, product) {
  const candidates = new Set();
  const gtin = product?.gtin13 || product?.gtin || null;
  if (gtin) candidates.add(String(gtin));

  const genericMatches = [
    ...html.matchAll(/"(?:gtin13|gtin|ean|ean13)"\s*:\s*"([0-9]{8,14})"/gi),
    ...html.matchAll(/(?:gtin13|gtin|ean|ean13)\s*=\s*"([0-9]{8,14})"/gi)
  ];
  for (const m of genericMatches) candidates.add(String(m[1]));

  const m = html.match(/Product-ProductNutritionalInfoTab\?[^"']*?ean=([^"']*?)(?:&amp;|&)supplierid=/i);
  if (m) {
    let decoded = (m[1] || '').replace(/&amp;/g, '&');
    try {
      decoded = decodeURIComponent(decoded);
    } catch {
      // noop
    }
    for (const ean of decoded.split('|')) {
      const clean = ean.trim();
      if (/^[0-9]{8,14}$/.test(clean)) candidates.add(clean);
    }
  }

  return [...candidates];
}

function extractPingodoceMeasurementUnit($) {
  return normalizeText($('.product-unit-measure').first().text() || '') || null;
}

function extractFallbackProduct($, url) {
  const name = normalizeText(
    $('meta[property="og:title"]').attr('content') || $('h1').first().text() || $('title').text()
  );

  if (!name || name.length < 2) return null;

  const price =
    toNumber($('meta[property="product:price:amount"]').attr('content')) ||
    toNumber($('[itemprop="price"]').attr('content')) ||
    toNumber($('[itemprop="price"]').first().text().match(/([0-9]+(?:[\.,][0-9]+)?)/)?.[1]);

  const images = extractGalleryImages($);

  return {
    name,
    description: normalizeText($('meta[name="description"]').attr('content') || ''),
    price,
    images,
    brand:
      normalizeText(
        $('meta[property="product:brand"]').attr('content') ||
          $('[itemprop="brand"]').first().text() ||
          $('.ct-pdp--brand').first().text()
      ) || null,
    availability:
      normalizeText(
        $('link[itemprop="availability"]').attr('href') || $('[itemprop="availability"]').attr('href')
      ) || null,
    currency:
      $('meta[property="product:price:currency"]').attr('content') ||
      $('[itemprop="priceCurrency"]').attr('content') ||
      'EUR',
    sourceProductId: extractSourceProductId(url, null, $)
  };
}

export function parseProductFromHtml(retailer, url, html) {
  const $ = cheerio.load(html);
  const { product, breadcrumb } = extractFromJsonLd($);
  const impression = retailer === 'continente' ? extractProductImpression($) : null;
  const gtmInfo = extractProductGtmInfo($);
  const fallback = !product ? extractFallbackProduct($, url) : null;
  const aldiArticle = retailer === 'aldi' ? extractAldiArticleData($) : null;
  const aldiPricing = retailer === 'aldi' ? extractAldiPricing($, aldiArticle) : null;

  if (!product && !fallback && !impression && !aldiArticle) {
    const err = new Error(`parse_error:${retailer}:jsonld_product_not_found`);
    err.name = 'ParseError';
    throw err;
  }

  const offer = Array.isArray(product?.offers) ? product.offers[0] : product?.offers;
  const brand = typeof product?.brand === 'string' ? product.brand : product?.brand?.name;
  const eanCandidates = extractEanCandidates(html, product || {});
  const levels = extractBreadcrumbLevels($, breadcrumb);
  const levelsFromUrl = extractLevelsFromProductUrl(url);
  const mergedLevels = {
    categoryL1: levels.categoryL1 || levelsFromUrl?.categoryL1 || null,
    categoryL2: levels.categoryL2 || levelsFromUrl?.categoryL2 || null,
    categoryL3: levels.categoryL3 || levelsFromUrl?.categoryL3 || null
  };
  const images = extractGalleryImages($);

  const priceFromImpression = toNumber(impression?.price);
  const priceFromGtm = toNumber(gtmInfo?.item?.price ?? gtmInfo?.root?.value);
  const oldFromImpression = toNumber(impression?.pre_discount_price);
  const oldFromPage = extractOldPrice($);
  const discountFromImpression = toNumber(impression?.discount);
  const discountFromBadge = retailer === 'pingodoce' ? extractPromoPercentFromBadge($) : null;
  const discountFromHtml = retailer === 'pingodoce' ? extractPromoPercentFromHtml(html) : null;
  const aldiIdFromUrl = url.match(/-([0-9]{3,})-\d+-\d+\.article\.html$/i)?.[1] || null;
  const resolvedPrice = toNumber(offer?.price) ?? priceFromImpression ?? priceFromGtm ?? aldiPricing?.price ?? fallback?.price ?? null;
  const resolvedOld =
    oldFromImpression ??
    oldFromPage ??
    aldiPricing?.oldPrice ??
    null;
  const normalizedOld =
    resolvedOld !== null && resolvedPrice !== null && resolvedOld <= resolvedPrice
      ? null
      : resolvedOld;
  const ean = pickBestEan(eanCandidates);
  const derivedDiscount =
    normalizedOld !== null && resolvedPrice !== null && normalizedOld > resolvedPrice
      ? Math.round((normalizedOld - resolvedPrice) * 100) / 100
      : null;
  const resolvedDiscount = discountFromImpression ?? discountFromBadge ?? discountFromHtml ?? aldiPricing?.discount ?? derivedDiscount ?? null;

  return {
    retailer,
    url,
    sourceProductId:
      (retailer === 'aldi'
        ? String(aldiArticle?.productInfo?.productID || aldiIdFromUrl || '')
        : extractSourceProductId(url, product, $)) || fallback?.sourceProductId || null,
    sku:
      (retailer === 'aldi'
        ? String(aldiArticle?.productInfo?.productID || aldiIdFromUrl || '')
        : product?.sku || product?.mpn || impression?.item_id) || null,
    ean,
    eanCandidates,
    name: normalizeText(product?.name || fallback?.name || impression?.item_name || aldiArticle?.productInfo?.productName || ''),
    description: normalizeText(product?.description || fallback?.description || $('meta[name="description"]').attr('content') || ''),
    brand:
      (brand ? normalizeText(brand) : fallback?.brand || impression?.item_brand || aldiArticle?.productInfo?.brand || null) || null,
    category: mergedLevels.categoryL2 || impression?.item_category2 || gtmInfo?.item?.item_category2 || mergedLevels.categoryL1 || gtmInfo?.item?.item_category || null,
    subcategory: mergedLevels.categoryL3 || impression?.item_category3 || gtmInfo?.item?.item_category3 || mergedLevels.categoryL2 || gtmInfo?.item?.item_category2 || null,
    categoryL1: mergedLevels.categoryL1 || impression?.item_category || gtmInfo?.item?.item_category || null,
    categoryL2: mergedLevels.categoryL2 || impression?.item_category2 || gtmInfo?.item?.item_category2 || null,
    categoryL3: mergedLevels.categoryL3 || impression?.item_category3 || gtmInfo?.item?.item_category3 || null,
    price: resolvedPrice,
    oldPrice: normalizedOld,
    discount: resolvedDiscount,
    preDiscountPrice: normalizedOld,
    unitPrice: aldiPricing?.unitPrice || null,
    measurementUnit: impression?.measurement_unit || aldiPricing?.measurementUnit || (retailer === 'pingodoce' ? extractPingodoceMeasurementUnit($) : null),
    itemListId: impression?.item_list_id || gtmInfo?.item?.item_list_id || null,
    currency: offer?.priceCurrency || impression?.currency || fallback?.currency || 'EUR',
    imageUrl: (Array.isArray(product?.image) ? product.image[0] : product?.image) || images[0] || null,
    images,
    availability:
      offer?.availability ||
      fallback?.availability ||
      ($('.product-wrapper').attr('data-is-product-out-of-stock') === 'false' ? 'http://schema.org/InStock' : null),
    rawJson: {
      product: product || null,
      impression: impression || null,
      gtm: gtmInfo || null
    }
  };
}
