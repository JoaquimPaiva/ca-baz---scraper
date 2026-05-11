# Cabaz.pt

Comparador inteligente de cabaz para Portugal.

## O que já está pronto

- API local para testes (`/health`, `/v1/baskets/quote`)
- Painel visual de controlo (`/`)
- Painel de ingestão (`/ingestion.html`)
- Pipeline real de recolha do Continente via sitemap
- Normalização de produtos (nome, marca, sku, ean, preço, tamanho)
- Enriquecimento nutricional opcional
- Pipeline resiliente de scraping com MySQL

## Arranque rápido

```bash
cd apps/api
node server.js
```

Abrir no browser:
- `http://127.0.0.1:3000`
- `http://127.0.0.1:3000/ingestion.html`

## Scraper resiliente (MySQL + phpMyAdmin local)

```bash
docker-compose up -d mysql redis
cd services/ingestion/resilient
npm install
npm run scrape:all
```

Ou a partir da raiz:

```bash
npm run scrape:all
```

phpMyAdmin local:
- URL: `http://localhost/phpmyadmin`
- servidor: `127.0.0.1`
- porta: `3307`
- user: `root`
- password: `root`

## Pipeline de dados legado (Continente)

```bash
cd services/ingestion/continente
npm run crawl:sitemap:test
npm run normalize:sitemap
npm run enrich:nutri:test
```
