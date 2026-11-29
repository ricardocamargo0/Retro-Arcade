# Fase 5 — Perfil, rankings e conquistas

## Entregue nesta primeira etapa

- Página interna **Meu perfil**, integrada à navegação desktop e mobile sem recarregar o app.
- Identificação do jogador autenticado e data de entrada na plataforma.
- Resumo de partidas online, pontos acumulados e melhor pontuação.
- Histórico das 20 partidas mais recentes, com adversário quando ambos os participantes possuem conta.
- Quatro conquistas iniciais calculadas a partir dos totais persistidos.
- Endpoint `GET /api/matches/me` ampliado para devolver histórico e resumo agregado.
- Estados de carregamento, erro, perfil visitante e histórico vazio.

## Regras e limitações atuais

- A persistência de partidas da Fase 4 registra apenas participantes autenticados. Quando o adversário joga como visitante, o histórico mostra a pontuação do usuário e não inventa o resultado da partida.
- As estatísticas agregadas consideram todas as partidas persistidas, enquanto a lista visual mostra as 20 mais recentes.
- Nenhuma migração foi criada ou executada; a implementação usa os modelos já existentes.
- O endpoint exige sessão autenticada e banco conectado.

## Próximos passos

1. Ranking global de Pong com critérios explícitos e paginação.
2. Histórico mais completo, incluindo resultado confiável contra visitantes.
3. Conquistas persistentes e catálogo de medalhas.
4. Perfil público e preferências do jogador.
5. Testes automatizados das regras de estatísticas e conquistas.
