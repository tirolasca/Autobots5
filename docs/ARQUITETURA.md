# Arquitetura

Visão técnica do Autobots: como as peças se conectam, como uma requisição atravessa a API e como os dados se relacionam.

## Visão de conjunto

```mermaid
flowchart LR
    U([Navegador]) -- HTTPS --> V["Frontend (SPA)<br/>React + Vite<br/><b>Vercel</b>"]
    V -- "Authorization: Bearer JWT" --> R["API REST (HAL)<br/>Spring Boot 4 · Java 27<br/><b>Render</b>"]
    R -- "JDBC, sslmode=require" --> N[("PostgreSQL 19<br/><b>Neon</b>")]
```

| Peça | Responsabilidade | Onde roda |
|---|---|---|
| **Frontend** | Telas, validação de formulários, cache de dados do servidor, ocultar o que o perfil não pode usar | Vercel (estático, CDN) |
| **API** | Autenticação, autorização, regras de negócio, relatórios, links HATEOAS | Render (container Docker) |
| **Banco** | Persistência; o schema só muda por migração Flyway | Neon (PostgreSQL gerenciado) |

Em desenvolvimento e no `docker compose`, o navegador fala com o front-end por um prefixo `/api`, que o Vite (dev) ou o nginx (Docker) encaminha à API. Isso evita CORS localmente e resolve um conflito de nomes: a rota `/login` da SPA e o endpoint `POST /login` da API ocupam o mesmo caminho.

## Backend

Pacote base: `com.autobots.automanager`.

```mermaid
flowchart TB
    subgraph web [Entrada]
        F1[RequisicaoLogFiltro<br/>X-Request-Id e log]
        F2[Autorizador<br/>valida o JWT]
    end
    subgraph api [Camada de API]
        C[controles/*<br/>endpoints REST + HAL]
        PA[modelo/PoliticaAcesso<br/>regras que dependem dos dados]
        EX[ControleExcecoes<br/>erros em JSON]
    end
    subgraph dominio [Domínio]
        S[servicos/RelatorioServico]
        M[modelo/*Atualizador<br/>aplica atualizações parciais]
        E[entidades/*<br/>modelo JPA]
    end
    R[repositorios/*<br/>Spring Data JPA]
    DB[(PostgreSQL)]

    F1 --> F2 --> C
    C --> PA
    C --> S
    C --> M
    S --> R
    M --> E
    C --> R
    R --> DB
    C -.-> EX
```

| Pacote | O que contém |
|---|---|
| `controles` | Um controlador por recurso. Cada endpoint declara a regra de acesso em `@PreAuthorize`. Subrecursos (`/usuario/{id}/telefone`, `/empresa/{id}/venda`...) têm controladores próprios |
| `modelo` | `PoliticaAcesso` (autorização que depende de quem é o dono do registro), atualizadores de entidades, `Desassociador` |
| `entidades` / `enumeracoes` | Modelo JPA e enums (`PerfilUsuario`, `TipoDocumento`, `TipoVeiculo`) |
| `jwt` / `filtros` / `adaptadores` | Emissão e validação do token, filtro de autenticação, adaptação para o `UserDetails` do Spring |
| `configuracao` | `Seguranca` (cadeia de filtros e CORS), `AdministradorInicial`, `DadosIniciaisProducao` |
| `relatorios` / `servicos` | Registros de resposta dos relatórios e o serviço que os calcula |

### Ciclo de uma requisição autenticada

```mermaid
sequenceDiagram
    autonumber
    participant N as Navegador
    participant A as Autorizador (filtro)
    participant C as Controlador
    participant P as PoliticaAcesso
    participant B as Banco

    N->>A: GET /venda/7 · Authorization: Bearer ...
    A->>A: valida assinatura e expiração do token
    A->>B: carrega o usuário e os perfis atuais
    A->>C: SecurityContext preenchido
    C->>P: @PreAuthorize("@acesso.podeLerVenda(#id)")
    P->>B: busca a venda e confere dono e perfil
    P-->>C: permitido
    C->>B: consulta
    C-->>N: 200 + corpo HAL
```

Duas decisões merecem registro:

- **Os perfis não são confiados ao token.** O JWT carrega os perfis na claim `perfis` só para consulta do cliente. A cada requisição o filtro relê os perfis atuais no banco, então retirar um perfil de um usuário vale imediatamente, sem esperar o token expirar.
- **Recurso inexistente e recurso proibido se confundem de propósito.** Para um id que não existe, só quem teria acesso total passa pela autorização e recebe 404; os demais recebem 403. Assim a API não revela quais ids existem.

### Respostas e erros

- Coleções e entidades seguem o formato **HAL** (Spring HATEOAS). Uma coleção chega em `_embedded.<nome>List`, e o campo some quando a lista está vazia.
- Violação de integridade do banco (campo obrigatório ausente, valor duplicado em coluna única) vira `409 Conflict` em JSON. Recusas de regra de negócio (`ResponseStatusException`) mantêm o motivo no mesmo formato: `{ "status": 400, "erro": "..." }`.
- Sem token válido, as rotas protegidas respondem `401`; com token mas sem permissão, `403`.
- As listas **não são paginadas** na API. Busca, filtro, ordenação e paginação acontecem no cliente, o que é um limite conhecido para volumes grandes.

### Observabilidade

| Recurso | Detalhe |
|---|---|
| Health check | `GET /actuator/health` (público); o grupo `readiness` inclui o banco |
| Info | `GET /actuator/info` (público) |
| Métricas | Micrometer com registro Prometheus; só é exposto se `MANAGEMENT_ENDPOINTS_INCLUDE` incluir `prometheus`, e os endpoints além de saúde exigem o perfil ADMINISTRADOR |
| Logs | JSON no formato ECS em produção, com `X-Request-Id` por requisição |
| Encerramento | Graceful shutdown com 20 s de tolerância |

## Modelo de dados

```mermaid
erDiagram
    EMPRESA ||--o| ENDERECO : possui
    EMPRESA ||--o{ TELEFONE : possui
    EMPRESA ||--o{ USUARIO : "reúne"
    EMPRESA ||--o{ MERCADORIA : estoca
    EMPRESA ||--o{ SERVICO : oferece
    EMPRESA ||--o{ VENDA : registra

    USUARIO ||--o| ENDERECO : mora
    USUARIO ||--o{ TELEFONE : tem
    USUARIO ||--o{ EMAIL : tem
    USUARIO ||--o{ DOCUMENTO : tem
    USUARIO ||--o{ CREDENCIAL : "acessa com"
    USUARIO ||--o{ MERCADORIA : "fornece"
    USUARIO ||--o{ VEICULO : "é dono de"

    CREDENCIAL ||--o| CREDENCIAL_USUARIO_SENHA : "é (herança)"
    CREDENCIAL ||--o| CREDENCIAL_CODIGO_BARRA : "é (herança)"

    VENDA }o--|| USUARIO : cliente
    VENDA }o--|| USUARIO : funcionario
    VENDA }o--o| VEICULO : atende
    VENDA }o--o{ MERCADORIA : contém
    VENDA }o--o{ SERVICO : contém

    USUARIO {
        bigint id PK
        string nome
        string nome_social
        set perfis "ADMINISTRADOR, GERENTE, VENDEDOR, CLIENTE, FORNECEDOR"
    }
    VENDA {
        bigint id PK
        string identificacao UK
        timestamp cadastro
    }
    VEICULO {
        bigint id PK
        string tipo "HATCH, SEDA, SUV, PICKUP, SW"
        string modelo
        string placa
    }
```

O desenho completo, com todas as tabelas de associação, está em [BANCO-DE-DADOS.md](BANCO-DE-DADOS.md). Valores monetários (`mercadoria.valor`, `servico.valor`) usam `DOUBLE PRECISION`; para um sistema financeiro real, vale migrar para `NUMERIC` em uma nova migração.

Regras de negócio que o código impõe nas vendas:

- uma venda precisa de ao menos uma mercadoria ou um serviço;
- venda com serviço exige o veículo atendido;
- o cliente deve ter o perfil `CLIENTE`, e o funcionário, `ADMINISTRADOR`, `GERENTE` ou `VENDEDOR`;
- uma mercadoria, serviço, usuário ou venda pertence a **uma** empresa por vez (a associação a uma segunda empresa responde `409`).

## Frontend

```text
frontend/src/
├── main.tsx · App.tsx           ponto de entrada e rotas (code splitting por rota)
├── lib/                         api (axios + interceptores), sessão, permissões, HAL, formatação
├── components/
│   ├── ui/                      botões, tabelas, diálogos, formulários, toasts, gráficos de apoio
│   └── layout/                  casca do app, navegação, paleta de comandos, tema, status da API
├── features/
│   ├── auth/                    login e guardas de rota (RequireAuth, RequirePermission)
│   ├── dashboard/               visão do administrador/gerente e visão restrita
│   ├── resources/               cadastros: empresas, clientes, funcionários, fornecedores,
│   │                            veículos, mercadorias, serviços e vendas
│   ├── reports/                 relatórios por período e exportação CSV
│   ├── api-explorer/            cliente de requisições com histórico e cURL
│   └── settings/ · errors/      configurações, 403 e 404
└── types/api.ts                 tipos do contrato com a API
```

- **Estado do servidor** com TanStack Query; formulários com React Hook Form e validação Zod.
- **Coleções HAL** passam por `extractList()`, que trata o campo `_embedded` ausente quando a lista está vazia.
- **API Explorer** lê `GET /sistema/endpoints`, que lista os endpoints reais da aplicação (método, caminho, parâmetros e regra de acesso) a partir do mapeamento do Spring MVC. Nenhuma rota é cadastrada à mão, então a lista não envelhece.
- **URL da API** é resolvida nesta ordem: `config.js` em tempo de execução (imagem Docker) → `VITE_API_URL` em tempo de build → `/api` no desenvolvimento. Sem nenhuma das três em produção, o app avisa que a API não foi configurada.
