# 07 - Próximos passos

Você já viu o fluxo completo: State, nós, grafo, execução, cadeia com LLM e testes.
Estes são os próximos conceitos do LangGraph, em ordem sugerida, com a ideia
de como encaixariam neste projeto.

## 1. Arestas condicionais

Hoje a ordem é fixa. Com `addConditionalEdges`, uma função decide o próximo nó
com base no State.

Ideia para o projeto: se `metrics.totalDeliveredOrders === 0`, pular a IA e ir
direto para o `END` com uma mensagem de "amostra vazia". Isso evita gastar
inferência com dados que não permitem conclusão.

```ts
.addConditionalEdges('collect_delivery_metrics', (state) =>
  state.metrics?.totalDeliveredOrders ? 'analyze_delivery_metrics' : END,
)
```

## 2. Tratamento de erro no grafo

Hoje um erro interrompe o `invoke`. Um padrão comum é capturar o erro no nó,
devolver `status: 'failed'` e `error`, e usar uma aresta condicional para
encerrar com segurança. O State já tem esses campos preparados.

## 3. Persistência (checkpointer)

Um checkpointer salva o State a cada passo. Assim, uma execução interrompida
pode ser retomada, e cada análise fica registrada. Isso é útil para auditoria
de respostas de IA.

## 4. Human-in-the-loop

Um nó pode pausar o grafo e esperar a aprovação de um analista antes de seguir.
Relevante aqui, já que o prompt proíbe ações automáticas sobre pedidos reais.

## 5. Tool calling e agentes

Em vez de receber as métricas prontas, o modelo poderia **chamar ferramentas**
(por exemplo, `getDeliveryMetrics`) quando precisar. Isso transforma o fluxo
fixo em um agente. Mais poder, mais complexidade, mais superfície de erro:
avalie se o problema realmente exige isso.

## 6. Subgrafos

Um grafo inteiro pode ser usado como um nó de outro grafo. Útil quando a
análise de entregas virar apenas uma parte de um fluxo maior.

## Antes de avançar

Uma regra de engenharia para estudo e para projetos reais: **adicione
complexidade apenas quando um problema concreto exigir**. Um grafo linear com
dois nós bem testados é melhor que um agente complicado sem métricas de
qualidade.

O primeiro passo concreto de evolução está planejado em
[12 - Plano: recortes geográficos](12-plano-recortes-geograficos.md): dar ao modelo
comparações calculadas em código, antes de pensar em agentes com ferramentas.

Voltar ao [índice](README.md).
