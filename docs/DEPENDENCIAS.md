# Auditoria de dependências

Atualizada em 27/11/2026 (antes: 22/11/2026) com `npm audit --omit=dev` (0 vulnerabilidades) e `npm outdated`.
O backend **não pôde ser compilado nem auditado no ambiente de desenvolvimento** (Maven Central inacessível): a auditoria
Maven roda no CI (`dependency-check`, não bloqueante sem chave NVD) e o Dependabot cobre Maven, npm, Actions e Docker.

## Backend (Autobots4 -> versão atual)

| Dependência | Antes | Agora | Motivo / compatibilidade |
|---|---|---|---|
| Spring Boot parent | 4.1.2 | 4.1.2 | Já era a linha atual; mantida. |
| Java | 27 | 27 | Mantido. Observação: não é LTS (a LTS é a 25); para produção de longo prazo avalie baixar `java.version` para 25 — o código não usa recursos exclusivos do 27. |
| spring-boot-starter-actuator | — | Boot 4.1.2 | Health checks (`/actuator/health`) para Render e Docker. |
| micrometer-registry-prometheus | — | gerenciada pelo Boot | Métricas; endpoint só exposto se `MANAGEMENT_ENDPOINTS_INCLUDE` incluir `prometheus`. |
| spring-boot-starter-flyway + flyway-database-postgresql | — | gerenciadas pelo Boot | Migrations versionadas; o banco nunca é recriado. |
| postgresql (JDBC) | — | gerenciada pelo Boot | Persistência de produção. |
| h2 | runtime | runtime (só perfil dev/testes) | Não é usado em produção. |
| spring-boot-h2console | presente | **removida** | Console do H2 não pode existir em produção. |

## Frontend (novo)

| Dependência | Versão | Papel |
|---|---|---|
| react / react-dom | 19.3.1 | UI |
| vite / @vitejs/plugin-react | 8.4 / 6.3 | build e dev server |
| typescript | 6.0.3 | **Pendência:** a 7.x existe, mas `typescript-eslint` ainda limita TS < 6.1; manter 6.0.x até o plugin suportar. |
| tailwindcss + @tailwindcss/vite | 4.3 | estilos com tokens de design |
| react-router | 8.5.3 | rotas, guardas |
| @tanstack/react-query | 5.108 | cache e estado de servidor |
| react-hook-form + zod + @hookform/resolvers | 7.92 / 4.6 / 7.0 | formulários validados |
| axios | 1.21 | HTTP com interceptores |
| recharts | 3.11 | gráficos (carregado sob demanda) |
| motion | 14 | animações (`prefers-reduced-motion` respeitado) |
| @radix-ui/* | dialog, dropdown, tabs, tooltip | primitivas acessíveis |
| lucide-react | 1.82 | ícones (sem emojis) |
| vitest, Testing Library, Playwright | 5.1 / 16 / 1.65 | testes |
| @types/node | 26 | Alinhado ao Node 26 do CI/Docker. |

Nenhuma biblioteca beta/alpha/RC é usada. Nada foi instalado "por precaução": cada item acima é importado no código.
Removidos: nenhuma dependência do frontend foi retirada (projeto novo); no backend, o console H2.

## CI / infraestrutura (27/11/2026)

| Item | Antes | Agora |
|---|---|---|
| actions/checkout | v4 | v6 |
| actions/setup-java | v4 | v6 |
| actions/setup-node | v4 | v7 |
| actions/upload-artifact | v4 | v7 |
| PostgreSQL (CI e docker compose) | 17 | 19 (volume montado em `/var/lib/postgresql`; volumes de dev criados com versões anteriores precisam ser recriados: `docker compose down -v`) |
| Node (CI, Dockerfile, `engines`) | 24 | 26 |

Não alterados: Spring Boot 4.1.2, Java 27, Maven wrapper 3.10.1 (o Maven Central ficou inacessível na sessão, então o backend não foi recompilado; confira o CI).
