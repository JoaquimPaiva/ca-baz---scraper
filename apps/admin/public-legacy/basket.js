const GLOBAL_EXCLUDE = [
  'gato', 'cao', 'cão', 'pet', 'racao', 'ração',
  'livro', 'caneta', 'lapis', 'lápis', 'caderno', 'mochila', 'estojo',
  'brinquedo', 'peluche', 'cadeira', 'taca', 'taça', 'candeeiro', 'moldura',
  'vela', 'almofada', 'tapete', 'prato', 'caneca', 'boxer', 'cueca'
];

const CABAZ_ITEMS = [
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

const leftRows = document.getElementById('leftRows');
const rightRows = document.getElementById('rightRows');
const totalEl = document.getElementById('total');
const foundEl = document.getElementById('found');
const missingEl = document.getElementById('missing');
const reloadBtn = document.getElementById('reload');

function eur(v) {
  if (typeof v !== 'number' || !Number.isFinite(v)) return '-';
  return `${v.toFixed(2)} €`;
}

function clean(s = '') {
  return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function tokenize(s = '') {
  return clean(s).replace(/[^a-z0-9\s-]/g, ' ').split(/\s+/).map((x) => x.trim()).filter(Boolean);
}

function productName(p) {
  return clean(p?.name || '');
}

function productPrice(p) {
  const v = p?.price;
  if (typeof v === 'number') return v;
  const n = Number(v);
  return Number.isFinite(n) ? n : NaN;
}

function productMeta(p) {
  return clean([p?.brand, p?.category, p?.subcategory, p?.category_l1, p?.category_l2, p?.category_l3].filter(Boolean).join(' '));
}

function retailerName(p) {
  if (p?.retailer === 'pingodoce') return 'Pingo Doce';
  if (p?.retailer === 'continente') return 'Continente';
  return 'Desconhecido';
}

function includesAny(text, terms = []) {
  if (!terms.length) return false;
  return terms.some((t) => text.includes(clean(t)));
}

function includesAllWords(wordsSet, terms = []) {
  for (const term of terms) {
    const parts = tokenize(term);
    if (!parts.length) return false;
    if (!parts.every((p) => wordsSet.has(p))) return false;
  }
  return true;
}

function scoreProduct(p, spec) {
  const name = productName(p);
  if (!name) return -1;
  const words = new Set(tokenize(name));
  const meta = `${name} ${productMeta(p)}`;

  if (includesAny(meta, GLOBAL_EXCLUDE)) return -1;
  if (includesAny(meta, spec.not || [])) return -1;
  if (!includesAllWords(words, spec.all || [])) return -1;
  if ((spec.any || []).length && !includesAny(meta, spec.any)) return -1;

  let score = 10;
  const metaFoodBoost = /(talho|peixaria|mercearia|fruta|vegetais|charcutaria|queijos|padaria|congelados|laticinios|laticínios)/.test(meta);
  if (metaFoodBoost) score += 2;

  return score;
}

function findCheapest(products, spec) {
  const candidates = [];
  for (const p of products) {
    const price = productPrice(p);
    if (!Number.isFinite(price) || price <= 0) continue;
    const score = scoreProduct(p, spec);
    if (score > 0) candidates.push({ p, score, price });
  }
  if (!candidates.length) return null;
  candidates.sort((a, b) => (b.score !== a.score ? b.score - a.score : a.price - b.price));
  return candidates[0].p;
}

async function fetchCatalogLite() {
  const res = await fetch('/v1/ingestion/resilient/catalog-lite?retailers=continente,pingodoce&limit=25000');
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Falha ao carregar catálogo resiliente');
  }
  const data = await res.json();
  return Array.isArray(data.items) ? data.items : [];
}

async function loadBasket() {
  leftRows.innerHTML = '';
  rightRows.innerHTML = '';

  const list = await fetchCatalogLite();

  let total = 0;
  let found = 0;
  let missing = 0;

  CABAZ_ITEMS.forEach((spec, idx) => {
    const leftTr = document.createElement('tr');
    leftTr.innerHTML = `<td>${idx + 1}</td><td>${spec.item}</td>`;
    leftRows.appendChild(leftTr);

    const picked = findCheapest(list, spec);
    const rightTr = document.createElement('tr');

    if (picked) {
      const price = productPrice(picked);
      total += price;
      found += 1;
      rightTr.innerHTML = `
        <td>${spec.item}</td>
        <td>${picked.name || '-'}</td>
        <td>${retailerName(picked)}</td>
        <td class="price">${eur(price)}</td>
      `;
    } else {
      missing += 1;
      rightTr.innerHTML = `
        <td>${spec.item}</td>
        <td class="muted">Sem produto encontrado</td>
        <td class="muted">-</td>
        <td class="muted">-</td>
      `;
    }

    rightRows.appendChild(rightTr);
  });

  totalEl.textContent = eur(total);
  foundEl.textContent = String(found);
  missingEl.textContent = String(missing);
}

reloadBtn.addEventListener('click', loadBasket);
loadBasket().catch((err) => {
  totalEl.textContent = 'Erro';
  foundEl.textContent = '-';
  missingEl.textContent = '-';
  rightRows.innerHTML = `<tr><td colspan="4">Erro ao carregar: ${err.message}</td></tr>`;
});
