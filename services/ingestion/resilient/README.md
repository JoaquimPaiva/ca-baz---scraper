# Resilient Scraper (MySQL)

Pipeline 1-clique:

1. Importar URLs dos sitemaps para `product_urls`
2. Criar run e jobs em `crawl_jobs`
3. Processar com workers concorrentes
4. Guardar produtos imediatamente em `products`
5. Retry automático com backoff
6. Gerar relatório final em `crawl_runs.summary_json`

## Arranque

1. Subir infra:

```bash
docker-compose up -d mysql redis
```

2. Instalar dependências:

```bash
cd services/ingestion/resilient
npm install
```

3. Correr scraping completo:

```bash
npm run scrape:all
```

Ou a partir da raiz:

```bash
npm run scrape:all
```

## phpMyAdmin (local)

- URL: `http://localhost/phpmyadmin`
- Host: `127.0.0.1`
- Port: `3307`
- User: `root`
- Password: `root`

## Tabelas

- `crawl_runs`
- `product_urls`
- `crawl_jobs`
- `products`
