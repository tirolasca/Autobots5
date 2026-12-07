# Dependências

Versões, política de atualização e pendências. Estado conferido em **07/12/2026** a partir de `backend/pom.xml`, `frontend/package.json` e `frontend/package-lock.json`.

> [!CAUTION]
> **Pendência que bloqueia o front-end: TypeScript 7 × typescript-eslint.**
> O `package.json` pede `typescript@^7.0.2` (PR #4 do Dependabot, mesclada em 07/12/2026), mas o `typescript-eslint@8.74.0` declara o peer `typescript >=4.8.4 <6.1.0`. O resultado é um `ERESOLVE` em `npm ci` e `npm install`.
>
> Consequências verificadas: o workflow **CI falha na `main`** desde essa mesclagem, e os **3 deploys de produção mais recentes da Vercel terminaram em `ERROR`** com a mesma mensagem de conflito de peer dependency. A mensagem também foi reproduzida localmente.
>
> **Correção (aberta no [PR #9](https://github.com/tirolasca/Autobots5/pull/9), aguardando merge):** voltar `typescript` para `~6.0.3` (a versão que funcionava; ela está no histórico do `package-lock.json`) e instruir o Dependabot a ignorar atualizações *major* do `typescript` até o `typescript-eslint` aceitar a 7.x:
>
> ```yaml
> # .github/dependabot.yml, no bloco do ecossistema npm
> ignore:
>   - dependency-name: "typescript"
>     update-types: ["version-update:semver-major"]
> ```
>
> Evite `--legacy-peer-deps` ou `--force`: eles escondem o conflito em vez de resolvê-lo.

## Backend

| Dependência | Versão | Observação |
|---|---|---|
| Java | 27 | Versão não LTS (a LTS atual é a 25). O código não usa recursos exclusivos do 27; para operação de longo prazo, avalie baixar `java.version` |
| Spring Boot (parent) | 4.2.0 | Atualizada pelo Dependabot (PR #2) |
| Maven (wrapper) | 3.10.2 | Use sempre `./mvnw` |
| spring-boot-starter-webmvc, security, data-jpa | gerenciadas pelo Boot | API REST, autenticação, persistência |
| spring-boot-starter-hateoas | gerenciada pelo Boot | Respostas em HAL |
| spring-boot-starter-actuator | gerenciada pelo Boot | `/actuator/health` para Render e Docker |
| micrometer-registry-prometheus | gerenciada pelo Boot | Métricas; expostas só se `MANAGEMENT_ENDPOINTS_INCLUDE` incluir `prometheus` |
| Flyway (starter + `flyway-database-postgresql`) | gerenciadas pelo Boot | Migrações versionadas; o banco nunca é recriado |
| postgresql (JDBC) | gerenciada pelo Boot | Banco de produção |
| h2 | runtime, só perfil `dev` e testes | Nunca usado em produção |
| spring-security-oauth2-jose | gerenciada pelo Boot | Emissão e validação do JWT (HS256, segredo de 32+ caracteres) |
| Lombok | gerenciada pelo Boot | Redução de código repetitivo |
| spring-boot-devtools | gerenciada pelo Boot | Recarga em desenvolvimento |

O console do H2 foi removido: não pode existir em produção.

## Frontend

Versões **travadas** em `package-lock.json`, com o intervalo declarado em `package.json`. Exceção: `typescript`, descrito no aviso acima.

### Produção

| Pacote | Travada | Papel |
|---|---|---|
| react / react-dom | 19.3.1 | Interface |
| react-router | 8.5.3 | Rotas e guardas de acesso |
| @tanstack/react-query | 5.108.4 | Cache e estado do servidor |
| react-hook-form + @hookform/resolvers | 7.92.0 / 7.0.10 | Formulários |
| zod | 4.6.7 | Validação |
| axios | 1.22.0 | HTTP com interceptores (token e 401) |
| recharts | 3.11.3 | Gráficos (carregado sob demanda) |
| motion | 14.14.0 | Animações, respeitando `prefers-reduced-motion` |
| @radix-ui (dialog, dropdown-menu, tabs, tooltip) | 1.3.1 / 2.2.1 / 1.2.1 / 1.4.1 | Primitivas acessíveis |
| lucide-react | 1.87.0 | Ícones |
| clsx, tailwind-merge | 2.1.1 / 3.7.3 | Composição de classes |
| @fontsource-variable/geist, geist-mono | 5.3.0 | Fontes locais (sem CDN) |

### Desenvolvimento e build

| Pacote | Travada | Papel |
|---|---|---|
| vite + @vitejs/plugin-react | 8.4.1 / 6.3.1 | Build e servidor de desenvolvimento |
| tailwindcss + @tailwindcss/vite | 4.3.5 | Estilos com tokens de design |
| typescript | `^7.0.2` (**conflitante**, veja o aviso) | Tipagem |
| eslint + typescript-eslint + plugins de React | 10.16.0 / 8.74.0 | Lint |
| prettier | 3.10.2 | Formatação |
| vitest + @vitest/coverage-v8 + jsdom | 5.1.2 / 5.1.2 / 31.0.1 | Testes unitários |
| @testing-library/react, user-event, jest-dom | 16.3.3 / 14.6.14 / 8.0.0 | Testes de componentes |
| @playwright/test | 1.65.2 | Testes E2E |
| @types/node | 26.6.11 | Alinhado ao Node 26 |

Node 26 ou superior é exigido (`engines`). Nenhuma dependência em alfa, beta ou RC é usada.

## Infraestrutura e CI

| Item | Versão |
|---|---|
| Node (CI, Dockerfile, Vercel) | 26 |
| PostgreSQL no **Neon** (produção) | 18 |
| PostgreSQL no CI e no `docker compose` | 19 (`postgres:19-alpine`) |
| GitHub Actions | `checkout` v6, `setup-java` v6, `setup-node` v7, `upload-artifact` v7 |

A diferença entre o PostgreSQL de produção (18) e o do CI e do compose (19) está explicada em [BANCO-DE-DADOS.md](BANCO-DE-DADOS.md).

## Auditoria

| Verificação | Resultado em 07/12/2026 |
|---|---|
| `npm audit --omit=dev` (dependências de produção do front) | 0 vulnerabilidades |
| Auditoria Maven (OWASP `dependency-check` no CI) | Roda no CI com `continue-on-error`: **nunca bloqueia** o pipeline (o NVD limita requisições sem a chave `NVD_API_KEY`), então o relatório precisa ser lido à mão. Não foi executada nesta revisão |
| CodeQL (Actions, Java e JavaScript/TypeScript) | Executando e verde na `main`; roda em push e PR na `main` e toda segunda-feira |
| Dependabot | Maven, npm, GitHub Actions e Docker (backend e frontend), semanalmente |

> [!NOTE]
> **Arquivo estranho no repositório.** Existe `frontend/npm-audit.json`, um relatório de `npm audit` salvo em UTF-16 que apareceu no commit "Update project description in README.md". Ele aponta uma vulnerabilidade crítica em `cross-spawn` (faixa 7.0.0 a 7.0.6) na árvore de **desenvolvimento**; a auditoria só de produção não encontra nada. Parece um arquivo gerado por engano: o ideal é removê-lo e tratar o `cross-spawn` com `npm audit fix`, já que há correção disponível. O [PR #9](https://github.com/tirolasca/Autobots5/pull/9) já remove o arquivo; o `cross-spawn` fica para outro PR.

## Como atualizar com segurança

1. Deixe o Dependabot abrir a PR e **espere o CI ficar verde** antes de mesclar. O deploy da Vercel pela integração com o GitHub roda de qualquer jeito, então uma PR mesclada com CI vermelho pode derrubar a publicação (foi o que aconteceu com o TypeScript 7).
2. Em atualizações *major* de ferramentas de tipagem e lint, confira os `peerDependencies` antes: `npm view typescript-eslint peerDependencies`.
3. Mudou o banco ou o Spring Boot? Rode `./mvnw verify` contra um PostgreSQL real, como descrito em [DESENVOLVIMENTO.md](DESENVOLVIMENTO.md#testes).
4. Evite `--force` e `--legacy-peer-deps`.
