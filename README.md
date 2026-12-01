# Retro Arcade

Uma plataforma de jogos retrô para navegador. O projeto reúne jogos clássicos, perfil de jogador, recordes, amizades e partidas multiplayer.

> Este repositório é um projeto de estudo e evolução contínua. A documentação foi escrita para que outra pessoa consiga entender a estrutura, executar a aplicação e acompanhar o raciocínio por trás do código.

## O que a aplicação oferece

- Catálogo de jogos com busca e filtros.
- Jogos clássicos implementados em React, TypeScript e Canvas.
- Cadastro, login e sessão protegida por cookie HttpOnly.
- Recordes e rankings de jogadores.
- Perfil privado e perfil público.
- Solicitações de amizade.
- Lobby para salas públicas e privadas.
- Pong online com comunicação direta entre navegadores via WebRTC.
- Bomber Arena local para até quatro jogadores no mesmo dispositivo.
- Interface responsiva para desktop e celular.

## Tecnologias

| Área        | Tecnologias                                       | Uso no projeto                                      |
| ----------- | ------------------------------------------------- | --------------------------------------------------- |
| Interface   | React 19, TypeScript                              | Componentes, telas, estados e regras da interface   |
| Build       | Vite                                              | Desenvolvimento e geração dos arquivos de produção  |
| API         | Node.js, Express 5                                | Endpoints HTTP e eventos multiplayer                |
| Comunicação | Socket.IO, WebRTC                                 | Salas, sinalização e comunicação P2P                |
| Banco       | PostgreSQL, Prisma ORM, Neon                      | Usuários, recordes, partidas e amizades             |
| Validação   | Zod                                               | Validação dos dados recebidos pela API              |
| Segurança   | bcrypt, JWT, cookies HttpOnly, Helmet, rate limit | Senhas, sessões, cabeçalhos e proteção contra abuso |
| Organização | npm workspaces                                    | Monorepo com aplicações e pacotes compartilhados    |
| Hospedagem  | Render                                            | Frontend e API                                      |

## Estrutura de pastas

```text
apps/
  web/                  # Aplicação React: telas, catálogo e jogos
    src/
      games/            # Implementações dos jogos e controles
      lib/              # Comunicação HTTP com a API
      multiplayer/      # Lobby e conexão WebRTC P2P
  server/               # API Express e servidor Socket.IO
    src/
      lib/              # Ambiente, Prisma e sessões
      middleware/       # Autenticação e verificação do banco
      multiplayer/      # Gerenciamento das salas
      routes/           # Rotas HTTP
packages/
  shared/               # Tipos, catálogo e regras compartilhadas
  game-engine/          # Contratos e utilitários para jogos
prisma/
  schema.prisma         # Modelo de dados
  migrations/           # Histórico versionado de alterações do banco
docs/                   # Arquitetura, fases, decisões e guia de estudos
```

## Requisitos

- Node.js 22 ou superior.
- npm 10 ou superior.
- PostgreSQL para executar localmente os recursos que dependem de persistência.

## Como executar localmente

1. Instale as dependências na raiz:

```bash
npm install
```

2. Crie o arquivo de ambiente a partir do exemplo:

```bash
cp .env.example .env
```

3. Preencha as variáveis necessárias no arquivo `.env`:

| Variável        | Finalidade                                                        |
| --------------- | ----------------------------------------------------------------- |
| `PORT`          | Porta HTTP da API (padrão 4000)                                   |
| `CLIENT_ORIGIN` | Origem autorizada do frontend (local: http://localhost:5174)      |
| `DATABASE_URL`  | URL de conexão PostgreSQL                                         |
| `DIRECT_URL`    | Conexão direta usada pelo Prisma quando necessário                |
| `JWT_SECRET`    | Segredo forte para assinar tokens                                 |
| `VITE_API_URL`  | URL pública da API; pode ficar vazia no desenvolvimento com proxy |

4. Gere o Prisma Client e inicie os serviços:

```bash
npm run dev
```

Endereços locais padrão:

- Frontend: http://localhost:5174
- API: http://localhost:4000
- Verificação da API: http://localhost:4000/api/health

Nunca coloque credenciais reais em arquivos versionados. O arquivo `.env` deve permanecer fora do Git.

## Comandos úteis

| Comando                | O que faz                       |
| ---------------------- | ------------------------------- |
| `npm run dev`          | Inicia frontend e API           |
| `npm run dev:web`      | Inicia somente o frontend       |
| `npm run dev:server`   | Inicia somente a API            |
| `npm run build`        | Compila todos os workspaces     |
| `npm run typecheck`    | Verifica os tipos TypeScript    |
| `npm run lint`         | Executa o lint configurado      |
| `npm test`             | Executa os testes automatizados |
| `npm run format:check` | Verifica a formatação           |
| `npm run db:generate`  | Gera o Prisma Client            |

> Os comandos `db:migrate` e `db:deploy` alteram a estrutura do banco. Execute-os somente no ambiente correto e após revisar a migração.

## Multiplayer: como funciona

O Socket.IO cuida da autenticação do socket, presença, criação/entrada/saída de salas, convites e sinalização para estabelecer a conexão WebRTC.

Depois que a conexão P2P é estabelecida, o tráfego de jogo do Pong segue diretamente entre os navegadores por DataChannels. No fluxo atual, quem cria a sala atua como host da simulação. Os resultados enviados pelos dois jogadores são comparados pela API antes de serem persistidos.

Limitações importantes:

- STUN ajuda a descobrir caminhos de conexão, mas algumas redes exigem TURN.
- O host ainda controla a simulação; a conferência dos resultados não elimina totalmente a possibilidade de trapaça.
- O gerenciamento das salas é mantido em memória. A API multiplayer deve operar em uma única instância até que exista armazenamento compartilhado.

## Por onde estudar

1. Comece por [Guia de estudos](docs/GUIA-DO-ESTUDANTE.md).
2. Consulte [Estrutura detalhada](docs/ESTRUTURA-DO-PROJETO.md) para localizar cada responsabilidade.
3. Leia [Arquitetura](docs/ARCHITECTURE.md) para entender a comunicação entre frontend, API, banco e multiplayer.
4. Veja [Roadmap](docs/ROADMAP.md) e os documentos de fase para acompanhar a evolução.

## Princípios adotados

- Cada jogo deve ter sua implementação isolada.
- Tipos e contratos compartilhados ficam em um pacote próprio.
- Dados enviados pelo navegador precisam ser validados no servidor.
- Visitantes podem experimentar os jogos sem criar conta.
- Senhas e credenciais nunca devem ser armazenadas em texto puro.
- Alterações no banco devem ser feitas por migrações revisadas.
- Só devem ser utilizados recursos gráficos originais ou devidamente licenciados.
