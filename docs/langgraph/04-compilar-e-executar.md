# 04 - Compilar e executar com `invoke`

## Compilar

`compile()` faz uma verificação do grafo: nomes de nós únicos, arestas que
apontam para nós existentes, um ponto de entrada e um caminho até o `END`. Se
algo estiver errado, o erro aparece aqui, e não durante a execução.

```ts
const graph = createDeliveryAnalysisGraph({ analyticsRepository, chain });
// `graph` agora é executável. Ainda não rodou nada.
```

## Executar

`invoke` roda o grafo do `START` até o `END`:

```ts
const result = await graph.invoke({
  request: { from: new Date('2026-01-01'), to: new Date('2026-12-01') },
});
```

O argumento é a **entrada parcial** do State. Você só informa o que é
obrigatório (`request`). O restante usa os `default` do capítulo 01.

O valor devolvido é o **State final**, depois que todos os nós rodaram:

```ts
result.metrics;  // preenchido pelo nó de coleta
result.analysis; // preenchido pelo nó de análise
result.status;   // 'completed'
result.error;    // null
```

## O que acontece passo a passo

1. O State inicial é criado: `request` (informado) + defaults (`metrics: null`, etc.).
2. O LangGraph executa `collect_delivery_metrics` e mescla o retorno no State.
3. Executa `analyze_delivery_metrics` com o State já atualizado.
4. Chega ao `END` e devolve o State final.

Se um nó lançar um erro, `invoke` **rejeita a promise**. É por isso que os
testes usam `await expect(graph.invoke(...)).rejects...` quando o cenário é de falha.

## Dica de depuração

Se o resultado estiver estranho, confira na ordem:

1. A entrada que você passou em `invoke`.
2. O retorno de cada nó (ele é mesclado com os reducers).
3. Os reducers. Um `value: (_, next) => next` sobrescreve sempre.

## Exercício

1. Chame `graph.invoke({ request })` com um `request` vazio (`{}`) e observe o resultado.
2. Quais campos aparecem no State final? Quais ainda estão com o valor padrão?
3. Por que `result.status` é `'completed'` e não `'metrics_collected'`? (dica: o último nó a escrever `status` vence).

Anterior: [03 - Grafo e arestas](03-grafo-e-arestas.md). Próximo: [05 - Cadeia com LLM](05-cadeia-llm-e-saida-estruturada.md).
