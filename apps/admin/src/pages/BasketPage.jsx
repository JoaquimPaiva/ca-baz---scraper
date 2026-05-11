import { useEffect, useMemo, useRef, useState } from 'react';
import { fetchCatalogLite, quoteBasket } from '../lib/api.js';
import { eur } from '../lib/text.js';
import { CABAZ_ITEMS, findCheapest, retailerName } from '../lib/basketRules.js';

const RETAILERS = ['continente', 'pingodoce', 'auchan', 'aldi'];

export default function BasketPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [stage, setStage] = useState('');
  const [postalCode, setPostalCode] = useState('1000-001');
  const [quote, setQuote] = useState(null);
  const runIdRef = useRef(0);

  const hasRows = rows.length > 0;
  const postalCodeValid = /^\d{4}-\d{3}$/.test(postalCode.trim());

  async function buildRows(products, runId) {
    const next = [];
    for (let i = 0; i < CABAZ_ITEMS.length; i += 1) {
      if (runIdRef.current !== runId) return null;
      const spec = CABAZ_ITEMS[i];
      next.push({ spec, picked: findCheapest(products, spec) });
      if (i % 4 === 3) {
        setRows([...next]);
        await new Promise((r) => setTimeout(r, 0));
      }
    }
    return next;
  }

  async function calculate(nextPostalCode = postalCode) {
    const normalizedPostalCode = nextPostalCode.trim();
    if (!/^\d{4}-\d{3}$/.test(normalizedPostalCode)) {
      setError('Código postal inválido. Usa o formato 0000-000.');
      return;
    }

    const runId = runIdRef.current + 1;
    runIdRef.current = runId;

    setLoading(true);
    setError('');
    setStage('A carregar catálogo…');
    try {
      const data = await fetchCatalogLite(RETAILERS, 15000);
      if (runIdRef.current !== runId) return;

      const list = Array.isArray(data.items) ? data.items : [];
      const priced = list.filter((p) => Number.isFinite(Number(p?.price)) && Number(p.price) > 0).slice(0, 20000);

      setStage('A selecionar melhores opções…');
      const next = await buildRows(priced, runId);
      if (runIdRef.current !== runId || !next) return;
      setRows(next);

      setStage('A calcular simulação…');
      try {
        const quickQuote = await quoteBasket({
          postal_code: normalizedPostalCode,
          items: CABAZ_ITEMS.map((x) => ({ query: x.item, qty: 1, policy: 'exact_or_near' })),
          constraints: { max_retailers: 2, include_card_discounts: false }
        });
        if (runIdRef.current !== runId) return;
        setQuote(quickQuote && typeof quickQuote === 'object' ? quickQuote : null);
      } catch (err) {
        if (runIdRef.current !== runId) return;
        setQuote(null);
        setError(err.message || 'Falha ao calcular cabaz');
      }
    } catch (err) {
      if (runIdRef.current !== runId) return;
      setQuote(null);
      setError(err.message || 'Falha ao calcular cabaz');
    } finally {
      if (runIdRef.current === runId) {
        setStage('');
        setLoading(false);
      }
    }
  }

  useEffect(() => {
    calculate(postalCode);
  }, []);

  const totals = useMemo(() => {
    let total = 0;
    let found = 0;
    let missing = 0;
    for (const row of rows) {
      if (row.picked && Number.isFinite(Number(row.picked.price))) {
        total += Number(row.picked.price);
        found += 1;
      } else {
        missing += 1;
      }
    }
    return { total, found, missing };
  }, [rows]);

  return (
    <section className="relative bg-slate-950 text-slate-100 -mt-20 pt-20">
      <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(900px_600px_at_15%_-10%,rgba(16,185,129,0.18),transparent_60%),radial-gradient(900px_600px_at_100%_0%,rgba(217,70,239,0.14),transparent_60%),radial-gradient(900px_600px_at_50%_110%,rgba(56,189,248,0.12),transparent_60%),linear-gradient(180deg,#020617_0%,#0b1220_60%,#020617_100%)]" />

      <div className="mx-auto w-full max-w-7xl space-y-6 px-4 pb-14 pt-10 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-white/5 p-8 shadow-2xl shadow-black/30 backdrop-blur md:p-10">
          {/* <img
            src="/images/cabaz.png"
            alt=""
            className="pointer-events-none absolute inset-0 -z-10 h-full w-full object-cover opacity-10 mix-blend-luminosity"
            loading="lazy"
          /> */}
          <div className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-b from-slate-950/20 via-slate-950/70 to-slate-950/95" />

          <p className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-1.5 text-xs font-semibold tracking-wide text-slate-200 shadow-sm shadow-black/30">
            Cabaz inteligente • melhor combinação possível
          </p>
          <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-white md:text-5xl">Cabaz</h1>
          <p className="mt-3 max-w-2xl text-lg leading-relaxed text-slate-300">
            Seleciona automaticamente o produto mais adequado e barato por item, e simula o melhor cenário de compra.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold text-slate-200 shadow-sm shadow-black/30 backdrop-blur">
              {loading ? stage || 'A calcular…' : 'Pronto'}
            </span>
            <span className="inline-flex items-center rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold text-slate-200 shadow-sm shadow-black/30 backdrop-blur">
              {CABAZ_ITEMS.length} itens padrão
            </span>
            <span className="inline-flex max-w-full items-center rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold text-slate-200 shadow-sm shadow-black/30 backdrop-blur whitespace-normal">
              {RETAILERS.map(retailerName).join(' · ')}
            </span>
          </div>
        </div>

        <article className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-xl shadow-black/25 backdrop-blur">
          <h2 className="text-xl font-semibold text-white">Comparador de cabaz alimentar</h2>
          <p className="mt-1 text-sm text-slate-300">Usa o código postal para simular condições reais e recalcular quando quiseres.</p>

          <div className="mt-4 flex flex-col gap-3 md:flex-row md:items-end">
            <div className="w-full max-w-xs">
              <label className="text-sm font-semibold text-slate-200">Código postal</label>
              <input
                className={`mt-1 w-full rounded-xl border bg-slate-950/40 px-3 py-2 text-sm font-semibold text-white outline-none placeholder:text-slate-400 focus:ring-2 focus:ring-emerald-300/25 ${
                  postalCodeValid ? 'border-white/10 focus:border-white/15' : 'border-red-500/30 focus:border-red-500/40 focus:ring-red-500/20'
                }`}
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
                placeholder="0000-000"
                aria-label="Código postal"
              />
              <p className="mt-2 text-xs text-slate-400">Formato português, por exemplo: 1000-001.</p>
            </div>

            <button
              className="h-fit rounded-2xl bg-emerald-400 px-6 py-3 text-sm font-extrabold text-slate-950 shadow-xl shadow-black/25 transition hover:-translate-y-0.5 hover:bg-emerald-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300/40 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 disabled:opacity-60"
              onClick={() => calculate(postalCode)}
              disabled={loading || !postalCodeValid}
            >
              {loading ? 'A calcular…' : 'Recalcular cabaz'}
            </button>
          </div>

          {!!error && <p className="mt-4 rounded-2xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-200">{error}</p>}
        </article>

        <div className="grid gap-4 md:grid-cols-3">
          <article className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-xl shadow-black/25 backdrop-blur">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Total estimado</p>
            <p className="mt-1 text-3xl font-extrabold tracking-tight text-white">{eur(totals.total)}</p>
          </article>
          <article className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-xl shadow-black/25 backdrop-blur">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Itens encontrados</p>
            <p className="mt-1 text-3xl font-extrabold tracking-tight text-white">{totals.found}</p>
          </article>
          <article className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-xl shadow-black/25 backdrop-blur">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Itens sem match</p>
            <p className="mt-1 text-3xl font-extrabold tracking-tight text-white">{totals.missing}</p>
          </article>
        </div>

        {quote?.best_single_retailer && (
          <article className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-xl shadow-black/25 backdrop-blur">
            <h3 className="text-lg font-semibold text-white">Simulação API de quote</h3>
            <p className="mt-2 text-sm text-slate-300">
              Melhor loja:{' '}
              <span className="font-extrabold text-white">{retailerName(quote.best_single_retailer.retailer_id || '')}</span> (
              <span className="font-extrabold text-emerald-200">{eur(quote.best_single_retailer.total)}</span>)
            </p>
          </article>
        )}

        <article className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-xl shadow-black/25 backdrop-blur">
          <h3 className="text-lg font-semibold text-white">Lista detalhada do cabaz</h3>
          <div className="mt-3 overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="border-b border-white/10 text-left text-slate-400">
                  <th className="py-2 pr-3 font-semibold">Item</th>
                  <th className="py-2 pr-3 font-semibold">Produto escolhido</th>
                  <th className="py-2 pr-3 font-semibold">Categoria</th>
                  <th className="py-2 pr-3 font-semibold">Mercado</th>
                  <th className="py-2 pr-3 font-semibold">Preço</th>
                </tr>
              </thead>
              <tbody>
                {!loading && !hasRows && (
                  <tr className="border-b border-white/10">
                    <td colSpan="5" className="py-3 text-slate-400">
                      Ainda sem dados. Clica em "Recalcular cabaz" para carregar.
                    </td>
                  </tr>
                )}
                {rows.map(({ spec, picked }) => (
                  <tr key={spec.item} className="border-b border-white/10 last:border-b-0">
                    <td className="py-2 pr-3 font-semibold text-white">{spec.item}</td>
                    <td className="py-2 pr-3 text-slate-200">{picked?.name || 'Sem produto encontrado'}</td>
                    <td className="py-2 pr-3 text-slate-200">{picked ? (picked.category_l1 || picked.category || '-') : '-'}</td>
                    <td className="py-2 pr-3 text-slate-200">{picked ? retailerName(picked.retailer) : '-'}</td>
                    <td className="py-2 pr-3 font-extrabold text-emerald-200">{picked ? eur(picked.price) : '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>
      </div>
    </section>
  );
}
