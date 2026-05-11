import { normalize, tokenize } from './text.js';

export const GLOBAL_EXCLUDE = [
  'gato', 'cao', 'cão', 'pet', 'racao', 'ração',
  'livro', 'caneta', 'lapis', 'lápis', 'caderno', 'mochila', 'estojo',
  'brinquedo', 'peluche', 'cadeira', 'taca', 'taça', 'candeeiro', 'moldura',
  'vela', 'almofada', 'tapete', 'prato', 'caneca', 'boxer', 'cueca'
];

export const CABAZ_ITEMS = [
  { item: 'Lombo de porco', all: ['lombo', 'porco'] },
  { item: 'Febras de porco', all: ['febras', 'porco'] },
  { item: 'Costeletas de porco', all: ['costeletas', 'porco'] },
  { item: 'Frango inteiro', all: ['frango', 'inteiro'], any: ['talho', 'aves'] },
  { item: 'Peru (perna / bife)', all: ['peru'], any: ['perna', 'bife', 'talho', 'aves'] },
  { item: 'Carne de novilho para cozer', all: ['novilho'], any: ['cozer', 'talho', 'carne'] },
  { item: 'Bacalhau graúdo', all: ['bacalhau'] },
  { item: 'Dourada', all: ['dourada'] },
  { item: 'Robalo', all: ['robalo'] },
  { item: 'Salmão', all: ['salmao'], any: ['fresco', 'peixaria', 'filete', 'posta', 'lombo'], not: ['snack', 'comida humida', 'gato', 'cao', 'cão'] },
  { item: 'Pescada fresca', all: ['pescada'], any: ['fresco', 'peixaria', 'filete', 'lombo'] },
  { item: 'Carapau', all: ['carapau'] },
  { item: 'Perca', all: ['perca'] },
  { item: 'Peixe-espada-preto', all: ['peixe', 'espada', 'preto'] },
  { item: 'Douradinhos de peixe', all: ['douradinhos'] },
  { item: 'Medalhões de pescada', all: ['medalhoes', 'pescada'] },
  { item: 'Ervilhas ultracongeladas', all: ['ervilhas'], any: ['ultracongeladas', 'congeladas'] },
  { item: 'Arroz agulha', all: ['arroz', 'agulha'] },
  { item: 'Arroz carolino', all: ['arroz', 'carolino'] },
  { item: 'Massa esparguete', all: ['massa', 'esparguete'] },
  { item: 'Massa espirais', all: ['massa', 'espirais'] },
  { item: 'Açúcar branco', all: ['acucar'], any: ['branco'] },
  { item: 'Farinha', all: ['farinha'] },
  { item: 'Polpa de tomate', all: ['polpa', 'tomate'] },
  { item: 'Cereais integrais', all: ['cereais'], any: ['integrais'] },
  { item: 'Atum em azeite', all: ['atum', 'azeite'] },
  { item: 'Atum em óleo', all: ['atum', 'oleo'] },
  { item: 'Salsichas Frankfurt', all: ['salsichas', 'frankfurt'] },
  { item: 'Grão cozido', all: ['grao', 'cozido'] },
  { item: 'Feijão cozido', all: ['feijao', 'cozido'] },
  { item: 'Óleo alimentar', all: ['oleo'], not: ['atum', 'azeite'] },
  { item: 'Azeite virgem extra', all: ['azeite'], any: ['virgem', 'extra'] },
  { item: 'Sal grosso', all: ['sal'], any: ['grosso'] },
  { item: 'Leite', all: ['leite'], not: ['pao', 'pão', 'chocolate', 'creme'] },
  { item: 'Queijo', all: ['queijo'], not: ['folar'] },
  { item: 'Manteiga', all: ['manteiga'], not: ['corporal', 'creme'] },
  { item: 'Ovos', all: ['ovos'] },
  { item: 'Batata', all: ['batata'], not: ['frita', 'chips'] },
  { item: 'Cebola', all: ['cebola'] },
  { item: 'Cenoura', all: ['cenoura'] },
  { item: 'Tomate', all: ['tomate'] },
  { item: 'Couve', all: ['couve'] },
  { item: 'Alface', all: ['alface'] },
  { item: 'Curgete', all: ['curgete'] },
  { item: 'Banana', all: ['banana'] },
  { item: 'Maçã', all: ['maca'] },
  { item: 'Laranja', all: ['laranja'] },
  { item: 'Fiambre', all: ['fiambre'] },
  { item: 'Pão', all: ['pao'], not: ['forma', 'leite'] },
  { item: 'Pão de forma', all: ['pao', 'forma'] },
  { item: 'Café', all: ['cafe'] },
  { item: 'Cereais de pequeno-almoço', all: ['cereais'], any: ['pequeno', 'almoco', 'almoço'] }
];

function includesAny(text, terms = []) {
  if (!terms.length) return false;
  return terms.some((t) => text.includes(normalize(t)));
}

function includesAllWords(wordsSet, terms = []) {
  for (const term of terms) {
    const parts = tokenize(term);
    if (!parts.length) return false;
    if (!parts.every((p) => wordsSet.has(p))) return false;
  }
  return true;
}

export function scoreProduct(product, spec) {
  const name = normalize(product?.name || '');
  if (!name) return -1;

  const words = new Set(tokenize(name));
  const meta = normalize([
    product?.name,
    product?.brand,
    product?.category,
    product?.subcategory,
    product?.category_l1,
    product?.category_l2,
    product?.category_l3
  ].filter(Boolean).join(' '));

  if (includesAny(meta, GLOBAL_EXCLUDE)) return -1;
  if (includesAny(meta, spec.not || [])) return -1;
  if (!includesAllWords(words, spec.all || [])) return -1;
  if ((spec.any || []).length && !includesAny(meta, spec.any)) return -1;

  let score = 10;
  if (/(talho|peixaria|mercearia|fruta|vegetais|charcutaria|queijo|padaria|congelados)/.test(meta)) score += 2;
  return score;
}

export function findCheapest(products, spec) {
  let bestProduct = null;
  let bestScore = -1;
  let bestPrice = Number.POSITIVE_INFINITY;

  for (const p of products) {
    const price = Number(p?.price);
    if (!Number.isFinite(price) || price <= 0) continue;

    const score = scoreProduct(p, spec);
    if (score <= 0) continue;

    if (score > bestScore || (score === bestScore && price < bestPrice)) {
      bestProduct = p;
      bestScore = score;
      bestPrice = price;
    }
  }

  return bestProduct;
}

export function retailerName(id = '') {
  if (id === 'pingodoce') return 'Pingo Doce';
  if (id === 'continente') return 'Continente';
  if (id === 'auchan') return 'Auchan';
  if (id === 'aldi') return 'ALDI';
  return id;
}
