# Deploy

O Autobots roda em três plataformas, cada uma com um papel:

```mermaid
flowchart LR
    GH["GitHub<br/>tirolasca/Autobots5"] -- "workflow Deploy" --> R
    GH -- "workflow Deploy" --> V
    U([Usuário]) --> V["<b>Vercel</b><br/>Frontend estático<br/>raiz: frontend/"]
    V -- "VITE_API_URL" --> R["<b>Render</b><br/>API Spring Boot (Docker)<br/>raiz: backend/"]
    R -- "DATABASE_URL" --> N[("<b>Neon</b><br/>PostgreSQL 19")]
```

**Ordem recomendada:** Neon (banco) → Render (API) → Vercel (front) → voltar ao Render para liberar a origem do front no CORS → configurar o GitHub Actions.

## Estado verificado

Conferido pelos painéis e APIs das plataformas, somente leitura: Render, Vercel, Neon e GitHub Actions em 08/12/2026.

| Camada | Plataforma | Situação |
|---|---|---|
| Banco | Neon | Projeto `Autobots` (id `patient-dawn-35900519`, AWS us-west-2, PostgreSQL 19.0, branch `production`), renomeado por você depois da migração; o projeto antigo (PostgreSQL 18) foi removido. Flyway aplicou a V1 (27 tabelas). **Neon Auth (Better Auth) ligado** na branch, mas a API não o usa (veja abaixo) |
| API | Render | Serviço `autobots-api` (web service Docker, plano free, Oregon, branch `main`). Deploy automático com `autoDeployTrigger: checksPass`. Último deploy `live`, do commit `c13094c` (PR #17), conectado ao banco novo. Variáveis esperadas presentes (só os nomes foram lidos) |
| Front | Vercel | Projeto `frontend` (Vite, Node 26.x) no time `tirolascas-projects`, domínios `autobotsbr.vercel.app` e `frontend-tirolascas-projects.vercel.app`. Deploys pela **integração com o GitHub**; os 3 últimos de produção (inclusive o do commit `c13094c`) estão `READY`. **Integração Neon instalada** (veja abaixo) |

Endereço da API: `https://autobots-api-ro4c.onrender.com`

Endereço do front: `https://autobotsbr.vercel.app`. Essa URL não foi aberta nesta verificação, então não foi possível confirmar se ela exige login: o projeto tem **Vercel Authentication** ligada para deploys que não usam domínio personalizado, o que pode proteger `*.vercel.app` com tela de login da Vercel.

### O que está fora de sintonia

1. **Login do administrador inicial.** O admin foi criado na subida de 08/12 às 10:43 com a senha de `BOOTSTRAP_ADMIN_PASSWORD` daquele momento. Essas variáveis só valem com o banco **sem nenhum usuário**; trocar a variável no Render depois **não altera a senha já gravada**. Quem tentou entrar com a senha nova recebeu `401` (5 tentativas em 08/12, e `ultimo_acesso` continua nulo). Veja o passo a passo em [Solução de problemas](#solução-de-problemas).
2. **Integração Neon na Vercel injetou `DATABASE_URL` no projeto do front.** O front é uma SPA estática e não conecta ao banco; a Vercel marcou as variáveis de produção com o aviso `readable-secret`. Remova `DATABASE_URL` e `DATABASE_URL_UNPOOLED` do projeto `frontend` (Settings → Environment Variables) ou limite a integração a projetos que realmente usem o banco.
3. **Neon Auth está ligado com cadastro aberto** (`allow_sign_up: true`, Google compartilhado e plugin de organizações). Hoje ninguém o usa, então qualquer pessoa que descobrir a URL pode criar contas nele (sem acesso à API). Desligue o cadastro ou o serviço enquanto não houver integração; veja [AUTENTICACAO.md](AUTENTICACAO.md#neon-auth-better-auth).
4. **Dois caminhos de deploy.** O `deploy.yml` ficou **só manual** (antes falhava a cada push por falta do secret `RENDER_DEPLOY_HOOK_URL`), porque o Render e a Vercel já publicam sozinhos.

> [!NOTE]
> A saúde da API (`/actuator/health`) não foi consultada diretamente nesta verificação: o ambiente não tinha permissão para chamar o endereço. Use o [checklist de verificação](#verificação-pós-deploy) abaixo para confirmar.

---

## 1. Banco no Neon

1. No console do Neon, crie um projeto na região mais próxima da API (aqui, AWS us-west-2, perto do Oregon do Render).
2. No painel do projeto, abra **Connect** e copie o host, o banco (`neondb`) e o papel (`neondb_owner`).
3. Monte a URL JDBC. O driver não aceita `usuario:senha@` embutidos, então use três variáveis:

   | Variável | Valor |
   |---|---|
   | `DATABASE_URL` | `jdbc:postgresql://<host-do-neon>:5432/neondb?sslmode=require` |
   | `DB_USERNAME` | `neondb_owner` |
   | `DB_PASSWORD` | senha do papel |

4. Não crie tabelas à mão: o Flyway cria o schema na primeira subida da API.

Detalhes de migrações, tabelas e limites estão em [BANCO-DE-DADOS.md](BANCO-DE-DADOS.md).

## 2. API no Render

O `render.yaml` na raiz descreve o serviço (blueprint): Docker, contexto `./backend`, plano `free`, health check em `/actuator/health` e deploy automático com `autoDeployTrigger: checksPass` (commit `c610a13`): o Render publica sozinho a cada push na `main`, depois que os checks do GitHub ficam verdes. O campo `autoDeploy` está obsoleto; os valores aceitos são `commit`, `checksPass` e `off`. Como o `deploy.yml` também aciona o Render por *deploy hook*, o mesmo commit tem dois gatilhos de deploy; é redundante, mas inofensivo. Com o CI quebrado (item 1 acima), o `checksPass` considera só o CodeQL.

1. No Render, **New → Blueprint** e escolha o repositório `tirolasca/Autobots5`.
2. Preencha no painel as variáveis marcadas como `sync: false` (valores secretos ou do ambiente):

   | Variável | Valor |
   |---|---|
   | `DB_PASSWORD` | senha do papel no Neon |
   | `CORS_ALLOWED_ORIGINS` | URL do front na Vercel, **sem barra final** (ex.: `https://meu-app.vercel.app`) |
   | `BOOTSTRAP_ADMIN_USER` | nome do primeiro administrador |
   | `BOOTSTRAP_ADMIN_PASSWORD` | senha com **12 caracteres ou mais** |

   `JWT_SECRET` o Render gera sozinho (`generateValue: true`).
3. Aguarde o build. Quando o deploy ficar `live`, abra `https://<seu-servico>.onrender.com/actuator/health`: deve responder `{"status":"UP"}`.
4. Faça o primeiro login com o administrador inicial, troque a senha e **remova** `BOOTSTRAP_ADMIN_USER` e `BOOTSTRAP_ADMIN_PASSWORD` do painel.
5. Para o deploy automatizado pelo GitHub Actions, copie a URL em **Settings → Deploy Hook** e guarde como secret `RENDER_DEPLOY_HOOK_URL` (seção 4).

> [!NOTE]
> Serviços gratuitos hibernam quando ficam sem tráfego, e a primeira requisição depois disso é lenta. Confira a política atual no site do Render antes de contar com um comportamento específico. Para uso real, escolha um plano pago.

## 3. Frontend na Vercel

O `frontend/vercel.json` já traz a configuração: framework Vite, `npm run build`, saída em `dist`, reescrita de todas as rotas para `index.html` (a SPA cuida das rotas), cache imutável para `/assets/` e cabeçalhos de segurança (CSP, HSTS, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`).

1. Na Vercel, **Add New → Project** e importe `tirolasca/Autobots5`.
2. Defina **Root Directory = `frontend`**.
3. Em **Environment Variables**, adicione:

   | Variável | Valor |
   |---|---|
   | `VITE_API_URL` | `https://autobots-api-ro4c.onrender.com` (URL pública da API, sem barra final) |

   `VITE_API_URL` é lida **na hora do build**: alterou o valor, faça um novo deploy.
4. Faça o deploy e anote a URL de produção.
5. **Volte ao Render** e coloque essa URL (exatamente, com `https://` e sem barra final) em `CORS_ALLOWED_ORIGINS`. Sem isso o navegador bloqueia as chamadas à API. A variável só tem efeito depois de reiniciar o serviço.
6. Registre a URL final na tabela "Em produção" do [README](../README.md).

A CSP do front permite `connect-src 'self' https:`, então a chamada à API em outro domínio HTTPS funciona sem ajuste. Se quiser restringir, troque `https:` pelo domínio da API em `frontend/vercel.json` e em `frontend/docker/nginx.conf`.

## 4. GitHub Actions

| Workflow | Quando roda | O que faz |
|---|---|---|
| `ci.yml` | push na `main` e toda PR | Backend (testes com Postgres real e Flyway), frontend (audit, lint, tipos, testes, build, E2E) e build das duas imagens Docker |
| `codeql.yml` | push e PR na `main`, e toda segunda-feira | Análise estática de Java, TypeScript e dos workflows |
| `deploy.yml` | **só manualmente** (*Run workflow*) | Dispara o Render, espera `/actuator/health` ficar `UP` (até 10 min) e então publica o front na Vercel. Não roda mais a cada push: o Render e a Vercel já publicam sozinhos |

O `deploy.yml` usa o ambiente `production` do GitHub. Configure nele uma **aprovação obrigatória** se quiser um portão manual antes de publicar.

| Onde | Nome | Para quê |
|---|---|---|
| Secret | `RENDER_DEPLOY_HOOK_URL` | URL do Deploy Hook do serviço no Render |
| Secret | `VERCEL_TOKEN` | Token de acesso da Vercel |
| Secret | `VERCEL_ORG_ID` | Id do time ou conta na Vercel |
| Secret | `VERCEL_PROJECT_ID` | Id do projeto na Vercel |
| Variable | `API_HEALTH_URL` | `https://autobots-api-ro4c.onrender.com/actuator/health` |
| Secret (opcional) | `NVD_API_KEY` | Evita limite de requisições na auditoria OWASP do backend |

`VERCEL_ORG_ID` e `VERCEL_PROJECT_ID` aparecem no arquivo `.vercel/project.json` depois de `npx vercel link` dentro de `frontend/`.

> [!NOTE]
> O Render publica após os checks (`autoDeployTrigger: checksPass`) e a Vercel publica pela integração Git a cada push na `main`, sem esperar o CI. O `deploy.yml` manual só é necessário se você quiser um portão próprio; nesse caso desligue o deploy automático da Vercel em **Settings → Git** para não publicar duas vezes.

Não foi possível confirmar se esses secrets e variáveis já existem no repositório.

## 5. Docker local

```bash
cp .env.example .env     # preencha JWT_SECRET e DB_PASSWORD
docker compose up --build
```

Front em `http://localhost:8081`, API em `http://localhost:8080`, PostgreSQL só na rede interna do compose. O front fala com a API pelo prefixo `/api`, encaminhado pelo nginx, então não há CORS.

Se o volume de dados foi criado com uma versão anterior do PostgreSQL, recrie-o com `docker compose down -v` (apaga os dados locais).

---

## Variáveis de ambiente

### API (Render ou Docker)

| Variável | Obrigatória | Padrão | Descrição |
|---|---|---|---|
| `SPRING_PROFILES_ACTIVE` | sim (prod) | `prod` na imagem Docker | Perfil ativo |
| `JWT_SECRET` | sim | nenhum | Segredo do JWT, mínimo de 32 caracteres |
| `JWT_EXPIRATION` | não | `3600000` | Validade do token, em ms |
| `DATABASE_URL` | sim\* | nenhum | URL JDBC do PostgreSQL |
| `DB_HOST` / `DB_PORT` / `DB_NAME` | sim\* | `localhost` / `5432` / `autobots` | Alternativa a `DATABASE_URL` |
| `DB_USERNAME` / `DB_PASSWORD` | sim | nenhum | Credenciais do banco |
| `CORS_ALLOWED_ORIGINS` | sim | vazio | Origens do front, separadas por vírgula, sem barra final |
| `BOOTSTRAP_ADMIN_USER` / `BOOTSTRAP_ADMIN_PASSWORD` | só na 1ª vez | vazio | Cria o primeiro administrador (senha com 12+ caracteres) |
| `APP_DEMO_DATA_ENABLED` | não | `false` | `true` cria dados demonstrativos em banco vazio |
| `APP_TIMEZONE` | não | `America/Sao_Paulo` | Fuso dos relatórios por período |
| `DB_POOL_SIZE` | não | `5` | Tamanho do pool de conexões |
| `MANAGEMENT_ENDPOINTS_INCLUDE` | não | `health,info` | Endpoints do Actuator expostos |
| `PORT` | não | `8080` | Porta HTTP (o Render injeta) |

\* informe `DATABASE_URL` **ou** o trio `DB_HOST`/`DB_PORT`/`DB_NAME`.

### Frontend

| Variável | Onde | Descrição |
|---|---|---|
| `VITE_API_URL` | Vercel (build) | URL pública da API |
| `API_URL` | imagem Docker (execução) | Reescreve `config.js` ao iniciar o container, sem rebuild; no compose vale `/api` |
| `DEV_API_TARGET` | desenvolvimento | Destino do proxy `/api` do Vite (padrão `http://localhost:8080`) |

A URL da API é resolvida nesta ordem: `config.js` (execução) → `VITE_API_URL` (build) → `/api` (desenvolvimento).

---

## Verificação pós-deploy

```bash
API=https://autobots-api-ro4c.onrender.com

# 1. a API está de pé (UP também depende de o banco responder)
curl -s "$API/actuator/health"                     # {"status":"UP"}

# 2. login do administrador inicial
curl -s -X POST "$API/login" -H 'Content-Type: application/json' \
  -d '{"nomeUsuario":"SEU_ADMIN","senha":"SUA_SENHA"}'

# 3. CORS: o preflight do front deve devolver a origem liberada
curl -s -i -X OPTIONS "$API/login" \
  -H 'Origin: https://SEU-FRONT.vercel.app' \
  -H 'Access-Control-Request-Method: POST' | grep -i access-control-allow-origin
```

No front: abra a URL da Vercel, faça login e confira o indicador de status da API no cabeçalho.

## Solução de problemas

| Sintoma | Causa provável | O que fazer |
|---|---|---|
| Navegador mostra erro de CORS | `CORS_ALLOWED_ORIGINS` diferente da origem real | Copie a origem exata (`https://...`, sem barra final), salve e reinicie o serviço |
| Front chama `/api` ou `localhost` em produção | `VITE_API_URL` ausente no build | Defina na Vercel e faça novo deploy |
| Primeira chamada demora ou dá timeout | Serviço gratuito hibernado | Repita depois de alguns segundos; considere um plano pago |
| Deploy da API falha ao iniciar com erro do Flyway | Migração editada depois de aplicada, ou divergência entre entidade e schema | Reverta a edição e crie uma migração nova; veja [BANCO-DE-DADOS.md](BANCO-DE-DADOS.md) |
| API não sobe: `jwt.secret` curto | `JWT_SECRET` com menos de 32 caracteres | Gere outro com `openssl rand -base64 48` |
| `401` em todas as rotas | Token expirado, ou `JWT_SECRET` mudou (tokens antigos deixam de valer) | Faça login de novo |
| Login impossível, banco vazio | `BOOTSTRAP_ADMIN_*` não definidas | Defina as duas variáveis (senha com 12+ caracteres) e reinicie |
| `401` no login do admin, mas a senha do Render está certa | O admin já existia: `BOOTSTRAP_ADMIN_PASSWORD` só vale com o banco sem usuários | Entre com a senha com que o admin foi criado e troque-a pela API (`PUT` na credencial); ou, se não houver dados, apague o usuário e a credencial no Neon e reinicie o serviço para recriá-lo com a senha atual |
| `429` no login | 5 falhas do mesmo usuário (ou 30 do IP) em 15 min | Aguarde o `Retry-After`; reiniciar o serviço zera o contador |
| Conexão recusada ou encerrada no Neon | Credenciais erradas ou `sslmode` ausente | Confirme `DATABASE_URL` com `sslmode=require` e a senha do papel |

Logs: no painel do Render (**Logs**), em JSON no formato ECS, com o `requestId` de cada requisição. Para voltar a uma versão anterior, use **Rollback** na lista de deploys do Render ou da Vercel.

## Pontos de atenção

- **CORS do front.** Não foi possível ler o valor de `CORS_ALLOWED_ORIGINS` no Render (só os nomes das variáveis são visíveis). Confirme que ele contém `https://autobotsbr.vercel.app`, sem barra final; se o front usar outro domínio, inclua-o também.
- **`render.yaml` com dados do ambiente.** O blueprint traz fixos o host do Neon e o nome do papel (`DATABASE_URL`, `DB_USERNAME`). Não são segredos, mas amarram o blueprint a este banco. Para reaproveitá-lo em outro ambiente, troque-os por `sync: false`.
- **Projeto Neon antigo.** O `Autobots` (PostgreSQL 18, quase vazio) foi mantido por segurança após a migração para o 19. Depois de alguns dias sem problemas, apague-o no painel do Neon.
- **Limite de tentativas em `/login`** é por instância e em memória. Veja [AUTENTICACAO.md](AUTENTICACAO.md#limite-de-tentativas-de-login).
- **Plano gratuito não é para produção real:** hibernação, limites de conexões e de recursos. Revise antes de colocar usuários de verdade.
