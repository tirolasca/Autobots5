<div align="center">

<img src="docs/assets/banner.svg" alt="Autobots: gestão para oficinas e lojas de autopeças" width="100%">

<br>

[![CI](https://github.com/tirolasca/Autobots5/actions/workflows/ci.yml/badge.svg)](https://github.com/tirolasca/Autobots5/actions/workflows/ci.yml)
[![CodeQL](https://github.com/tirolasca/Autobots5/actions/workflows/codeql.yml/badge.svg)](https://github.com/tirolasca/Autobots5/actions/workflows/codeql.yml)
![Java](https://img.shields.io/badge/Java-27-ED8B00?logo=openjdk&logoColor=white)
![Spring Boot](https://img.shields.io/badge/Spring_Boot-4.2-6DB33F?logo=springboot&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-00E599?logo=postgresql&logoColor=white)
![Render](https://img.shields.io/badge/API-Render-46E3B7?logo=render&logoColor=black)
![Vercel](https://img.shields.io/badge/Front-Vercel-000000?logo=vercel&logoColor=white)

**[Visão geral](#visão-geral)** ·
**[Arquitetura](#arquitetura)** ·
**[Em produção](#em-produção)** ·
**[Começando](#começando)** ·
**[Perfis e permissões](#perfis-e-permissões)** ·
**[Documentação](#documentação)**

</div>

---

## Visão geral

O Autobots é uma plataforma web para gerir uma loja de manutenção veicular e venda de autopeças. Uma única instalação atende várias **empresas**, e cada empresa mantém seus clientes, funcionários, fornecedores, veículos, mercadorias, serviços e vendas. A API REST usa autenticação por **JWT** e autorização por perfil; a interface em React consome essa API e oculta o que o perfil do usuário não pode usar.

O projeto nasceu em atividades do prof. Gerson Penha e evoluiu por cinco etapas: CRUDs (ATVI), HATEOAS (ATVII), novo modelo de classes (ATVIII), JWT (ATVIV) e, nesta (ATVV), o produto completo com front-end, Docker, CI/CD e deploy.

### Destaques

| | |
|---|---|
| **API REST com HATEOAS** | Respostas no formato HAL, com links de navegação entre recursos. |
| **Segurança por perfil** | JWT (HS256), BCrypt, regras de acesso por perfil e por dono do registro, CORS restrito. |
| **Banco versionado** | PostgreSQL com migrações Flyway; o Hibernate só valida o schema em produção. |
| **Relatórios por empresa** | Vendas por período, catálogo, veículos atendidos e um resumo para o dashboard. |
| **Interface moderna** | React 19, tema claro/escuro, paleta de comandos, gráficos, exportação CSV e um API Explorer. |
| **Pronto para operar** | Imagens Docker, health checks, logs estruturados (ECS), CI com testes, auditoria e CodeQL. |

---

## Arquitetura

```mermaid
flowchart LR
    U([Navegador]) -- HTTPS --> V["Frontend<br/>React + Vite<br/><b>Vercel</b>"]
    V -- "Bearer JWT" --> R["API<br/>Spring Boot 4 · Java 27<br/><b>Render</b> (Docker)"]
    R -- "JDBC + TLS" --> N[("PostgreSQL 18<br/><b>Neon</b>")]
    GH[GitHub Actions] -. "CI, depois deploy hook" .-> R
    GH -. "vercel deploy --prebuilt" .-> V
```

Os detalhes de camadas, modelo de dados e fluxos estão em [docs/ARQUITETURA.md](docs/ARQUITETURA.md).

### Stack

| Camada | Tecnologias |
|---|---|
| **Backend** | Java 27, Spring Boot 4.2, Spring Security, Spring Data JPA, Spring HATEOAS, Flyway, Actuator, Micrometer (Prometheus), Lombok |
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS 4, React Router 8, TanStack Query, React Hook Form + Zod, Recharts, Radix UI |
| **Banco** | PostgreSQL 18 no Neon (produção); H2 em memória (desenvolvimento e testes) |
| **Testes** | JUnit + Spring Boot Test (backend), Vitest + Testing Library (unitários), Playwright (E2E) |
| **Infra** | Docker, Docker Compose, GitHub Actions, Render, Vercel, Neon |

---

## Em produção

| Camada | Plataforma | Estado verificado em 07/12/2026 |
|---|---|---|
| API | [Render](https://autobots-api-ro4c.onrender.com) (web service Docker, plano free, Oregon) | Serviço `autobots-api` ativo; último deploy `live`, do commit de 04/12/2026. A `main` já tem código posterior que **ainda não foi publicado** (deploy automático desligado) |
| Banco | Neon (projeto `Autobots`, AWS us-west-2, branch `production`) | Schema criado pelo Flyway (migração V1 aplicada, 26 tabelas de domínio) |
| Frontend | Vercel (projeto `frontend`, domínio `autobotsbr.vercel.app`) | Deploys automáticos pelo GitHub. Os **3 mais recentes falharam** (conflito de dependências, veja abaixo); o último que passou é anterior à atualização do TypeScript |

> [!WARNING]
> **Build do front-end quebrado na `main`.** O TypeScript 7.0.2 (PR #4 do Dependabot) conflita com o `typescript-eslint`, e `npm ci` falha. O CI está vermelho e a Vercel não publica novas versões até isso ser corrigido. Causa e detalhes em [docs/DEPENDENCIAS.md](docs/DEPENDENCIAS.md). A correção está no [PR #9](https://github.com/tirolasca/Autobots5/pull/9), aguardando merge.

> [!NOTE]
> Planos gratuitos hibernam serviços ociosos: a primeira requisição depois de um período parado pode demorar.

O passo a passo de cada plataforma, com variáveis e pendências, está em [docs/DEPLOY.md](docs/DEPLOY.md).

---

## Começando

### Com Docker (banco, API e front-end)

```bash
cp .env.example .env
# edite o .env: defina JWT_SECRET (openssl rand -base64 48) e DB_PASSWORD
docker compose up --build
```

| Serviço | Endereço |
|---|---|
| Front-end | http://localhost:8081 |
| API | http://localhost:8080 |
| Saúde da API | http://localhost:8080/actuator/health |

O compose sobe a API com o perfil `prod`, que **não** cria usuários de exemplo. Para ter um primeiro acesso, preencha `BOOTSTRAP_ADMIN_USER` e `BOOTSTRAP_ADMIN_PASSWORD` (mínimo de 12 caracteres) no `.env`; o administrador só é criado se o banco estiver sem usuários.

### Desenvolvimento local (sem Docker)

```bash
# terminal 1: API com H2 em memória e dados de exemplo (perfil dev)
cd backend
./mvnw spring-boot:run

# terminal 2: front-end com proxy /api para http://localhost:8080
cd frontend
npm ci
npm run dev        # http://localhost:5173
```

O perfil `dev` carrega uma empresa de exemplo com um usuário de cada perfil; as credenciais estão em [docs/DESENVOLVIMENTO.md](docs/DESENVOLVIMENTO.md).

### Testes

```bash
cd backend  && ./mvnw verify          # inclui a migração Flyway em um PostgreSQL real quando DATABASE_URL aponta para um
cd frontend && npm test               # unitários (Vitest)
cd frontend && npm run e2e            # Playwright, com a API simulada
```

---

## Perfis e permissões

O backend decide o acesso (`@PreAuthorize` e a classe `PoliticaAcesso`). O front-end repete as regras apenas para mostrar ou esconder telas e botões.

| Recurso | Administrador | Gerente | Vendedor | Cliente | Fornecedor |
|---|:---:|:---:|:---:|:---:|:---:|
| Empresas | tudo | n/d | n/d | n/d | n/d |
| Usuários e clientes | tudo | gere GERENTE, VENDEDOR, CLIENTE | gere CLIENTE | lê o próprio cadastro | n/d |
| Mercadorias e serviços | tudo | tudo | leitura | n/d | n/d |
| Veículos | tudo | tudo | tudo | lê os seus | n/d |
| Vendas | tudo | tudo | cria e lê as suas | lê as que comprou | n/d |
| Relatórios | sim | sim | n/d | n/d | n/d |

`FORNECEDOR` é um papel de negócio (quem fornece mercadorias) e não recebe acesso à API. Mais detalhes em [docs/AUTENTICACAO.md](docs/AUTENTICACAO.md).

---

## Estrutura do repositório

```text
Autobots5/
├── backend/                 API Spring Boot
│   ├── src/main/java/com/autobots/automanager/
│   │   ├── controles/       endpoints REST (HAL)
│   │   ├── entidades/       modelo JPA
│   │   ├── repositorios/    Spring Data
│   │   ├── modelo/          regras de acesso e atualizadores
│   │   ├── jwt/ filtros/    emissão e validação de tokens
│   │   ├── configuracao/    segurança, administrador inicial
│   │   └── relatorios/ servicos/
│   ├── src/main/resources/  application*.properties, db/migration (Flyway)
│   └── Dockerfile
├── frontend/                SPA React
│   ├── src/features/        um módulo por área (dashboard, recursos, relatórios...)
│   ├── src/components/      UI e layout
│   ├── src/lib/             API, sessão, permissões, HAL
│   ├── e2e/                 testes Playwright
│   └── Dockerfile · vercel.json
├── docs/                    documentação
├── .github/workflows/       CI, CodeQL e deploy
├── docker-compose.yml       ambiente local completo
└── render.yaml              blueprint do Render
```

---

## CI/CD

```mermaid
flowchart LR
    P[Push ou PR] --> CI
    subgraph CI [Workflow CI]
        B["Backend<br/>testes + Flyway no Postgres"]
        F["Frontend<br/>audit · lint · tipos · testes · build · E2E"]
        B --> D[Build das imagens Docker]
        F --> D
    end
    CI -- "verde na main" --> DEP
    subgraph DEP ["Workflow Deploy (ambiente production)"]
        R["Deploy hook do Render<br/>+ espera /actuator/health"] --> VC["Build e deploy na Vercel"]
    end
```

O workflow de deploy só roda depois de um CI verde na `main` (ou manualmente) e usa o ambiente `production` do GitHub. A Vercel, porém, também publica o front-end por conta própria pela integração com o GitHub, sem esperar o CI; veja [docs/DEPLOY.md](docs/DEPLOY.md#4-github-actions). O Dependabot abre PRs semanais para Maven, npm, GitHub Actions e Docker, e o CodeQL analisa Java, TypeScript e os workflows.

---

## Documentação

| Guia | Conteúdo |
|---|---|
| [Arquitetura](docs/ARQUITETURA.md) | Camadas, fluxo de login, modelo de dados e organização do front-end |
| [API](docs/API.md) | Catálogo de endpoints, permissões, formato HAL e erros |
| [Autenticação](docs/AUTENTICACAO.md) | JWT, armazenamento do token no navegador e administrador inicial |
| [Banco de dados](docs/BANCO-DE-DADOS.md) | Neon, migrações Flyway, tabelas e como evoluir o schema |
| [Deploy](docs/DEPLOY.md) | Render, Vercel e Neon, variáveis de ambiente e verificação |
| [Desenvolvimento](docs/DESENVOLVIMENTO.md) | Ambiente local, usuários de exemplo, testes e convenções |
| [Dependências](docs/DEPENDENCIAS.md) | Versões, auditoria e decisões |

---

## Segurança

- Segredos (`JWT_SECRET`, senhas do banco) ficam em variáveis de ambiente; nada sensível é versionado. O `.env` está no `.gitignore`.
- Em produção as respostas de erro do framework não trazem stack trace nem mensagem interna (`server.error.*=never`).
- O front-end guarda o token só em memória e `sessionStorage`, com CSP restritiva e cabeçalhos de segurança.
- **Pendência conhecida:** `/login` ainda não limita tentativas. Em produção, use a proteção do provedor ou adicione um limitador (Bucket4j, por exemplo).
