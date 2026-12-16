# Ponto — MVP protótipo

Batida de ponto de funcionários no navegador: entrada, saída para almoço, volta do almoço e saída, com PIN, histórico, total do dia, localização opcional e exportação CSV.

**Protótipo:** os dados ficam no `localStorage` do aparelho — não é ponto oficial. A versão real terá login, banco central (ex.: Supabase), painel do gestor e conformidade com a Portaria 671/REP-P se for uso oficial.

## Publicar no Netlify
Add new site → Import an existing project → GitHub → `thiagobumba/ponto-app` → sem build command, publish directory = raiz → Deploy. Cada push republica sozinho.

## Design
Padrão Apple + grid de 8pt; skill ui-ux-pro-max consultada (ferramenta de produtividade mobile, minimal, alvos de toque ≥ 48px, contraste e safe-area).
