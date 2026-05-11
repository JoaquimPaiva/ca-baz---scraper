const retailers = [
  { id: 'continente', urls: '97,059', status: 'Parcial (302 em alguns produtos)' },
  { id: 'pingodoce', urls: '14,635', status: 'Estável' },
  { id: 'auchan', urls: '59,706', status: 'Estável' },
  { id: 'aldi', urls: '2,207', status: 'Estável' }
];

export default function DashboardPage() {
  return (
    <section className="page-shell -mt-20 pt-20 grid gap-4 lg:grid-cols-2">
      <article className="card">
        <h2 className="text-xl font-semibold">Estado atual</h2>
        <p className="mt-2 text-sm text-slate-600">
          Scraping resiliente já separado e funcional por retalhista. Próximo foco: produto final no frontend.
        </p>
      </article>

      <article className="card">
        <h2 className="text-xl font-semibold">Front-end roadmap</h2>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-slate-600">
          <li>Conectar API real de produtos e runs</li>
          <li>Tabela de monitorização de ingestão</li>
          <li>Comparador de preços por cabaz</li>
        </ol>
      </article>

      <article className="card lg:col-span-2">
        <h2 className="text-xl font-semibold">Retalhistas</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b text-left text-slate-500">
                <th className="py-2 pr-4">Retalhista</th>
                <th className="py-2 pr-4">URLs sitemap</th>
                <th className="py-2 pr-4">Estado</th>
              </tr>
            </thead>
            <tbody>
              {retailers.map((r) => (
                <tr key={r.id} className="border-b">
                  <td className="py-2 pr-4 font-medium capitalize">{r.id}</td>
                  <td className="py-2 pr-4">{r.urls}</td>
                  <td className="py-2 pr-4">{r.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>
    </section>
  );
}
