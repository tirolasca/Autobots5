# Desenvolvimento

Guia para rodar, testar e evoluir o Autobots na sua máquina.

## Pré-requisitos

| Ferramenta | Versão | Observação |
|---|---|---|
| JDK | 27 | `java.version` no `backend/pom.xml`; o CI usa Temurin 27 |
| Node.js | 26 ou superior | `engines` do `frontend/package.json` |
| Docker + Compose | recente | Só para o ambiente completo e para o teste de migração |

O Maven não precisa estar instalado: use o wrapper (`./mvnw`), que baixa a versão 3.10.2.

## Rodando

### Opção A: backend e frontend separados (mais rápido para desenvolver)

```bash
# terminal 1 · API com H2 em memória e dados de exemplo (perfil dev, o padrão)
cd backend
./mvnw spring-boot:run          # http://localhost:8080

# terminal 2 · front-end com recarga automática
cd frontend
npm ci
npm run dev                     # http://localhost:5173
```

O Vite encaminha `/api/*` para `http://localhost:8080` (mude com `DEV_API_TARGET`). O perfil `dev` libera o CORS para `http://localhost:5173` e `http://localhost:4173`.

### Opção B: ambiente completo com Docker

```bash
cp .env.example .env            # defina JWT_SECRET e DB_PASSWORD
docker compose up --build       # front :8081 · API :8080 · PostgreSQL interno
```

Esse caminho usa o perfil `prod` (PostgreSQL, Flyway), igual à produção. Não há usuários de exemplo: defina `BOOTSTRAP_ADMIN_USER` e `BOOTSTRAP_ADMIN_PASSWORD` no `.env` para criar o primeiro acesso, ou `APP_DEMO_DATA_ENABLED=true` para uma empresa demonstrativa.

## Usuários de exemplo (somente perfil `dev` e testes)

Carregados na subida por `AutomanagerApplication.Runner`, quando não há nenhuma empresa. As senhas são públicas, por isso esse código **nunca roda em produção** (`@Profile("!prod")`).

| Perfil | Usuário | Senha |
|---|---|---|
| ADMINISTRADOR | `admin` | `admin123` |
| GERENTE | `gerente` | `gerente123` |
| VENDEDOR | `dompedrovendedor` | `vendedor123` |
| CLIENTE | `dompedrocliente` | `cliente123` |
| FORNECEDOR | `dompedrofornecedor` | `fornecedor123` (sem acesso à API) |

Junto vêm uma empresa, mercadoria, serviços, um veículo e duas vendas, o suficiente para ver o dashboard e os relatórios.

## Testes

| O quê | Comando | Observações |
|---|---|---|
| Backend completo | `cd backend && ./mvnw verify` | Testes de controladores, segurança, JWT e relatórios com H2 |
| Migração no PostgreSQL real | mesmo comando, com `DATABASE_URL`, `DB_USERNAME` e `DB_PASSWORD` apontando para um Postgres | Roda `PostgresMigracaoTests`: aplica o Flyway e valida o schema contra as entidades |
| Front: unitários | `cd frontend && npm test` | Vitest + Testing Library (HAL, permissões, sessão, CSV, API Explorer) |
| Front: cobertura | `npm run test:coverage` | |
| Front: E2E | `npm run e2e` | Playwright com **API simulada** (`page.route`); valida interface, navegação e regras de acesso, mas não substitui testar contra o backend real |
| Front: lint e tipos | `npm run lint` · `npm run typecheck` | |
| Front: formatação | `npm run format:check` (ou `npm run format` para corrigir) | Prettier. Hoje o `format:check` acusa 70 arquivos já existentes e não faz parte do CI |
| Auditoria de dependências | `npm run audit:prod` | `npm audit` só de produção, nível alto |

Para subir um PostgreSQL só para o teste de migração:

```bash
docker run --rm -d --name pg-teste -p 5432:5432 \
  -e POSTGRES_DB=autobots_test -e POSTGRES_USER=test -e POSTGRES_PASSWORD=test \
  postgres:18-alpine

cd backend
DATABASE_URL=jdbc:postgresql://localhost:5432/autobots_test \
DB_USERNAME=test DB_PASSWORD=test \
JWT_SECRET=um-segredo-de-teste-com-mais-de-32-caracteres \
./mvnw verify
```

O CI roda tudo isso a cada push e PR (veja [DEPLOY.md](DEPLOY.md#4-github-actions)).

## Convenções do código

- **Idioma:** o domínio e a API são em português (`empresa`, `venda`, `cadastro`, `atualizar`, `excluir`). Mantenha o padrão em endpoints, entidades e mensagens de erro.
- **Backend:** um controlador por recurso; a regra de acesso fica em `@PreAuthorize` no método, e o que depende do dono do registro vai para `PoliticaAcesso`. Atualizações parciais passam pelas classes `*Atualizador`.
- **Banco:** toda mudança de schema é uma migração nova em `db/migration`, no mesmo commit da mudança na entidade ([regras](BANCO-DE-DADOS.md#migrações-flyway)).
- **Frontend:** um módulo por área em `src/features/`; componentes genéricos em `src/components/ui`; chamadas à API só por `src/lib/api.ts`. Novas telas entram em `App.tsx` (rota) e `components/layout/nav.ts` (menu), com o recurso declarado em `lib/permissions.ts`.
- **Permissões novas:** implemente no backend primeiro. O espelho em `lib/permissions.ts` serve só para mostrar ou esconder a interface.
- **Segredos:** nunca versione `.env`, senhas ou tokens. Use o `.env.example` como modelo.

## Adicionando um recurso (roteiro)

1. Migração `V<n>__...sql` e entidade JPA correspondente.
2. Repositório, controlador (HAL) e regra de acesso.
3. Teste do fluxo no backend (veja `FluxoControladoresTests` e `SegurancaTests`).
4. Tipos em `frontend/src/types/api.ts`, página em `src/features/resources/pages`, rota, item de menu e regra em `permissions.ts`.
5. `./mvnw verify` e `npm run lint && npm run typecheck && npm test`.
6. Atualize [API.md](API.md) com os novos endpoints; `GET /sistema/endpoints` já os lista sozinho.
