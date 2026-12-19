# Módulo de análise de vendedor (LangGraph)

Transforma os indicadores de UM vendedor em um diagnóstico estruturado (resumo, nível de
desempenho, achados, recomendações e limitações). Segue o mesmo padrão do módulo
[`delivery-analysis`](../delivery-analysis/README.md); o tutorial geral está em
[`docs/langgraph/`](../../../../../../docs/langgraph/README.md).

## Fluxo

```
START
  │
  ▼
collect_seller_metrics          → SellersRepository.list({ sellerId, limit: 1, período })
  │                                preenche `metrics`; vendedor inexistente lança SellerNotFoundError
  ▼
check_seller_data_sufficiency   → regra pura (rules/data-sufficiency.ts), sem IA
  │                                preenche `sufficiency` (sufficient | limited | insufficient)
  │
  ├── sufficient ou limited ──► analyze_seller_metrics → SellerAnalysisChain.invoke
  │                              até 2 tentativas se a saída for inválida
  │                              `status = 'completed'` (ou 'failed' se o modelo falhar: resultado degradado)
  │
  └── insufficient ───────────► insufficient_seller_data_report (sem chamar a IA)
                                 `status = 'insufficient_data'`, `analysis` fica nulo
  ▼
END
```

## Regras de suficiência (determinísticas)

| Situação                                       | Veredito       | O que acontece                            |
| ---------------------------------------------- | -------------- | ----------------------------------------- |
| Menos de 10 pedidos no período                 | `insufficient` | Termina sem IA; motivos em `sufficiency`  |
| 10 a 29 pedidos                                | `limited`      | A IA analisa; as ressalvas vão ao modelo  |
| Menos de 30 pedidos elegíveis para o atraso    | `limited`      | Ressalva sobre a taxa de atraso           |
| Sem pedidos elegíveis (taxa `null`)            | `limited`      | Taxa de atraso indisponível (não é 0%)    |
| Menos de 10 avaliações / nenhuma avaliação     | `limited`      | Nota média pouco confiável / indisponível |
| 30 ou mais pedidos e amostras acima dos cortes | `sufficient`   | A IA analisa normalmente                  |

Os cortes (`10`, `30`, `30`, `10`) são regras de negócio, não cálculo estatístico, e ficam
como constantes nomeadas em `rules/data-sufficiency.ts`. Não reaproveitam os 385 pedidos do
grafo de entregas: um vendedor típico do Olist tem poucos pedidos.

## Fallback

Se o modelo falhar (indisponível, ou saída inválida após 2 tentativas), o grafo termina em
`failed` e o caso de uso devolve **200** com os indicadores, `analysis: null` e
`degraded: { reason }`. O detalhe técnico vai só para o log. Sem `OLLAMA_MODEL` continua 503.
Política completa em [`docs/langgraph/11-politica-de-fallback.md`](../../../../../../docs/langgraph/11-politica-de-fallback.md);
passo a passo da construção em [`docs/langgraph/10-grafo-de-vendedores.md`](../../../../../../docs/langgraph/10-grafo-de-vendedores.md).

## Decisões de projeto

- **Um vendedor por execução.** `sellerId` é obrigatório. Analisar "todos os vendedores"
  seria outro tipo de análise (portfólio/ranking), não esta.
- **O modelo não recebe `sellerId` nem CEP.** Os indicadores são enviados sem o identificador,
  e as ressalvas de amostra vão junto como texto (`limitations`).
- **A avaliação pertence ao pedido**, não ao vendedor. Em pedidos com vários vendedores a
  mesma avaliação conta para cada um. O prompt e o schema (`limitations`) tratam isso.
- **Saída inválida** vira `InvalidSellerAnalysisOutputError` na chain
  (`infrastructure/ai/chains/seller-analysis.chain.ts`), e é isso que o nó retenta.

## Como usar

```ts
const graph = createSellerAnalysisGraph({ sellersRepository, chain });

const result = await graph.invoke({
  request: { sellerId: '...', from: new Date('2026-01-01'), to: new Date('2026-12-01') },
});

result.analysis; // SellerAnalysis | null
```

HTTP: `POST /api/ai/seller-analysis` com `{ "sellerId": "...", "from": "2026-01-01", "to": "2026-01-31" }`
(`from` e `to` opcionais). Respostas: 200 (inclusive `analysis: null` quando insuficiente),
400 corpo inválido, 404 vendedor inexistente, 503 IA não configurada.

LangGraph Studio: grafo `seller_analysis` (`langgraph.json`), entrada `{ "request": { "sellerId": "..." } }`.

Testes: `npm test --workspace apps/api` (espelham esta estrutura em `apps/api/tests/`).
