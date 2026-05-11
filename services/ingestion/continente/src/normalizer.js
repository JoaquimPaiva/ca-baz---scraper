function normalizeText(text = '') {
  return String(text)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9%\s.,/-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeBrand(brand = '', title = '') {
  const direct = normalizeText(brand);
  if (direct) return direct;

  const t = normalizeText(title);
  if (t.includes('continente equilibrio')) return 'continente equilibrio';
  if (t.includes('continente')) return 'continente';
  return 'unknown';
}

function parseSizeFromText(title = '', fallback = '') {
  const text = `${title} ${fallback}`.toLowerCase();

  const kgMatch = text.match(/(\d+(?:[.,]\d+)?)\s*kg\b/);
  if (kgMatch) {
    const value = Number(kgMatch[1].replace(',', '.'));
    return { size_value: value, size_unit: 'kg', size_in_base_unit: Math.round(value * 1000), base_unit: 'g' };
  }

  const gMatch = text.match(/(\d+(?:[.,]\d+)?)\s*g\b/);
  if (gMatch) {
    const value = Number(gMatch[1].replace(',', '.'));
    return { size_value: value, size_unit: 'g', size_in_base_unit: Math.round(value), base_unit: 'g' };
  }

  const lMatch = text.match(/(\d+(?:[.,]\d+)?)\s*l\b/);
  if (lMatch) {
    const value = Number(lMatch[1].replace(',', '.'));
    return { size_value: value, size_unit: 'l', size_in_base_unit: Math.round(value * 1000), base_unit: 'ml' };
  }

  const mlMatch = text.match(/(\d+(?:[.,]\d+)?)\s*ml\b/);
  if (mlMatch) {
    const value = Number(mlMatch[1].replace(',', '.'));
    return { size_value: value, size_unit: 'ml', size_in_base_unit: Math.round(value), base_unit: 'ml' };
  }

  const unitMatch = text.match(/(\d+)\s*(un|uni|unid|unidades)\b/);
  if (unitMatch) {
    const value = Number(unitMatch[1]);
    return { size_value: value, size_unit: 'un', size_in_base_unit: value, base_unit: 'un' };
  }

  return { size_value: null, size_unit: null, size_in_base_unit: null, base_unit: null };
}

function normalizePrice(rawPrice) {
  if (rawPrice === null || rawPrice === undefined || rawPrice === '') return null;
  const clean = String(rawPrice).replace(/[^0-9.,]/g, '').replace(',', '.');
  const value = Number(clean);
  if (!Number.isFinite(value) || value <= 0) return null;
  return Math.round(value * 100) / 100;
}

function normalizeSku(rawSku = '') {
  const sku = String(rawSku).trim();
  if (!sku) return null;
  return sku.replace(/\s+/g, '').toUpperCase();
}

function checksumEAN13(ean) {
  const digits = ean.split('').map(Number);
  const check = digits.pop();
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    sum += digits[i] * (i % 2 === 0 ? 1 : 3);
  }
  const expected = (10 - (sum % 10)) % 10;
  return expected === check;
}

function normalizeEAN(raw = '') {
  const digits = String(raw).replace(/\D/g, '');
  if (digits.length !== 13) return { ean: null, ean_valid: false, reason: 'length_not_13' };
  if (!checksumEAN13(digits)) return { ean: digits, ean_valid: false, reason: 'checksum_invalid' };
  return { ean: digits, ean_valid: true, reason: null };
}

function normalizeContinenteProduct(raw) {
  const titleRaw = raw.name || raw.title || '';
  const subtitleRaw = raw.subtitle || raw.description || '';
  const brandRaw = raw.brand || '';
  const skuRaw = raw.sku || raw.productId || raw.id || '';
  const eanRaw = raw.ean || raw.ean13 || raw.barcode || '';
  const priceRaw = raw.price || raw.currentPrice || raw.salePrice;
  const oldPriceRaw = raw.oldPrice || raw.previousPrice || null;

  const nameNorm = normalizeText(titleRaw);
  const brandNorm = normalizeBrand(brandRaw, titleRaw);
  const skuNorm = normalizeSku(skuRaw);
  const eanInfo = normalizeEAN(eanRaw);
  const sizeInfo = parseSizeFromText(titleRaw, subtitleRaw);
  const price = normalizePrice(priceRaw);
  const oldPrice = normalizePrice(oldPriceRaw);

  const promo = oldPrice && price && oldPrice > price;

  return {
    retailer: 'continente',
    source_product_id: String(raw.id || skuNorm || eanInfo.ean || nameNorm),
    raw: {
      title: titleRaw,
      subtitle: subtitleRaw,
      brand: brandRaw,
      sku: skuRaw,
      ean: eanRaw,
      price: priceRaw,
      old_price: oldPriceRaw
    },
    normalized: {
      name_norm: nameNorm,
      brand_norm: brandNorm,
      sku_norm: skuNorm,
      ean: eanInfo.ean,
      ean_valid: eanInfo.ean_valid,
      ean_invalid_reason: eanInfo.reason,
      size_value: sizeInfo.size_value,
      size_unit: sizeInfo.size_unit,
      size_in_base_unit: sizeInfo.size_in_base_unit,
      base_unit: sizeInfo.base_unit,
      price,
      old_price: oldPrice,
      promo_active: Boolean(promo),
      discount_percent: promo ? Math.round(((oldPrice - price) / oldPrice) * 10000) / 100 : 0
    },
    quality: {
      has_name: Boolean(nameNorm),
      has_sku: Boolean(skuNorm),
      has_valid_ean: eanInfo.ean_valid,
      has_price: price !== null
    }
  };
}

export {
  normalizeContinenteProduct,
  normalizeText,
  normalizeBrand,
  normalizePrice,
  normalizeSku,
  normalizeEAN,
  parseSizeFromText
};
