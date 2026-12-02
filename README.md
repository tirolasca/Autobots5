# Autobots

Plataforma de gestão para lojas e oficinas (clientes, funcionários, fornecedores, veículos, mercadorias, serviços, vendas, relatórios), com API REST protegida por JWT e interface web moderna. Evolução do Autobots4 (ATVV, prof. Gerson Penha).

- `backend/` Spring Boot 4.1 / Java 27, PostgreSQL + Flyway, Actuator
- `frontend/` React 19 + Vite + TypeScript + Tailwind, tema claro/escuro
- `docs/` [Arquitetura](docs/ARQUITETURA.md) · [Autenticação](docs/AUTENTICACAO.md) · [Dependências](docs/DEPENDENCIAS.md) · [Deploy](docs/DEPLOY.md)

## Rodando
**Docker:** `cp .env.example .env` (preencha `JWT_SECRET` e `DB_PASSWORD`), `docker compose up --build`; front em :8081.
**Desenvolvimento:** `cd backend && ./mvnw spring-boot:run` (perfil dev, H2 em memória) e `cd frontend && npm ci && npm run dev` (proxy `/api` -> :8080).

## Testes
`cd frontend && npm test` (unitários) · `npm run e2e` (Playwright, **API simulada**) · `cd backend && ./mvnw verify` (inclui migração no Postgres real quando `DATABASE_URL` aponta para um).

## Perfis e acesso
ADMINISTRADOR, GERENTE, VENDEDOR, CLIENTE, FORNECEDOR. O front-end apenas oculta o que o perfil não pode usar; a autorização real é do backend.

## Estado
Preparado para deploy (Vercel + Render + Postgres), **ainda não publicado**. Veja pendências em docs/DEPLOY.md.
