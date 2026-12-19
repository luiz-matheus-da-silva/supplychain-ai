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
check_data_sufficiency     → regra pura (rules/data-sufficiency.ts), sem IA
  │                           preenche `sufficiency` (sufficient | limited | insufficient)
  │
  ├── sufficient ou limited ──► collect_delivery_breakdowns
  │                              → DeliveryBreakdownsRepository.getDeliveryGroups(request)
  │                              + regra pura rules/delivery-breakdown.ts (taxa, diferença
  │                              vs. média nacional, participação nos atrasos, top 5)
  │                              preenche `breakdowns` (UF do cliente e rota UF→UF)
  │                           ▼
  │                           analyze_delivery_metrics → DeliveryAnalysisChain.invoke
  │                              preenche `analysis` e `status = 'completed'`
  │
  └── insufficient ───────────► insufficient_data_report (sem chamar a IA)
                                 `status = 'insufficient_data'`, `analysis` fica nulo
  ▼
END
```

## Recortes geográficos

Além das métricas nacionais, a análise recebe `breakdowns`: onde os atrasos se concentram, por
UF do cliente e por rota (UF do vendedor → UF do cliente). Os grupos vêm do banco só como
contagens; taxa, ordenação, corte (amostra mínima de 100 entregas, top 5) e `limitations` são
calculados por `rules/delivery-breakdown.ts`. O modelo interpreta e o prompt o proíbe de afirmar
causa ("concentração", nunca "a causa é"). Depois da resposta,
`rules/analysis-numbers.ts` confere que todo percentual citado existe nas métricas ou nos grupos.

`breakdowns` é um campo irmão de `metrics` (no State, no relatório e na API) e `null` quando a
amostra é insuficiente, porque nesse caminho o nó nem roda. A tela mostra as tabelas mesmo
quando a IA degrada. Decisões, desempenho e o achado da execução real (janela de contexto do
Ollama) em
[`docs/langgraph/12-plano-recortes-geograficos.md`](../../../../../../docs/langgraph/12-plano-recortes-geograficos.md).

## Fallback

O grafo nunca perde as métricas já calculadas. A política completa está em
[`docs/langgraph/11-politica-de-fallback.md`](../../../../../../docs/langgraph/11-politica-de-fallback.md).

| Situação                                             | `analysis` | `degraded`   | HTTP |
| ---------------------------------------------------- | ---------- | ------------ | ---- |
| Análise concluída                                    | preenchido | `null`       | 200  |
| Amostra insuficiente (sem chamar a IA)               | `null`     | `null`       | 200  |
| Modelo indisponível ou saída inválida (2 tentativas) | `null`     | `{ reason }` | 200  |
| `OLLAMA_MODEL` não configurado                       | n/a        | n/a          | 503  |

A decisão de sufficiência é determinística (não é do LLM):

| Pedidos entregues | Veredito       | O que acontece                                  |
| ----------------- | -------------- | ----------------------------------------------- |
| 0 a 29            | `insufficient` | Termina sem IA; os motivos vão em `sufficiency` |
| 30 a 384          | `limited`      | A IA analisa; o resultado traz as ressalvas     |
| 385 ou mais       | `sufficient`   | A IA analisa normalmente                        |

Também é `limited` quando o tempo médio de entrega é nulo. O 385 vem de
`calculateSampleSize` (95% de confiança, ±5%). Como a consulta cobre toda a população
do período, é uma régua de confiabilidade e não uma garantia estatística formal.

## Organização da pasta

```
delivery-analysis/
├── delivery-analysis.graph.ts   monta o grafo
├── delivery-analysis.state.ts   State do grafo
├── nodes/                       um arquivo por nó (função que recebe e devolve State)
├── rules/                       lógica pura e determinística, sem I/O (cálculos, regras)
└── schemas/                     contratos Zod (entrada e saída)
```

Os testes espelham essa estrutura em `apps/api/tests/unit/application/ai/`.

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
