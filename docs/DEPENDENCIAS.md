# Dependências

Versões, política de atualização e pendências. Estado conferido em **08/12/2026** a partir de `backend/pom.xml`, `frontend/package.json` e `frontend/package-lock.json`.

> [!NOTE]
> **TypeScript fixado em `~6.0.3`.** A versão 7 (PR #4 do Dependabot) conflita com o `typescript-eslint@8.74.0`, cujo peer é `typescript >=4.8.4 <6.1.0`, e quebrava `npm ci` no CI e na Vercel (`ERESOLVE`). O [PR #9](https://github.com/tirolasca/Autobots5/pull/9) voltou para a 6.0.3 e o Dependabot passou a ignorar *major* do `typescript` (`ignore` com `version-update:semver-major` em `.github/dependabot.yml`). Reavalie quando o `typescript-eslint` declarar suporte à 7.x, e evite `--legacy-peer-deps` e `--force`.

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

Versões **travadas** em `package-lock.json`, com o intervalo declarado em `package.json`. Exceção: `typescript`, que usa `~` (só patches) pelo motivo descrito no aviso acima.

### Produção

| Pacote | Travada | Papel |
|---|---|---|
| react / react-dom | 19.3.1 | Interface |
| react-router | 8.5.3 | Rotas e guardas de acesso |
| @tanstack/react-query | 5.108.4 | Cache e estado do servidor |
| react-hook-form + @hookform/resolvers | 7.92.0 / 7.0.12 | Formulários |
| zod | 4.6.7 | Validação |
| axios | 1.22.0 | HTTP com interceptores (token e 401) |
| recharts | 3.11.3 | Gráficos (carregado sob demanda) |
| motion | 15.0.1 | Animações, respeitando `prefers-reduced-motion` |
| @radix-ui (dialog, dropdown-menu, tabs, tooltip) | 1.3.2 / 2.2.2 / 1.2.2 / 1.4.2 | Primitivas acessíveis |
| lucide-react | 1.87.0 | Ícones |
| clsx, tailwind-merge | 2.1.1 / 3.7.3 | Composição de classes |
| @fontsource-variable/geist, geist-mono | 5.3.0 | Fontes locais (sem CDN) |

### Desenvolvimento e build

| Pacote | Travada | Papel |
|---|---|---|
| vite + @vitejs/plugin-react | 8.4.1 / 6.3.1 | Build e servidor de desenvolvimento |
| tailwindcss + @tailwindcss/vite | 4.3.5 | Estilos com tokens de design |
| typescript | 6.0.3 (`~6.0.3`, veja o aviso) | Tipagem |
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

| Verificação | Resultado em 08/12/2026 |
|---|---|
| `npm audit --omit=dev` (dependências de produção do front) | 0 vulnerabilidades |
| Auditoria Maven (OWASP `dependency-check` no CI) | Roda no CI com `continue-on-error`: **nunca bloqueia** o pipeline (o NVD limita requisições sem a chave `NVD_API_KEY`), então o relatório precisa ser lido à mão. Não foi executada nesta revisão |
| CodeQL (Actions, Java e JavaScript/TypeScript) | Executando e verde na `main`; roda em push e PR na `main` e toda segunda-feira |
| Dependabot | Maven, npm, GitHub Actions e Docker (backend e frontend), semanalmente |

> [!NOTE]
> O `frontend/npm-audit.json` (relatório de `npm audit` em UTF-16, salvo por engano) foi removido no [PR #9](https://github.com/tirolasca/Autobots5/pull/9). Ele apontava uma vulnerabilidade crítica em `cross-spawn` (7.0.0 a 7.0.6) na árvore de **desenvolvimento**; a auditoria só de produção não encontra nada. O `cross-spawn` segue pendente: `npm audit fix` resolve, já que há correção disponível.

## Como atualizar com segurança

1. Deixe o Dependabot abrir a PR e **espere o CI ficar verde** antes de mesclar. O deploy da Vercel pela integração com o GitHub roda de qualquer jeito, então uma PR mesclada com CI vermelho pode derrubar a publicação (foi o que aconteceu com o TypeScript 7). Isso só protege de verdade com o CI funcionando: veja o [PR #14](https://github.com/tirolasca/Autobots5/pull/14).
2. Em atualizações *major* de ferramentas de tipagem e lint, confira os `peerDependencies` antes: `npm view typescript-eslint peerDependencies`.
3. Mudou o banco ou o Spring Boot? Rode `./mvnw verify` contra um PostgreSQL real, como descrito em [DESENVOLVIMENTO.md](DESENVOLVIMENTO.md#testes).
4. Evite `--force` e `--legacy-peer-deps`.
