# Changelog — Ponto App

Regra de versionamento (Thiago, 2026-12-16): **ação corretiva = bugfix** (sobe o patch, ex.: 0.3.0 → 0.3.1); **ação evolutiva = feature** (sobe o minor, ex.: 0.3.0 → 0.4.0).

## v0.3.2 — 2026-12-16

### Bugfixes
- Release recriada no commit certo (a v0.3.1 tinha sido publicada a partir de um commit anterior ao versionamento).

## v0.3.1 — 2026-12-16

### Bugfixes
- Persistência sem sobrescrever batida feita durante o carregamento dos registros do servidor (envio espera o carregamento e mescla por id).
- Relatório: dia de hoje com batida aberta conta até agora como "em andamento"; dia passado ímpar aparece "incompleto"; "dias com batida" conta dias únicos no filtro Todos.

## v0.3.0 — 2026-12-16

### Features
- Persistência no servidor (Netlify Blobs via `/api/state`), com cópia local e migração automática dos registros do aparelho — shift+F5/troca de aparelho não apaga mais.
- Aba Relatório: diário/semanal/mensal, filtro por funcionário, resumo de horas/dias/batidas, lista dia a dia e exportação CSV.

## v0.2.1 — 2026-12-16

### Bugfixes
- Botão Editar também em cada batida da lista "Hoje" (antes só no Histórico recente).

## v0.2.0 — 2026-12-16

### Features
- Uso doméstico sem PIN: selecionar a pessoa e bater.
- Corrigir ou inserir batida (data, hora e tipo), com editar/apagar por batida.
- Data e relógio visíveis no momento da batida e na confirmação.

## v0.1.0 — 2026-12-16

### Features
- MVP protótipo: entrada, saída para almoço, volta e saída, histórico, total do dia, localização opcional e exportação CSV, publicado no Netlify (ponto-app-z.netlify.app).
- Base limpa sem funcionários de demonstração.
