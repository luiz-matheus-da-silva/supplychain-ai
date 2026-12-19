# 10 - Construindo o segundo grafo: análise de vendedor

Este capítulo mostra, na ordem, como o grafo de vendedores foi construído. É o roteiro do
capítulo 8 do guia ("Como pensar antes de criar qualquer grafo") aplicado a um caso real.
Os arquivos ficam em `apps/api/src/application/ai/seller-analysis/`.

## Passo 0 - Responder as perguntas antes de abrir o editor

| Pergunta           | Resposta                                                                            |
| ------------------ | ----------------------------------------------------------------------------------- |
| Objetivo           | Diagnosticar o desempenho de UM vendedor (volume, atraso, avaliação) com ressalvas. |
| Entradas           | `sellerId` (obrigatório) e período opcional.                                        |
| Saídas             | Indicadores + veredito da amostra + análise estruturada (ou `null`) + `degraded`.   |
| Dados entre etapas | `request`, `metrics`, `sufficiency`, `analysis`, `status`, `error`.                 |
| Decisões           | Volume insuficiente? Se sim, não chama a IA.                                        |
| O que pode falhar  | Vendedor inexistente, amostra pequena, modelo fora do ar, saída inválida.           |
| Como testar        | Repositório e chain falsos; um teste por caminho.                                   |

## Passo 1 - Schemas (o contrato)

- Entrada: `schemas/seller-analysis.request.schema.ts`. `sellerId` obrigatório; `to` > `from`.
- Saída do modelo: `schemas/seller-analysis.schema.ts`. Além de `summary`, `findings` e
  `recommendations`, tem `performanceLevel` (inclui `undetermined`) e `limitations`.

## Passo 2 - State

`seller-analysis.state.ts`. Cada campo é um canal com reducer de substituição:

```ts
request   -> o que foi pedido (obrigatório)
metrics   -> SellerListItem | null          (nó de coleta)
sufficiency -> veredito da amostra | null   (nó de suficiência)
analysis  -> SellerAnalysis | null          (nó de análise)
status    -> pending | metrics_collected | insufficient_data | completed | failed
error     -> string | null
```

## Passo 3 - Regra determinística de suficiência

`rules/data-sufficiency.ts` é uma função pura, testável sem grafo. A decisão **não** é do LLM.
Menos de 10 pedidos => `insufficient`; faltando amostra em volume, atraso ou avaliações =>
`limited` com os motivos; senão `sufficient`. Ausência de dado (`null`, zero avaliações) vira
ressalva, nunca zero.

## Passo 4 - Porta da chain

`ports/seller-analysis-chain.port.ts`: `invoke({ metrics, limitations }) => SellerAnalysis`.
O grafo depende dessa interface, não do LangChain.

## Passo 5 - Nós (um arquivo por responsabilidade, com fábrica)

| Nó                                | Faz                                                                                              |
| --------------------------------- | ------------------------------------------------------------------------------------------------ |
| `collect-seller-metrics`          | `SellersRepository.list({ sellerId, limit: 1, período })`. Inexistente => `SellerNotFoundError`. |
| `check-seller-data-sufficiency`   | Aplica a regra do passo 3.                                                                       |
| `analyze-seller-metrics`          | Remove `sellerId` e CEP, chama a chain, retenta saída inválida (máx. 2), nunca lança.            |
| `insufficient-seller-data-report` | Só marca `insufficient_data`. Os motivos já estão em `sufficiency`.                              |

## Passo 6 - Aresta condicional e montagem

`seller-analysis.graph.ts`:

```ts
.addEdge(START, 'collect_seller_metrics')
.addEdge('collect_seller_metrics', 'check_seller_data_sufficiency')
.addConditionalEdges('check_seller_data_sufficiency', routeBySellerSufficiency, {
  analyze: 'analyze_seller_metrics',
  insufficient: 'insufficient_seller_data_report',
})
.addEdge('analyze_seller_metrics', END)
.addEdge('insufficient_seller_data_report', END)
.compile();
```

O roteador só olha o State: `insufficient` desvia; `limited` ainda é analisado, com as ressalvas.

## Passo 7 - Infraestrutura (prompt e chain)

- `infrastructure/ai/prompts/seller-analysis.prompt.ts`: papel, indicadores, limitações dos dados
  (a avaliação é do pedido, não do vendedor), classificação e limites de segurança. Variáveis
  `{metrics}` e `{limitations}`.
- `infrastructure/ai/chains/seller-analysis.chain.ts`: `prompt.pipe(model.withStructuredOutput(schema))`.
  Falha de parsing vira `InvalidSellerAnalysisOutputError`, que é o que o nó de análise retenta.

## Passo 8 - Caso de uso e fallback

`use-cases/run-seller-analysis.ts` roda o grafo e traduz o State em `SellerAnalysisReport`:
`insufficient_data` => `analysis: null`; `failed` => `analysis: null` + `degraded`. Veja o
[capítulo 11](11-politica-de-fallback.md).

## Passo 9 - Composição, HTTP e Studio

- `composition/seller-analysis.composition.ts`: único lugar que conhece Postgres e Ollama; versão
  preguiçosa para a API subir sem Ollama.
- `POST /api/ai/seller-analysis` em `routes/ai.routes.ts` (400, 404, 503 só para IA não configurada).
- `studio/seller-analysis.studio.ts` + entrada `seller_analysis` no `langgraph.json`.
  Entrada no Studio: `{ "request": { "sellerId": "..." } }`.

## Passo 10 - Testes (um por caminho)

| Cenário                         | Onde                                                         |
| ------------------------------- | ------------------------------------------------------------ |
| Regra de suficiência            | `rules/data-sufficiency.test.ts`                             |
| Sucesso, limitado, insuficiente | `seller-analysis.graph.test.ts`                              |
| Vendedor inexistente            | `seller-analysis.graph.test.ts`                              |
| Retry e falha do modelo         | `seller-analysis.graph.test.ts`                              |
| Resultado degradado             | `run-seller-analysis.test.ts`                                |
| Chain e tradução de erro        | `tests/unit/infrastructure/ai/seller-analysis.chain.test.ts` |
| Rota (200, 400, 404, 503, 500)  | `ai-seller.routes.test.ts`                                   |

## Exercício

Mude `MIN_ORDERS_TO_ANALYZE` de 10 para 20 e veja quais testes quebram. Eles dizem exatamente
quais regras de negócio dependiam desse corte.

Voltar ao [índice](README.md).
