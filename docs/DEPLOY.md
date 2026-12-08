# Deploy

O Autobots roda em três plataformas, cada uma com um papel:

```mermaid
flowchart LR
    GH["GitHub<br/>tirolasca/Autobots5"] -- "workflow Deploy" --> R
    GH -- "workflow Deploy" --> V
    U([Usuário]) --> V["<b>Vercel</b><br/>Frontend estático<br/>raiz: frontend/"]
    V -- "VITE_API_URL" --> R["<b>Render</b><br/>API Spring Boot (Docker)<br/>raiz: backend/"]
    R -- "DATABASE_URL" --> N[("<b>Neon</b><br/>PostgreSQL 18")]
```

**Ordem recomendada:** Neon (banco) → Render (API) → Vercel (front) → voltar ao Render para liberar a origem do front no CORS → configurar o GitHub Actions.

## Estado verificado

Conferido pelos painéis e APIs das plataformas, somente leitura: Render, Vercel e GitHub Actions em 08/12/2026; Neon em 07/12/2026.

| Camada | Plataforma | Situação |
|---|---|---|
| Banco | Neon | Projeto `Autobots` (AWS us-west-2, PostgreSQL 18, branch `production`). Flyway aplicou a V1 com sucesso; 26 tabelas de domínio presentes |
| API | Render | Serviço `autobots-api` (web service Docker, plano free, Oregon, branch `main`). Deploy automático **ligado** com `autoDeployTrigger: checksPass`. Último deploy `live`, do commit `2952299` (o mais recente da `main`, 08/12/2026), que já inclui o PR #13. As variáveis de ambiente esperadas foram conferidas em 07/12 (só os nomes, nunca os valores) |
| Front | Vercel | Projeto `frontend` (Vite, Node 26.x) no time `tirolascas-projects`, com os domínios `autobotsbr.vercel.app` e `frontend-tirolascas-projects.vercel.app`. Os deploys acontecem pela **integração com o GitHub**. Os 6 deploys mais recentes terminaram `READY`; o último de produção é do commit `2952299`. Os `ERESOLVE` de 07/12 foram resolvidos pelo PR #9 |

Endereço da API: `https://autobots-api-ro4c.onrender.com`

Endereço do front: `https://autobotsbr.vercel.app`. Essa URL não foi aberta nesta verificação, então não foi possível confirmar se ela exige login: o projeto tem **Vercel Authentication** ligada para deploys que não usam domínio personalizado, o que pode proteger `*.vercel.app` com tela de login da Vercel.

### O que está fora de sintonia

1. **O CI não roda.** O `ci.yml` tem `group: ci-${{ github.ref }}` sem aspas dentro de um mapa de fluxo, que é YAML inválido. Todas as 6 execuções verificadas na `main` (de `c610a13` a `2952299`) terminam em `failure` com **0 jobs**: backend, frontend e docker nunca executam. O `codeql.yml` e o `deploy.yml` estão válidos. Correção no [PR #14](https://github.com/tirolasca/Autobots5/pull/14). Enquanto isso não for mesclado, o `deploy.yml` (que espera o CI ficar verde) também não dispara, e o `checksPass` do Render só enxerga o CodeQL.
2. **CSRF reativado.** O [PR #13](https://github.com/tirolasca/Autobots5/pull/13) (autofix do alerta 1 do CodeQL) trocou `csrf.disable()` por `csrf.ignoringRequestMatchers("/login", "/error", "/actuator/health", "/actuator/health/**", "/actuator/info")` e já está publicado no Render. O front usa `Authorization: Bearer` e não envia token CSRF; pelo comportamento padrão do Spring Security, `POST`, `PUT` e `DELETE` fora dessa lista devem receber **403**, mesmo com JWT válido. **Isto é uma inferência a partir do código e não foi testado contra a API publicada**, e nenhum teste do backend cobre requisições de escrita autenticadas. Confirme com um `POST` real (por exemplo cadastrar um cliente pelo front). Se confirmar, as saídas são voltar a desabilitar o CSRF (a API é stateless e não usa cookie de sessão) e dispensar o alerta do CodeQL com essa justificativa, ou ignorar o CSRF para requisições com cabeçalho `Authorization`.
3. **Dois caminhos de deploy.** A integração Git da Vercel publica a cada push, e o `deploy.yml` tem um job `frontend-vercel` que publicaria o mesmo commit de novo. No Render acontece o mesmo: o `autoDeployTrigger` publica pelos checks e o `deploy.yml` aciona o *deploy hook*. É redundante, mas inofensivo; escolha um dos dois (veja a seção 4).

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
| `deploy.yml` | após **CI verde** na `main`, ou manualmente | Dispara o Render, espera `/actuator/health` ficar `UP` (até 10 min) e então publica o front na Vercel |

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

> [!IMPORTANT]
> O projeto da Vercel **já publica pela integração com o GitHub**, a cada push na `main`, sem esperar o CI (foi o que aconteceu com o TypeScript 7). O job `frontend-vercel` do `deploy.yml` publicaria o mesmo commit uma segunda vez. Escolha um caminho: (a) manter só a integração Git e remover o job `frontend-vercel` e os secrets `VERCEL_*`; ou (b) desligar o deploy automático na Vercel (**Settings → Git**) e deixar o Actions publicar só depois do CI verde, que é o desenho mais seguro, porque impede publicar uma versão que não passou nos testes.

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
| Conexão recusada ou encerrada no Neon | Credenciais erradas ou `sslmode` ausente | Confirme `DATABASE_URL` com `sslmode=require` e a senha do papel |

Logs: no painel do Render (**Logs**), em JSON no formato ECS, com o `requestId` de cada requisição. Para voltar a uma versão anterior, use **Rollback** na lista de deploys do Render ou da Vercel.

## Pontos de atenção

- **CORS do front.** Não foi possível ler o valor de `CORS_ALLOWED_ORIGINS` no Render (só os nomes das variáveis são visíveis). Confirme que ele contém `https://autobotsbr.vercel.app`, sem barra final; se o front usar outro domínio, inclua-o também.
- **`render.yaml` com dados do ambiente.** O blueprint traz fixos o host do Neon e o nome do papel (`DATABASE_URL`, `DB_USERNAME`). Não são segredos, mas amarram o blueprint a este banco. Para reaproveitá-lo em outro ambiente, troque-os por `sync: false`.
- **PostgreSQL 18 no Neon e 19 no CI e no compose.** Veja o aviso em [BANCO-DE-DADOS.md](BANCO-DE-DADOS.md).
- **Sem limitação de tentativas em `/login`.** Veja [AUTENTICACAO.md](AUTENTICACAO.md).
- **Plano gratuito não é para produção real:** hibernação, limites de conexões e de recursos. Revise antes de colocar usuários de verdade.
