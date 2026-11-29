# Retro Arcade

Plataforma web de jogos retrô com foco em experiência responsiva, partidas solo e multiplayer em tempo real.

## Stack planejada

- Frontend: React, TypeScript e Vite.
- Jogos 2D: Phaser 3 (entra na fase de implementação dos jogos).
- Estilo: Tailwind CSS e CSS customizado (entra na fase visual).
- Backend: Node.js, Express e Socket.IO.
- Dados: PostgreSQL e Prisma ORM (schema inicial em `prisma/schema.prisma`; ferramentas entram na fase de persistência).
- Validação compartilhada: Zod (entra junto da API e dos eventos).
- Monorepo: npm workspaces.

## Requisitos

- Node.js 22 ou superior.
- npm 10 ou superior.

## Instalação

```bash
npm install
```

Copie `.env.example` para `.env` e preencha as variáveis quando o backend/banco forem utilizados.

## Desenvolvimento

```bash
npm run dev
```

Frontend: http://localhost:5174  
API: http://localhost:4000/api/health

## Comandos úteis

- `npm run build` — compila os workspaces.
- `npm run typecheck` — verifica os tipos TypeScript.
- `npm run lint` — verifica formatação com Prettier.
- `npm run format` — aplica formatação.

## Princípios

- O servidor é a autoridade para estado, entradas e resultados de partidas multiplayer.
- Visitantes podem jogar sem conta; contas persistem perfil e progresso.
- Salas públicas e privadas compartilham o mesmo protocolo de partida.
- Jogos são módulos independentes registrados no catálogo compartilhado.
- Somente assets originais ou devidamente licenciados serão utilizados.

## Estado atual

Fase 0: estrutura inicial, contratos compartilhados, API de saúde e documentação técnica. Dependências pesadas de jogos, banco e identidade visual serão introduzidas incrementalmente nas fases correspondentes.
