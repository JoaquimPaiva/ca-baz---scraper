import { eur } from '../lib/text.js';
import { retailerName } from '../lib/basketRules.js';

const RETAILER_THEME = {
  continente: 'text-white bg-red-600 border-red-600',
  pingodoce: 'text-white bg-green-600 border-green-600',
  auchan: 'text-lime-300 bg-red-600 border-red-600',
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

export default function ProductDetailsPage({ product, onBack }) {
  if (!product) {
    return (
      <section className="relative bg-slate-950 text-slate-100 -mt-20 pt-20">
        <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(900px_600px_at_15%_-10%,rgba(16,185,129,0.18),transparent_60%),radial-gradient(900px_600px_at_100%_0%,rgba(217,70,239,0.14),transparent_60%),radial-gradient(900px_600px_at_50%_110%,rgba(56,189,248,0.12),transparent_60%),linear-gradient(180deg,#020617_0%,#0b1220_60%,#020617_100%)]" />
        <div className="page-shell">
          <article className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-xl shadow-black/25 backdrop-blur">
            <p className="text-slate-300">Produto não encontrado.</p>
            <button
              className="mt-4 rounded-2xl bg-emerald-400 px-6 py-3 text-sm font-extrabold text-slate-950 shadow-xl shadow-black/25 transition hover:-translate-y-0.5 hover:bg-emerald-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300/40 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
              onClick={onBack}
            >
              Voltar aos produtos
          </button>
          </article>
        </div>
      </section>
    );
  }

  const current = parsePrice(product.price);
  const old = getOldPrice(product);
  const hasDiscount = current && old && old > current;
  const retailer = product.retailer || '';
  const retailerTheme = RETAILER_THEME[retailer] || 'text-slate-700 bg-white border-black/5';

  const currentPrice = (current && current > "0.05")
  ? eur(current)
  : 'Indisponível';

  return (
    <section className="relative bg-slate-950 text-slate-100 -mt-20 pt-20">
      <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(900px_600px_at_15%_-10%,rgba(16,185,129,0.18),transparent_60%),radial-gradient(900px_600px_at_100%_0%,rgba(217,70,239,0.14),transparent_60%),radial-gradient(900px_600px_at_50%_110%,rgba(56,189,248,0.12),transparent_60%),linear-gradient(180deg,#020617_0%,#0b1220_60%,#020617_100%)]" />
      <div className="mx-auto w-full max-w-7xl space-y-6 px-4 pb-14 pt-10 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 rounded-3xl border border-white/10 bg-white/5 p-6 shadow-2xl shadow-black/30 backdrop-blur sm:flex-row sm:items-center sm:justify-between">
          <button
            className="inline-flex items-center gap-3 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-slate-200 shadow-sm shadow-black/30 transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300/25 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
            onClick={onBack}
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="size-5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 15 3 9m0 0 6-6M3 9h12a6 6 0 0 1 0 12h-3" />
            </svg>
            Voltar aos produtos
          </button>

          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Detalhe</p>
            <h1 className="truncate text-2xl font-extrabold tracking-tight text-white md:text-3xl">{product.name || 'Produto'}</h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className={`inline-flex rounded-full border px-3 py-1 text-xs font-semibold backdrop-blur ${retailerTheme}`}>
              {retailerName(retailer) || 'Retalhista'}
            </span>
            <span className="inline-flex items-center rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold text-slate-200 shadow-sm shadow-black/30 backdrop-blur">
              {product.updated_at ? new Date(product.updated_at).toLocaleString('pt-PT') : 'Sem data'}
            </span>
          </div>
        </div>

        <article className="grid gap-6 rounded-3xl border border-white/10 bg-white/5 p-6 shadow-2xl shadow-black/30 backdrop-blur lg:grid-cols-[420px_1fr]">
          <div className="overflow-hidden rounded-3xl border border-white/10 bg-slate-900/40 max-h-[420px] min-h-[320px]">
            {getImageUrl(product) ? (
              <img
                src={getImageUrl(product)}
                alt={product.name || 'Produto'}
                className="h-full min-h-[320px] max-h-[420px] w-full bg-white object-contain p-4"
                loading="lazy"
              />
            ) : (
              <div className="flex min-h-[320px] items-center justify-center text-sm text-slate-400">Sem imagem</div>
            )}
          </div>

          <div>
            <p className={`inline-flex rounded-full border px-3 py-1 text-xs font-semibold ${retailerTheme}`}>
              {retailerName(retailer) || 'Retalhista'}
            </p>
            <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-white">{product.name || 'Produto sem nome'}</h2>
            <p className="mt-3 text-slate-300">{product.description || product.brand || 'Sem descrição disponível.'}</p>

            <div className="mt-6 flex flex-wrap items-end gap-3">
              <p className="text-4xl font-extrabold tracking-tight text-white">{currentPrice}</p>
              {hasDiscount && <p className="pb-1 text-lg text-slate-400 line-through">{eur(old)}</p>}
              {hasDiscount && current && old && (
                <span className="inline-flex items-center rounded-full border border-emerald-300/20 bg-emerald-400/10 px-3 py-1 text-xs font-extrabold text-emerald-200">
                  -{Math.round(((old - current) / old) * 100)}%
                </span>
              )}
            </div>

            <div className="mt-8 grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-white/10 bg-slate-900/40 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Marca</p>
                <p className="mt-1 text-sm font-semibold text-white">{product.brand || '-'}</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-slate-900/40 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Categoria</p>
                <p className="mt-1 text-sm font-semibold text-white">{product.category_l1 || product.category || '-'}</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-slate-900/40 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Subcategoria</p>
                <p className="mt-1 text-sm font-semibold text-white">{product.subcategory || product.category_l2 || '-'}</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-slate-900/40 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">SKU / EAN</p>
                <p className="mt-1 text-sm font-semibold text-white">SKU: {product.sku || '-'}</p>
                <p className="mt-1 text-sm font-semibold text-white">EAN: {product.ean || '-'}</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-slate-900/40 p-4 sm:col-span-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">URL</p>
                <a
                  href={product.url}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 block truncate text-sm font-semibold text-emerald-200 hover:text-emerald-100"
                >
                  {product.url || '-'}
                </a>
              </div>
              <div className="rounded-2xl border border-white/10 bg-slate-900/40 p-4 sm:col-span-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Alternativas (EAN)</p>
                <p className="mt-1 text-sm font-semibold text-white">{product.ean_candidates || '-'}</p>
              </div>
            </div>
          </div>
        </article>
      </div>
    </section>
  );
}
