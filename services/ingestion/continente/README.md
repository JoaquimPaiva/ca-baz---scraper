# Ingestion Continente

Pipeline real para recolher produtos do `continente.pt` através do sitemap oficial.

## Fluxo

1. `crawl:sitemap:*` -> lista URLs de produto e extrai dados por página
2. `normalize:sitemap` -> normaliza dados para formato interno
3. `enrich:nutri:*` -> adiciona dados nutricionais quando disponíveis

## Comandos

```bash
cd services/ingestion/continente
npm run test
npm run crawl:sitemap:test
npm run normalize:sitemap
npm run enrich:nutri:test
```

Execução completa:

```bash
npm run crawl:sitemap:all:fast
npm run normalize:sitemap
npm run enrich:nutri:all
```

## Outputs

- `data/sitemaps/latest_product_urls.json`
- `data/raw/latest_sitemap_products.json`
- `data/reports/latest_sitemap_report.json`
- `data/normalized/latest_sitemap_products_normalized.json`
- `data/raw/latest_sitemap_products_enriched.json`
- `data/reports/latest_nutri_enrichment_report.json`
