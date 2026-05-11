import { useEffect, useMemo, useState } from 'react';
import { fetchProducts } from '../lib/api.js';
import { eur, tokenize } from '../lib/text.js';
import { retailerName } from '../lib/basketRules.js';

const RETAILERS = ['continente', 'pingodoce', 'auchan', 'aldi'];
const PAGE_SIZE = 15;
const RETAILER_THEME = {
  continente: 'text-white bg-red-600 border-red-600',
  pingodoce: 'text-white bg-green-600 border-green-600',
  auchan: 'text-emerald-300 bg-red-600 border-red-600',
  aldi: 'text-white bg-blue-600 border-blue-900',
};

function parsePrice(value) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function getOldPrice(item) {
  const candidates = [item.old_price, item.oldPrice, item.price_before, item.previous_price, item.list_price];
  for (const value of candidates) {
    const n = parsePrice(value);
    if (n) return n;
  }
  return null;
}

function getImageUrl(item) {
  if (item.image_url || item.image || item.imageUrl || item.thumbnail_url) {
    return item.image_url || item.image || item.imageUrl || item.thumbnail_url || '';
  }

  const raw = item.images_json;
  if (!raw) return '';

  try {
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!Array.isArray(parsed) || parsed.length === 0) return '';
    const first = parsed[0];
    if (typeof first === 'string') return first;
    if (first && typeof first === 'object') return first.url || first.src || '';
    return '';
  } catch {
    return '';
  }
}

function getMainCategory(item) {
  return item.category_l1 || item.category || item.subcategory || 'Outros';
}

function matchesQuery(item, qTokens) {
  if (!Array.isArray(qTokens) || qTokens.length === 0) return true;
  const itemTokens = tokenize([item?.name, item?.brand, item?.description].filter(Boolean).join(' '));
  if (itemTokens.length === 0) return false;
  return qTokens.every((qt) => itemTokens.includes(qt));
}

function ProductCard({ item, onOpenProduct }) {
  const current = parsePrice(item.price);
  const old = getOldPrice(item);
  const hasDiscount = current && old && old > current;
  const retailer = item.retailer || '';
  const retailerTheme = RETAILER_THEME[retailer] || 'text-slate-700 bg-white border-black/5';
  const currentPrice = (current && current > "0.05")
  ? eur(current)
  : 'Indisponível';

  return (
    <article
      className="cursor-pointer rounded-3xl border border-white/10 bg-white/5 p-4 shadow-sm shadow-black/25 backdrop-blur transition duration-300 hover:-translate-y-1 hover:bg-white/7 hover:shadow-xl hover:shadow-black/30"
      onClick={() => onOpenProduct(item)}
    >
      <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-slate-900/40">
        {getImageUrl(item) ? (
          <img src={getImageUrl(item)} alt={item.name || 'Produto'} className="h-44 w-full bg-white object-contain" loading="lazy" />
        ) : (
          <div className="flex h-44 w-full items-center justify-center text-sm text-slate-400">Sem imagem</div>
        )}
        <p className={`absolute left-3 top-3 rounded-full border px-3 py-1 text-xs font-semibold backdrop-blur ${retailerTheme}`}>
          {retailerName(item.retailer || '') || 'Retalhista'}
        </p>
      </div>

      <div className="mt-4">
        <h3 className="line-clamp-2 min-h-[3rem] text-base font-bold tracking-tight text-white">{item.name || 'Produto sem nome'}</h3>
        <p className="mt-2 line-clamp-2 text-sm text-slate-300">{item.brand || item.description || 'Sem descrição disponível.'}</p>

        <div className="mt-4 flex items-end gap-2">
          <p className="text-2xl font-extrabold tracking-tight text-white">{currentPrice}</p>
          {hasDiscount && <p className="pb-0.5 text-sm text-slate-400 line-through">{eur(old)}</p>}
        </div>
      </div>
      {/* button ver detalhes */}
      <div className="mt-4 flex justify-between items-end self-end justify-self-end gap-2">
        {/* last update date */}
        <p className="text-sm flex flex-1 text-slate-400">
          Atualizado em: {item.updated_at ? new Date(item.updated_at).toLocaleString('pt-PT') : 'Data não disponível'}
        </p>
        <button
          className="rounded-full flex-1 text-sm bg-emerald-400 px-2 py-3 font-semibold text-slate-950 shadow-sm shadow-black/25 transition hover:bg-emerald-300 focus:outline-none focus:ring-2 focus:ring-emerald-300/40 focus:ring-offset-2 focus:ring-offset-slate-950"
          onClick={(e) => {
            e.stopPropagation();
            onOpenProduct(item);
          }}
        >
          Ver Detalhes
        </button>
      </div>
    </article>
  );
}

export default function ProductsPage({ onOpenProduct, externalSearch = '' }) {
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [selectedRetailers, setSelectedRetailers] = useState(RETAILERS);
  const [selectedCategories, setSelectedCategories] = useState([]);
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [onlyDiscount, setOnlyDiscount] = useState(false);
  const [onlyAvailable, setOnlyAvailable] = useState(true);
  const [sort, setSort] = useState('relevance');
  const [page, setPage] = useState(1);

  useEffect(() => {
    setSearch(String(externalSearch || ''));
  }, [externalSearch]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    // if price is over 0.02, consider it available

    if (onlyAvailable) {
      setMinPrice("0.02");
    } else if (minPrice === "0.02") {
      setMinPrice("");
    }

    fetchProducts({
      page,
      pageSize: PAGE_SIZE,
      q: search || undefined,
      retailers: selectedRetailers.join(','),
      categories: selectedCategories.join(','),
      minPrice: minPrice || undefined,
      maxPrice: maxPrice || undefined,
      onlyDiscount: onlyDiscount ? 1 : undefined,
      onlyAvailable: onlyAvailable ? 1 : undefined,
      sort
    })
      .then((data) => {
        if (!active) return;
        setItems(Array.isArray(data.items) ? data.items : []);
        setTotal(Number(data.total || 0));
        setTotalPages(Math.max(1, Number(data.totalPages || 1)));
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || 'Falha ao carregar produtos');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [page, search, selectedRetailers, selectedCategories, minPrice, maxPrice, onlyDiscount, onlyAvailable, sort]);

  useEffect(() => {
    setPage(1);
  }, [search, selectedRetailers, selectedCategories, minPrice, maxPrice, onlyDiscount, onlyAvailable, sort]);

  const qTokens = useMemo(() => tokenize(String(search || '')), [search]);
  const filteredItems = useMemo(() => {
    if (!String(search || '').trim()) return items;
    return items.filter((item) => matchesQuery(item, qTokens));
  }, [items, qTokens, search]);

  const categoryOptions = useMemo(() => {
    const categories = new Set();
    for (const item of filteredItems) categories.add(getMainCategory(item));
    return [...categories].filter(Boolean).sort((a, b) => a.localeCompare(b, 'pt'));
  }, [filteredItems]);

  const currentPage = Math.min(page, totalPages);
  const pageItems = filteredItems;

  function toggleRetailer(retailer) {
    setSelectedRetailers((prev) => (prev.includes(retailer) ? prev.filter((r) => r !== retailer) : [...prev, retailer]));
  }

  function toggleCategory(category) {
    setSelectedCategories((prev) => (prev.includes(category) ? prev.filter((c) => c !== category) : [...prev, category]));
  }
    
  return (
    <section className="relative bg-slate-950 text-slate-100 -mt-20 pt-20">
      <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(900px_600px_at_15%_-10%,rgba(16,185,129,0.18),transparent_60%),radial-gradient(900px_600px_at_100%_0%,rgba(217,70,239,0.14),transparent_60%),radial-gradient(900px_600px_at_50%_110%,rgba(56,189,248,0.12),transparent_60%),linear-gradient(180deg,#020617_0%,#0b1220_60%,#020617_100%)]" />

      <div className="mx-auto w-full max-w-7xl px-4 pt-10 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-white/5 p-8 shadow-2xl shadow-black/30 backdrop-blur md:p-10">
          {/* <img
            src="/images/hero-prod1.png"
            alt=""
            className="pointer-events-none absolute inset-0 -z-10 h-full w-full object-cover opacity-10 mix-blend-luminosity"
            loading="lazy"
          /> */}
          <div className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-b from-slate-950/20 via-slate-950/70 to-slate-950/95" />

          <p className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-1.5 text-xs font-semibold tracking-wide text-slate-200 shadow-sm shadow-black/30">
            Catálogo completo • filtros inteligentes
          </p>
          <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-white md:text-5xl">Produtos</h1>
          <p className="mt-3 max-w-2xl text-lg leading-relaxed text-slate-300">
            Explora o catálogo, aplica filtros e encontra a melhor opção com comparação clara.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold text-slate-200 shadow-sm shadow-black/30 backdrop-blur">
              {loading
                ? 'A carregar…'
                : search.trim()
                  ? `${pageItems.length} resultados exatos (nesta página)`
                  : `${total.toLocaleString('pt-PT')} produtos`}
            </span>
            <span className="inline-flex items-center rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold text-slate-200 shadow-sm shadow-black/30 backdrop-blur">
              Ordenação por relevância/preço
            </span>
            <span className="inline-flex items-center rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold text-slate-200 shadow-sm shadow-black/30 backdrop-blur">
              Promoções e disponibilidade
            </span>
          </div>
        </div>
      </div>

      <div id="products" className="mx-auto grid max-w-7xl gap-6 px-4 py-10 sm:px-6 lg:grid-cols-[320px_1fr] lg:px-8">
        <aside className="h-fit rounded-3xl border border-white/10 bg-white/5 p-5 shadow-sm shadow-black/25 backdrop-blur lg:sticky lg:top-28">
          <h2 className="text-lg font-bold tracking-tight text-white">Filtros</h2>

          <div className="mt-4 space-y-4">
            <div>
              <label className="text-sm font-semibold text-slate-200">Pesquisar</label>
              <input
                className="mt-1 w-full rounded-xl border border-white/10 bg-slate-950/40 px-3 py-2 text-sm font-semibold text-white outline-none placeholder:text-slate-400 focus:border-white/15 focus:ring-2 focus:ring-emerald-300/25"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Nome, marca ou categoria"
              />
            </div>

            <div>
              <p className="text-sm font-semibold text-slate-200">Retalhista</p>
              <div className="mt-2 space-y-2">
                {RETAILERS.map((retailer) => (
                  <label key={retailer} className="flex items-center gap-2 text-sm font-semibold text-slate-200">
                    <input
                      type="checkbox"
                      checked={selectedRetailers.includes(retailer)}
                      onChange={() => toggleRetailer(retailer)}
                    />
                    {retailerName(retailer)}
                  </label>
                ))}
              </div> 
            </div>

            <div>
              <p className="text-sm font-semibold text-slate-200">Categorias</p>
              <div className="mt-2 max-h-48 space-y-2 overflow-auto pr-1">
                {categoryOptions.map((category) => (
                  <label key={category} className="flex items-center gap-2 text-sm font-semibold text-slate-200">
                    <input
                      type="checkbox"
                      checked={selectedCategories.includes(category)}
                      onChange={() => toggleCategory(category)}
                    />
                    {category}
                  </label>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-sm font-semibold text-slate-200">Preço mín.</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  className="mt-1 w-full rounded-xl border border-white/10 bg-slate-950/40 px-3 py-2 text-sm font-semibold text-white outline-none focus:border-white/15 focus:ring-2 focus:ring-emerald-300/25"
                  value={minPrice}
                  onChange={(e) => setMinPrice(e.target.value)}
                />
              </div>
              <div>
                <label className="text-sm font-semibold text-slate-200">Preço máx.</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  className="mt-1 w-full rounded-xl border border-white/10 bg-slate-950/40 px-3 py-2 text-sm font-semibold text-white outline-none focus:border-white/15 focus:ring-2 focus:ring-emerald-300/25"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-sm font-semibold text-slate-200">
              <input type="checkbox" checked={onlyDiscount} onChange={(e) => setOnlyDiscount(e.target.checked)} />
              Apenas promoções
            </label>
            {/* apenas produtos disponiveis com preço maior que 0.02 */}
            <label className="flex items-center gap-2 text-sm font-semibold text-slate-200">
              <input type="checkbox" checked={onlyAvailable} onChange={(e) => setOnlyAvailable(e.target.checked)} />
              Apenas produtos disponíveis
            </label>
          </div>
        </aside>

        <div>
          <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/5 p-4 shadow-sm shadow-black/25 backdrop-blur sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-slate-300">
              {loading
                ? 'A carregar produtos...'
                : search.trim()
                  ? `${pageItems.length} resultados exatos nesta página (de ${total.toLocaleString('pt-PT')} retornados pela pesquisa)`
                  : `${total.toLocaleString('pt-PT')} produtos encontrados`}
            </p>
            <div className="flex items-center gap-2">
              <label className="text-sm font-semibold text-slate-200">Ordenar por:</label>
              <select
                className="rounded-xl border border-white/10 bg-slate-950/40 px-3 py-2 text-sm font-semibold text-white outline-none focus:ring-2 focus:ring-emerald-300/25"
                value={sort}
                onChange={(e) => setSort(e.target.value)}
              >
                <option value="relevance">Relevância</option>
                <option value="price_asc">Preço: mais baixo</option>
                <option value="price_desc">Preço: mais alto</option>
                <option value="discount_desc">Maior desconto</option>
                <option value="name_asc">Nome (A-Z)</option>
              </select>
            </div>
          </div>

          {!!error && <p className="mb-4 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-200">{error}</p>}

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {!loading &&
              pageItems.map((item, idx) => (
                <ProductCard key={`${item.url || item.name}-${idx}`} item={item} onOpenProduct={onOpenProduct} />
              ))}
          </div>

          {!loading && pageItems.length === 0 && (
            <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-10 text-center text-slate-300 shadow-sm shadow-black/25 backdrop-blur">
              Não encontrámos produtos para os filtros escolhidos.
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-slate-200 shadow-sm shadow-black/25 transition hover:bg-white/10 disabled:opacity-40"
              disabled={currentPage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Anterior
            </button>
            <p className="text-sm text-slate-300">
              Página {currentPage} de {totalPages}
            </p>
            <button
              className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-slate-200 shadow-sm shadow-black/25 transition hover:bg-white/10 disabled:opacity-40"
              disabled={currentPage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Seguinte
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
