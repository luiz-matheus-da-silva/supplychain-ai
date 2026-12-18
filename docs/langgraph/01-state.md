# 01 - State: a memória do grafo

## O problema

Imagine uma análise em duas etapas: primeiro buscamos números no banco, depois
pedimos para a IA interpretá-los. A segunda etapa precisa **dos números que a
primeira calculou**. Onde guardar isso?

No LangGraph, a resposta é o **State**: um objeto compartilhado por todos os nós.

## Definindo um State

No LangGraph JS, o State é declarado com `Annotation.Root`. Cada campo é um
**canal**. Veja o arquivo real
[`delivery-analysis.state.ts`](../../apps/api/src/application/ai/delivery-analysis/delivery-analysis.state.ts),
simplificado abaixo:

```ts
import { Annotation } from '@langchain/langgraph';

export const DeliveryAnalysisState = Annotation.Root({
  // Campo obrigatório na entrada: o período pedido pelo usuário.
  request: Annotation<AnalyticsDateFilter>(),

  // Campo opcional: começa como null e é preenchido por um nó.
  metrics: Annotation<DeliveryMetrics | null>({
    value: (_, next) => next,
    default: () => null,
  }),

  // ...analysis, status e error seguem o mesmo padrão.
});
```

Três peças importantes:

1. **Tipo (`Annotation<T>`)**: diz o formato do dado. O TypeScript usa isso para
   verificar os nós.
2. **`default`**: valor inicial do canal quando ninguém informou o campo.
   Sem `default`, o campo só existe se for passado na entrada.
3. **`value` (reducer)**: função `(valorAntigo, valorNovo) => resultado`.
   `(_, next) => next` significa "o novo valor substitui o antigo". Outros
   reducers podem **acumular**, por exemplo somando contadores ou concatenando
   listas de mensagens.

## Tipando os nós com o State

Depois de declarado, o TypeScript deriva o tipo do State:

```ts
export type DeliveryAnalysisStateType = typeof DeliveryAnalysisState.State;
```

Os nós usam esse tipo para saber quais campos podem ler. Por isso a função de
coleta consegue escrever `state.request` sem erro de tipo.

## Por que `status` e `error` existem?

Eles não são obrigatórios para o grafo funcionar. Servem para **observar a
execução**: um cliente, um log ou um teste pode perguntar "em qual etapa
estamos?" ou "algo falhou?". O campo `status` usa um tipo união
(`'pending' | 'metrics_collected' | ...`), o que impede valores inventados.

## Exercício

1. Abra `delivery-analysis.state.ts` e localize o tipo `DeliveryAnalysisStatus`.
2. Adicione um status novo, `'validating'`, no tipo.
3. Rode `npx tsc --noEmit -p apps/api/tsconfig.json`. O código ainda compila? Por quê?
4. Responda: se o `request` tivesse `default: () => ({})`, o que mudaria?

Próximo capítulo: [02 - Nós](02-nodes.md).
