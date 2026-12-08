# API

Referência dos endpoints da API REST do Autobots. O catálogo abaixo foi montado a partir dos controladores; para a lista **sempre atual**, chame `GET /sistema/endpoints` (autenticado), que a gera em tempo de execução a partir do mapeamento do Spring MVC. É o mesmo endpoint que alimenta o API Explorer do front-end.

- **Base URL (produção):** `https://autobots-api-ro4c.onrender.com`
- **Base URL (local):** `http://localhost:8080`
- **Formato:** JSON; entidades e coleções seguem o padrão **HAL** (Spring HATEOAS).
- **Autenticação:** `Authorization: Bearer <token>`, obtido em `POST /login`.

## Primeiros passos

```bash
API=https://autobots-api-ro4c.onrender.com

# 1. login
TOKEN=$(curl -s -X POST "$API/login" \
  -H 'Content-Type: application/json' \
  -d '{"nomeUsuario":"SEU_USUARIO","senha":"SUA_SENHA"}' | jq -r .token)

# 2. quem sou eu
curl -s "$API/sistema/eu" -H "Authorization: Bearer $TOKEN"

# 3. listar vendas visíveis para o meu perfil
curl -s "$API/venda/lista" -H "Authorization: Bearer $TOKEN"
```

Resposta do login:

```json
{
  "token": "eyJhbGciOiJIUzI1NiJ9...",
  "tipo": "Bearer",
  "expiraEmSegundos": 3600,
  "usuario": { "id": 1, "nome": "Administrador", "nomeUsuario": "admin", "perfis": ["ADMINISTRADOR"] }
}
```

> [!NOTE]
> Em um serviço gratuito hibernado, a primeira chamada pode levar bem mais que as seguintes enquanto o container acorda.

## Convenções

| Tema | Regra |
|---|---|
| Rotas de recurso | `GET /<recurso>/lista`, `GET /<recurso>/{id}`, `POST /<recurso>/cadastro`, `PUT /<recurso>/atualizar`, `DELETE /<recurso>/excluir/{id}` |
| Atualização | `PUT /atualizar` leva o `id` no corpo e altera só os campos informados |
| Referências | Relações entram no corpo apenas pelo `id`: `"cliente": { "id": 3 }` |
| Datas | ISO-8601. Parâmetros de período usam `yyyy-MM-dd` |
| Coleções HAL | Chegam em `_embedded.<nome>List`; o campo some quando a lista está vazia |
| Listas | Sem paginação no servidor |
| Cabeçalho de rastreio | `X-Request-Id` (aceito e devolvido; gerado se ausente) |

### Códigos de resposta

| Código | Quando |
|---|---|
| `200` / `201` | Sucesso |
| `400` | Corpo inválido ou regra de negócio violada (a mensagem vem em `erro`) |
| `401` | Sem token, token inválido ou expirado |
| `403` | Token válido, mas o perfil não pode fazer a operação |
| `404` | Recurso inexistente (para quem tem acesso total; os demais recebem `403`) |
| `429` | Só em `/login`: muitas tentativas que falharam; veja `Retry-After` (segundos) |
| `409` | Valor duplicado em campo único, campo obrigatório ausente, ou item já associado a outra empresa |

Formato dos erros:

```json
{ "status": 409, "erro": "Violação de integridade dos dados", "detalhe": "..." }
```

## Endpoints

Legenda de acesso: **ADM** = ADMINISTRADOR, **GER** = GERENTE, **VEN** = VENDEDOR, **CLI** = CLIENTE.

### Públicos e de sistema

| Método | Caminho | Acesso | Descrição |
|---|---|---|---|
| `POST` | `/login` | público | Troca `nomeUsuario` e `senha` por um JWT |
| `GET` | `/actuator/health` | público | Saúde da aplicação (`{"status":"UP"}`) |
| `GET` | `/actuator/info` | público | Nome e versão |
| `GET` | `/sistema/eu` | autenticado | Id, nome e perfis do usuário do token |
| `GET` | `/sistema/endpoints` | autenticado | Catálogo dos endpoints reais, com regra de acesso |

Os demais endpoints do Actuator (como `metrics`, quando habilitados) exigem ADM.

### Empresas (`/empresa`), acesso: ADM

| Método | Caminho | Descrição |
|---|---|---|
| `GET` | `/empresa/lista` · `/empresa/{id}` | Lista e detalhe |
| `POST` | `/empresa/cadastro` | Cria |
| `PUT` | `/empresa/atualizar` | Atualiza |
| `DELETE` | `/empresa/excluir/{id}` | Exclui |
| `GET` `POST` `PUT` `DELETE` | `/empresa/{empresaId}/endereco` (`/cadastro`, `/atualizar`, `/excluir`) | Endereço da empresa |
| `GET` `POST` `PUT` `DELETE` | `/empresa/{empresaId}/telefone` (`/lista`, `/{id}`, `/cadastro`, `/atualizar`, `/excluir/{id}`) | Telefones |

**Associações** (a empresa referencia itens já cadastrados em outros recursos):

| Método | Caminho | Descrição |
|---|---|---|
| `GET` | `/empresa/{empresaId}/{mercadoria\|servico\|usuario\|venda}/lista` | Itens associados |
| `PUT` | `/empresa/{empresaId}/{mercadoria\|servico\|usuario\|venda}/{filhoId}` | Associa o item; `409` se já pertence a outra empresa |
| `DELETE` | `/empresa/{empresaId}/{mercadoria\|servico\|usuario\|venda}/{filhoId}` | Desassocia; `404` se não estava associado |

### Usuários (`/usuario`)

Usuários cobrem todos os perfis (cliente, funcionário, fornecedor...). Quem pode ver ou alterar cada um depende dos perfis do alvo, conforme [AUTENTICACAO.md](AUTENTICACAO.md).

| Método | Caminho | Acesso | Descrição |
|---|---|---|---|
| `GET` | `/usuario/lista` | autenticado | Só os usuários que o chamador pode ver (ele mesmo e os que gerencia) |
| `GET` | `/usuario/{id}` | o próprio ou quem gerencia o perfil | Detalhe |
| `POST` | `/usuario/cadastro` | quem pode gerenciar **todos** os perfis informados | Cria; exige ao menos um perfil |
| `PUT` | `/usuario/atualizar` | quem gerencia o alvo **e** os perfis novos | Atualiza (impede escalar privilégio) |
| `DELETE` | `/usuario/excluir/{id}` | quem gerencia o alvo | Exclui |

Subrecursos do usuário, todos sob `/usuario/{usuarioId}/...`:

| Subrecurso | Operações | Leitura | Escrita |
|---|---|---|---|
| `/credencial` | `lista`, `{id}`, `cadastro`, `atualizar`, `excluir/{id}` | quem pode ler o usuário | quem gerencia o usuário |
| `/documento` | idem | idem | idem |
| `/email` | idem | idem | idem |
| `/telefone` | idem | idem | idem |
| `/endereco` | `GET`, `cadastro`, `atualizar`, `excluir` (um endereço por usuário) | idem | idem |
| `/mercadoria` | `lista`, `PUT /{filhoId}`, `DELETE /{filhoId}`: mercadorias que o usuário (fornecedor) fornece | ADM, GER, VEN | ADM, GER |

### Mercadorias (`/mercadoria`) e serviços (`/servico`)

| Método | Caminho | Acesso |
|---|---|---|
| `GET` | `/mercadoria/lista` · `/mercadoria/{id}` · `/servico/lista` · `/servico/{id}` | ADM, GER, VEN |
| `POST` | `/mercadoria/cadastro` · `/servico/cadastro` | ADM, GER |
| `PUT` | `/mercadoria/atualizar` · `/servico/atualizar` | ADM, GER |
| `DELETE` | `/mercadoria/excluir/{id}` · `/servico/excluir/{id}` | ADM, GER |

### Veículos (`/veiculo`)

| Método | Caminho | Acesso |
|---|---|---|
| `GET` | `/veiculo/lista` | autenticado: a equipe vê todos; o cliente vê só os seus |
| `GET` | `/veiculo/{id}` | equipe, ou o dono do veículo |
| `POST` `PUT` `DELETE` | `/veiculo/cadastro` · `/veiculo/atualizar` · `/veiculo/excluir/{id}` | ADM, GER, VEN |

### Vendas (`/venda`)

| Método | Caminho | Acesso |
|---|---|---|
| `GET` | `/venda/lista` | autenticado: ADM e GER veem todas; VEN as suas; CLI as que comprou |
| `GET` | `/venda/{id}` | mesma regra da lista |
| `POST` | `/venda/cadastro` | ADM e GER; VEN só em seu próprio nome |
| `PUT` | `/venda/atualizar` | ADM, GER |
| `DELETE` | `/venda/excluir/{id}` | ADM, GER |

Corpo de exemplo para criar uma venda:

```json
{
  "identificacao": "V-2026-0001",
  "cliente": { "id": 3 },
  "funcionario": { "id": 1 },
  "veiculo": { "id": 1 },
  "mercadorias": [{ "id": 1 }],
  "servicos": [{ "id": 2 }]
}
```

Regras validadas pela API: ao menos uma mercadoria ou serviço; venda com serviço exige `veiculo`; `cliente` precisa ter o perfil CLIENTE; `funcionario`, um dos perfis ADMINISTRADOR, GERENTE ou VENDEDOR; `identificacao` é única.

### Relatórios (`/relatorio`), acesso: ADM e GER

| Método | Caminho | Parâmetros | Retorna |
|---|---|---|---|
| `GET` | `/relatorio/resumo` | `empresaId`, `inicio`, `fim`, `agrupamento` (todos opcionais) | Totais, indicadores, série temporal, distribuições e atividades recentes: alimenta o dashboard |
| `GET` | `/relatorio/empresa/{empresaId}/clientes` | | Clientes da empresa |
| `GET` | `/relatorio/empresa/{empresaId}/funcionarios` | | Funcionários da empresa |
| `GET` | `/relatorio/empresa/{empresaId}/catalogo` | `apenasDisponiveis` (padrão `true`) | Mercadorias e serviços à venda |
| `GET` | `/relatorio/empresa/{empresaId}/vendas` | `inicio`, `fim` (obrigatórios, `yyyy-MM-dd`) | Vendas no período, faturamento e itens vendidos |
| `GET` | `/relatorio/empresa/{empresaId}/veiculos` | | Veículos atendidos e quantidade de atendimentos |

O período dos relatórios usa o fuso configurado em `APP_TIMEZONE` (padrão `America/Sao_Paulo`), porque o servidor costuma rodar em UTC.

## CORS

A API só aceita chamadas de navegador das origens listadas em `CORS_ALLOWED_ORIGINS`; `*` é ignorado de propósito. Métodos liberados: `GET`, `POST`, `PUT`, `DELETE`, `OPTIONS`. Sem cookies: a autenticação é só pelo cabeçalho `Authorization`.
