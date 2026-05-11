# Project Charter - Cabaz.pt

## Missão
Ajudar famílias em Portugal a tomar decisões semanais de supermercado com menor custo e maior confiança.

## Problema
O utilizador compara preços manualmente entre várias cadeias, com dados fragmentados e sem equivalência robusta.

## Não objetivos (MVP)
- checkout dentro da plataforma
- integração profunda de loyalty/cartões
- cobertura total nacional no dia 1

## ICP inicial
- famílias com orçamento alimentar mensal relevante
- utilizadores sensíveis a preço com comportamento semanal
- utilizadores digitais (web-first)

## Proposta de valor
- melhor loja única para o cabaz
- melhor combinação de até 2 lojas
- histórico de preço e alertas relevantes
- páginas públicas indexáveis para SEO

## KPI norteador
Comparações úteis recorrentes por utilizador ativo.

## Guardrails de qualidade
- `freshness`: >95% dos resultados com dados <24h
- `wrong-price reports`: tendência de queda contínua
- `quote latency`: P95 <1.2s (sem cache)
- `search latency`: P95 <250ms

