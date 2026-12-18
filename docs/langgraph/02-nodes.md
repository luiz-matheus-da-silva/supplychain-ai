# 02 - Nós: funções que fazem o trabalho

## Um nó é só uma função

Um nó recebe o **State atual** e devolve um **objeto parcial** com os campos
que quer alterar. O LangGraph faz a mesclagem usando os reducers do capítulo 01.

```ts
async function meuNo(state: DeliveryAnalysisStateType) {
  // 1. Lê o que precisa do state.
  // 2. Faz o trabalho (banco, IA, cálculo...).
  // 3. Devolve só os campos alterados.
  return { metrics: novasMetricas, status: 'metrics_collected' as const };
}
```

Não é preciso devolver o State inteiro. Campos que não aparecem no retorno
continuam com o valor anterior.

## Exemplo real: o nó de coleta

Arquivo:
[`nodes/collect-delivery-metrics.node.ts`](../../apps/api/src/application/ai/delivery-analysis/nodes/collect-delivery-metrics.node.ts).

```ts
export function createCollectDeliveryMetricsNode(
  analyticsRepository: AnalyticsRepository,
) {
  return async function collectDeliveryMetrics(state: DeliveryAnalysisStateType) {
    const metrics = await analyticsRepository.getDeliveryMetrics(state.request);

    return {
      metrics,
      status: 'metrics_collected' as const,
    };
  };
}
```

Repare em três detalhes:

- **Fábrica (`createCollectDeliveryMetricsNode`)**: a função externa recebe a
  dependência (o repositório) e devolve o nó. Isso é **injeção de dependência**.
  O nó não cria o repositório por conta própria, então pode receber um falso
  nos testes.
- **Entrada tipada**: `state.request` é um `AnalyticsDateFilter`, porque o
  tipo veio do State.
- **`as const`**: sem ele, o TypeScript trataria `'metrics_collected'` como
  `string` genérica, e não como o literal aceito pelo tipo `status`.

## Exemplo real: o nó de análise

Arquivo:
[`nodes/analyze-delivery-metrics.node.ts`](../../apps/api/src/application/ai/delivery-analysis/nodes/analyze-delivery-metrics.node.ts).

```ts
export function createAnalyzeDeliveryMetricsNode(chain: DeliveryAnalysisChain) {
  return async function analyzeDeliveryMetrics(state: DeliveryAnalysisStateType) {
    // Guarda defensiva: este nó depende do nó anterior.
    if (!state.metrics) {
      throw new Error('Não existem métricas disponíveis para realizar a análise.');
    }

    const analysis = await chain.invoke({
      metrics: JSON.stringify(state.metrics, null, 2),
    });

    return { analysis, status: 'completed' as const };
  };
}
```

Este nó não sabe que existe LangChain nem Ollama. Ele depende apenas da
**porta** `DeliveryAnalysisChain` (um objeto com `invoke`). Quem decide qual
modelo usar é quem monta o grafo. Esse é o **Princípio da Inversão de
Dependência** aplicado ao LangGraph.

## Regras práticas

- Um nó deve fazer **uma etapa** (Princípio da Responsabilidade Única).
- Um nó **não deve** depender de variáveis globais. Passe dependências pela fábrica.
- Se o nó depende de dados de outro nó, valide isso (como no `if (!state.metrics)`).
- Lançar um erro dentro do nó interrompe o grafo. Por isso, em um sistema
  maior, pode-se capturar o erro e devolver `{ status: 'failed', error: '...' }`.

## Exercício

1. Crie um nó `function log_state(state)` que apenas imprime `state.status` com
   `console.log` e devolve `{}`.
2. Pense: por que devolver `{}` é válido? (dica: o retorno é uma atualização parcial).
3. Troque o `throw` do nó de análise por um retorno com `status: 'failed'` e
   `error`. Quais testes mudariam?

Anterior: [01 - State](01-state.md). Próximo: [03 - Grafo e arestas](03-grafo-e-arestas.md).
