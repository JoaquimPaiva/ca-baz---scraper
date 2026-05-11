export default function Footer() {
  return (
    <footer className="border-t border-white/10 bg-slate-950">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid min-h-[350px] gap-12 py-14 sm:grid-cols-2 lg:grid-cols-5 transform-gpu translate-z-2">
          <div className="flex flex-col transform-gpu translate-z-2 items-start col-span-2">
            <a
              href="#/home"
              className="inline-flex items-center gap-3 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-emerald-300/30 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
            >
              <img src="/images/logo3.png" alt="Cabaz.pt" className="w-[250px]" />
            </a>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-slate-300">
              Comparação simples para decisões mais inteligentes.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-2">
              <span className="transform-gpu translate-z-2 inline-flex items-center rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold text-slate-200 shadow-sm shadow-black/30 backdrop-blur">
                Preços
              </span>
              <span className="transform-gpu translate-z-2 inline-flex items-center rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold text-slate-200 shadow-sm shadow-black/30 backdrop-blur">
                Comparação
              </span>
              <span className="transform-gpu translate-z-2 inline-flex items-center rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold text-slate-200 shadow-sm shadow-black/30 backdrop-blur">
                Cabaz
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-4 transform-gpu translate-z-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Produto</p>
            <ul className="space-y-3 text-sm font-semibold text-slate-200">
                <li className="transform-gpu translate-z-2">
                <a
                  href="#/products"
                  className="inline-flex rounded-lg outline-none transition hover:text-white focus-visible:ring-2 focus-visible:ring-white/15 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
                >
                  Produtos
                </a>
              </li>
                <li className="transform-gpu translate-z-2">
                <a
                  href="#/compare"
                  className="inline-flex rounded-lg outline-none transition hover:text-white focus-visible:ring-2 focus-visible:ring-white/15 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
                >
                  Comparador
                </a>
              </li>
                <li className="transform-gpu translate-z-2">
                <a
                  href="#/basket"
                  className="inline-flex rounded-lg outline-none transition hover:text-white focus-visible:ring-2 focus-visible:ring-white/15 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
                >
                  Cabaz
                </a>
              </li>
            </ul>
          </div>

          <div className="flex flex-col gap-4 transform-gpu translate-z-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Legal</p>
            <ul className="space-y-3 text-sm font-semibold text-slate-200">
                <li className="transform-gpu translate-z-2">
                <a
                  href="https://cabaz.pt/termos"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex rounded-lg outline-none transition hover:text-white focus-visible:ring-2 focus-visible:ring-white/15 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
                >
                  Termos e Condições
                </a>
              </li>
                <li className="transform-gpu translate-z-2">
                <a
                  href="https://cabaz.pt/privacidade"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex rounded-lg outline-none transition hover:text-white focus-visible:ring-2 focus-visible:ring-white/15 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
                >
                  Política de Privacidade
                </a>
              </li>
                <li className="transform-gpu translate-z-2">
                <a
                  href="https://cabaz.pt/cookies"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex rounded-lg outline-none transition hover:text-white focus-visible:ring-2 focus-visible:ring-white/15 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
                >
                  Política de Cookies
                </a>
              </li>
            </ul>
          </div>

          <div className="flex flex-col gap-4 transform-gpu translate-z-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Conta</p>
            <ul className="space-y-3 text-sm font-semibold text-slate-200">
                <li className="transform-gpu translate-z-2">
                <a
                  href="https://cabaz.pt/entrar"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex rounded-lg outline-none transition hover:text-white focus-visible:ring-2 focus-visible:ring-white/15 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
                >
                  Entrar
                </a>
              </li>
                <li className="transform-gpu translate-z-2">
                <a
                  href="https://cabaz.pt/registar"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex rounded-lg outline-none transition hover:text-white focus-visible:ring-2 focus-visible:ring-white/15 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
                >
                  Registar
                </a>
              </li>
                <li className="transform-gpu translate-z-2">
                <a
                  href="https://cabaz.pt/suporte"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex rounded-lg outline-none transition hover:text-white focus-visible:ring-2 focus-visible:ring-white/15 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
                >
                  Suporte
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="flex flex-col gap-3 transform-gpu translate-z-2 border-t border-white/10 py-8 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm font-semibold tracking-tight text-white">Cabaz.pt</p>
          <p className="text-sm text-slate-400">© {new Date().getFullYear()} Cabaz.pt. Todos os direitos reservados.</p>
        </div>
      </div>
    </footer>
  );
}
