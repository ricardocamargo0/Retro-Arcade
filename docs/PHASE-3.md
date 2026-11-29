# Fase 3 — Contas, persistência e recordes

## Implementado no código

- Cadastro com nome público, e-mail normalizado e senha (mínimo de 10 caracteres).
- Hash de senha com bcrypt (12 rounds); senha nunca é retornada pela API.
- Login/logout e consulta da sessão atual.
- Sessão JWT em cookie HttpOnly, SameSite Lax em desenvolvimento e SameSite None + Secure em produção.
- Proteção de tentativas de login/cadastro com rate limit e validação de payloads com Zod.
- Restrição de origem para requisições de navegador e CORS com credenciais.
- Endpoints de recordes pessoais e ranking público para Snake.
- Persistência de melhor pontuação por usuário/jogo; catálogo de jogos semeado por upsert quando o banco conecta.
- Modal de conta no frontend, sessão restaurada ao abrir o site e ranking do Snake no dashboard.
- Recorde local do Snake continua disponível para visitantes; para enviar ao ranking global é necessário entrar na conta.
- Prisma Client e migration inicial PostgreSQL.

## Endpoints

- POST /api/auth/register
- POST /api/auth/login
- POST /api/auth/logout
- GET /api/auth/me
- POST /api/scores (autenticado; body: { game: "snake", value: number })
- GET /api/scores/me (autenticado)
- GET /api/leaderboards/:game (público)
- GET /api/health

## Configuração necessária

1. Copie .env.example para .env na raiz.
2. Preencha DATABASE_URL com a URL PostgreSQL do banco que será usado.
3. Gere um segredo aleatório exclusivo para JWT_SECRET, com pelo menos 32 caracteres. Não reutilize o valor de exemplo nem o envie pelo chat.
4. Para desenvolvimento local, mantenha CLIENT_ORIGIN=http://localhost:5174 e VITE_API_URL vazio (o Vite encaminha /api para localhost:4000).
5. Execute npm run db:generate e npm run db:migrate somente em um banco novo/vazio. A migration inicial ainda não foi aplicada. Se o banco já tiver tabelas ou dados, pare e faça a inspeção/baseline antes de migrar; não aplique esta migration inicial às cegas.
6. Inicie com npm run dev.

Para produção, configure DATABASE_URL e JWT_SECRET nas variáveis secretas do serviço da API; CLIENT_ORIGIN deve conter a origem exata do frontend. Configure VITE_API_URL com a URL pública da API e gere novamente o frontend. Cookies cross-site em produção usam SameSite=None; Secure e exigem HTTPS.

## Segurança e limites conhecidos

- Senhas são armazenadas somente como hash bcrypt.
- O token de sessão fica em cookie HttpOnly, não em localStorage.
- A API valida a origem e limita tentativas de autenticação.
- Pontuações enviadas por jogos executados no cliente ainda são valores reportados pelo navegador e podem ser adulteradas. O ranking deve ser tratado como recreativo até a validação autoritativa de partidas na Fase 4.
- Não existe recuperação de senha ou verificação de e-mail nesta etapa.
- A etapa foi posteriormente configurada e validada em produção: API no Render conectada ao Neon PostgreSQL, health retornando `database: connected`, cadastro/login/logout funcionando e pontuações persistindo após nova sessão.
- O `.env` local não contém credenciais do banco de produção; a execução local da API pode iniciar sem persistência (`DATABASE_URL` ausente), sem afetar o banco hospedado.
- A Fase 3 está concluída. A validação autoritativa das partidas multiplayer permanece na Fase 4.
