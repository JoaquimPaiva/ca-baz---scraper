# Decisões em Aberto (bloqueadores)

## 1) Cobertura de preço
Escolher uma opção para v1:
- preços nacionais online
- preços por loja física/concelho

Impacto:
- modelo de dados de `store`
- validade de quotes por localização
- complexidade de ingestão

## 2) Descontos em cartão/talão
Escolher uma política para v1:
- excluir totalmente
- incluir só descontos universais
- incluir tudo com flag separada

Impacto:
- confiança do resultado
- comparabilidade justa entre insígnias
- risco legal/comunicação

## 3) Modo anónimo
Definir:
- quais features anónimas
- limites de taxa por IP
- quando pedir conta

Impacto:
- aquisição e conversão
- custo de infra

## 4) Thresholds de matching
Proposta inicial:
- >=0.97 auto-link
- 0.90-0.969 revisão manual
- <0.90 sem ligação

## 5) Lista inicial de fontes
Fechar 5-8 fontes com:
- tipo (API/HTML/PDF)
- frequência
- risco de instabilidade
- avaliação jurídica inicial

