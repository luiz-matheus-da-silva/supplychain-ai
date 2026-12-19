# SupplyChain AI

Plataforma de inteligência logística que analisa o desempenho de entregas de
e-commerce a partir do **Brazilian E-Commerce Public Dataset by Olist**, um
recorte histórico e anonimizado de pedidos feitos no Brasil.

O sistema calcula indicadores (volume de pedidos, faturamento, atrasos, notas
de avaliação) com consultas SQL controladas e, como camada de IA, usa um modelo
local (Ollama) para transformar esses indicadores em um diagnóstico estruturado
com nível de risco, evidências e recomendações.

> Os cálculos oficiais são feitos pela aplicação, não pelo modelo de IA. O modelo
> só interpreta números que já foram calculados.

> **Projeto educacional e sem fins comerciais.** Os dados vêm do _Brazilian
> E-Commerce Public Dataset by Olist_ (Kaggle), licenciado sob
> [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/): uso não
> comercial, com atribuição e compartilhamento pela mesma licença. O dataset
> **não** está neste repositório; veja [`docs/dados`](docs/dados/README.md) para
> baixá-lo. O código é distribuído sob a licença [MIT](LICENSE), que não se
> estende aos dados.

---

## Sumário

- [Arquitetura](#arquitetura)
- [Estrutura do repositório](#estrutura-do-repositório)
- [Stack](#stack)
- [Como executar](#como-executar)
- [Scripts úteis](#scripts-úteis)
- [API HTTP](#api-http)
- [Módulo de IA (LangGraph)](#módulo-de-ia-langgraph)
- [Testes e qualidade](#testes-e-qualidade)
- [Documentação complementar](#documentação-complementar)

---

## Arquitetura

O backend segue **Clean Architecture** (também chamada de arquitetura em camadas
ou hexagonal). A regra principal: **as dependências apontam para dentro**. A
camada de domínio/aplicação não conhece banco, HTTP nem modelo de IA.

```
presentation  ──►  application  ◄──  infrastructure
(HTTP, Fastify)    (casos de uso,     (PostgreSQL, Ollama,
                    portas, grafos)    CSV, configuração)
```

| Camada         | Pasta (`apps/api/src`) | Responsabilidade                                                                         |
| -------------- | ---------------------- | ---------------------------------------------------------------------------------------- |
| Presentation   | `presentation/`        | Rotas HTTP, validação de query com Zod, mapeamento de DTOs                               |
| Application    | `application/`         | Casos de uso, modelos, **portas** (interfaces) e fluxos de IA                            |
| Infrastructure | `infrastructure/`      | Implementações das portas: repositórios Postgres, clientes Ollama, importação do dataset |
| Scripts        | `scripts/`             | Comandos de linha de comando (importação, validação, testes manuais)                     |

### Princípios SOLID aplicados

- **S (Responsabilidade única):** cada caso de uso faz uma coisa (`GetDeliveryMetrics`),
  cada nó de grafo faz uma etapa (coletar ou analisar).
- **O (Aberto/fechado):** trocar o modelo de IA ou o banco não exige mudar a regra de negócio;
  basta criar outra implementação da porta.
- **L (Substituição de Liskov):** qualquer implementação de `AnalyticsRepository` ou
  `DeliveryAnalysisChain` pode substituir a original (é o que permite usar dados falsos em testes).
- **I (Segregação de interfaces):** cada porta expõe só o que o consumidor precisa.
- **D (Inversão de dependência):** a aplicação define as portas; a infraestrutura as implementa.
  As rotas e os grafos recebem dependências por parâmetro (injeção de dependência).

---

## Estrutura do repositório

```
supplychain-ai/
├── apps/
│   ├── api/                     # Backend Fastify + Drizzle + LangGraph
│   │   └── src/
│   │       ├── application/     # Regras de negócio, portas e grafos de IA
│   │       ├── infrastructure/  # Postgres, Ollama, importação do dataset, config
│   │       ├── presentation/    # Rotas HTTP, schemas e mappers
│   │       ├── scripts/         # Comandos CLI (import, validação, testes de IA)
│   │       └── main.ts          # Ponto de entrada do servidor
│   └── web/                     # Frontend React + Vite + Tailwind + shadcn/ui
├── packages/
│   └── shared/                  # Constantes compartilhadas entre apps
├── data/olist/raw/              # CSVs do dataset (não versionados)
├── docs/langgraph/              # Tutorial didático de LangGraph
├── docker-compose.yml           # PostgreSQL local
└── drizzle.config.ts            # Configuração de migrations
```

---

## Stack

**Backend (`apps/api`)**

- Node.js + TypeScript (ESM)
- Fastify 5 (HTTP) e `@fastify/cors`
- Drizzle ORM + `pg` (PostgreSQL 17)
- Zod 4 (validação de entrada e de saída de IA)
- LangChain (`@langchain/core`, `@langchain/ollama`) e LangGraph (`@langchain/langgraph`)
- Ollama (modelo de linguagem local)
- Vitest (testes)

**Frontend (`apps/web`)**

- React 19, React Router 7, TanStack Query
- Vite, Tailwind CSS 4, shadcn/ui (Radix UI), Recharts

---

## Como executar

### Pré-requisitos

- Node.js (versão LTS recente) e npm
- Docker (para o PostgreSQL)
- [Ollama](https://ollama.com) com um modelo instalado (opcional, só para a camada de IA)
- Os CSVs do dataset Olist em `data/olist/raw/`

### Passo a passo

```bash
# 1. Instale as dependências de todo o monorepo
npm install

# 2. Crie o arquivo de ambiente a partir do modelo
cp .env.example .env        # no Windows: copy .env.example .env
#    Ajuste DATABASE_URL, JWT_SECRET e, se for usar IA, OLLAMA_MODEL.

# 3. Suba o PostgreSQL
docker compose up -d

# 4. Aplique as migrations
npm run db:migrate

# 5. Importe o dataset (carrega os CSVs no banco)
npm run import:dataset --workspace apps/api

# 6. Inicie a API (http://localhost:3000)
npm run dev:api

# 7. Em outro terminal, inicie o frontend (http://localhost:5173)
npm run dev:web
```

Variáveis de ambiente principais (detalhes em `.env.example`):

| Variável               | Para que serve                                             |
| ---------------------- | ---------------------------------------------------------- |
| `DATABASE_URL`         | String de conexão com o PostgreSQL                         |
| `API_PORT`, `API_HOST` | Endereço do servidor HTTP                                  |
| `CORS_ORIGIN`          | Origem do frontend liberada no CORS                        |
| `OLLAMA_BASE_URL`      | URL do servidor Ollama                                     |
| `OLLAMA_MODEL`         | Nome do modelo usado pelos grafos de IA                    |
| `JWT_SECRET`           | Segredo reservado para autenticação (mínimo 16 caracteres) |
| `DATASET_PATH`         | Pasta com os CSVs do dataset                               |

---

## Scripts úteis

Scripts da raiz (`package.json`):

| Comando                                            | Ação                                  |
| -------------------------------------------------- | ------------------------------------- |
| `npm run dev:api`                                  | Sobe a API em modo de desenvolvimento |
| `npm run dev:web`                                  | Sobe o frontend                       |
| `npm run build:api`                                | Compila a API                         |
| `npm run typecheck`                                | Verifica tipos em todos os workspaces |
| `npm run lint`                                     | Executa o oxlint                      |
| `npm run format`                                   | Formata o código com Prettier         |
| `npm run db:generate` / `db:migrate` / `db:studio` | Migrations e painel do Drizzle        |

Scripts da API (`apps/api/package.json`):

| Comando                                                                             | Ação                                                             |
| ----------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| `npm test --workspace apps/api`                                                     | Executa os testes (Vitest)                                       |
| `npm run import:dataset`                                                            | Importa os CSVs do Olist                                         |
| `npm run validate:dataset` / `count:dataset` / `validate:records`                   | Validações do dataset                                            |
| `npm run validate:integrity` / `validate:foreign-keys` / `validate:imported-counts` | Validações de integridade no banco                               |
| `npm run smoke:ollama`                                                              | Teste de fumaça: confirma que o Ollama responde                  |
| `npm run smoke:delivery-analysis`                                                   | Executa a cadeia de análise real (Ollama) com métricas simuladas |
| `npm run studio`                                                                    | Sobe o servidor do LangGraph para visualizar o grafo no Studio   |

Os scripts ficam agrupados por propósito em `apps/api/src/scripts/`:

- `dataset/`: importação, contagem, validações e diagnósticos dos CSVs e do banco.
- `ai/`: testes de fumaça que conversam com o modelo local.
- `shared/`: utilitários comuns (`runCli`), que tratam erro e fecham o pool do PostgreSQL.

---

## API HTTP

Base: `http://localhost:3000`. Todas as rotas de dados ficam sob `/api`.

| Método | Rota                                                                                    | Descrição                                                                                                               |
| ------ | --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| GET    | `/health`                                                                               | Status do serviço                                                                                                       |
| GET    | `/api/dashboard/summary?from=&to=`                                                      | Resumo: pedidos, receita, frete, ticket médio, atrasos e nota média                                                     |
| GET    | `/api/deliveries/metrics?from=&to=`                                                     | Métricas de entrega: entregues, no prazo, atrasados, taxa de atraso e tempo médio de entrega (dias)                     |
| GET    | `/api/orders?page=&limit=&search=&status=&from=&to=&sortBy=&sortOrder=`                 | Lista paginada e ordenável de pedidos                                                                                   |
| GET    | `/api/orders/:id`                                                                       | Detalhes de um pedido (itens, pagamentos, avaliações)                                                                   |
| GET    | `/api/products?page=&limit=&search=&category=&sortBy=&sortOrder=`                       | Lista paginada e ordenável de produtos                                                                                  |
| GET    | `/api/sellers?page=&limit=&search=&sellerId=&city=&state=&from=&to=&sortBy=&sortOrder=` | Lista paginada e ordenável de vendedores                                                                                |
| GET    | `/api/categories?page=&limit=&search=&from=&to=&sortBy=&sortOrder=`                     | Categorias com produtos, pedidos, receita e taxa de atraso no período (pedido conta uma vez por categoria)              |
| POST   | `/api/ai/delivery-analysis`                                                             | Executa o grafo de IA e devolve `{ metrics, breakdowns, sufficiency, analysis, degraded }` (`breakdowns` traz UF do cliente e rota UF→UF). Corpo opcional: `{ "from": "YYYY-MM-DD", "to": "YYYY-MM-DD" }` |
| POST   | `/api/ai/seller-analysis`                                                               | Executa o grafo de IA de um vendedor e devolve `{ metrics, insights, sufficiency, analysis, degraded }` (`insights` traz a comparação com os outros vendedores, a distribuição das notas, a nota por prazo e a tendência por trimestre, calculadas em código; é `null` com amostra insuficiente e continua na resposta quando a IA degrada) |
| POST   | `/api/ai/demand-analysis`                                                               | Compara a demanda de dois períodos explícitos (`{ current, comparison, category? }`, dias inclusivos) e devolve `{ category, totals, variations, sufficiency, analysis, degraded }` (`variations` traz variações, ranking de categorias, mix, série mensal e contexto, calculados em código, nunca previsão; é `null` com amostra insuficiente e continua quando a IA degrada). 404 `CATEGORY_NOT_FOUND` |

O endpoint de IA depende do Ollama (`OLLAMA_MODEL`). Sem a configuração, responde `503 AI_NOT_CONFIGURED`
e o restante da API continua funcionando. Detalhes em [`docs/langgraph/08-endpoint-http.md`](docs/langgraph/08-endpoint-http.md).

Datas usam o formato `YYYY-MM-DD`. O parâmetro `to` é **inclusivo** no dia informado
(a consulta usa internamente um limite final exclusivo).

Todo erro tem o mesmo formato (`{ "error": { "code", "message", "details", "requestId" } }`) e nunca expõe stack trace.
A documentação interativa (OpenAPI/Swagger) fica em `http://localhost:3000/docs`. Convenções completas, métricas oficiais e
rastreio por `x-request-id` em [`docs/api/README.md`](docs/api/README.md).

---

## Módulo de IA (LangGraph)

O fluxo de análise de entregas é um **grafo de estados** com duas etapas:

```
START ─► collect_delivery_metrics ─► analyze_delivery_metrics ─► END
         (consulta o PostgreSQL)      (chama o Ollama com saída estruturada)
```

- `application/ai/delivery-analysis/`: estado, nós, grafo e schema da saída.
- `application/ai/ports/`: contrato `DeliveryAnalysisChain` que o grafo usa.
- `infrastructure/ai/`: prompt, cadeia LangChain e cliente Ollama.

O grafo é exposto por `POST /api/ai/delivery-analysis` e também pode ser executado
pelo script `npm run smoke:delivery-analysis`. A montagem das dependências reais
(PostgreSQL, Ollama, chain e grafo) fica em `apps/api/src/composition/`. Para ver os nós, as transições e o State no LangGraph Studio, use `npm run studio --workspace apps/api` ([guia](docs/langgraph/09-langgraph-studio.md)). O passo a passo da construção está em
[`docs/langgraph/`](docs/langgraph/README.md) e o mapa dos arquivos em
[`apps/api/src/application/ai/delivery-analysis/README.md`](apps/api/src/application/ai/delivery-analysis/README.md).

---

## Testes e qualidade

- Testes unitários do backend com Vitest (`npm test --workspace apps/api`), em
  `apps/api/tests/`, espelhando a estrutura de `src/`. Dublês reutilizáveis ficam em
  `tests/support/fakes/` e dados de exemplo em `tests/support/fixtures/`. Os testes
  não precisam de Ollama. Os testes de integração em `tests/integration/infrastructure/` usam um
  PostgreSQL real num banco `*_test` (criado sozinho; nunca toca o banco de desenvolvimento) e são
  pulados se o Docker estiver desligado. O typecheck (`npm run typecheck --workspace apps/api`)
  também cobre a pasta `tests/`.
- Testes do frontend em `apps/web/src/test` (`npm test --workspace apps/web`).
- Tipos: `npm run typecheck`.
- Estilo: Prettier (`.prettierrc.json`) e oxlint (`.oxlintrc.json`).

---

## Documentação complementar

- [`docs/langgraph/README.md`](docs/langgraph/README.md): tutorial didático de LangGraph e LangChain, com o grafo deste projeto como exemplo.
- [`docs/api/README.md`](docs/api/README.md): convenções da API (erros, request id, ordenação), métricas oficiais e OpenAPI.
- [`docs/dados/README.md`](docs/dados/README.md): origem do dataset, procedimento de carga e histórico de importações.
- [`docs/roadmap/README.md`](docs/roadmap/README.md): todo list por Sprints com o estado atual.
- [`docs/especificacao/README.md`](docs/especificacao/README.md): especificação de requisitos (RF/RNF), regras de negócio, arquitetura, workflows de IA e checklist de entrega.
- [`apps/web/README.md`](apps/web/README.md): decisões do frontend.
