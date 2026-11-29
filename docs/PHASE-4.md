# Fase 4 — Salas e multiplayer online

## Objetivo

Implementar salas públicas/privadas e partidas online com estado autoritativo no servidor. O primeiro jogo-alvo é Pong para dois jogadores; a estrutura deve permitir outros jogos multiplayer depois.

## Implementado nesta etapa

- Socket.IO inicializado na API com CORS usando as origens permitidas do frontend.
- Gerenciador em memória para salas de Pong, códigos aleatórios de seis caracteres e limite de dois jogadores.
- Salas públicas aparecem na listagem; salas privadas só podem ser acessadas pelo código.
- Eventos de criação, listagem, entrada, atualização e saída de salas.
- Desconexão remove o jogador e libera a vaga; salas vazias são removidas e o jogador restante assume a posição P1.
- Lobby do frontend conectado ao Socket.IO, com seletor público/privado, lista de salas, entrada por código e exibição dos jogadores.
- Motor autoritativo de Pong no servidor, com simulação a 60 atualizações por segundo, colisões, movimento das raquetes e pontuação até sete pontos.
- Clientes enviam apenas direção de movimento; a API controla a física e transmite snapshots da partida.
- Tela de Pong online integrada ao lobby; a partida fica disponível quando dois jogadores entram na sala.
- Testes de integração locais com múltiplos clientes Socket.IO confirmaram criação/entrada em salas, visibilidade privada, capacidade, handoff do anfitrião, snapshots do jogo e movimentação da raquete validada pelo servidor.

## Eventos Socket.IO atuais

- Cliente → servidor: `room:list`, `room:create`, `room:join`, `room:leave`, `pong:ready`, `pong:input`.
- A partida só começa quando os dois jogadores confirmam que estão prontos.
- Servidor → cliente: `server:ready`, `room:list:update`, `room:joined`, `room:updated`, `pong:state`.

## Próximos passos

1. Persistir o resultado das partidas no PostgreSQL, associando jogadores autenticados às contas.
2. Adicionar reinício/rematch e tratamento claro de abandono durante a partida.
3. Implementar reconexão e expiração automática de salas.
4. Adicionar limites de criação/entrada e proteção contra abuso dos eventos Socket.IO.
5. Validar visualmente em dois navegadores/dispositivos e em produção antes de concluir a fase.

## Limitações atuais

- As salas ficam em memória e são perdidas quando a API reinicia ou entra em suspensão.
- A primeira versão deve usar uma única instância da API; escala horizontal exige estado compartilhado/adaptador Socket.IO.
- Visitantes podem jogar, mas o resultado ainda não é associado a contas nem persistido no histórico.
- A API local está sem `DATABASE_URL`; persistência local fica desabilitada. O banco hospedado no Neon não é alterado por esses testes.
