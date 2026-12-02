# Arquitetura

```
Navegador --HTTPS--> Vercel (SPA React) --Bearer JWT--> Render (Spring Boot) --> PostgreSQL
```
- **backend/** Spring Boot 4 (controladores HAL, `PoliticaAcesso`, JWT HS256, Flyway, Actuator, logs ECS com `X-Request-Id`).
- **frontend/** React + Vite. `src/lib` (api, sessão, permissões, HAL), `src/components` (ui/layout), `src/features/*` por módulo.
- Listas do backend não são paginadas: **busca, filtro, ordenação e paginação são no cliente** (limite conhecido para volumes grandes).
- Coleções HAL chegam em `_embedded.<x>List` (ausente se vazia): `extractList()`.
- `/sistema/endpoints` lista os endpoints reais com permissões, alimentando o API Explorer sem rotas inventadas.
- No front, `/api` é prefixo de proxy (Vite/nginx) porque `/login` da SPA colide com `/login` da API.
