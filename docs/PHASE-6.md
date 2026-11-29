# Fase 6 — Qualidade, segurança e preparação para lançamento

## Escopo

Consolidar a infraestrutura multiplayer P2P já entregue e preparar o Retro Arcade para uma versão estável, com testes de carga controlados, acessibilidade, segurança, observabilidade e validação de produção.

## Infraestrutura P2P já implementada

- Camada compartilhada `PeerSession` para os jogos online.
- Socket.IO permanece responsável por autenticação, matchmaking, salas, convites, sinalização WebRTC e confirmação dos resultados.
- Tráfego de jogo do Pong passa diretamente entre os navegadores por WebRTC DataChannels.
- O criador da sala hospeda a simulação; o outro jogador envia comandos diretamente ao host.
- Canal não confiável e sem ordenação para snapshots frequentes e canal confiável para o resultado final.
- Os dois jogadores enviam o resultado de forma independente; a API só persiste relatórios iguais e placares válidos.
- STUN habilitado por padrão e suporte opcional a credenciais temporárias TURN via `TURN_URLS` e `TURN_SHARED_SECRET`.

## Entregas desta etapa

- Tokens JWT de sessão HTTP e tokens temporários Socket.IO separados por finalidade; um token de socket não autentica chamadas HTTP.
- Testes automatizados para validação dos dois tipos de token.
- Limite global de 100 salas simultâneas.
- Expiração automática de salas aguardando jogadores após 15 minutos e de partidas ativas após 2 horas.
- Limpeza das referências de sockets e dos estados transitórios de partida quando uma sala expira.
- Falha ao entrar em uma sala inexistente ou cheia não remove o jogador da sala em que já está.
- Testes automatizados do limite de jogadores, promoção do anfitrião, preservação da sala em falhas de entrada e expiração.

## Validação automatizada

- Testes do pacote compartilhado: 5.
- Testes do servidor adicionados nesta etapa: 6.
- TypeScript, lint, formatação e build de produção executados durante a validação.

## Próximos trabalhos

1. Revisar acessibilidade: navegação por teclado, foco visível, rótulos, contraste e leitores de tela.
2. Ampliar testes de API para autenticação, privacidade de perfis, amizades e persistência de partidas.
3. Criar testes de carga reproduzíveis para endpoints e salas, inicialmente em ambiente isolado.
4. Executar smoke tests em produção e validar partidas WebRTC em redes/dispositivos diferentes.
5. Revisar logs, limites operacionais, variáveis de ambiente, recuperação de falhas e checklist de lançamento.

## Limitações conhecidas

- O host P2P controla a simulação do Pong; a comparação dos resultados dos dois clientes reduz divergências, mas não impede um host modificado de trapacear.
- Sem TURN configurado, algumas redes com NAT/firewall restritivo não conseguem estabelecer conexão direta.
- As salas são mantidas em memória e a API multiplayer deve operar em uma única instância.
- A migração preparada para amizades e resultados de visitantes não é aplicada automaticamente; qualquer alteração no Neon exige aprovação explícita.
