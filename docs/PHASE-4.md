# Fase 4 — Salas e multiplayer online

## Objetivo

Implementar salas públicas/privadas e partidas online com estado autoritativo no servidor. O primeiro jogo-alvo é Pong para dois jogadores; a estrutura deve permitir outros jogos multiplayer depois.

## Implementado

- Socket.IO inicializado na API com CORS usando as origens permitidas do frontend.
- Gerenciador em memória para salas de Pong, códigos aleatórios de seis caracteres e limite de dois jogadores.
- Salas públicas aparecem na listagem; salas privadas só podem ser acessadas pelo código.
- Eventos de criação, listagem, entrada, atualização e saída de salas.
- Desconexão remove o jogador e libera a vaga; salas vazias são removidas e o jogador restante assume a posição P1.
- Lobby do frontend conectado ao Socket.IO, com seletor público/privado, lista de salas, entrada por código e exibição dos jogadores.
- Motor autoritativo de Pong no servidor, com simulação a 60 atualizações por segundo, colisões, movimento das raquetes e pontuação até sete pontos.
- Clientes enviam apenas direção de movimento; a API controla a física e transmite snapshots da partida.
- Tela de Pong online integrada ao lobby; a partida começa quando os dois jogadores estão prontos.
- Revanche consensual: cada jogador solicita uma nova partida e o servidor só reinicia placar e física quando ambos concordam.
- Abandono durante a partida encerra o jogo para o jogador restante e informa que o adversário saiu.
- O lobby sincroniza o lado do jogador com o servidor quando o anfitrião sai e o jogador restante é promovido a P1.
- Socket.IO valida o cookie de sessão existente; jogadores autenticados são associados às salas sem impedir partidas de visitantes.
- Partidas concluídas são persistidas no PostgreSQL para jogadores autenticados, incluindo placar, vencedor implícito pelo resultado e horários de início/fim.
- Endpoint autenticado `GET /api/matches/me` retorna as últimas 20 partidas do usuário com placares dos participantes.
- A persistência usa os modelos `Match` e `MatchPlayer` que já existem no schema e na migração inicial; esta etapa não exige migração adicional.
- Testes locais confirmaram criação/entrada em salas, visibilidade privada, capacidade, troca de anfitrião, revanche com dois votos e reinicialização do motor.

## Eventos Socket.IO

- Cliente → servidor: `room:list`, `room:create`, `room:join`, `room:leave`, `pong:ready`, `pong:input`, `pong:rematch`.
- Servidor → cliente: `server:ready`, `room:list:update`, `room:joined`, `room:updated`, `pong:state`, `pong:rematch:update`.
- A partida inicial começa quando os dois jogadores confirmam que estão prontos.
- A revanche começa somente depois de ambos solicitarem uma nova partida.

## Próximos passos

1. Exibir o histórico de partidas no perfil e adicionar estatísticas de vitórias/derrotas.
2. Implementar reconexão temporária e recuperação de sessão após queda de rede.
3. Adicionar expiração automática de salas vazias e limites de criação/entrada.
4. Reforçar proteção contra abuso dos eventos Socket.IO.
5. Validar visualmente em dois navegadores/dispositivos e em produção antes de concluir a fase.

## Limitações atuais

- As salas ficam em memória e são perdidas quando a API reinicia ou entra em suspensão.
- A primeira versão deve usar uma única instância da API; escala horizontal exige estado compartilhado/adaptador Socket.IO.
- Partidas de visitantes funcionam normalmente, mas não são persistidas porque não há uma conta para associar aos resultados.
- O endpoint de histórico já existe, mas ainda não foi integrado a uma tela de perfil.
- A API local pode estar sem `DATABASE_URL`; os testes desta etapa não alteram o banco hospedado no Neon.
