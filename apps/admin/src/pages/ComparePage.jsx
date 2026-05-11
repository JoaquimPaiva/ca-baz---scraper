import { useMemo, useState } from 'react';
import { fetchCatalogLite } from '../lib/api.js';
import { eur, normalize } from '../lib/text.js';
import { retailerName } from '../lib/basketRules.js';

const RETAILERS = ['continente', 'pingodoce', 'auchan', 'aldi'];

function bestByRetailer(rows, query) {
  const q = normalize(query);
  if (!q) return [];

  const matches = rows.filter((r) => {
    const hay = normalize([r.name, r.brand, r.category, r.subcategory, r.category_l1, r.category_l2].filter(Boolean).join(' '));
    return hay.includes(q);
  });

  const out = [];
  for (const r of RETAILERS) {
    const best = matches
      .filter((x) => x.retailer === r)
      .filter((x) => Number.isFinite(Number(x.price)) && Number(x.price) > 0)
      .sort((a, b) => Number(a.price) - Number(b.price))[0];
    if (best) out.push(best);
  }

  return out.sort((a, b) => Number(a.price) - Number(b.price));
}

export default function ComparePage() {
  const [catalog, setCatalog] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [queryText, setQueryText] = useState('arroz agulha\nleite meio gordo\ncafe');

  async function load() {
    setLoading(true);
    setError('');
    try {
      const data = await fetchCatalogLite(RETAILERS, 50000);
      setCatalog(Array.isArray(data.items) ? data.items : []);
    } catch (err) {
      setError(err.message || 'Falha ao carregar catálogo');
    } finally {
      setLoading(false);
    }
  }

  const queries = useMemo(() => queryText.split('\n').map((x) => x.trim()).filter(Boolean), [queryText]);

  const results = useMemo(() => {
    return queries.map((q) => ({ query: q, options: bestByRetailer(catalog, q) }));
  }, [catalog, queries]);

  const basketSummary = useMemo(() => {
    const perRetailer = RETAILERS.map((retailer) => {
      let total = 0;
      let matched = 0;

      for (const row of results) {
        const match = row.options.find((x) => x.retailer === retailer);
        if (match && Number.isFinite(Number(match.price)) && Number(match.price) > 0) {
          total += Number(match.price);
          matched += 1;
        }
      }

      return { retailer, total, matched };
    })
      .filter((x) => x.matched > 0)
      .sort((a, b) => a.total - b.total);

    const completeRetailers = perRetailer.filter((x) => x.matched === queries.length);
    const bestSingleRetailer = completeRetailers.length > 0 ? completeRetailers[0] : null;

    let mixedTotal = 0;
    let mixedMatched = 0;
    for (const row of results) {
      if (row.options.length > 0) {
        mixedTotal += Number(row.options[0].price || 0);
        mixedMatched += 1;
      }
    }

    const mixedSavings =
      bestSingleRetailer && mixedMatched === queries.length
        ? Math.max(0, bestSingleRetailer.total - mixedTotal)
        : null;

    return {
      perRetailer,
      bestSingleRetailer,
      mixedTotal,
      mixedMatched,
      mixedSavings
    };
  }, [results]);

  return (
    <section className="relative bg-slate-950 text-slate-100 -mt-20 pt-20">
      <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(900px_600px_at_15%_-10%,rgba(16,185,129,0.18),transparent_60%),radial-gradient(900px_600px_at_100%_0%,rgba(217,70,239,0.14),transparent_60%),radial-gradient(900px_600px_at_50%_110%,rgba(56,189,248,0.12),transparent_60%),linear-gradient(180deg,#020617_0%,#0b1220_60%,#020617_100%)]" />

      <div className="mx-auto w-full max-w-7xl space-y-6 px-4 pb-14 pt-10 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-white/5 p-8 shadow-2xl shadow-black/30 backdrop-blur md:p-10">
          {/* <img
            src="/images/compare.png"
            alt=""
            className="pointer-events-none absolute inset-0 -z-10 h-full w-full object-cover opacity-10 mix-blend-luminosity"
            loading="lazy"
          /> */}
          <div className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-b from-slate-950/20 via-slate-950/70 to-slate-950/95" />

          <p className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-1.5 text-xs font-semibold tracking-wide text-slate-200 shadow-sm shadow-black/30">
            Cabaz comparado • melhor total possível
          </p>
          <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-white md:text-5xl">Comparador</h1>
          <p className="mt-3 max-w-2xl text-lg leading-relaxed text-slate-300">
            Introduz um item por linha e compara o total por supermercado — ou vê o cabaz combinado (mais barato por item).
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold text-slate-200 shadow-sm shadow-black/30 backdrop-blur">
              {queries.length} itens
            </span>
            <span className="inline-flex items-center rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold text-slate-200 shadow-sm shadow-black/30 backdrop-blur">
              {catalog.length ? `${catalog.length.toLocaleString('pt-PT')} produtos no catálogo` : 'Catálogo não carregado'}
            </span>
            <span className="inline-flex items-center rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold text-slate-200 shadow-sm shadow-black/30 backdrop-blur">
              {loading ? 'A comparar…' : 'Pronto'}
            </span>
          </div>
        </div>

        <article className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-xl shadow-black/25 backdrop-blur">
          <h2 className="text-xl font-semibold text-white">Itens do cabaz</h2>
          <p className="mt-1 text-sm text-slate-300">Um item por linha. Usa nomes comuns (ex.: “arroz agulha”, “leite meio-gordo”).</p>

          <div className="mt-4 grid gap-3 lg:grid-cols-[1fr_auto]">
            <textarea
              className="min-h-32 w-full rounded-2xl border border-white/10 bg-slate-950/40 px-4 py-3 text-sm font-semibold text-white outline-none placeholder:text-slate-400 focus:border-white/15 focus:ring-2 focus:ring-emerald-300/25"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
            />
            <button
              className="h-fit rounded-2xl bg-emerald-400 px-6 py-3 text-sm font-extrabold text-slate-950 shadow-xl shadow-black/25 transition hover:-translate-y-0.5 hover:bg-emerald-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300/40 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 disabled:opacity-60"
              onClick={load}
              disabled={loading}
            >
              {loading ? 'A carregar...' : 'Carregar e comparar'}
            </button>
          </div>

          {!!error && <p className="mt-3 rounded-2xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-200">{error}</p>}
        </article>

        <article className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-xl shadow-black/25 backdrop-blur">
          <h3 className="text-lg font-semibold text-white">Resumo de cabaz</h3>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            <div className="rounded-2xl border border-white/10 bg-slate-900/40 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Supermercado mais barato (cabaz completo)</p>
              <p className="mt-2 text-2xl font-extrabold tracking-tight text-white">
                {basketSummary.bestSingleRetailer ? retailerName(basketSummary.bestSingleRetailer.retailer) : 'Sem cobertura completa'}
              </p>
              <p className="mt-1 text-sm text-slate-300">
                {basketSummary.bestSingleRetailer
                  ? `${eur(basketSummary.bestSingleRetailer.total)} · ${basketSummary.bestSingleRetailer.matched}/${queries.length} itens`
                  : 'Nenhum retalhista cobre todos os itens neste momento.'}
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-slate-900/40 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Cabaz combinado (mais barato por item)</p>
              <p className="mt-2 text-2xl font-extrabold tracking-tight text-white">{eur(basketSummary.mixedTotal)}</p>
              <p className="mt-1 text-sm text-slate-300">
                {basketSummary.mixedMatched}/{queries.length} itens
                {basketSummary.mixedSavings !== null ? ` · poupa ${eur(basketSummary.mixedSavings)} face ao melhor supermercado único` : ''}
              </p>
            </div>
          </div>
        </article>

        <article className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-xl shadow-black/25 backdrop-blur">
          <h3 className="text-lg font-semibold text-white">Totais por supermercado</h3>
          <div className="mt-3 grid gap-3 md:grid-cols-4">
            {basketSummary.perRetailer.map((r) => (
              <div key={r.retailer} className="rounded-2xl border border-white/10 bg-slate-900/40 p-4">
                <p className="text-xs font-semibold text-slate-400">{retailerName(r.retailer)}</p>
                <p className="mt-1 text-2xl font-extrabold tracking-tight text-white">{eur(r.total)}</p>
                <p className="mt-1 text-xs text-slate-400">{r.matched}/{queries.length} itens</p>
              </div>
            ))}
          </div>
        </article>

        <article className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-xl shadow-black/25 backdrop-blur">
          <h3 className="text-lg font-semibold text-white">Detalhe por item (mais barato primeiro)</h3>
          <div className="mt-3 space-y-4">
            {results.map((row) => (
              <div key={row.query} className="rounded-2xl border border-white/10 bg-slate-900/40 p-4">
                <p className="font-semibold text-white">{row.query}</p>
                <div className="mt-2 overflow-x-auto">
                  <table className="min-w-full text-sm">
                    <thead>
                      <tr className="border-b border-white/10 text-left text-slate-400">
                        <th className="py-2 pr-3 font-semibold">Retalhista</th>
                        <th className="py-2 pr-3 font-semibold">Produto</th>
                        <th className="py-2 pr-3 font-semibold">Preço</th>
                      </tr>
                    </thead>
                    <tbody>
                      {row.options.length === 0 && (
                        <tr>
                          <td colSpan="3" className="py-3 text-slate-400">Sem matches</td>
                        </tr>
                      )}
                      {row.options.map((opt, idx) => (
                        <tr key={`${row.query}-${opt.retailer}-${idx}`} className="border-b border-white/10 last:border-b-0">
                          <td className="py-2 pr-3 text-slate-200">{retailerName(opt.retailer)}</td>
                          <td className="py-2 pr-3 text-slate-200">{opt.name}</td>
                          <td className="py-2 pr-3 font-extrabold text-emerald-300">{eur(opt.price)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        </article>
      </div>
    </section>
  );
}
