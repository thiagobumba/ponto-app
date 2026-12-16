# Ponto — uso doméstico

Batida de ponto no navegador, sem PIN: selecionar a pessoa e registrar entrada, saída para almoço, volta do almoço e saída, com data e relógio no momento da batida, correção/inserção de batida esquecida, histórico, total do dia, localização opcional e exportação CSV.

**Persistência:** os registros salvam no servidor do próprio site (Netlify Blobs, via `/api/state`), com cópia local no aparelho — shift+F5, limpar cache ou trocar de celular não apaga. Não é ponto oficial (Portaria 671/REP-P); é controle doméstico validado em 2026-12-16.

**Relatório:** aba com período diário/semanal/mensal, filtro por funcionário, resumo de horas e exportação CSV.

**No ar:** https://ponto-app-z.netlify.app/ — cada push no repo `thiagobumba/ponto-app` republica sozinho no Netlify.

## Versionamento
Ação corretiva = bugfix (sobe patch); ação evolutiva = feature (sobe minor). Histórico em `CHANGELOG.md`. Versão atual: **v0.3.1**.

## Design
Padrão Apple + grid de 8pt; skill ui-ux-pro-max consultada (ferramenta de produtividade mobile, minimal, alvos de toque ≥ 48px, contraste e safe-area).
