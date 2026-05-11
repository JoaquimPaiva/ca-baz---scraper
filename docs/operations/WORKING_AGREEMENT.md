# Working Agreement

## Cadência
- daily async: ontem / hoje / bloqueios
- weekly review: KPI, qualidade de dados, incidentes

## Qualidade
- sem merge para main sem CI verde
- qualquer alteração em matching exige teste e métrica
- qualquer parser novo exige canary SKU e fallback

## Incidentes
- prioridade P1: quotes errados em massa, API indisponível, freshness quebrada
- postmortem obrigatório em P1/P2

## Logging e observabilidade
- cada request com `request_id`
- cada job com `job_id` e `source`
- métricas obrigatórias: queue_lag, parse_error_rate, match_confidence

