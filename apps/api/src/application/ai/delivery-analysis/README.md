# Módulo de análise de entregas (LangGraph)

Este módulo transforma métricas de entrega em um diagnóstico estruturado
(resumo, nível de risco, achados e recomendações). O tutorial completo, passo a
passo, está em [`docs/langgraph/`](../../../../../../docs/langgraph/README.md).

## Fluxo

```
START
  │
  ▼
collect_delivery_metrics   → AnalyticsRepository.getDeliveryMetrics(request)
  │                           preenche `metrics`
  ▼
analyze_delivery_metrics   → DeliveryAnalysisChain.invoke({ metrics })
  │                           preenche `analysis` e `status = 'completed'`
  ▼
END
```

## Mapa dos arquivos

| Arquivo                                                 | Camada         | Papel                                        |
| ------------------------------------------------------- | -------------- | -------------------------------------------- |
| `delivery-analysis.graph.ts`                            | application    | Monta e compila o `StateGraph`               |
| `delivery-analysis.state.ts`                            | application    | Declara o State (canais, reducers, defaults) |
| `delivery-analysis.schema.ts`                           | application    | Schema Zod do resultado da análise           |
| `nodes/collect-delivery-metrics.node.ts`                | application    | Nó que busca as métricas                     |
| `nodes/analyze-delivery-metrics.node.ts`                | application    | Nó que pede a análise à IA                   |
| `../ports/delivery-analysis-chain.port.ts`              | application    | Porta que a IA precisa cumprir               |
| `infrastructure/ai/prompts/delivery-analysis.prompt.ts` | infrastructure | Prompt do analista                           |
| `infrastructure/ai/chains/delivery-analysis.chain.ts`   | infrastructure | Cadeia prompt → modelo → saída estruturada   |
| `infrastructure/ai/ollama.client.ts`                    | infrastructure | Cliente do modelo local                      |

## Como usar

```ts
const graph = createDeliveryAnalysisGraph({
  analyticsRepository, // implementação de AnalyticsRepository
  chain, // implementação de DeliveryAnalysisChain
});

const result = await graph.invoke({
  request: { from: new Date('2026-01-01'), to: new Date('2026-12-01') },
});

result.analysis; // DeliveryAnalysis | null
```

Execução real com o Ollama: `npm run smoke:delivery-analysis --workspace apps/api`.
Testes: `npm test --workspace apps/api`.

## Como adicionar um nó

1. Crie `nodes/<nome>.node.ts` com uma fábrica `createXxxNode(dependencias)`.
2. Se o nó precisar de um campo novo, declare-o em `delivery-analysis.state.ts`.
3. Registre o nó e as arestas em `delivery-analysis.graph.ts`.
4. Escreva um teste em `apps/api/tests/unit/application/ai/delivery-analysis/` usando os dublês de `tests/support/fakes/`.
