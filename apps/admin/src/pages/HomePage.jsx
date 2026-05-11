const BENEFITS = [
  {
    title: 'Comparação rápida',
    text: 'Vê em segundos onde cada produto compensa mais, sem alternar entre sites.',
    icon: 'M12 3v17.25m0 0c-1.472 0-2.882.265-4.185.75M12 20.25c1.472 0 2.882.265 4.185.75M18.75 4.97A48.416 48.416 0 0 0 12 4.5c-2.291 0-4.545.16-6.75.47m13.5 0c1.01.143 2.01.317 3 .52m-3-.52 2.62 10.726c.122.499-.106 1.028-.589 1.202a5.988 5.988 0 0 1-2.031.352 5.988 5.988 0 0 1-2.031-.352c-.483-.174-.711-.703-.59-1.202L18.75 4.971Zm-16.5.52c.99-.203 1.99-.377 3-.52m0 0 2.62 10.726c.122.499-.106 1.028-.589 1.202a5.989 5.989 0 0 1-2.031.352 5.989 5.989 0 0 1-2.031-.352c-.483-.174-.711-.703-.59-1.202L5.25 4.971Z'
  },
  {
    title: 'Decisão mais inteligente',
    text: 'Escolhe com contexto: preço, marca, quantidade e alternativa equivalente.',
    icon: 'M9 12.75 11.25 15 15 9.75M21 12c0 1.268-.63 2.39-1.593 3.068a3.745 3.745 0 0 1-1.043 3.296 3.745 3.745 0 0 1-3.296 1.043A3.745 3.745 0 0 1 12 21c-1.268 0-2.39-.63-3.068-1.593a3.746 3.746 0 0 1-3.296-1.043 3.745 3.745 0 0 1-1.043-3.296A3.745 3.745 0 0 1 3 12c0-1.268.63-2.39 1.593-3.068a3.745 3.745 0 0 1 1.043-3.296 3.746 3.746 0 0 1 3.296-1.043A3.746 3.746 0 0 1 12 3c1.268 0 2.39.63 3.068 1.593a3.746 3.746 0 0 1 3.296 1.043 3.746 3.746 0 0 1 1.043 3.296A3.745 3.745 0 0 1 21 12Z'
  },
  {
    title: 'Poupança real',
    text: 'Encontra o melhor preço para o teu cabaz e reduz desperdício no total.',
    icon: 'M14.25 7.756a4.5 4.5 0 1 0 0 8.488M7.5 10.5h5.25m-5.25 3h5.25M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z'
  },
  {
    title: 'Experiência simples',
    text: 'Interface clara, direta e pensada para decisões rápidas e repetíveis.',
    icon: 'm21 7.5-2.25-1.313M21 7.5v2.25m0-2.25-2.25 1.313M3 7.5l2.25-1.313M3 7.5l2.25 1.313M3 7.5v2.25m9 3 2.25-1.313M12 12.75l-2.25-1.313M12 12.75V15m0 6.75 2.25-1.313M12 21.75V19.5m0 2.25-2.25-1.313m0-16.875L12 2.25l2.25 1.313M21 14.25v2.25l-2.25 1.313m-13.5 0L3 16.5v-2.25'
  }
];

const STEPS = [
  {
    number: '01',
    title: 'Introduz o que procuras',
    text: 'Pesquisa produto ou começa um cabaz em poucos cliques.'
  },
  {
    number: '02',
    title: 'Comparamos automaticamente',
    text: 'Analisamos opções e destacamos preço e valor de forma clara.'
  },
  {
    number: '03',
    title: 'Escolhes a melhor opção',
    text: 'Avanças com confiança para a melhor decisão para o teu orçamento.'
  }
];

function Icon({ path }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="h-6 w-6 stroke-[1.8] text-emerald-300">
      <path d={path} stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Hero({ onGoCompare, onGoBasket }) {
  return (
    <section className="relative overflow-hidden py-40 lg:pt-40 -mt-20">
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -left-28 top-10 h-96 w-96 rounded-full bg-emerald-500/15 blur-3xl" />
        <div className="absolute -right-28 top-0 h-96 w-96 rounded-full bg-fuchsia-500/10 blur-3xl" />
        <div className="absolute bottom-0 left-1/2 h-96 w-[620px] -translate-x-1/2 rounded-full bg-sky-500/10 blur-3xl" />
      </div>

      <div className="mx-auto grid w-full max-w-7xl items-center gap-14 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
        <div className="relative w-full">
          <p className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-1.5 text-xs font-semibold tracking-wide text-slate-200 shadow-sm shadow-black/30 backdrop-blur">
            Comparação clara. Decisão rápida.
          </p>

          <h1 className="mt-6 max-w-3xl text-5xl font-extrabold leading-[1.05] tracking-tight text-white md:text-6xl lg:text-5xl">
            Ajudamos-te a encontrar o melhor preço para cada produto com
            <span className="bg-gradient-to-r from-white to-emerald-300 bg-clip-text text-transparent"> comparação inteligente</span>
          </h1>

          <p className="mt-6 max-w-xl text-lg leading-relaxed text-slate-300 md:text-xl">
            Pesquisa produtos, compara entre retalhistas e monta um cabaz mais inteligente — com foco em clareza, confiança e poupança.
          </p>

          <div className="mt-10 flex flex-col gap-3 sm:flex-row">
            <button
              onClick={onGoBasket}
              className="rounded-full bg-emerald-400 px-8 py-4 text-base font-semibold text-slate-950 shadow-xl shadow-black/30 transition hover:-translate-y-0.5 hover:bg-emerald-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300/40 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
            >
              Criar o meu cabaz
            </button>
            <button
              onClick={onGoCompare}
              className="rounded-full border border-white/15 bg-white/5 px-8 py-4 text-base font-semibold text-white shadow-sm shadow-black/30 backdrop-blur transition hover:-translate-y-0.5 hover:border-white/25 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
            >
              Comparar produtos
            </button>
          </div>

          <div className="mt-6 flex flex-wrap gap-x-6 gap-y-3 text-sm text-slate-300">
            <p className="inline-flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              Sem fricção
            </p>
            <p className="inline-flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              Informação clara
            </p>
            <p className="inline-flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              Foco em poupança
            </p>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-2">
            {['Continente', 'Pingo Doce', 'Auchan', 'Aldi'].map((label) => (
              <span
                key={label}
                className="inline-flex items-center rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold text-slate-200 shadow-sm shadow-black/30 backdrop-blur"
              >
                {label}
              </span>
            ))}
          </div>
        </div>

        <div className="relative">
          <div className="rounded-3xl min-h-[520px] md:min-h-[600px] flex flex-col justify-between border border-white/10 bg-white/5 p-6 shadow-2xl shadow-black/30 backdrop-blur-md">
            <div>

              <div className="rounded-2xl border border-white/10 bg-slate-900/40 px-4 py-3 text-sm font-semibold text-slate-200">
                Pesquisa rápida e comparação direta
              </div>

              <div className="mt-5 grid gap-3">
                {[
                  { name: 'Arroz Agulha 1kg', best: 'Continente', price: '€X,XX' },
                  { name: 'Azeite Virgem Extra 750ml', best: 'Auchan', price: '€X,XX' },
                  { name: 'Leite Meio-Gordo 1L', best: 'Aldi', price: '€X,XX' },
                  { name: 'Nutella 500g', best: 'Pingo Doce', price: '€X,XX' },
                  { name: 'Massa Esparguete 500g', best: 'Lidl', price: '€X,XX' }
                ].map((item) => (
                  <article
                    key={item.name}
                    className="rounded-2xl border border-white/10 bg-slate-900/30 px-4 py-3 shadow-sm shadow-black/30"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-white">{item.name}</p>
                        <p className="mt-1 text-xs font-semibold text-emerald-300">Melhor preço: {item.best}</p>
                      </div>
                      <p className="shrink-0 text-sm font-extrabold tracking-tight text-white">{item.price}</p>
                    </div>
                  </article>
                ))}
              </div>
            </div>
            <div className="mt-5 flex items-center justify-between rounded-2xl bg-slate-900 px-4 py-3 text-sm text-white">
              <p className="font-semibold">Resumo do cabaz</p>
              <p>
                Poupança estimada <span className="font-extrabold">até XX%</span>
              </p>
            </div>
          </div>

          <div className="pointer-events-none hidden lg:block">
            <span className="absolute top-10 left-[-5rem] rounded-xl bg-slate-800 px-4 py-2 text-sm font-extrabold text-emerald-300 shadow-xl shadow-black/30">
              Preços em €
            </span>
            <span className="absolute top-52 right-[-5rem] rounded-xl bg-slate-800 px-4 py-2 text-sm font-extrabold text-emerald-300 shadow-xl shadow-black/30">
              Comparações instantâneas
            </span>
            <span className="absolute bottom-44 right-32 rounded-xl bg-slate-800 px-4 py-2 text-sm font-extrabold text-emerald-300 shadow-xl shadow-black/30">
              Poupança imediata
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

function BenefitCard({ title, text, icon }) {
  return (
    <article className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-xl shadow-black/25 backdrop-blur transition hover:-translate-y-1 hover:bg-white/7">
      <div className="inline-flex rounded-2xl bg-white/5 p-3 ring-1 ring-white/10">
        <Icon path={icon} />
      </div>
      <h3 className="mt-4 text-xl font-bold tracking-tight text-white">{title}</h3>
      <p className="mt-2 text-sm leading-relaxed text-slate-300">{text}</p>
    </article>
  );
}

function HowItWorks() {
  return (
    <section id="como-funciona" className="py-20 lg:py-24">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <h2 className="text-center text-3xl font-extrabold tracking-tight text-white md:text-5xl">Como funciona</h2>
        <p className="mx-auto mt-4 max-w-2xl text-center text-lg text-slate-300">
          Três passos simples para transformar pesquisa em decisão com confiança.
        </p>
        <div className="relative mt-12 grid gap-6 md:grid-cols-3">
          <div className="pointer-events-none absolute left-1/2 top-12 hidden h-px w-2/3 -translate-x-1/2 bg-white/10 md:block" />
          {STEPS.map((step) => (
            <article
              key={step.number}
              className="relative rounded-3xl border border-white/10 bg-white/5 p-6 shadow-xl shadow-black/25 backdrop-blur"
            >
              <p className="inline-flex items-center rounded-full bg-emerald-400/15 px-3 py-1 text-xs font-extrabold tracking-wide text-emerald-200 ring-1 ring-emerald-300/15">
                {step.number}
              </p>
              <h3 className="mt-2 text-xl font-bold tracking-tight text-white">{step.title}</h3>
              <p className="mt-3 text-sm leading-relaxed text-slate-300">{step.text}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function FinalCTA({ onGoBasket }) {
  return (
    <section className="py-20 lg:py-24">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 to-slate-700 px-8 py-14 text-center shadow-2xl shadow-black/20 md:px-14">
          <div className="pointer-events-none absolute inset-0">
            <div className="absolute -left-32 top-10 h-72 w-72 rounded-full bg-white/10 blur-3xl" />
            <div className="absolute -right-28 bottom-0 h-72 w-72 rounded-full bg-emerald-400/20 blur-3xl" />
          </div>

          <h2 className="relative text-3xl font-extrabold tracking-tight text-white md:text-5xl">Poupa já no próximo cabaz</h2>
          <p className="relative mx-auto mt-4 max-w-2xl text-lg text-slate-200">
            Compara preços com clareza, escolhe alternativas inteligentes e termina o cabaz com mais confiança.
          </p>
          <div className="relative mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <button
              onClick={onGoBasket}
              className="rounded-full bg-white px-9 py-4 text-base font-semibold text-slate-900 shadow-xl shadow-black/20 transition hover:-translate-y-0.5 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900"
            >
              Começar agora
            </button>
            <a
              href="#/products"
              className="rounded-full border border-white/20 bg-transparent px-9 py-4 text-base font-semibold text-white shadow-sm shadow-black/10 transition hover:-translate-y-0.5 hover:border-white/35 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900"
            >
              Ver produtos
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

export default function HomePage({ onGoCompare, onGoBasket }) {
  return (
    <div className="relative bg-slate-950 text-slate-100">
      <div className="pointer-events-none absolute inset-0 -z-20 bg-[radial-gradient(900px_600px_at_15%_-10%,rgba(16,185,129,0.18),transparent_60%),radial-gradient(900px_600px_at_100%_0%,rgba(99,102,241,0.16),transparent_65%),linear-gradient(180deg,#020617_0%,#0b1220_60%,#020617_100%)]" />
      <Hero onGoCompare={onGoCompare} onGoBasket={onGoBasket} />

      <section id="beneficios" className="py-20 lg:py-24">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-center text-3xl font-extrabold tracking-tight text-white md:text-5xl">Benefícios imediatos</h2>
          <p className="mx-auto mt-4 max-w-2xl text-center text-lg text-slate-300">
            Tudo o que precisas para comparar melhor e decidir mais rápido.
          </p>
          <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {BENEFITS.map((item) => (
              <BenefitCard key={item.title} title={item.title} text={item.text} icon={item.icon} />
            ))}
          </div>
        </div>
      </section>

      <HowItWorks />

      <section id="confianca" className="py-20 lg:py-24">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto mb-12 max-w-2xl text-center">
            <h2 className="text-center text-3xl font-extrabold tracking-tight text-white md:text-5xl">Confiança para decidir</h2>
            <p className="mx-auto mt-4 max-w-2xl text-center text-lg text-slate-300">
              Transparência, foco em poupança real e uma experiência pensada para decisões consistentes.
            </p>
          </div>
          <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
            <div className="grid gap-4 md:grid-cols-2 lg:col-span-7">
              {[
                { title: 'Transparente', text: 'Sem “truques”: o foco é clareza no que muda o total do cabaz.' },
                { title: 'Consistente', text: 'Uma experiência estável para repetir decisões boas semana após semana.' },
                { title: 'Confiável', text: 'Comparação orientada a contexto: marca, tamanho e alternativas.' },
                { title: 'Focado', text: 'Menos ruído, mais sinal: o que interessa para pagar menos e comprar melhor.' },
                { title: 'Poupança Imediata', text: 'Compara preços em real-time e descubra o melhor preço para cada item.' },
                { title: 'Atualizado', text: 'Os preços são atualizados todos os dias, para que você tenha a informação mais atual.' },
              ].map((item) => (
                <article key={item.title} className="rounded-2xl border border-white/10 bg-white/5 p-5 shadow-lg shadow-black/25 backdrop-blur-md"> 
                  <p className="text-2xl font-extrabold tracking-tight text-white">{item.title}</p>
                  <p className="mt-1 text-sm leading-relaxed text-slate-300">{item.text}</p>
                </article>
              ))}
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-xl shadow-black/25 backdrop-blur">
                <p className="text-sm font-extrabold tracking-tight text-white">Perguntas frequentes</p>
                <div className="mt-4 space-y-4">
                  {[
                    {
                      q: 'O que é “comparação inteligente”?',
                      a: 'É comparar com contexto: produto, marca e quantidades equivalentes — para evitar decisões enganadoras.'
                    },
                    {
                      q: 'Posso começar sem criar conta?',
                      a: 'Sim. Podes pesquisar e comparar de imediato. Se precisares, mais tarde guardas o cabaz.'
                    },
                    {
                      q: 'Como sei onde compensa mais?',
                      a: 'A interface destaca o melhor preço por item e ajuda a compor um cabaz com foco no total.'
                    }
                  ].map((item) => (
                    <div key={item.q} className="rounded-2xl border border-white/10 bg-slate-900/40 px-4 py-3">
                      <p className="text-sm font-semibold text-white">{item.q}</p>
                      <p className="mt-1 text-sm leading-relaxed text-slate-300">{item.a}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <FinalCTA onGoBasket={onGoBasket} />
    </div>
  );
}
