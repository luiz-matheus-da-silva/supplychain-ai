# 11 - Política de fallback

Fallback é o caminho alternativo quando o fluxo principal não consegue terminar. A regra
do projeto (especificação 8.5): **se o modelo falhar, devolva as métricas determinísticas e
diga que a interpretação por IA não foi concluída. Nunca invente uma análise.**

Vale para os dois grafos (entregas e vendedores).

## Os quatro desfechos

| Situação                                                 | O que o grafo faz                                 | `analysis` | `degraded`   | HTTP |
| -------------------------------------------------------- | ------------------------------------------------- | ---------- | ------------ | ---- |
| Tudo certo                                               | analisa com a IA                                  | preenchido | `null`       | 200  |
| Amostra insuficiente                                     | pula a IA (aresta condicional)                    | `null`     | `null`       | 200  |
| Modelo indisponível, ou saída inválida após 2 tentativas | termina em `status = 'failed'`                    | `null`     | `{ reason }` | 200  |
| `OLLAMA_MODEL` ausente                                   | nem monta o grafo (`AiServiceNotConfiguredError`) | n/a        | n/a          | 503  |

Entrada inválida (400) e vendedor inexistente (404) são erros do pedido, não fallback.

## Por que 200 quando o modelo falha?

As métricas (`metrics`) e o veredito da amostra (`sufficiency`) foram calculados em código e
estão corretos. Responder 503 jogaria isso fora. O cliente distingue os casos olhando
`analysis` e `degraded`:

```json
{
  "metrics": { "...": "..." },
  "sufficiency": { "status": "sufficient", "isSufficient": true, "reasons": [] },
  "analysis": null,
  "degraded": {
    "reason": "A interpretação por IA não foi concluída. Os indicadores abaixo foram calculados normalmente."
  }
}
```

## Como funciona no código

1. **Nó de análise** (`analyze-*-metrics.node.ts`): tenta até `MAX_ATTEMPTS = 2` vezes.
   - Só **saída inválida** (`Invalid*AnalysisOutputError`) é retentada: uma nova resposta pode vir certa.
   - Qualquer outro erro (rede, Ollama fora do ar) **não** é repetido.
   - Nos dois casos o nó devolve `status: 'failed'` e `error`, em vez de lançar. O grafo termina normalmente.
2. **Caso de uso** (`run-*-analysis.ts`): ao ver `failed`, monta o relatório com `analysis: null` e
   `degraded: AI_INTERPRETATION_NOT_COMPLETED` (`application/ai/degraded.ts`), e chama `onDegraded(detalhe)`.
3. **Composição**: liga `onDegraded` ao log (`console.warn`). O detalhe técnico (mensagem do Ollama,
   erro do schema) **nunca** vai na resposta: `reason` é um texto controlado.
4. **Rota**: não trata mais falha do modelo. Só traduz `AiServiceNotConfiguredError` (503) e
   `SellerNotFoundError` (404).

## Validação pós-resposta (grafo de entregas)

Saída que passa no schema ainda pode estar errada. Depois de cada resposta, o nó confere em código
(`rules/analysis-numbers.ts`) que todo percentual citado no texto é `lateDeliveryRate` ou
`onTimeDeliveryRate`. Foi esse o caso real em que o modelo escreveu 99,04% no lugar de 90,04%.
Divergência conta como saída inválida: é retentada e, esgotadas as tentativas, vira `degraded`.
Só percentuais são conferidos; quantidades aparecem escritas de formas demais para uma regra confiável.

## O que ficou de fora de propósito

- **Segundo modelo ou texto montado por template:** complexidade sem problema concreto, e um
  texto pronto parece análise sem ser.
- **Timeout configurável e checkpoint:** entram quando houver necessidade medida.

## Como testar

- `run-delivery-analysis.test.ts` e `run-seller-analysis.test.ts`: chain que rejeita => relatório com
  `degraded`, métricas preservadas, detalhe só no `onDegraded`.
- `*.graph.test.ts`: retry (2 tentativas), falha sem repetir, estado final `failed`.
- `ai.routes.test.ts` e `ai-seller.routes.test.ts`: o 200 com `degraded` e o 503 só para IA não configurada.

Voltar ao [índice](README.md).
