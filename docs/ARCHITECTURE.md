# Arquitetura técnica

## Visão geral

O repositório usa npm workspaces para manter aplicações e pacotes compartilhados em um único monorepo.

## Aplicações

- `apps/web`: SPA React; roteamento, catálogo, perfis, lobby e canvas dos jogos.
- `apps/server`: API HTTP, autenticação, matchmaking, salas e simulação autoritativa multiplayer.

## Pacotes

- `packages/shared`: tipos, contratos de eventos e catálogo consumidos por frontend e backend.
- `packages/game-engine`: contratos de runtime e utilitários puros compartilhados pelos jogos (direções e movimento em grade). Os primeiros jogos usam React e Canvas/CSS, sem dependência de motor externo.

## Persistência

PostgreSQL via Prisma. Dados persistentes: contas, jogos, recordes e histórico. Estado transitório de salas e sockets fica em memória no MVP; uma camada Redis poderá ser considerada caso seja necessário escalar para múltiplas instâncias.

## Autenticação

- Cadastro e login usam bcrypt para hash de senha.
- Sessões JWT são transportadas em cookie HttpOnly; tokens não ficam no armazenamento do navegador.
- Em produção, o cookie usa Secure e SameSite=None para permitir frontend/API em origens distintas sob HTTPS.
- Endpoints de autenticação exigem JWT_SECRET com pelo menos 32 caracteres, DATABASE_URL e origem permitida.
- Logout limpa o cookie mesmo se o banco estiver indisponível.

## API de recordes

- Recordes pessoais e ranking são consultados em endpoints separados.
- A melhor pontuação de cada usuário por jogo é exibida no ranking.
- Jogos Snake e Pong são provisionados no banco por upsert durante a inicialização da API.
- Pontuações dos jogos cliente são reportadas pelo navegador e não são prova anti-cheat; validação autoritativa está prevista para a Fase 4.

## Multiplayer

Socket.IO transporta eventos em tempo real. Clientes enviam intenções de controle com sequência; o servidor valida, atualiza o estado e transmite snapshots. O cliente nunca define o resultado final nem a pontuação oficial.

Salas públicas são listáveis e entram por matchmaking. Salas privadas usam código curto aleatório e não aparecem na listagem pública.

## Acesso

Visitantes recebem identidade temporária sem privilégios de conta. Usuários autenticados podem persistir perfil, recordes e histórico. Segredos e tokens nunca são armazenados no frontend em texto puro.

## Hospedagem

- Frontend estático e API Node hospedados no Render.
- PostgreSQL hospedado no Neon; a API usa `DATABASE_URL` para conexão pooled e `DIRECT_URL` para operações administrativas do Prisma.
- Socket.IO atende conexões em tempo real pela API.
- O estado transitório das salas permanece em memória no MVP, portanto a primeira versão multiplayer deve rodar em uma única instância da API. Redis/adaptador compartilhado será necessário antes de escalar horizontalmente.
- Planos gratuitos podem suspender serviços, limitar conexões ou alterar cotas; não prometer disponibilidade 24/7.

## Segurança

- Helmet e CORS com origens explicitamente permitidas.
- Validação de payloads com Zod.
- Rate limiting para login e cadastro.
- Autorização de rotas de conta/recordes via cookie de sessão.
- Estado de jogo e pontuação multiplayer devem ser calculados no servidor.
- Segredos somente em variáveis de ambiente.
