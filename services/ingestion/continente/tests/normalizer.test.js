import assert from 'node:assert/strict';
import { normalizeContinenteProduct, normalizeEAN } from '../src/normalizer.js';

const p1 = normalizeContinenteProduct({
  id: 'ct-1',
  name: 'Cafe Delta 250g',
  brand: 'Delta',
  sku: ' a-1 ',
  ean: '5601082041766',
  price: '4,99 €',
  oldPrice: '5,49 €'
});

assert.equal(p1.normalized.name_norm, 'cafe delta 250g');
assert.equal(p1.normalized.brand_norm, 'delta');
assert.equal(p1.normalized.sku_norm, 'A-1');
assert.equal(p1.normalized.price, 4.99);
assert.equal(p1.normalized.old_price, 5.49);
assert.equal(p1.normalized.promo_active, true);
assert.equal(p1.normalized.size_unit, 'g');

const p2 = normalizeContinenteProduct({
  id: 'ct-2',
  name: 'Leite Meio Gordo Continente 1L',
  sku: 'milk-1l',
  ean: '1234',
  price: '0.89'
});

assert.equal(p2.normalized.brand_norm, 'continente');
assert.equal(p2.normalized.size_unit, 'l');
assert.equal(p2.normalized.ean_valid, false);

const eanCheck = normalizeEAN('5601082041766');
assert.equal(eanCheck.ean_valid, true);

console.log('OK: testes de normalizacao passaram.');
