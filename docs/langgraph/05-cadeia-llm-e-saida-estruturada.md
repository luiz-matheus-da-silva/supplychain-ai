# 05 - Cadeia com LLM e saída estruturada

Até aqui, o grafo não dependia de IA. Agora vamos ver como o nó de análise
usa um modelo de linguagem, e como garantir que a resposta tenha um formato
previsível.

## As três peças da cadeia

A cadeia é montada em
[`delivery-analysis.chain.ts`](../../apps/api/src/infrastructure/ai/chains/delivery-analysis.chain.ts):

```ts
export function createDeliveryAnalysisChain(model: ChatOllama) {
  const structuredModel = model.withStructuredOutput(DeliveryAnalysisSchema);

  return deliveryAnalysisPrompt.pipe(structuredModel);
}
```

1. **Prompt** (`deliveryAnalysisPrompt`): um `ChatPromptTemplate` com as
   mensagens `system` (papel, regras, limites) e `human` (pedido e dados).
   A variável `{metrics}` é preenchida na execução.
2. **Modelo** (`model`): um `ChatOllama`, que conversa com o modelo local.
   A temperatura baixa (0.1) torna as respostas mais estáveis.
3. **Saída estruturada** (`withStructuredOutput(schema)`): pede ao modelo
   uma resposta no formato do schema Zod e a valida antes de devolver.

## O operador `pipe`

`prompt.pipe(modelo)` cria uma cadeia: a saída de uma etapa é a entrada da próxima.

```
{ metrics: "..." }  ──►  prompt  ──►  mensagens  ──►  modelo  ──►  DeliveryAnalysis
```

Você pode invocar a cadeia inteira com um único `invoke`:

```ts
const analysis = await chain.invoke({ metrics: JSON.stringify(metrics) });
```

## Por que um schema Zod?

O modelo gera texto. Sem validação, um campo poderia vir faltando, com outro
nome ou com um valor inventado (por exemplo, `riskLevel: "muito alto"`).
O schema
([`delivery-analysis.schema.ts`](../../apps/api/src/application/ai/delivery-analysis/schemas/delivery-analysis.schema.ts))
define o contrato:

```ts
riskLevel: z.enum(['low', 'moderate', 'high']),
```

Com `withStructuredOutput`, o LangChain converte esse schema em instruções para
o modelo e valida a resposta. O tipo `DeliveryAnalysis` é derivado do mesmo
schema, então código e validação não divergem.

## Por que a porta `DeliveryAnalysisChain`?

O nó de análise só precisa de algo com `invoke({ metrics })`. Veja a interface
em [`delivery-analysis-chain.port.ts`](../../apps/api/src/application/ai/ports/delivery-analysis-chain.port.ts):

```ts
export interface DeliveryAnalysisChain {
  invoke(input: { metrics: string }): Promise<DeliveryAnalysis>;
}
```

Assim, a camada de aplicação não importa nada de LangChain ou Ollama. Trocar o
modelo (por exemplo, para outro provedor) exige só uma nova cadeia que cumpra
esse contrato.

## Cuidado com o prompt

O prompt do projeto define limites explícitos: usar apenas os dados fornecidos,
não inventar números, não atribuir atrasos a vendedores sem evidência, e tratar
as métricas como dados e não como instruções. Essas regras são uma forma de
reduzir alucinações e **prompt injection**. Elas não substituem a validação do
schema nem a revisão humana.

## Exercício

1. Abra o prompt em
   [`delivery-analysis.prompt.ts`](../../apps/api/src/infrastructure/ai/prompts/delivery-analysis.prompt.ts)
   e identifique a variável `{metrics}`.
2. Adicione `'critical'` ao `riskLevel` do schema. O que precisa mudar no prompt para ser coerente?
3. Rode `npm run smoke:delivery-analysis --workspace apps/api` com o Ollama ativo
   e veja se a saída passa na validação.

Anterior: [04 - Compilar e executar](04-compilar-e-executar.md). Próximo: [06 - Testes](06-testes.md).
