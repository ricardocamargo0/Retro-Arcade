# Caderno de estudos — Retro Arcade

Este documento registra o projeto como um estudante explicaria suas próprias anotações. A ideia é entender não apenas **o que existe**, mas também **por que foi separado dessa maneira** e como uma parte conversa com a outra.

## 1. Objetivo do projeto

A proposta foi construir uma plataforma de jogos retrô que funcione no navegador. Em vez de fazer um único jogo isolado, organizei a aplicação para reunir vários jogos em um catálogo e oferecer recursos comuns de uma plataforma: contas, perfis, pontuação, ranking, amizades e partidas online.

Isso trouxe um aprendizado importante: uma aplicação cresce melhor quando a interface, as regras compartilhadas, a API e o banco de dados têm responsabilidades bem definidas.

## 2. Como o repositório foi organizado

O projeto utiliza um **monorepo com npm workspaces**. Isso significa que frontend, backend e pacotes compartilhados ficam no mesmo repositório, mas cada parte possui seu próprio `package.json`.

- `apps/web`: tudo que o jogador vê e utiliza no navegador.
- `apps/server`: recebe requisições, valida dados, autentica usuários e coordena salas.
- `packages/shared`: declara tipos e informações que precisam ser iguais no frontend e no backend.
- `packages/game-engine`: reúne contratos e pequenas funções úteis para a lógica dos jogos.
- `prisma`: descreve as tabelas e guarda o histórico de migrações.
- `docs`: registra arquitetura, etapas e decisões do desenvolvimento.

A vantagem é evitar que cada aplicação crie sua própria versão de um mesmo tipo ou regra.

## 3. Caminho de inicialização

1. O navegador carrega `apps/web/src/main.tsx`.
2. O React monta o componente principal `App`.
3. `App.tsx` consulta a API para descobrir a sessão atual e carregar rankings.
4. O catálogo é montado a partir de `GAME_CATALOG`, que vem do pacote compartilhado.
5. Quando o jogador escolhe um jogo, a aplicação renderiza o componente daquele jogo.
6. Quando precisa de dados persistentes, o frontend chama a API por meio de `lib/api.ts`.

No servidor, `apps/server/src/index.ts` configura Express, Socket.IO, middlewares e rotas. O Prisma é usado pelos módulos que precisam consultar ou gravar informações no PostgreSQL.

## 4. Frontend: como a interface foi construída

### React e componentes

Cada tela ou recurso visual é representado por componentes. Por exemplo:

- `AuthPanel.tsx`: formulário de entrada, cadastro e saída da conta.
- `ProfilePage.tsx`: perfil do usuário autenticado.
- `PublicProfilePage.tsx`: perfil que pode ser consultado por outras pessoas.
- `FriendsPage.tsx`: busca e gerenciamento de amizades.
- `RoomLobby.tsx`: salas multiplayer e fluxo de conexão.

O componente principal controla a navegação e decide qual tela ou jogo deve aparecer. Os componentes menores cuidam de uma tarefa mais específica.

### Estado com React

O projeto utiliza hooks como `useState`, `useEffect` e `useMemo`.

- `useState` guarda valores que mudam durante o uso, como usuário atual, jogo selecionado e pontuação.
- `useEffect` executa tarefas relacionadas ao ciclo de vida, como buscar dados e registrar eventos de teclado.
- `useMemo` evita recalcular valores derivados sem necessidade.

Uma regra prática: efeitos que registram eventos, timers ou animações precisam ter limpeza no retorno do efeito. Assim evitamos listeners duplicados e processos rodando depois que o componente sai da tela.

### Jogos e Canvas

Os jogos estão em `apps/web/src/games`. Vários utilizam o elemento HTML Canvas para desenhar a arena, os personagens, a bola, os blocos e outros elementos.

O ciclo típico de um jogo é:

1. Criar o estado inicial.
2. Ler teclado ou controles de toque.
3. Atualizar posições e regras em intervalos regulares.
4. Detectar colisões e condições de vitória.
5. Desenhar o estado atualizado no Canvas.
6. Pausar, finalizar e limpar timers/animações quando necessário.

O estado da partida fica separado do desenho sempre que possível. O Canvas apresenta o estado; as regras determinam como ele muda.

### Controles reutilizáveis

`GameTouchControls.tsx` contém controles direcionais e horizontais reutilizáveis. Assim, diferentes jogos podem oferecer uma experiência móvel consistente sem reimplementar os mesmos botões.

## 5. Pacotes compartilhados

### `packages/shared`

Esse pacote contém contratos usados em mais de uma aplicação, como:

- definição de um jogo;
- modos solo e multiplayer;
- resumo de uma sala;
- entrada de jogador;
- catálogo de jogos;
- regras de progresso e conquistas do perfil.

Se frontend e backend precisam concordar sobre o formato de um dado, esse formato deve ser definido aqui sempre que fizer sentido.

### `packages/game-engine`

Esse pacote define contratos genéricos para o ciclo de vida de um jogo, além de tipos de coordenadas, direções e funções de grade. Ele funciona como uma base para manter comportamentos comuns consistentes.

## 6. Backend: API e responsabilidades

A API está em `apps/server/src`.

- `index.ts`: inicializa o servidor HTTP e Socket.IO, configura middlewares e conecta os eventos.
- `routes/`: agrupa endpoints por assunto (autenticação, pontuação, amizades e partidas).
- `middleware/`: executa verificações antes de permitir o acesso a determinadas rotas.
- `lib/session.ts`: cria e valida tokens de sessão.
- `lib/prisma.ts`: centraliza a conexão com o banco.
- `multiplayer/room-manager.ts`: controla criação, entrada, saída, listagem e expiração de salas.

A separação por rotas evita concentrar toda a regra de negócio em um único arquivo. O arquivo principal conecta as peças; os módulos especializados executam tarefas específicas.

## 7. Autenticação e segurança

O cadastro recebe os dados do usuário, valida o formato e utiliza bcrypt para gerar um hash da senha. O sistema não deve salvar a senha original.

Após autenticar, o servidor cria um token de sessão e o envia em um cookie HttpOnly. Esse tipo de cookie não fica disponível diretamente para leitura pelo JavaScript da página, reduzindo a exposição do token.

O projeto também separa tokens destinados à sessão HTTP dos tokens temporários usados na autenticação do Socket.IO. A separação de finalidade evita que um token emitido para uma conexão seja aceito como credencial de outro contexto.

Outras proteções incluem:

- validação de entrada com Zod;
- CORS com origens permitidas;
- Helmet para cabeçalhos HTTP;
- limitação de tentativas em endpoints sensíveis;
- middleware para exigir autenticação ou disponibilidade do banco.

Essas medidas ajudam, mas não substituem revisão de segurança e testes específicos.

## 8. Banco de dados e Prisma

O arquivo `prisma/schema.prisma` descreve os modelos. Entre os principais:

- `User`: conta e dados básicos do jogador;
- `Game`: jogos registrados no sistema;
- `Score`: pontuações;
- `Match`: partida concluída ou em andamento;
- `MatchPlayer`: participantes e resultados;
- `Friendship`: relacionamento e estado do pedido de amizade.

O Prisma transforma esse modelo em um cliente TypeScript que facilita consultar e alterar os dados.

As pastas em `prisma/migrations` registram mudanças no formato do banco. Uma migração é uma alteração estrutural versionada. Não se deve aplicar uma migração em produção sem revisar seu conteúdo, o ambiente e obter autorização.

## 9. Multiplayer: salas e conexão P2P

O multiplayer possui duas responsabilidades diferentes:

**Socket.IO**

- autentica a conexão;
- lista e cria salas;
- permite entrar ou sair;
- encaminha convites e sinais necessários para iniciar o WebRTC;
- informa mudanças de estado da sala.

**WebRTC DataChannels**

- transportam mensagens diretamente entre os navegadores;
- evitam que cada atualização do jogo precise passar pela API;
- usam um canal de jogo para mensagens frequentes e outro canal confiável para eventos importantes.

No fluxo atual do Pong, o criador da sala é o host da simulação. O outro jogador envia seus comandos ao host, que atualiza a partida e distribui os estados. Os dois participantes enviam o resultado final; o backend compara os relatórios antes de salvar.

STUN é usado para ajudar a estabelecer a conexão. Em algumas redes, STUN não é suficiente e será necessário configurar TURN. Como as salas ficam em memória, a API multiplayer ainda depende de uma única instância.

## 10. Como testar e validar mudanças

Antes de considerar uma alteração pronta, execute na raiz:

```bash
npm run typecheck
npm test
npm run lint
npm run build
npm run format:check
```

Nem todos os fluxos podem ser comprovados por testes automatizados. Multiplayer real precisa ser testado em dois navegadores/dispositivos e, idealmente, em redes diferentes.

Durante o desenvolvimento, confira também:

- console do navegador;
- logs da API;
- resposta dos endpoints;
- comportamento em tela pequena;
- navegação por teclado;
- limpeza de timers e listeners;
- cenários de desconexão.

## 11. Como adicionar um novo jogo

1. Crie um componente em `apps/web/src/games`.
2. Defina o estado inicial, regras, controles e renderização.
3. Implemente pausa, fim de partida e limpeza de recursos.
4. Registre o jogo em `GAME_CATALOG` no pacote compartilhado.
5. Adicione o tipo/identificador do jogo e conecte o componente no seletor de jogos de `App.tsx`.
6. Atualize os testes e a documentação.
7. Rode typecheck, testes e build.

Se o jogo for multiplayer, não basta adicionar a opção no catálogo: também será necessário definir o protocolo de mensagens, o ciclo da sala, a validação do resultado e a estratégia de autoridade da partida.

## 12. Limitações e próximos aprendizados

- O host P2P ainda pode manipular a própria simulação.
- Sem TURN, algumas redes não conseguem conectar diretamente.
- Salas em memória não são compartilhadas entre múltiplas instâncias da API.
- O suporte online de cada jogo precisa ser validado individualmente.
- Acessibilidade, testes de carga e revisão de segurança devem continuar evoluindo.

## 13. O que aprendi com a estrutura

O principal aprendizado foi dividir o problema em camadas. A interface não precisa conhecer detalhes do banco; o banco não deve decidir como um botão aparece; e os jogos não devem depender da implementação interna de outros jogos.

Quando cada pasta tem uma responsabilidade clara, fica mais fácil encontrar erros, testar uma parte isoladamente e adicionar funcionalidades sem precisar reescrever o projeto inteiro.
