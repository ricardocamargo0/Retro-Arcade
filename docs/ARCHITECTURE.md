# Arquitetura técnica

## Visão geral

O repositório usa npm workspaces para manter aplicações e pacotes compartilhados em um único monorepo.

## Aplicações

- `apps/web`: SPA React; roteamento, catálogo, perfis, lobby e jogos.
- `apps/server`: API HTTP, autenticação, matchmaking, salas, sinalização WebRTC e persistência dos resultados.

## Pacotes

- `packages/shared`: tipos, contratos e catálogo consumidos pelo frontend e backend.
- `packages/game-engine`: contratos de runtime e utilitários puros compartilhados pelos jogos.

## Persistência

PostgreSQL via Prisma. Dados persistentes: contas, jogos, recordes e histórico. Estado transitório de salas e sockets fica em memória no MVP; Redis/adaptador compartilhado será necessário antes de escalar horizontalmente.

## Autenticação

- Cadastro e login usam bcrypt para hash de senha.
- Sessões JWT são transportadas em cookie HttpOnly.
- Tokens JWT de sessão HTTP e tokens de socket têm finalidades distintas e verificadores separados.
- Tokens de socket têm validade de 10 minutos; sessões HTTP têm validade de 7 dias.
- O Socket.IO autenticado também pode usar o cookie de sessão existente.
- Segredos permanecem nas variáveis de ambiente do servidor.

## API de recordes

- Recordes pessoais e ranking são consultados em endpoints separados.
- Snake mantém a melhor pontuação individual.
- O ranking de Pong soma os pontos de partidas concluídas.
- Resultados de partidas online só são gravados após validação dos dois relatórios dos jogadores.

## Multiplayer online

- Socket.IO é usado para presença, matchmaking, salas, convites, autenticação e sinalização WebRTC (SDP/ICE).
- O tráfego da partida — comandos de controle e atualizações de estado — usa WebRTC DataChannels entre os navegadores.
- Cada jogo online reutiliza a camada compartilhada `apps/web/src/multiplayer/PeerSession.ts`.
- No Pong atual, o criador da sala é o host da simulação e envia snapshots ao adversário; o outro jogador envia seus comandos diretamente ao host.
- Um canal DataChannel não confiável e sem ordenação transporta atualizações frequentes; um canal confiável transporta eventos finais.
- STUN é usado por padrão. TURN é opcional e deve ser configurado no servidor com `TURN_URLS` e `TURN_SHARED_SECRET`; o backend gera credenciais REST temporárias de uma hora para um servidor coturn compatível.
- Salas aguardando jogadores expiram após 15 minutos; partidas ativas expiram após 2 horas.
- O limite global atual é de 100 salas por instância.
- Sem TURN configurado, algumas combinações de NAT/firewall não conseguirão estabelecer conexão P2P.
- A conferência dos resultados dos dois clientes reduz divergências, mas não elimina trapaças: o host ainda controla a simulação. Jogos competitivos podem exigir replay determinístico ou simulação autoritativa.

## Acesso

Visitantes podem participar das salas com identidade temporária. Usuários autenticados podem persistir perfil, recordes e histórico. E-mail e histórico detalhado permanecem privados.

## Hospedagem

- Frontend estático e API Node hospedados no Render.
- PostgreSQL hospedado no Neon.
- Socket.IO atende apenas sinalização e eventos de sala durante a partida; o estado de jogo não passa pelo servidor.
- O estado transitório das salas permanece em memória no MVP, portanto a API multiplayer deve rodar em uma única instância até a adoção de armazenamento/adaptador compartilhado.

## Segurança

- Helmet e CORS com origens explicitamente permitidas.
- Validação de entrada e rate limiting em autenticação.
- Eventos de sinalização limitados em tamanho e encaminhados somente ao outro membro da mesma sala.
- Credenciais TURN compartilhadas nunca são enviadas ao navegador; somente credenciais temporárias são expostas.
- Resultados P2P são comparados entre os dois participantes antes de entrar no ranking.
- Tokens de socket não podem ser reutilizados para autenticar endpoints HTTP.
