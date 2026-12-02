# Deploy

> **Nada foi publicado.** Tudo abaixo está preparado, mas exige suas contas e credenciais. O backend ainda não foi compilado fora do CI: o primeiro push deve passar pelo workflow **CI** antes de qualquer deploy.

## 0. Plataformas (recomendação)
- **Frontend: Vercel** (SPA estática, CDN, rewrites em `frontend/vercel.json`).
- **Backend: Render** (Docker, health check, deploy hook). Alternativa: Fly.io/Railway.
- **Banco: Render PostgreSQL ou Neon.** Limites e preços dos planos gratuitos mudam com frequência e **não foram reverificados nesta sessão**: confira antes de decidir. Ponto conhecido a checar: o Postgres gratuito do Render expira; Neon mantém plano gratuito com suspensão por inatividade. Para uso real, use plano pago.
- O web service gratuito do Render hiberna por inatividade (primeira requisição lenta; o API Explorer e o status da API avisam).

## 1. Banco
Render: o `render.yaml` cria `autobots-db` e injeta `DB_*`. Neon: crie o projeto e informe `DATABASE_URL` no formato `jdbc:postgresql://HOST/DB?sslmode=require` com `DB_USERNAME`/`DB_PASSWORD`. O Flyway cria o schema no primeiro start; `ddl-auto=validate`; `flyway.clean-disabled=true`.

## 2. Backend no Render
1. Render > New > Blueprint > repositório `tirolasca/Autobots5` (usa `render.yaml`).
2. Preencha no painel: `CORS_ALLOWED_ORIGINS` (URL da Vercel, sem barra final), `BOOTSTRAP_ADMIN_USER`, `BOOTSTRAP_ADMIN_PASSWORD` (>= 12 caracteres). `JWT_SECRET` é gerado pelo Render.
3. Settings > Deploy Hook: copie a URL -> secret `RENDER_DEPLOY_HOOK_URL` no GitHub.
4. Confirme `https://SEU-APP.onrender.com/actuator/health` = `{"status":"UP"}`.

## 3. Frontend na Vercel
1. Import project > raiz `frontend`. Variável `VITE_API_URL=https://SEU-APP.onrender.com`.
2. Para deploy pelo GitHub Actions: secrets `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`; desative o auto-deploy da Vercel se quiser só o fluxo gated.
3. Atualize `CORS_ALLOWED_ORIGINS` no Render com a URL final.

## 4. GitHub Actions
- `ci.yml`: backend (Postgres real + Flyway/validate), frontend (audit, lint, tipos, unit, build, E2E com API simulada), Docker build.
- `deploy.yml`: só roda após CI verde em `main` (ou manual), ambiente `production` (configure aprovação obrigatória), dispara o Render, espera `/actuator/health` e então publica na Vercel. Variável de repositório: `API_HEALTH_URL`.
- Secrets: `RENDER_DEPLOY_HOOK_URL`, `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`; opcional `NVD_API_KEY`.

## 5. Docker local
`cp .env.example .env` (preencha `JWT_SECRET`, `DB_PASSWORD`) e `docker compose up --build`: front em `http://localhost:8081`, API em `:8080`.

## Variáveis de ambiente
| Variável | Onde | Obrigatória | Descrição |
|---|---|---|---|
| `JWT_SECRET` | backend | sim (prod) | >= 32 caracteres; `openssl rand -base64 48` |
| `JWT_EXPIRATION` | backend | não | ms (padrão 3600000) |
| `DATABASE_URL` ou `DB_HOST/DB_PORT/DB_NAME` | backend | sim | conexão Postgres |
| `DB_USERNAME`, `DB_PASSWORD` | backend | sim | credenciais |
| `CORS_ALLOWED_ORIGINS` | backend | sim | origens do front, separadas por vírgula |
| `BOOTSTRAP_ADMIN_USER/PASSWORD` | backend | 1ª vez | cria o 1º administrador |
| `PORT`, `DB_POOL_SIZE`, `APP_TIMEZONE`, `MANAGEMENT_ENDPOINTS_INCLUDE` | backend | não | ajustes |
| `VITE_API_URL` | front (build) | sim na Vercel | URL pública da API |
| `API_URL` | front (Docker, runtime) | não | reescreve `config.js` sem rebuild |
