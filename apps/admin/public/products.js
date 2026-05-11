const state = {
  page: 1,
  totalPages: 1,
  total: 0
};

const el = {
  retailer: document.getElementById('retailer'),
  status: document.getElementById('status'),
  q: document.getElementById('q'),
  pageSize: document.getElementById('pageSize'),
  rows: document.getElementById('rows'),
  pageInfo: document.getElementById('pageInfo'),
  totalInfo: document.getElementById('totalInfo'),
  prev: document.getElementById('prev'),
  next: document.getElementById('next'),
  btnSearch: document.getElementById('btnSearch'),
  btnRefresh: document.getElementById('btnRefresh'),
  btnBack: document.getElementById('btnBack')
};

function safe(v) {
  return String(v ?? '-')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function euro(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return '-';
  return `${n.toFixed(2)} EUR`;
}

function statusBadge(status) {
  const s = String(status || '').toLowerCase();
  const klass = s === 'done' ? 's-done' : s === 'failed' ? 's-failed' : s === 'processing' ? 's-processing' : 's-pending';
  return `<span class="status ${klass}">${safe(s || '-')}</span>`;
}

function imgCell(row) {
  const list = Array.isArray(row.images) ? row.images : [];
  const urls = [];
  if (row.image_url) urls.push(row.image_url);
  for (const u of list) if (u && !urls.includes(u)) urls.push(u);
  if (!urls.length) return '-';
  return `<div class="img-grid">${urls.slice(0, 6).map((u) => `<a href="${safe(u)}" target="_blank" rel="noreferrer"><img src="${safe(u)}" alt="img" loading="lazy" /></a>`).join('')}</div>`;
}

function renderRows(items) {
  el.rows.innerHTML = '';
  for (const row of items) {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${safe(row.retailer)}</td>
      <td>${statusBadge(row.url_status)}</td>
      <td>
        <b>${safe(row.name)}</b><br/>
        <span class="muted">${safe(row.brand || '-')}</span><br/>
        <span class="desc muted">${safe(row.description || '-')}</span>
      </td>
      <td>
        atual: ${euro(row.price)}<br/>
        antigo: ${euro(row.old_price)}<br/>
        desconto: ${safe(row.discount ?? '-')}
      </td>
      <td>
        ${safe(row.category_l1 || '-')}<br/>
        ${safe(row.category_l2 || '-')}<br/>
        ${safe(row.category_l3 || '-')}
      </td>
      <td>
        source: ${safe(row.source_product_id || '-')}<br/>
        sku: ${safe(row.sku || '-')}<br/>
        ean: ${safe(row.ean || '-')}
      </td>
      <td>${imgCell(row)}</td>
      <td class="url"><a href="${safe(row.url)}" target="_blank" rel="noreferrer">${safe(row.url)}</a></td>
      <td class="desc">
        http: ${safe(row.http_status || '-')}<br/>
        retries: ${safe(row.retry_count || 0)}<br/>
        ${safe(row.last_error || '-')}
      </td>
    `;
    el.rows.appendChild(tr);
  }
}

async function load() {
  const params = new URLSearchParams({
    page: String(state.page),
    pageSize: String(Number(el.pageSize.value || 20)),
    retailer: el.retailer.value,
    status: el.status.value,
    q: el.q.value.trim()
  });

  const res = await fetch(`/v1/ingestion/resilient/products?${params.toString()}`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Falha a carregar produtos');

  state.total = Number(data.total || 0);
  state.totalPages = Number(data.totalPages || 1);
  state.page = Number(data.page || 1);

  renderRows(data.items || []);
  el.pageInfo.textContent = `Página ${state.page} de ${state.totalPages}`;
  el.totalInfo.textContent = `Total: ${state.total} registos`;
  el.prev.disabled = state.page <= 1;
  el.next.disabled = state.page >= state.totalPages;
}

el.btnSearch.addEventListener('click', async () => {
  state.page = 1;
  try {
    await load();
  } catch (err) {
    alert(err.message);
  }
});

el.btnRefresh.addEventListener('click', async () => {
  try {
    await load();
  } catch (err) {
    alert(err.message);
  }
});

el.prev.addEventListener('click', async () => {
  if (state.page <= 1) return;
  state.page -= 1;
  try {
    await load();
  } catch (err) {
    alert(err.message);
  }
});

el.next.addEventListener('click', async () => {
  if (state.page >= state.totalPages) return;
  state.page += 1;
  try {
    await load();
  } catch (err) {
    alert(err.message);
  }
});

el.btnBack.addEventListener('click', () => {
  window.location.href = '/ingestion.html';
});

load().catch((err) => alert(err.message));
