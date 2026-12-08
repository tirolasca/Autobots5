# Banco de dados

O Autobots usa **PostgreSQL**. Em produção ele roda no **Neon**; em desenvolvimento e nos testes de unidade, no **H2** em memória.

| Ambiente | Banco | Como o schema nasce |
|---|---|---|
| Produção (Render + Neon) | PostgreSQL 19 | Flyway (`db/migration`); Hibernate só **valida** (`ddl-auto=validate`) |
| `docker compose` | PostgreSQL 19 (`postgres:19-alpine`) | Flyway, igual à produção |
| CI | PostgreSQL 19 (service container) | Flyway + validação do Hibernate |
| Desenvolvimento local (`dev`) e testes | H2 em memória | Hibernate (`ddl-auto=update`); Flyway desligado |

> [!NOTE]
> **Mesma versão em todos os ambientes.** Produção, compose e CI usam PostgreSQL **19**. O projeto do Neon é fixo na versão escolhida na criação: para mudar de major é preciso criar outro projeto e migrar os dados (foi o que se fez de 18 para 19 em 08/12/2026, quando o banco só tinha o admin inicial). Alterar o host exige trocar `DATABASE_URL` no `render.yaml` e `DB_PASSWORD` no painel do Render.

## Neon

Estado verificado em 08/12/2026:

| Item | Valor |
|---|---|
| Projeto | `Autobots` (PostgreSQL 19) |
| Região | AWS `us-west-2` (mesma costa do Render em Oregon, o que mantém a latência baixa) |
| Versão | PostgreSQL 19.0 |
| Branch | `production` (padrão e único) |
| Banco / papel | `neondb` / `neondb_owner` |
| Compute | Autoscaling entre 0,25 e 2 CU (configuração do projeto) |
| Histórico para restauração | 6 horas (`history_retention_seconds = 21600`): é a janela em que dá para restaurar o banco a um instante anterior |
| Conexão usada pela API | Host direto (sem `-pooler`), TLS obrigatório (`sslmode=require`) |

### Como a API se conecta

A API recebe a conexão por variáveis de ambiente (`application-prod.properties`):

```properties
spring.datasource.url=${DATABASE_URL:jdbc:postgresql://${DB_HOST:localhost}:${DB_PORT:5432}/${DB_NAME:autobots}}
spring.datasource.username=${DB_USERNAME}
spring.datasource.password=${DB_PASSWORD}
```

O Neon mostra a string de conexão no formato `postgresql://usuario:senha@host/banco`. O driver JDBC **não** aceita usuário e senha embutidos desse jeito; separe em três variáveis:

| Variável | Exemplo (sem segredos) |
|---|---|
| `DATABASE_URL` | `jdbc:postgresql://<host-do-neon>:5432/neondb?sslmode=require` |
| `DB_USERNAME` | `neondb_owner` |
| `DB_PASSWORD` | a senha do papel (guarde só no painel do Render) |

O pool do Hikari é pequeno de propósito (`DB_POOL_SIZE`, padrão 5), com `keepalive` de 2 minutos e `max-lifetime` de 9 minutos, porque bancos em planos gratuitos têm poucas conexões e derrubam as ociosas.

> [!IMPORTANT]
> A senha do banco nunca deve entrar no repositório. No `render.yaml` ela está como `sync: false`, ou seja, é preenchida no painel do Render.

## Migrações (Flyway)

O banco **nunca é recriado**. Todo o schema vem de scripts versionados em `backend/src/main/resources/db/migration/`.

| Versão | Descrição | Estado no Neon |
|---|---|---|
| `V1__schema_inicial.sql` | Todas as tabelas, chaves e índices | Aplicada com sucesso |

Regras de ouro:

1. **Nunca edite uma migração já aplicada.** O Flyway guarda o checksum e a validação falha. Crie uma nova (`V2__descricao.sql`, `V3__...`).
2. Uma migração por mudança lógica, com nome que diga o que faz (`V2__adiciona_status_a_venda.sql`).
3. Mudou uma entidade JPA? Escreva a migração correspondente **na mesma PR**. Como o Hibernate valida o schema, uma divergência impede a API de subir.
4. `spring.flyway.clean-disabled=true` em produção: o comando `clean`, que apagaria tudo, está bloqueado.
5. Teste contra um PostgreSQL real antes de publicar: `./mvnw verify` com `DATABASE_URL`, `DB_USERNAME` e `DB_PASSWORD` apontando para um Postgres local, como o do compose, roda `PostgresMigracaoTests`.

Exemplo de nova migração:

```sql
-- V2__adiciona_observacao_a_venda.sql
ALTER TABLE venda ADD COLUMN observacao VARCHAR(500);
```

Para consultar o histórico direto no banco:

```sql
SELECT installed_rank, version, description, success, installed_on
FROM flyway_schema_history
ORDER BY installed_rank;
```

## Tabelas

O schema tem **26 tabelas de domínio** (mais `flyway_schema_history`). Os nomes seguem a estratégia padrão do Spring Boot (camelCase para snake_case).

### Pessoas e acesso

| Tabela | Função |
|---|---|
| `usuario` | Pessoa ou entidade do sistema: nome, nome social, endereço |
| `usuario_perfis` | Perfis do usuário (`ADMINISTRADOR`, `GERENTE`, `VENDEDOR`, `CLIENTE`, `FORNECEDOR`) |
| `credencial` | Base das credenciais: criação, último acesso, inativo |
| `credencial_usuario_senha` | Herança da credencial: `nome_usuario` (único) e `senha` (hash BCrypt) |
| `credencial_codigo_barra` | Herança da credencial: código de barras (único) |
| `usuario_credenciais`, `usuario_telefones`, `usuario_emails`, `usuario_documentos`, `usuario_mercadorias` | Associações do usuário (cada item pertence a um único usuário) |
| `endereco`, `telefone`, `email`, `documento` | Dados de contato; `documento.numero` é único |

### Negócio

| Tabela | Função |
|---|---|
| `empresa` | Razão social, nome fantasia, data de cadastro, endereço |
| `empresa_usuarios`, `empresa_mercadorias`, `empresa_servicos`, `empresa_vendas`, `empresa_telefones` | Associações da empresa; cada item pertence a **uma** empresa |
| `mercadoria` | Nome, descrição, quantidade, valor, fabricação, validade, cadastro |
| `servico` | Nome, descrição, valor |
| `veiculo` | Tipo, modelo, placa, proprietário |
| `venda` | Identificação (única), data, cliente, funcionário, veículo |
| `venda_mercadorias`, `venda_servicos` | Itens da venda (chave composta) |

### Índices

Criados para os relatórios e para as chaves estrangeiras mais consultadas: `venda(cadastro)`, `venda(cliente_id)`, `venda(funcionario_id)`, `venda(veiculo_id)`, `veiculo(proprietario_id)`, `veiculo(placa)`, `usuario_perfis(usuario_id)`, os `empresa_*(empresa_id)` e os itens de venda por mercadoria e serviço.

## Dados iniciais

| Perfil | O que acontece na primeira subida |
|---|---|
| `prod` | Nada de dados de negócio. Se o banco não tem **nenhum usuário** e `BOOTSTRAP_ADMIN_USER` e `BOOTSTRAP_ADMIN_PASSWORD` (mínimo de 12 caracteres) estão definidos, cria o primeiro ADMINISTRADOR |
| `prod` + `APP_DEMO_DATA_ENABLED=true` | Além disso, e só com as tabelas de negócio vazias, cria uma empresa demonstrativa fictícia (10 clientes, 4 atendentes, 3 fornecedores, 15 mercadorias, 8 serviços, 10 veículos, 20 vendas). Não cria senhas nem documentos. Use somente em ambiente de demonstração |
| `dev` e testes | Carrega uma empresa de exemplo com um usuário de cada perfil (veja [DESENVOLVIMENTO.md](DESENVOLVIMENTO.md)). **Nunca** roda em produção: as senhas são públicas |

## Limitações conhecidas

- Valores monetários usam `DOUBLE PRECISION`. Para dinheiro, `NUMERIC(12,2)` evita erros de arredondamento; seria uma migração nova mais a troca do tipo nas entidades.
- Datas são `TIMESTAMP(6)` sem fuso. A API trata o período dos relatórios no fuso de `APP_TIMEZONE`.
- O H2 do perfil `dev` usa `ddl-auto=update`, então ele não pega divergências com o Flyway. Quem as pega é o teste de migração no PostgreSQL do CI.
