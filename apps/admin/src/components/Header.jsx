import { useEffect, useRef, useState } from 'react';
import { fetchProducts } from '../lib/api.js';
import { tokenize } from '../lib/text.js';

const tabs = [
  { key: 'home', label: 'Início' },
  { key: 'products', label: 'Produtos' },
  { key: 'compare', label: 'Comparador' },
  { key: 'basket', label: 'Cabaz' },
  // { key: 'ingestion', label: 'Operações' }
];

export default function Header({ page, setPage, productSearch = '', onSearchSubmit, onOpenProduct }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState(productSearch);
  const [suggestions, setSuggestions] = useState([]);
  const [searching, setSearching] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const searchRef = useRef(null);
  const activePage = page === 'product-details' ? 'products' : page;

  function matchesQuery(item, q) {
    const qTokens = tokenize(q);
    if (qTokens.length === 0) return true;

    const itemTokens = tokenize([item?.name, item?.brand].filter(Boolean).join(' '));
    if (itemTokens.length === 0) return false;

    return qTokens.every((qt) => itemTokens.some((it) => it === qt || it.startsWith(qt)));
  }

  useEffect(() => {
    setQuery(productSearch || '');
  }, [productSearch]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (!searchRef.current) return;
      if (!searchRef.current.contains(event.target)) setDropdownOpen(false);
    };
    window.addEventListener('mousedown', handleClickOutside);
    return () => window.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const q = String(query || '').trim();
    if (q.length < 1) {
      setSuggestions([]);
      setSearching(false);
      return;
    }

    let active = true;
    setSearching(true);
    const timer = setTimeout(() => {
      fetchProducts({
        q,
        page: 1,
        pageSize: 100,
        sort: 'relevance',
        retailers: 'continente,pingodoce,auchan,aldi'
      })
        .then((data) => {
          if (!active) return;
          const raw = Array.isArray(data.items) ? data.items : [];
          const filtered = raw.filter((item) => matchesQuery(item, q));
          setSuggestions(filtered);
          setDropdownOpen(true);
        })
        .catch(() => {
          if (!active) return;
          setSuggestions([]);
        })
        .finally(() => {
          if (active) setSearching(false);
        });
    }, 180);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query]);

  function submitSearch() {
    const q = String(query || '').trim();
    if (!q) return;
    setDropdownOpen(false);
    if (onSearchSubmit) onSearchSubmit(q);
  }

  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-slate-950/70 backdrop-blur-xl shadow-sm shadow-black/30">
      <div className="mx-auto flex h-20 w-full max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <button
          onClick={() => setPage('home')}
          className="text-left outline-none focus-visible:ring-2 focus-visible:ring-emerald-300/30 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 rounded-xl md:flex-1"
          aria-label="Ir para Início"
        >
          <img src="/images/logo3.png" alt="Cabaz.pt" className="h-9 w-auto sm:h-10" />
        </button>

        <nav className="hidden md:flex-1 items-center gap-2 md:flex">
          <div className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 p-1 shadow-sm shadow-black/30">
          {tabs.map((tab) => {
            const active = activePage === tab.key;
            return (
              <button
                key={tab.key}
                onClick={() => setPage(tab.key)}
                aria-current={active ? 'page' : undefined}
                className={
                  active
                    ? 'rounded-full bg-emerald-400 px-4 py-2 text-sm font-semibold text-slate-950 shadow-lg shadow-black/20 outline-none focus-visible:ring-2 focus-visible:ring-emerald-300/40 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950'
                    : 'rounded-full px-4 py-2 text-sm font-semibold text-slate-200 transition hover:bg-white/5 hover:text-white outline-none focus-visible:ring-2 focus-visible:ring-white/15 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950'
                }
              >
                {tab.label}
              </button>
            );
          })}
          </div>
        </nav>

        {/* search box */}
        <div className="relative flex w-full justify-end md:flex-1" ref={searchRef}>
          <label className="sr-only" htmlFor="header-search">
            Pesquisar produtos
          </label>
          <input
            id="header-search"
            type="text"
            placeholder="Pesquisar produtos..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => {
              if (query.trim().length) setDropdownOpen(true);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                submitSearch();
              }
              if (e.key === 'Escape') setDropdownOpen(false);
            }}
            className="w-full max-w-[280px] rounded-full border border-white/10 bg-white/5 py-2 pl-4 pr-10 text-sm font-semibold text-white placeholder:text-slate-400 shadow-sm shadow-black/30 outline-none transition focus:border-white/15 focus:ring-2 focus:ring-emerald-300/25 focus:ring-offset-2 focus:ring-offset-slate-950"
          />
          <button
            className="absolute inset-y-0 right-2 flex items-center pr-1"
            onClick={submitSearch}
            aria-label="Pesquisar"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={1.5}
              stroke="currentColor"
              className="absolute right-2 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z"
              />
            </svg>
          </button>

          {dropdownOpen && (
            <div className="absolute z-50 mt-14 w-full max-h-[500px] overflow-auto rounded-2xl border border-white/10 bg-slate-950/95 shadow-2xl shadow-black/30 backdrop-blur">
              {searching && (
                <p className="px-4 py-3 text-sm text-slate-400">A procurar...</p>
              )}

              {!searching && suggestions.length === 0 && query.trim().length > 0 && (
                <p className="px-4 py-3 text-sm text-slate-400">Sem resultados.</p>
              )}

              {!searching &&
                suggestions.map((item) => (
                  <button
                    key={`${item.retailer}-${item.url}-${item.sku || item.source_product_id || item.name}`}
                    className="flex w-full flex-row gap-3 border-b border-white/10 px-4 py-3 text-left outline-none last:border-b-0 hover:bg-white/5 focus-visible:bg-white/5"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setDropdownOpen(false);
                      if (onOpenProduct) onOpenProduct(item);
                    }}
                  >
                    <img src={item.image_url} alt={item.name} className="h-[80px] w-[80px] rounded-md object-contain bg-white" />
                    <div className="flex flex-col items-start justify-between w-full">
                      <div>
                        <p className="line-clamp-1 text-start text-sm font-semibold text-white">{item.name || 'Produto'}</p>
                        <p className="line-clamp-1 text-xs text-start text-slate-400">
                          {item.brand || '-'} · SKU {item.sku || '-'} · EAN {item.ean || '-'}
                        </p>
                      </div>
                      <p className="line-clamp-1 text-sm self-end justify-self-end font-bold text-start text-slate-200">
                        {item.price || '-'} €
                      </p>
                    </div>
                  </button>
                ))}
            </div>
          )}
        </div>

        {/* <button
          className="hidden rounded-full bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition duration-300 hover:-translate-y-0.5 hover:bg-black md:block"
          onClick={() => setPage('basket')}
        >
          Criar cabaz
        </button> */}

        <button
          className="rounded-full border border-white/10 bg-white/5 p-2.5 shadow-sm shadow-black/30 outline-none transition hover:bg-white/10 md:hidden focus-visible:ring-2 focus-visible:ring-emerald-300/25 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls="mobile-nav"
        >
          <span className="sr-only">Abrir menu</span>
          <div className="space-y-1">
            <span className="block h-0.5 w-5 rounded bg-slate-200" />
            <span className="block h-0.5 w-5 rounded bg-slate-200" />
            <span className="block h-0.5 w-5 rounded bg-slate-200" />
          </div>
        </button>
      </div>

      {open && (
        <div id="mobile-nav" className="border-t border-white/10 bg-slate-950/90 px-4 py-4 backdrop-blur-xl md:hidden">
          <div className="mx-auto flex max-w-7xl flex-col gap-2">
            {tabs.map((tab) => (
              <button
                key={tab.key}
                onClick={() => {
                  setPage(tab.key);
                  setOpen(false);
                }}
                className={
                  activePage === tab.key
                    ? 'rounded-xl bg-emerald-400 px-3 py-2 text-left text-sm font-semibold text-slate-950 shadow-sm shadow-black/20 outline-none focus-visible:ring-2 focus-visible:ring-emerald-300/40 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950'
                    : 'rounded-xl px-3 py-2 text-left text-sm font-semibold text-slate-200 outline-none hover:bg-white/5 focus-visible:bg-white/5'
                }
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </header>
  );
}
