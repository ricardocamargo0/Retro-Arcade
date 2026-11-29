# Retro Arcade

Uma plataforma de jogos retrô para navegador, com interface responsiva, partidas solo e multiplayer online.

## Funcionalidades

- Catálogo com oito jogos planejados, busca e filtros por modo de jogo.
- **Snake:** jogo solo com recorde local e envio de pontuação para o ranking quando o jogador está autenticado.
- **Pong local:** escolha entre jogar contra o bot ou contra outra pessoa no mesmo dispositivo.
- **Pong online:** crie salas p�blicas ou privadas, entre por c�digo e jogue com outra pessoa em tempo real; ap�s a partida, ambos podem concordar em jogar uma revanche.
- Lobby multiplayer com lista de salas p�blicas, limite de dois jogadores por sala, c�digo de convite para salas privadas e aviso quando o advers�rio abandona a partida.
- Cadastro e login de usuários.
- Ranking global de Snake para pontua��es salvas.
- Hist�rico de at� 20 partidas de Pong online para usu�rios autenticados, dispon�vel pela API no endpoint /api/matches/me.
- Perfil do jogador com estatísticas de partidas, pontuação acumulada e conquistas iniciais (Fase 5 em andamento).
- Navegação interna entre as seções, sem recarregar a página.
- Layout adaptado para desktop e dispositivos móveis.

> O catálogo também apresenta jogos em desenvolvimento ou planejados. No momento, Snake e Pong são os jogos jogáveis integrados à interface.

## Tecnologias

- **Frontend:** React 19, TypeScript e Vite.
- **Backend:** Node.js, Express 5 e Socket.IO.
- **Banco de dados:** PostgreSQL, Prisma ORM e Neon.
- **Validação:** Zod.
- **Monorepo:** npm workspaces.
- **Hospedagem:** Render (frontend estático e API).

## Requisitos

- Node.js 22 ou superior.
- npm 10 ou superior.
- PostgreSQL para habilitar autenticação, persistência de pontuações e ranking no ambiente local.

## Instalação

Na raiz do projeto:

```bash
npm install
```

Copie o arquivo de exemplo e configure as variáveis de ambiente:

```bash
cp .env.example .env
```

Preencha pelo menos:

| Variável        | Descrição                                                                   |
| --------------- | --------------------------------------------------------------------------- |
| `PORT`          | Porta da API (padrão: `4000`).                                              |
| `CLIENT_ORIGIN` | Origem permitida do frontend (local: `http://localhost:5174`).              |
| `DATABASE_URL`  | URL de conexão do PostgreSQL.                                               |
| `DIRECT_URL`    | Conexão direta do PostgreSQL, quando exigida pelo provedor/migrações.       |
| `JWT_SECRET`    | Segredo forte para assinatura dos tokens.                                   |
| `VITE_API_URL`  | URL pública da API; deixe vazia no desenvolvimento local com proxy do Vite. |

Não compartilhe nem versione arquivos `.env` com credenciais reais.

## Desenvolvimento

Inicie frontend e API juntos:

```bash
npm run dev
```

Endereços locais padrão:

- Frontend: http://localhost:5174
- API: http://localhost:4000
- Health check: http://localhost:4000/api/health

Também é possível iniciar cada workspace separadamente:

```bash
npm run dev:web
npm run dev:server
```

## Scripts úteis

| Comando               | Finalidade                                                 |
| --------------------- | ---------------------------------------------------------- |
| `npm run build`       | Compila os pacotes compartilhados, frontend e API.         |
| `npm run typecheck`   | Executa as verificações de tipos TypeScript.               |
| `npm run lint`        | Verifica a formatação do código.                           |
| `npm run format`      | Formata os arquivos com Prettier.                          |
| `npm run db:generate` | Gera o Prisma Client.                                      |
| `npm run db:migrate`  | Cria/aplica migrações no ambiente de desenvolvimento.      |
| `npm run db:deploy`   | Aplica migrações já existentes no ambiente de implantação. |

## Multiplayer online

O multiplayer usa Socket.IO. O servidor é autoritativo para a simulação do Pong: os clientes enviam apenas a direção das raquetes e recebem o estado atualizado da partida.

Eventos atuais:

- Cliente → servidor: `room:list`, `room:create`, `room:join`, `room:leave`, `pong:ready`, `pong:input`.
- Servidor → cliente: `server:ready`, `room:list:update`, `room:joined`, `room:updated`, `pong:state`.

As salas são mantidas em memória. Portanto, são encerradas quando a API reinicia ou entra em suspensão. A implementação atual pressupõe uma única instância da API; escalar horizontalmente exige armazenamento compartilhado e configuração apropriada do Socket.IO.

## Estrutura do projeto

```text
apps/
  server/       API Express, autenticação, Prisma e salas multiplayer
  web/          Interface React, catálogo e jogos
packages/
  game-engine/  Motor compartilhado dos jogos
  shared/       Tipos e contratos compartilhados
prisma/         Schema e migrações do banco
docs/           Arquitetura, roadmap e fases do projeto
```

## Implantação

O projeto possui configuração de serviços Render em `render.yaml`, com frontend estático e API. Configure no painel do provedor as variáveis e os recursos PostgreSQL necessários antes de sincronizar ou implantar o Blueprint.

O endpoint `/api/health` permite verificar a disponibilidade da API e a conexão com o banco.

## Documentação

- [Arquitetura](docs/ARCHITECTURE.md)
- [Roadmap](docs/ROADMAP.md)
- [Fase 3](docs/PHASE-3.md)
- [Fase 4 — Salas e multiplayer online](docs/PHASE-4.md)
- [Fase 5 — Perfil, rankings e conquistas](docs/PHASE-5.md)

## Próximos passos

- Persistir resultados do Pong e associá-los às contas.
- Implementar rematch, reconexão e expiração automática de salas.
- Reforçar limites e proteção contra abuso nos eventos multiplayer.
- Evoluir os demais jogos do catálogo.
- Validar partidas online em múltiplos dispositivos e em produção.

## Princípios

- Visitantes podem jogar sem criar conta.
- O servidor controla a física e o resultado das partidas online.
- Cada jogo deve permanecer modular e independente.
- Somente assets originais ou devidamente licenciados devem ser utilizados.
