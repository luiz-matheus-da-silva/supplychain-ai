# 12 - Plano: recortes geográficos na análise de entregas (Etapa 1)

> **Estado: planejado, ainda não implementado.** Este capítulo segue o roteiro "como pensar
> antes de criar um grafo" (objetivo, entradas, saídas, State, nós, decisões, falhas, testes)
> e o checklist do guia de LangGraph do projeto. O código só deve ser escrito depois de
> revisar este plano.

## Por que fazer

Hoje o grafo de entregas entrega ao modelo **seis números nacionais**. Com isso a IA só
consegue repetir "a taxa de atraso é X%", que o dashboard já mostra. Pior: o relatório diz
que "não há informações geográficas", o que descreve o recorte enviado e não o dataset (o
banco tem `customers.state`, `sellers.state` e `geolocation`).

Para apontar **onde os atrasos se concentram**, o modelo precisa receber comparações. A
divisão de trabalho continua a do projeto:

| Quem       | Faz                                                                           |
| ---------- | ----------------------------------------------------------------------------- |
| **Código** | calcula, filtra por amostra mínima e ordena os grupos; confere os números     |
| **LLM**    | interpreta as comparações, prioriza e recomenda, citando só números recebidos |

Frase para a entrevista: _o código detecta, o modelo explica e um validador confere._

## 1. Objetivo

Fazer a análise de entregas apontar, com evidência numérica, **em quais recortes
geográficos os atrasos se concentram**, sem afirmar causa.

Fora desta etapa (ficam para a Etapa 2, ver o fim do capítulo): categoria, mês, peso/frete,
tempos de aprovação e postagem, e qualquer laço de investigação com o modelo escolhendo
consultas.

## 2. Entradas

Nenhuma nova. O corpo de `POST /api/ai/delivery-analysis` continua `{ from?, to? }`.

Constantes de regra, em `rules/`, sem configuração por usuário:

| Constante          | Valor | Motivo                                                                                                                         |
| ------------------ | ----- | ------------------------------------------------------------------------------------------------------------------------------ |
| `MIN_GROUP_ORDERS` | 100   | com 100 entregas a margem da taxa é de cerca de ±10 p.p. (95%); serve para sinalizar concentração, não para fazer ranking fino |
| `TOP_GROUPS`       | 5     | contexto pequeno: o modelo local de 7B erra mais com muito texto                                                               |

## 3. Saídas

`metrics` ganha o campo `breakdowns` (e o relatório da tela passa a exibi-lo):

```ts
interface DeliveryGroup {
  key: string; // "AL"  ou  "SP→AL"
  totalDeliveredOrders: number; // pedidos com as duas datas
  lateDeliveredOrders: number;
  lateDeliveryRate: number; // calculado em código, 2 casas
  differenceVsNationalPp: number; // taxa do grupo - taxa nacional, em pontos percentuais
  shareOfLateOrders: number; // % dos atrasos nacionais que caem neste grupo
}

interface DeliveryBreakdown {
  groups: DeliveryGroup[]; // até TOP_GROUPS, por taxa de atraso decrescente
  eligibleGroups: number; // grupos com amostra >= MIN_GROUP_ORDERS
  omittedGroups: number; // grupos abaixo do mínimo (nunca ranqueados)
}

interface DeliveryBreakdowns {
  customerState: DeliveryBreakdown;
  route: DeliveryBreakdown; // UF do vendedor → UF do cliente
}
```

`shareOfLateOrders` importa porque taxa alta em grupo pequeno pesa pouco; o gargalo
operacional é onde há **taxa alta e volume de atrasos relevante**.

O schema de saída do LLM (`DeliveryAnalysisSchema`) **não muda**: os achados já têm
`evidence` e a lista `limitations` já existe.

## 4. State

Um campo novo, mantendo o State mínimo:

| Campo        | Tipo                         | Quem preenche                 |
| ------------ | ---------------------------- | ----------------------------- |
| `breakdowns` | `DeliveryBreakdowns \| null` | `collect_delivery_breakdowns` |

Status ganha `collecting_breakdowns` (sem novo status final).

## 5. Nós

Um nó novo, com uma responsabilidade (consultar e resumir os recortes). Nada de IA nele.

| Nó                            | Responsabilidade                                                             | Muda?    |
| ----------------------------- | ---------------------------------------------------------------------------- | -------- |
| `collect_delivery_metrics`    | métricas nacionais                                                           | não      |
| `check_data_sufficiency`      | veredito da amostra nacional                                                 | não      |
| `collect_delivery_breakdowns` | consulta por UF e rota; aplica mínimo, ordena e calcula diferenças em código | **novo** |
| `analyze_delivery_metrics`    | envia métricas **e** recortes ao modelo; valida os números                   | sim      |
| `insufficient_data_report`    | relatório sem IA                                                             | não      |

Por que um nó separado e não dentro de `collect_delivery_metrics`: o caminho sem IA
(amostra insuficiente) **não precisa** das consultas extras, e assim elas só rodam quando
valem a pena. Isso é uma razão concreta para o grafo, não decoração.

Lógica pura (testável sem banco), em `rules/delivery-breakdown.ts`:

- `buildDeliveryBreakdown(rows, nationalMetrics)`: aplica `MIN_GROUP_ORDERS`, calcula
  `lateDeliveryRate`, `differenceVsNationalPp` e `shareOfLateOrders`, ordena por taxa
  decrescente (desempate por mais atrasos, depois por chave) e corta em `TOP_GROUPS`.

Consulta, na porta que já existe (`AnalyticsRepository`), tipada e parametrizada, sem SQL
livre:

- `getDeliveryBreakdowns(filters)` devolve **todas** as linhas agregadas (no máximo 27 UFs
  e cerca de 700 rotas); quem escolhe os piores é o código da regra.

Definições para o SQL (mesmas do restante do projeto):

- Pedido elegível: tem data real e estimada de entrega; atraso = real > estimada.
- Período: data de compra, `from` inclusivo e `to` exclusivo, em UTC.
- UF do cliente: `customers.state` do pedido.
- Rota: `sellers.state` (de cada item) → `customers.state`. Um pedido com vendedores de
  UFs diferentes entra uma vez em cada rota (`DISTINCT` por pedido e UF do vendedor), então
  **somar as rotas não dá o total de pedidos**. Isso vira limitação visível.
- Pedidos sem UF do cliente ou do vendedor ficam fora do recorte (e são contados em
  `omittedGroups`/limitações, nunca tratados como "UF zero").

## 6. Arestas e decisões

Nenhuma decisão nova. A aresta condicional existente continua sendo a única, e apenas
muda o destino do ramo `analyze`:

```text
START
  -> collect_delivery_metrics
  -> check_data_sufficiency --(condicional)--+
                                             |
  sufficient ou limited -> collect_delivery_breakdowns -> analyze_delivery_metrics -> END
  insufficient          -> insufficient_data_report -> END   (sem recortes e sem IA)
```

A chave do roteador passa de `analyze` para `continue`, para não prometer que o próximo nó
é a análise.

Por que não criar uma segunda aresta condicional "há grupos suficientes?": quando nenhum
grupo atinge o mínimo, o modelo ainda deve analisar o quadro nacional, com a ressalva
explícita. É um dado para a limitação, não um desvio de fluxo (guia, seção 6.3: não
transformar cada regra em nó ou aresta).

## 7. Prompt e conferência pós-resposta

**Prompt** (`delivery-analysis.prompt.ts`), acrescentar:

- Descrição de `breakdowns` e de cada campo.
- Regra de linguagem: usar "concentração de atrasos", "acima da média nacional"; **nunca**
  "a causa é", "devido a", "por culpa de". A causa não está nos dados.
- Citar apenas grupos e números presentes em `breakdowns`; copiar os percentuais.
- Se `eligibleGroups` for 0, dizer que a amostra por recorte é pequena, sem inventar grupos.
- Remover qualquer instrução que leve o modelo a dizer que "não há dados geográficos" quando
  `breakdowns` foi enviado.

**Conferência** (`rules/analysis-numbers.ts`): o conjunto de percentuais permitidos passa de
2 valores para: taxas nacionais + `lateDeliveryRate` e `shareOfLateOrders` de cada grupo
enviado. Percentual fora do conjunto continua contando como saída inválida (retentada, e
depois degradada). Os `differenceVsNationalPp` são enviados prontos e entram no conjunto
para o caso de o modelo escrever "+3,2%".

Não será conferido nesta etapa (limitação registrada): se o modelo citou UF inexistente em
texto livre. O ganho não paga o risco de regex frágil; entra na Etapa 2 se necessário.

## 8. Falhas e fallback

| Falha                                           | Tratamento                                                                                                            |
| ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Consulta de recortes falha (banco)              | o erro sobe, como na coleta nacional: banco indisponível é erro controlado, não "amostra insuficiente"                |
| Nenhum grupo com amostra mínima                 | segue com `groups: []` e adiciona a ressalva em `limitations`; a IA analisa o nacional                                |
| Modelo indisponível ou saída inválida (2 tent.) | igual ao de hoje: `degraded`, HTTP 200, **mantendo `metrics.breakdowns`** (a tela ainda mostra as tabelas calculadas) |
| Amostra nacional insuficiente                   | igual ao de hoje; `breakdowns` fica `null`                                                                            |

Consequência de produto: mesmo sem IA o usuário passa a ver **onde** os atrasos estão,
porque a parte útil é determinística. A IA melhora a leitura, não é a única fonte.

## 9. Testes (antes de dar por pronto)

| Camada          | Cenário                                                                                                                                                                            |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Regra pura      | mínimo de 100 respeitado (grupo de 99 nunca entra); ordenação e desempates; `differenceVsNationalPp` e `shareOfLateOrders` corretos; `TOP_GROUPS`; `omittedGroups`                 |
| Banco (PG real) | cenário controlado com clientes e vendedores de UFs diferentes; pedido com vendedores de 2 UFs conta em 2 rotas e **não** multiplica receita; bordas de período; UF nula fica fora |
| Grafo           | `insufficient` **não** chama `getDeliveryBreakdowns`; `sufficient` e `limited` chamam e entregam ao modelo; erro da consulta sobe                                                  |
| Validador       | percentual de grupo aceito; percentual inventado rejeitado, retentado e degradado, com `breakdowns` preservado                                                                     |
| Rota HTTP       | resposta traz `metrics.breakdowns`; contrato no OpenAPI                                                                                                                            |
| Web             | tabelas de recortes aparecem com e sem `analysis`; estado sem grupos mostra a ressalva                                                                                             |

O seed de teste (`tests/support/database/seed.ts`) precisa aceitar `customerState` e
`sellerState` por pedido/item, hoje fixos em `SP`.

## 10. Passos de implementação (um commit por passo)

1. Seed de teste com UFs, regra pura `delivery-breakdown` e seus testes.
2. Consulta `getDeliveryBreakdowns` no repositório, com teste em PostgreSQL real.
3. State, nó `collect_delivery_breakdowns`, aresta e testes de grafo.
4. Prompt, conferência estendida e testes (incluindo o caso do número inventado).
5. Rota, OpenAPI e frontend (tabelas de recortes e ressalvas).
6. Documentação final (este capítulo passa a "implementado"), README do módulo e exemplo real
   executado com o Ollama, antes e depois, para o README do projeto.

## 11. Riscos

- **Correlação lida como causa.** Mitigação: regra de linguagem no prompt, limitação fixa
  no relatório e nenhuma pergunta "por quê" ao modelo.
- **Contexto maior piora o modelo de 7B.** Mitigação: no máximo 5 grupos por recorte. Se
  ainda degradar muito, medir a taxa de saídas inválidas antes de aumentar qualquer coisa.
- **Rota inflada por pedidos com vários vendedores.** Mitigação: `DISTINCT` + limitação.
- **Grupos pequenos com taxa extrema.** Mitigação: `MIN_GROUP_ORDERS` e `shareOfLateOrders`.

## Etapa 2 (não faz parte deste plano)

Só depois da Etapa 1 funcionando e medida:

- Recortes por categoria e por mês.
- Laço de investigação (`investigate` → `decide_if_enough` → aprofundar), com limite de
  iterações e ferramentas de leitura tipadas. Reaproveita as consultas e a conferência
  desta etapa. Pede modelo mais forte que o `qwen2.5vl:7b`, ou aceita mais degradações.

Voltar ao [índice](README.md).
