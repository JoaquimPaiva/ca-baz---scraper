# MVP Architecture

## Fluxo de dados
`schedule -> fetch -> raw_store -> parse -> normalize -> dedupe -> match -> QA -> publish -> index`

## Componentes
- API (`apps/api`): REST + GraphQL, auth, rate limits
- Ingestion (`services/ingestion`): fetch/parsers/normalização
- Matching (`services/matching`): candidate generation + scoring
- OCR (`services/ocr`): fallback para folhetos não estruturados
- DB (`PostgreSQL`): catálogo, observações, histórico, users, baskets
- Cache (`Redis/Valkey`): cache, rate limiting, locks
- Search (`Typesense`): autocomplete/facets/search

## SLOs iniciais
- API: 99.9% disponibilidade mensal
- Search: P95 <250ms
- Basket quote: sucesso >99.5%
- Freshness: top fontes <6h; restante <24h

## Regras de robustez
- toda observação deve ter `provenance_event_id`
- toda publicação deve ter `confidence_score`
- falha de parser nunca bloqueia pipeline inteiro
- mensagens inválidas vão para DLQ

