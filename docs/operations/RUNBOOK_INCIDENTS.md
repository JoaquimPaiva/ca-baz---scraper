# Runbook - Incidentes

## P1: Dados de preço errados em massa
1. congelar publicação (`publish=false`)
2. identificar fontes afetadas
3. reverter para snapshot anterior confiável
4. comunicar estado degradado no produto
5. abrir postmortem

## P1: API fora de serviço
1. validar healthcheck e logs
2. failover para capacidade mínima
3. reduzir carga com rate limit emergencial
4. restaurar serviço e validar SLO

## P2: fila DLQ a crescer
1. inspecionar erro dominante
2. aplicar hotfix em parser/rule
3. reprocessar lote com replay seguro
4. confirmar queda da DLQ

