# 06 - Testando um grafo sem IA real

## Por que testar sem o modelo?

Um teste que chama o Ollama é lento, depende de hardware, e pode dar respostas
diferentes a cada execução. Para testar a **lógica do grafo** (ordem dos nós,
atualização do State, tratamento de dados), basta trocar as dependências por
**dublês** (fakes): objetos que cumprem o contrato sem fazer o trabalho real.

Isso só funciona porque as dependências entram pela fábrica e pelas portas
(capítulos 02 e 05).

## Os dublês do teste

Arquivo:
[`delivery-analysis.graph.test.ts`](../../apps/api/tests/unit/application/ai/delivery-analysis/delivery-analysis.graph.test.ts).

Os dublês foram extraídos para
[`tests/support/fakes/`](../../apps/api/tests/support/fakes/) e os dados de exemplo para
[`tests/support/fixtures/`](../../apps/api/tests/support/fixtures/), para que outros testes
possam reutilizá-los. Abaixo, a versão resumida dos dublês:

Repositório falso: devolve métricas prontas, sem tocar no banco.

```ts
function createFakeRepository() {
  const getDeliveryMetrics = vi.fn<AnalyticsRepository['getDeliveryMetrics']>();
  getDeliveryMetrics.mockResolvedValue(expectedMetrics);

  const repository: AnalyticsRepository = {
    getDashboardSummary: vi.fn<AnalyticsRepository['getDashboardSummary']>(),
    getDeliveryMetrics,
  };

  return { repository, getDeliveryMetrics };
}
```

Cadeia falsa: devolve uma análise pronta, sem chamar o Ollama.

```ts
function createFakeChain() {
  const invoke = vi.fn<DeliveryAnalysisChain['invoke']>();
  invoke.mockResolvedValue(expectedAnalysis);

  return { chain: { invoke } satisfies DeliveryAnalysisChain, invoke };
}
```

Conceitos:

- **`vi.fn()`**: cria uma função espiã. Ela registra chamadas e permite definir o retorno (`mockResolvedValue`).
- **`satisfies`**: garante, em tempo de compilação, que o objeto cumpre a porta.
  Se a interface mudar, o teste deixa de compilar, o que é desejado.

## A estrutura AAA

O teste segue **Arrange, Act, Assert**:

```ts
// Arrange: monta as dependências falsas.
const { repository, getDeliveryMetrics } = createFakeRepository();
const { chain, invoke } = createFakeChain();

// Act: monta o grafo e executa.
const graph = createDeliveryAnalysisGraph({ analyticsRepository: repository, chain });
const result = await graph.invoke({ request });

// Assert: verifica o comportamento.
expect(getDeliveryMetrics).toHaveBeenCalledWith(request);
expect(invoke).toHaveBeenCalledWith({ metrics: JSON.stringify(expectedMetrics, null, 2) });
expect(result.status).toBe('completed');
```

O teste verifica **três coisas**: o repositório foi chamado com o período certo,
a cadeia recebeu as métricas formatadas, e o State final tem o status esperado.

## Rodando

```bash
npm test --workspace apps/api          # executa uma vez
npm run test:watch --workspace apps/api # reexecuta ao salvar
```

## Exercícios

1. Escreva um teste em que `getDeliveryMetrics` rejeita com um erro
   (`mockRejectedValue(new Error('banco indisponível'))`). Use
   `await expect(graph.invoke({ request })).rejects.toThrow('banco indisponível')`.
2. Escreva um teste em que a cadeia falha. O que você espera do grafo?
3. Escreva um teste que verifica `result.analysis` com `toEqual(expectedAnalysis)`
   (o teste atual já faz isso; tente explicar por que essa asserção importa).

Anterior: [05 - Cadeia com LLM](05-cadeia-llm-e-saida-estruturada.md). Próximo: [07 - Próximos passos](07-proximos-passos.md).
