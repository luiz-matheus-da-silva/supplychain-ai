# Módulo de análise de demanda (LangGraph)

Compara a demanda histórica de **dois períodos explícitos** e transforma o que a aplicação calculou
em uma interpretação estruturada (resumo, achados, recomendações e limitações), **sem prever o
futuro** (RF-014). Segue o padrão dos módulos
[`delivery-analysis`](../delivery-analysis/README.md) e [`seller-analysis`](../seller-analysis/README.md);
o plano, os desvios e a execução real estão em
[`docs/langgraph/14-plano-demand-intelligence.md`](../../../../../../docs/langgraph/14-plano-demand-intelligence.md).

## Fluxo

```
START
  │
  ▼
collect_demand_totals          → DemandInsightsRepository.getMonthRows (linhas por mês dos dois períodos)
  │                               preenche `monthRows` e `totals` (somados em código)
  ▼
check_demand_sufficiency       → regra pura (rules/demand-sufficiency.ts), sem IA
  │                               preenche `sufficiency` (sufficient | limited | insufficient)
  │
  ├── breakdown (todas as categorias) ──► collect_category_breakdown ──┐
  ├── compute (uma categoria só) ───────────────────────────────────────┤
  │                                                                     ▼
  │                                                       compute_demand_variations
  │                                    variações, ranking, mix, série e contexto, tudo em código
  │                                                                     ▼
  │                                                       analyze_demand_variations → DemandAnalysisChain.invoke
  │                              até 2 tentativas se a saída for inválida, citar percentual inventado,
  │                              categoria que não estava nos dados ou tom de previsão
  │
  └── insufficient ──► insufficient_demand_data_report (sem chamar a IA nem consultar categorias)
  ▼
END
```

## Regras

- **Períodos**: obrigatórios e explícitos, de 7 a 1096 dias, sem sobreposição (`rules/demand-periods.ts`,
  usada pela borda HTTP e pelo schema da aplicação). Na API, `from`/`to` são dias **inclusivos**; o
  mapper converte `to` para o dia seguinte, exclusivo.
- **Suficiência**: cada período precisa de 100 itens e 50 pedidos, senão `insufficient` (o modelo não
  é chamado). Cobertura abaixo de 90% dos dias com pedido vira `limited` e ressalva.
- **Percentual** de variação só existe com base maior que zero; categoria só ganha percentual com
  30 itens na base. Direção `stable` até 5% (em módulo).
- **Contexto**: `sameSeason`, `durationMismatch` e `thinCoverage` entram no prompt e na tela.

## Conferência pós-resposta (`rules/demand-analysis-numbers.ts`)

Violação conta como saída inválida (nova tentativa; depois degrada):

1. **Percentuais** citados precisam ser um dos calculados (ou escritos pela aplicação nas ressalvas).
2. **Categorias** citadas (formato `a_b`) precisam ter sido entregues, comparadas sem acento.
3. **Tom de previsão** (`vai crescer`, `deve aumentar`, `próximo semestre`, ...). Fora do `limitations`
   do modelo, onde "não é previsão" é legítimo.

Quantidades e valores em reais **não** são conferidos (limitação documentada no capítulo 14).

## Fallback

Modelo indisponível ou saída inválida após 2 tentativas: **200** com `analysis: null`, `degraded` e
`variations` mantido (a tela continua mostrando os números e os gráficos). O detalhe vai só para o
log. Sem `OLLAMA_MODEL`, 503. Categoria inexistente, 404 `CATEGORY_NOT_FOUND`.

## Como usar

HTTP: `POST /api/ai/demand-analysis`

```json
{
  "current": { "from": "2018-01-01", "to": "2018-06-30" },
  "comparison": { "from": "2017-01-01", "to": "2017-06-30" },
  "category": "cama_mesa_banho"
}
```

`category` é opcional. LangGraph Studio: grafo `demand_analysis` (`langgraph.json`); no Studio as datas
chegam como texto e `to` é **exclusivo**.

Testes: `npm test --workspace apps/api`.
