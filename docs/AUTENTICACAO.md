# Autenticação e armazenamento do JWT

- Login: `POST /login` devolve `token`, `expiraEmSegundos` e `usuario`. O front-end usa `Authorization: Bearer`.
- **Armazenamento:** token em memória, espelhado em `sessionStorage`; **nunca** em `localStorage`. Fecha a aba = encerra a sessão; abas não compartilham token.
- Por que não cookie httpOnly: exigiria o backend emitir o cookie e proteger CSRF, e a atividade pede explicitamente Bearer. A defesa contra XSS é: CSP restritiva (`vercel.json`, `nginx.conf`), nenhum `dangerouslySetInnerHTML`, tokens fora de logs, do histórico e do cURL do API Explorer (vira `$TOKEN`).
- Expiração: ao expirar, o front-end encerra a sessão, avisa e redireciona ao login (interceptor em 401 também).
- Papéis: `lib/permissions.ts` espelha a Tabela de acesso do backend **apenas para mostrar/ocultar**. Quem decide é o backend (`@PreAuthorize`, 403).
- Senhas: guardadas como hash (BCrypt) no backend; nunca exibidas no front-end.
- Administrador inicial: criado só se o banco estiver sem usuários e `BOOTSTRAP_ADMIN_USER`/`BOOTSTRAP_ADMIN_PASSWORD` (mín. 12 caracteres) estiverem definidos. Remova essas variáveis após o primeiro login e troque a senha.
- **Pendência de segurança:** não há limitação de tentativas em `/login` (rate limiting). Em produção, use a proteção do provedor ou adicione Bucket4j/Resilience4j.
