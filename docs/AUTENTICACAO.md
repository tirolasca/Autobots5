# Autenticação e autorização

A API é *stateless*: não há sessão no servidor. O cliente troca usuário e senha por um **JWT** em `POST /login` e envia esse token em todas as chamadas seguintes.

```mermaid
sequenceDiagram
    autonumber
    participant F as Frontend
    participant A as API
    participant B as Banco

    F->>A: POST /login { nomeUsuario, senha }
    A->>B: busca a credencial
    A->>A: confere a senha (BCrypt)
    A-->>F: 200 { token, expiraEmSegundos, usuario }
    Note over F: token fica em memória e sessionStorage
    F->>A: GET /venda/lista · Authorization: Bearer token
    A->>A: valida assinatura e expiração
    A->>B: relê o usuário e os perfis atuais
    A-->>F: 200 (filtrado pelo perfil)
    Note over F,A: token expirado ou inválido: 401, o front encerra a sessão e volta ao login
```

## O token (JWT)

| Característica | Valor |
|---|---|
| Algoritmo | HS256 (HMAC-SHA256, segredo simétrico) |
| Segredo | `JWT_SECRET`, **mínimo de 32 caracteres**; a API não sobe com um segredo menor. Em produção não há valor padrão |
| Validade | `JWT_EXPIRATION` em milissegundos (padrão 3600000, uma hora) |
| `sub` | Nome de usuário |
| `perfis` | Lista de perfis, **apenas informativa** para o cliente |
| `iat` / `exp` | Emissão e expiração |

A API **nunca confia na claim `perfis`**. A cada requisição ela relê o usuário e os perfis atuais no banco. Consequências: retirar um perfil, desativar a credencial ou excluir o usuário vale na próxima chamada, sem esperar o token expirar.

Gere um segredo forte com:

```bash
openssl rand -base64 48
```

## Login

`POST /login` com `{ "nomeUsuario": "...", "senha": "..." }`:

| Situação | Resposta |
|---|---|
| Credenciais corretas | `200` com `token`, `tipo` (`Bearer`), `expiraEmSegundos` e `usuario`; o token também vai no cabeçalho `Authorization` da resposta |
| Campos ausentes | `400` |
| Usuário inexistente, senha errada ou credencial inativa | `401 Credenciais inválidas` (a mesma resposta nos três casos) |

Para um usuário inexistente, a API compara a senha com um hash falso, de modo que a resposta demora o mesmo que uma senha errada. Isso dificulta descobrir quais nomes de usuário existem medindo o tempo de resposta. Cada login bem-sucedido atualiza `ultimoAcesso` da credencial.

Senhas são guardadas só como hash **BCrypt** e nunca aparecem em respostas nem em logs.

## Autorização por perfil

O acesso é decidido no backend, com `@PreAuthorize` nos controladores e, quando depende do dono do registro, pela classe `PoliticaAcesso`.

| Perfil | O que pode fazer |
|---|---|
| **ADMINISTRADOR** | Tudo, inclusive criar e remover administradores e gerir empresas e fornecedores |
| **GERENTE** | CRUD de usuários GERENTE, VENDEDOR e CLIENTE; CRUD de serviços, mercadorias e vendas; relatórios |
| **VENDEDOR** | CRUD de usuários CLIENTE; lê serviços e mercadorias; CRUD de veículos; cria vendas em seu próprio nome e lê as suas |
| **CLIENTE** | Lê o próprio cadastro, os próprios veículos e as vendas em que foi o comprador |
| **FORNECEDOR** | Papel de negócio (quem fornece mercadorias); **não recebe acesso à API** |

Regras que valem a pena conhecer:

- **Sem escalada de privilégio.** Para criar ou alterar um usuário, o chamador precisa poder gerenciar todos os perfis do alvo *e* os perfis novos. Um gerente não consegue promover ninguém a administrador.
- **Quem pode gerir** um conjunto de perfis é a união do que cada perfil do chamador permite. Só gere quem tem *todos* os perfis dentro dessa união.
- **Respostas de ids inexistentes** (`404` para quem tem acesso total, `403` para os demais) não revelam quais ids existem.
- Rotas públicas: `POST /login`, `/actuator/health` e `/actuator/info`. Os outros endpoints do Actuator exigem ADMINISTRADOR. O resto exige token (`401` sem ele).

O catálogo completo, endpoint por endpoint, está em [API.md](API.md).

## No navegador

- **Armazenamento:** o token fica em memória e é espelhado em `sessionStorage`; **nunca** em `localStorage`. Fechar a aba encerra a sessão, e abas diferentes não compartilham o token.
- **Por que não cookie `httpOnly`:** exigiria que o backend emitisse o cookie e protegesse contra CSRF, e a atividade pede explicitamente o cabeçalho `Bearer`. A defesa contra XSS é outra: CSP restritiva (`frontend/vercel.json` e `frontend/docker/nginx.conf`), nenhum `dangerouslySetInnerHTML`, e o token fora de logs, do histórico e do cURL gerado pelo API Explorer (que usa `$TOKEN`).
- **Expiração:** ao expirar, o front-end encerra a sessão, avisa e redireciona ao login; um interceptor também trata respostas `401`.
- **Permissões no cliente:** `lib/permissions.ts` espelha as regras do backend só para mostrar ou ocultar telas e botões. Quem decide é sempre o backend (`403`).
- **CORS:** a API libera só as origens de `CORS_ALLOWED_ORIGINS`; `*` é ignorado. Como não há cookies, `allowCredentials` fica desligado.

## Administrador inicial

Em produção o banco começa sem usuários. A API cria o primeiro ADMINISTRADOR na subida **se, e somente se**:

1. não existe nenhum usuário no banco; e
2. `BOOTSTRAP_ADMIN_USER` está definido e `BOOTSTRAP_ADMIN_PASSWORD` tem **ao menos 12 caracteres**.

Depois do primeiro login, troque a senha e remova as duas variáveis do painel da plataforma. Sem elas, e com o banco vazio, a API sobe normalmente e registra um aviso no log.

## CSRF

Desde o [PR #13](https://github.com/tirolasca/Autobots5/pull/13) (autofix do alerta 1 do CodeQL, "Disabled Spring CSRF protection"), a proteção CSRF do Spring está **ligada**, com exceção apenas de `/login`, `/error`, `/actuator/health`, `/actuator/health/**` e `/actuator/info`. Antes, estava desabilitada, o que é o desenho comum para uma API stateless que autentica por cabeçalho `Authorization` e não usa cookies: CSRF explora credenciais que o navegador envia sozinho, e o `Bearer` não é enviado sozinho.

> [!WARNING]
> O front-end não envia token CSRF. Pelo comportamento padrão do Spring Security, isso deve fazer `POST`, `PUT` e `DELETE` autenticados (fora das exceções acima) retornarem `403`. É uma inferência a partir do código; **não foi testada contra a API publicada**, e os testes do backend não cobrem escritas autenticadas. Confirme antes de depender disso. Caminhos possíveis: voltar a desabilitar o CSRF e dispensar o alerta justificando o uso exclusivo de `Bearer`, ou ignorar o CSRF nas requisições que trazem o cabeçalho `Authorization`.

## Pendências de segurança

> [!WARNING]
> **Não há limitação de tentativas em `/login`.** Um atacante pode tentar senhas sem ser barrado. Em produção, use a proteção do provedor (como as regras do WAF da plataforma) ou adicione um limitador na API, como Bucket4j ou Resilience4j.

Outras melhorias possíveis: revogação de tokens antes da expiração (hoje só a desativação do usuário ou da credencial bloqueia), e *refresh tokens* para sessões longas sem alongar a validade do token de acesso.
