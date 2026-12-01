# Estrutura detalhada do projeto

Este mapa serve como índice. A regra geral é: **web apresenta**, **server coordena e valida**, **shared define contratos**, **game-engine oferece utilitários**, e **Prisma representa os dados persistentes**.

## Raiz

| Arquivo/pasta       | Responsabilidade                                                      |
| ------------------- | --------------------------------------------------------------------- |
| `package.json`      | Workspaces e comandos para desenvolvimento, testes, validação e build |
| `package-lock.json` | Versões exatas das dependências instaladas                            |
| `.env.example`      | Modelo das variáveis de ambiente, sem segredos reais                  |
| `render.yaml`       | Configuração declarativa dos serviços Render                          |
| `prisma/`           | Modelo relacional e migrações                                         |
| `apps/`             | Aplicações executáveis                                                |
| `packages/`         | Código reutilizável entre aplicações                                  |
| `docs/`             | Documentação técnica e anotações de estudo                            |

## Frontend — `apps/web`

### Arquivos de entrada e telas

| Caminho                     | O que faz                                                                              |
| --------------------------- | -------------------------------------------------------------------------------------- |
| `src/main.tsx`              | Ponto de entrada: monta a aplicação React no elemento raiz do HTML                     |
| `src/App.tsx`               | Componente principal; controla navegação, catálogo, sessão, rankings e seleção do jogo |
| `src/App.css`               | Estilos da estrutura principal, telas, componentes e jogos                             |
| `src/index.css`             | Estilos globais e configurações base                                                   |
| `src/AuthPanel.tsx`         | Interface de login, cadastro e logout                                                  |
| `src/ProfilePage.tsx`       | Perfil do usuário autenticado e estatísticas                                           |
| `src/PublicProfilePage.tsx` | Visualização pública de outro jogador                                                  |
| `src/FriendsPage.tsx`       | Busca de usuários e gerenciamento de solicitações/amizades                             |

### Jogos — `apps/web/src/games`

| Arquivo                 | Responsabilidade                                                          |
| ----------------------- | ------------------------------------------------------------------------- |
| `SnakeGame.tsx`         | Regras, movimento, obstáculos, comida, colisões e recorde do Snake        |
| `PongGame.tsx`          | Pong local: raquetes, bola, colisões, placar e controles                  |
| `PongOnlineGame.tsx`    | Estado da partida Pong online e troca de mensagens com o peer             |
| `TetrisGame.tsx`        | Tabuleiro, peças, rotação, encaixe, linhas e próxima peça                 |
| `ShooterGames.tsx`      | Implementações dos shooters Space Invaders e Asteroids                    |
| `BomberArenaGame.tsx`   | Arena local, bombas, explosões, blocos, itens e até quatro jogadores      |
| `CatalogGames.tsx`      | Jogos agrupados no componente de catálogo, incluindo labirinto e Breakout |
| `GameTouchControls.tsx` | Controles de toque compartilhados para telas móveis                       |

### Comunicação e multiplayer

| Caminho                          | O que faz                                                       |
| -------------------------------- | --------------------------------------------------------------- |
| `src/lib/api.ts`                 | Função central para chamadas HTTP e tipos de resposta da API    |
| `src/multiplayer/RoomLobby.tsx`  | Conecta ao Socket.IO e gerencia a experiência de lobby/sala     |
| `src/multiplayer/PeerSession.ts` | Encapsula RTCPeerConnection, sinalização ICE/SDP e DataChannels |

### Configuração

- `index.html`: documento HTML inicial.
- `vite.config.ts`: configuração do servidor de desenvolvimento e proxy.
- `tsconfig*.json`: opções de compilação e verificação TypeScript.
- `public/`: arquivos estáticos servidos sem processamento pelo Vite.

## Backend — `apps/server`

| Caminho                              | O que faz                                                                   |
| ------------------------------------ | --------------------------------------------------------------------------- |
| `src/index.ts`                       | Inicializa Express/HTTP/Socket.IO, middlewares, rotas e eventos multiplayer |
| `src/lib/env.ts`                     | Carrega e localiza variáveis de ambiente                                    |
| `src/lib/prisma.ts`                  | Cria o cliente Prisma e acompanha disponibilidade do banco                  |
| `src/lib/session.ts`                 | Emite e verifica tokens de sessão/socket e configura cookie                 |
| `src/middleware/require-auth.ts`     | Bloqueia rotas que exigem usuário autenticado                               |
| `src/middleware/require-database.ts` | Bloqueia operações que dependem do banco indisponível                       |
| `src/multiplayer/room-manager.ts`    | Regras de ciclo de vida das salas em memória                                |
| `src/routes/auth.ts`                 | Cadastro, login, sessão atual e logout                                      |
| `src/routes/scores.ts`               | Registro e consulta de recordes                                             |
| `src/routes/matches.ts`              | Histórico e resultados de partidas                                          |
| `src/routes/friends.ts`              | Busca de jogadores e relacionamentos de amizade                             |

Arquivos `*.test.ts` guardam testes automatizados dos módulos correspondentes.

## Pacotes compartilhados

### `packages/shared/src`

- `index.ts`: tipos centrais, contratos de sala/jogador e catálogo de jogos.
- `catalog.ts`: módulo auxiliar relacionado ao catálogo.
- `profile-progress.ts`: cálculo de resumo/conquistas do perfil.
- `profile-progress.test.ts`: testes das regras de progresso.

### `packages/game-engine/src`

- `index.ts`: estados de runtime, contratos de adaptador, coordenadas, direções e utilitários de grade.

## Banco — `prisma`

- `schema.prisma`: modelos e relações do banco.
- `migrations/`: alterações versionadas que transformam o schema ao longo do tempo.
- `migration_lock.toml`: identifica o provedor usado pelas migrações.

## Como seguir um fluxo no código

### Abrir um jogo

`App.tsx` → componente dentro de `games/` → controles/estado do jogo → Canvas/DOM.

### Salvar pontuação

Jogo → callback de pontuação em `App.tsx` → `api.ts` → rota `scores.ts` → Prisma → PostgreSQL.

### Entrar no multiplayer

`RoomLobby.tsx` → Socket.IO no servidor → `room-manager.ts` → sinalização → `PeerSession.ts` → DataChannels → jogo online.

### Entrar na conta

`AuthPanel.tsx` → `api.ts` → `routes/auth.ts` → validação/hash/sessão → cookie HttpOnly → consultas autenticadas.

## Convenções para futuras alterações

1. Mantenha componentes de tela e lógica de jogo em arquivos separados quando o tamanho justificar.
2. Não duplique tipos de API: compartilhe contratos quando frontend e backend precisarem concordar.
3. Não coloque segredos em código-fonte.
4. Valide entradas no servidor mesmo que o frontend já valide.
5. Faça comentários explicando decisões e regras não óbvias, não cada linha.
6. Teste mudanças no módulo afetado e rode a validação geral antes de integrar.
7. Evite mover arquivos só por estética: antes, verifique imports, aliases, configuração de build e deploy.
