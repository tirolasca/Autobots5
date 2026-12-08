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

Depois do primeiro login, troque a senha e remova as duas variáveis do painel da plataforma. **Mudar `BOOTSTRAP_ADMIN_PASSWORD` depois que o admin existe não tem efeito**: a senha já está gravada (com hash) no banco. Sem elas, e com o banco vazio, a API sobe normalmente e registra um aviso no log.

## Neon Auth (Better Auth)

O projeto do Neon tem o **Neon Auth** (Better Auth) ligado, com e-mail e senha, Google compartilhado e o plugin de organizações. Ele guarda usuários e sessões no esquema `neon_auth` do mesmo banco e publica um JWKS (`.../neondb/auth/.well-known/jwks.json`). **A API e o front não o usam**: o login continua sendo `POST /login` com usuário e senha próprios e JWT assinado pela API (HS256). Ligá-lo não muda nada no login atual.

Enquanto não for integrado, mantenha o cadastro desligado (`allow_sign_up: false`) ou o serviço desativado, para ninguém criar contas nele. Uma integração real exigiria validar os JWT do Neon Auth na API (como *resource server*, via JWKS) e mapear cada conta a um perfil do sistema, o que muda o modelo de autenticação descrito neste documento.

## CSRF

CSRF explora credenciais que o navegador envia sozinho, como cookies. Esta API não usa cookie nem sessão: quem autentica é o cabeçalho `Authorization: Bearer`, que um site de terceiros não consegue anexar. Por isso a proteção do Spring fica assim (`Seguranca.java`):

- **Dispensada** para requisições com `Authorization: Bearer ...`, para `/login`, `/error`, `/actuator/health`, `/actuator/health/**` e `/actuator/info`.
- **Exigida** nas demais. Na prática, uma escrita (`POST`, `PUT`, `DELETE`) sem nenhum cabeçalho `Authorization` recebe `403` (e não `401`); leituras sem token continuam recebendo `401`.

> [!NOTE]
> **Histórico.** O alerta do CodeQL "Disabled Spring CSRF protection" levou ao [PR #13](https://github.com/tirolasca/Autobots5/pull/13), que trocou `csrf.disable()` por uma lista de exceções sem incluir as requisições com `Bearer`. Isso derrubou todas as escritas autenticadas com `403` (10 testes de `SegurancaTests` falharam no CI). O [PR #16](https://github.com/tirolasca/Autobots5/pull/16) incluiu a exceção para `Bearer` e o teste `escritasExigemBearerEsemEleSaoRecusadasPeloCsrf`.

## Limite de tentativas de login

`POST /login` frena a adivinhação de senha com dois contadores de falhas (`LimitadorTentativasLogin`), em memória e com janela fixa que começa na primeira falha:

| Contador | Padrão | Variável |
|---|---|---|
| Por nome de usuário (existindo ou não) | 5 falhas | `LOGIN_MAX_TENTATIVAS_USUARIO` |
| Por IP do cliente | 30 falhas | `LOGIN_MAX_TENTATIVAS_IP` |
| Janela e bloqueio | 900 s (15 min) | `LOGIN_JANELA_SEGUNDOS` |

Ao estourar o limite, o login responde **`429 Too Many Requests`** com o cabeçalho `Retry-After` (segundos) e uma mensagem no campo `erro`, sem sequer conferir a senha, mesmo que ela esteja certa. Um login correto zera o contador do usuário. O front já mostra o campo `erro`.

> [!NOTE]
> Limites conhecidos: o estado fica na memória de **uma instância** (reiniciar zera; com várias instâncias, cada uma conta separado). O IP vem de `X-Forwarded-For`, cujo primeiro valor pode ser forjado por quem fala direto com a API, então o limite por usuário é o que de fato segura um ataque. E, como em toda proteção por conta, alguém pode **bloquear temporariamente** o login de outro usuário errando a senha dele de propósito. Para ambientes com várias instâncias, use um contador compartilhado (Redis) ou regras de WAF.

## Pendências de segurança

Melhorias possíveis: revogação de tokens antes da expiração (hoje só a desativação do usuário ou da credencial bloqueia), e *refresh tokens* para sessões longas sem alongar a validade do token de acesso.
