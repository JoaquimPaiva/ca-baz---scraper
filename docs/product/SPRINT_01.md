# Sprint 01 (2 semanas)

## Objetivo
Ter o esqueleto operacional do backend pronto para iniciar ingestão real com segurança.

## Entregáveis obrigatórios
- repositório estruturado e padrões definidos
- API bootável com healthcheck
- schema inicial PostgreSQL
- fila + worker dummy com DLQ
- logs estruturados + trace id
- documentação operacional base

## Backlog (prioridade)
1. Criar `apps/api` com NestJS + Fastify e `/health`
2. Definir migrations iniciais (`retailer`, `canonical_product`, `retailer_product`, `price_observation`)
3. Criar contrato `POST /v1/baskets/quote` (stub)
4. Criar worker `ingestion` com consumo de mensagem de teste
5. Adicionar rate limiting e erro padrão
6. Criar dashboard mínimo de ingestão e latência

## Definition of Done
- código com lint/test a passar
- endpoint documentado
- alerta configurado para falha crítica
- runbook associado criado

