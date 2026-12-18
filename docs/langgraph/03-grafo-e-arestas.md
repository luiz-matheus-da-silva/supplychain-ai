# 03 - Grafo e arestas: a ordem de execução

## Montando o grafo

Com o State e os nós prontos, falta dizer **a ordem**. Isso é feito com um
`StateGraph`. O arquivo real é
[`delivery-analysis.graph.ts`](../../apps/api/src/application/ai/delivery-analysis/delivery-analysis.graph.ts):

```ts
export function createDeliveryAnalysisGraph({ analyticsRepository, chain }) {
  const collectDeliveryMetrics = createCollectDeliveryMetricsNode(analyticsRepository);
  const analyzeDeliveryMetrics = createAnalyzeDeliveryMetricsNode(chain);

  return new StateGraph(DeliveryAnalysisState)
    .addNode('collect_delivery_metrics', collectDeliveryMetrics)
    .addNode('analyze_delivery_metrics', analyzeDeliveryMetrics)
    .addEdge(START, 'collect_delivery_metrics')
    .addEdge('collect_delivery_metrics', 'analyze_delivery_metrics')
    .addEdge('analyze_delivery_metrics', END)
    .compile();
}
```

## Os métodos, um a um

| Método                   | O que faz                                                  |
| ------------------------ | ---------------------------------------------------------- |
| `new StateGraph(State)`  | Cria um construtor de grafo que conhece o formato do State |
| `.addNode(nome, funcao)` | Registra um nó com um **nome** (string única)              |
| `.addEdge(de, para)`     | Diz que `para` roda depois de `de`                         |
| `START` / `END`          | Marcadores especiais: entrada e saída do grafo             |
| `.compile()`             | Valida tudo e devolve o grafo executável                   |

O nome do nó é um **identificador**. Ele aparece nas arestas e em ferramentas
de observabilidade. Por isso, use nomes descritivos em `snake_case`.

## Desenhando o fluxo

```
START
  │
  ▼
collect_delivery_metrics     ← lê o banco, preenche `metrics`
  │
  ▼
analyze_delivery_metrics     ← chama a IA, preenche `analysis`
  │
  ▼
END
```

Você pode pensar em cada aresta como um "depois de". Neste grafo é uma
sequência simples, mas o LangGraph também suporta:

- **Arestas condicionais** (`addConditionalEdges`): escolhem o próximo nó com
  base no State. Por exemplo, pular a IA quando não há métricas.
- **Ciclos**: um nó pode voltar a um nó anterior, como em um laço de revisão.

Veja o capítulo [07 - Próximos passos](07-proximos-passos.md).

## Por que a fábrica recebe um objeto?

```ts
createDeliveryAnalysisGraph({ analyticsRepository, chain });
```

Passar um objeto com nomes, em vez de parâmetros posicionais, facilita a
leitura e permite acrescentar dependências no futuro sem quebrar quem já chama
a função. Em uma API, quem monta o grafo é a camada de composição. Os testes
montam o mesmo grafo com dependências falsas.

## Exercício

1. Desenhe, no papel, o grafo com um terceiro nó `save_analysis` depois do
   `analyze_delivery_metrics`. Quais arestas mudam?
2. Escreva o código dos `addEdge` correspondentes.
3. Se você esquecesse `addEdge(START, ...)`, o que aconteceria ao chamar
   `compile()`? Teste e observe a mensagem de erro.

Anterior: [02 - Nós](02-nodes.md). Próximo: [04 - Compilar e executar](04-compilar-e-executar.md).
