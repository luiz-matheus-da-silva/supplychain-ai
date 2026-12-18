# 08 - Do grafo ao endpoint HTTP

Até o capítulo 07, o grafo só rodava em testes e em um script. Aqui vamos
**conectá-lo à API**, criando `POST /api/ai/delivery-analysis`.

O desafio é fazer isso **sem espalhar LangGraph e Ollama pelo código**. A solução
é dividir em camadas, cada uma com uma única responsabilidade.

## O caminho de uma requisição

```
Cliente
  │  POST /api/ai/delivery-analysis  { "from": "2018-01-01", "to": "2018-06-30" }
  ▼
Rota Fastify (presentation)            valida o corpo, converte datas, traduz erros em HTTP
  │
  ▼
RunDeliveryAnalysis (application)      executa o grafo e devolve só { metrics, analysis }
  │
  ▼
Grafo LangGraph (application)          collect_delivery_metrics ─► analyze_delivery_metrics
  │                                        │                              │
  ▼                                        ▼                              ▼
                              AnalyticsRepository (porta)      DeliveryAnalysisChain (porta)
                                           │                              │
                                           ▼                              ▼
                                  PostgreSQL (infrastructure)   LangChain + Ollama (infrastructure)
```

Cada seta atravessa uma **interface**. Por isso é possível testar cada camada
trocando a de baixo por um dublê.

## Peça 1: o caso de uso

Arquivo:
[`run-delivery-analysis.ts`](../../apps/api/src/application/ai/use-cases/run-delivery-analysis.ts).

```ts
export class RunDeliveryAnalysis implements DeliveryAnalysisRunner {
  constructor(private readonly graph: DeliveryAnalysisGraph) {}

  async execute(filters: AnalyticsDateFilter = {}) {
    const state = await this.graph.invoke({ request: filters });

    if (!state.metrics || !state.analysis) {
      throw new Error('O workflow terminou sem produzir métricas e análise.');
    }

    return { metrics: state.metrics, analysis: state.analysis };
  }
}
```

Por que não chamar `graph.invoke` direto na rota?

- O State tem campos de controle (`status`, `error`) que o cliente não precisa ver.
- A rota fica dependendo de uma **interface** (`DeliveryAnalysisRunner`), e não do LangGraph.
- Os campos `metrics` e `analysis` são `null` no tipo do State. O caso de uso
  garante que eles existem antes de devolver, e o TypeScript passa a saber disso.

## Peça 2: a raiz de composição

Quem cria as implementações concretas? **Um único lugar**, chamado _composition
root_ (raiz de composição). Arquivo:
[`delivery-analysis.composition.ts`](../../apps/api/src/composition/delivery-analysis.composition.ts).

```ts
export function createDeliveryAnalysisRunner(
  analyticsRepository: AnalyticsRepository = new PostgresAnalyticsRepository(),
) {
  const model = createOllamaClient(); // 1. modelo local
  const chain = createDeliveryAnalysisChain(model); // 2. prompt -> modelo -> saída estruturada
  const graph = createDeliveryAnalysisGraph({ analyticsRepository, chain }); // 3. grafo
  return new RunDeliveryAnalysis(graph); // 4. caso de uso
}
```

Os quatro passos são exatamente os que você estudou nos capítulos 03 e 05, agora
ligados em ordem. **Nenhum outro arquivo usa `new` nas implementações de IA.**

### Criação preguiçosa (lazy)

Se montássemos isso quando a API inicia, ela nem subiria sem `OLLAMA_MODEL`.
A versão `createLazyDeliveryAnalysisRunner` devolve uma **função** que monta o
workflow na primeira chamada e reaproveita depois:

```ts
let runner: DeliveryAnalysisRunner | undefined;
return () => (runner ??= createDeliveryAnalysisRunner(analyticsRepository));
```

`??=` significa "se ainda for `undefined`, crie". Resultado: o resto da API
funciona normalmente, e só o endpoint de IA falha, com um erro claro.

## Peça 3: a rota

Arquivo:
[`ai.routes.ts`](../../apps/api/src/presentation/http/routes/ai.routes.ts). A rota faz três coisas e nada além disso:

1. **Valida** o corpo com Zod (mesmas regras de data dos endpoints de analytics).
2. **Converte** o DTO HTTP para o filtro da aplicação (`toAnalyticsDateFilter`).
3. **Traduz erros** em códigos HTTP.

| Situação                                  | Resposta                          |
| ----------------------------------------- | --------------------------------- |
| Análise gerada                            | `200` com `{ metrics, analysis }` |
| Data inválida, ou `from` depois de `to`   | `400` com `INVALID_BODY`          |
| `OLLAMA_MODEL` não configurado            | `503` com `AI_NOT_CONFIGURED`     |
| Qualquer outro erro (banco, modelo, etc.) | `500` (registrado no log)         |

O `503` usa uma classe de erro própria,
[`AiServiceNotConfiguredError`](../../apps/api/src/application/ai/errors.ts).
Ela fica na camada de aplicação para que a infraestrutura a lance e a rota a
reconheça, sem que uma camada importe a outra.

## Chamando o endpoint

Com a API no ar (`npm run dev:api`), o PostgreSQL ativo e o Ollama rodando:

```bash
curl -X POST http://localhost:3000/api/ai/delivery-analysis \
  -H "Content-Type: application/json" \
  -d '{"from":"2018-01-01","to":"2018-06-30"}'
```

No PowerShell:

```powershell
Invoke-RestMethod -Method Post -Uri http://localhost:3000/api/ai/delivery-analysis `
  -ContentType 'application/json' `
  -Body '{"from":"2018-01-01","to":"2018-06-30"}'
```

Os campos `from` e `to` são opcionais. Sem corpo, analisa todo o período.
A resposta leva alguns segundos, porque o modelo roda localmente (cerca de 23
segundos com `qwen2.5vl:7b` na máquina de desenvolvimento).

Resposta real (resumida):

```json
{
  "metrics": {
    "totalDeliveredOrders": 40233,
    "onTimeDeliveredOrders": 36224,
    "lateDeliveredOrders": 4009,
    "lateDeliveryRate": 9.96
  },
  "analysis": {
    "summary": "...",
    "riskLevel": "low",
    "findings": [{ "title": "...", "description": "...", "evidence": "..." }],
    "recommendations": [{ "priority": "medium", "action": "...", "rationale": "..." }]
  }
}
```

## Um alerta importante: o modelo pode errar números

Nessa execução real, o texto do modelo dizia que **99,04%** dos pedidos foram
entregues no prazo. A conta correta é 36.224 ÷ 40.233 = **90,04%**. O prompt
proíbe inventar números, mas um modelo pequeno ainda errou um dígito.

Isso ensina uma regra de projeto com LLMs:

> **O schema garante o formato, não a verdade.** `withStructuredOutput` assegura
> que `summary` é uma string, mas não que os números dentro dela estão certos.

Formas de reduzir o risco:

- **Já implementado:** calcular percentuais derivados no código e entregá-los prontos
  ao modelo, em vez de pedir que ele faça a conta. Veja a próxima seção.
- Não implementado: validar depois da resposta. Se um número do texto não bate com as
  métricas, rejeitar.
- Já implementado: exibir sempre as métricas oficiais junto da análise (a API devolve
  as duas).

### Solução: `onTimeDeliveryRate` calculado no código

O percentual agora nasce numa função pura,
[`delivery-analysis.metrics.ts`](../../apps/api/src/application/ai/delivery-analysis/rules/delivery-analysis.metrics.ts):

```ts
export function calculateOnTimeDeliveryRate(metrics) {
  if (metrics.totalDeliveredOrders === 0) return null; // sem amostra, não é 0%

  const ratio = metrics.onTimeDeliveredOrders / metrics.totalDeliveredOrders;
  return Math.round(ratio * 10_000) / 100; // 2 casas decimais
}
```

O nó `collect_delivery_metrics` chama `buildDeliveryAnalysisMetrics` logo depois do
repositório. O resultado vai para o State, para o JSON enviado ao modelo e para a
resposta HTTP, sempre com o mesmo valor. O prompt também manda o modelo copiar os
percentuais recebidos, sem derivar outros.

Por que `null` e não `0`? Se não há pedidos entregues, "0% no prazo" diria que todos
atrasaram, o que é falso. `null` significa "não há dado", e o prompt avisa o modelo.

Resultado numa chamada real (88.649 de 96.476 pedidos no prazo): o modelo passou a
escrever `onTimeDeliveryRate: 91.89%`, igual ao valor calculado. Mesmo assim, ele ainda
escreveu um "7,83%" que não existe, parecido com o número de pedidos atrasados (7.827).
Ou seja: entregar o número pronto elimina a causa do erro que vimos, mas não garante
que o texto livre esteja sempre certo. Por isso a validação pós-resposta continua sendo
um próximo passo válido.

## Testando a rota sem servidor

O Fastify oferece `app.inject`, que simula uma requisição em memória.
Arquivo:
[`ai.routes.test.ts`](../../apps/api/tests/integration/presentation/http/ai.routes.test.ts).

```ts
const response = await app.inject({
  method: 'POST',
  url: '/api/ai/delivery-analysis',
  payload: { from: '2026-01-01', to: '2026-01-31' },
});

expect(response.statusCode).toBe(200);
```

A rota recebe um executor falso, então o teste não precisa de banco nem de Ollama.

## Exercícios

1. Chame o endpoint sem corpo e compare as métricas com `GET /api/deliveries/metrics`.
2. Remova `OLLAMA_MODEL` do `.env`, reinicie a API e chame o endpoint. Qual status volta?
   Chame `GET /health` em seguida: a API continua de pé?
3. Já existe `onTimeDeliveryRate`. Agora adicione outro percentual derivado, como a
   participação de atrasos acima de 7 dias (calculado no código, com teste) e ajuste
   o prompt para usá-lo. A análise acerta o percentual?

Anterior: [07 - Próximos passos](07-proximos-passos.md). Próximo: [09 - LangGraph Studio](09-langgraph-studio.md).
