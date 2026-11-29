# Fase 1 — Interface visual

## Entregas

- Dashboard neon com identidade visual própria, navegação lateral e cabeçalho.
- Hero com chamada principal e ilustração de fliperama feita em CSS.
- Catálogo integrado a `GAME_CATALOG`, com cards, categorias, busca e filtros (todos, solo, multiplayer e em breve).
- Layout adaptável para desktop, tablet e celular.
- Seção de multiplayer com ação demonstrativa de criação de código de sala.
- Entrada de visitante, aviso de funcionalidades futuras e seção de ranking.
- Estados vazios, feedback toast, animações e respeito a `prefers-reduced-motion`.

## Limites desta fase

A interface está pronta, mas autenticação, perfis persistentes, ranking real, jogos jogáveis e salas multiplayer ainda não estão conectados. O botão de criar sala gera um código local de demonstração; o backend de salas será implementado na Fase 4. Fontes externas podem usar as fontes de sistema caso o Google Fonts não esteja acessível.

## Validação

- `npm run lint`
- `npm run typecheck`
- `npm run format:check`
- `npm run build`

Todas as verificações acima concluíram com código de saída 0 em 28/11/2026.
