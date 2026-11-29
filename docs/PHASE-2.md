# Fase 2 — Primeiro ciclo jogável

## Entregas

- Snake jogável: grade 20×20, teclado (setas/WASD), controles direcionais para toque, colisão com paredes e corpo, coleta de comida, pontuação, velocidade progressiva, recorde local, pausa e reinício.
- Pong local: dois jogadores no mesmo teclado (W/S e setas), física básica de bola/raquetes, placar até 7 pontos, pausa e nova partida.
- Catálogo atualizado para identificar Snake e Pong como disponíveis e abrir os jogos ao selecionar seus cards.
- Telas de jogo responsivas no tema neon, com retorno ao catálogo.
- packages/game-engine ganhou tipos e utilitários puros de direção/movimento em grade.

## Limites conhecidos

- Pong é multiplayer local no mesmo dispositivo; não há partidas online nesta fase.
- Recorde do Snake fica no armazenamento local do navegador, sem conta ou sincronização.
- Os demais títulos permanecem como planejados.
- Os jogos são implementados com React, CSS e Canvas nativo, sem adicionar engine de terceiros.

## Verificações

Executar na raiz: npm run lint, npm run typecheck, npm run format:check e npm run build.
