# 13 - Seller Intelligence com comparação, notas e tendência

> **Estado: planejado, ainda não implementado.** Segue o roteiro "como pensar antes de criar um
> grafo": objetivo, entradas, saídas, State, nós, decisões, falhas, testes. Ao implementar, os
> desvios entram no fim do capítulo, como foi feito no [capítulo 12](12-plano-recortes-geograficos.md).

## Por que fazer

Hoje o grafo do vendedor entrega ao modelo **seis números do próprio vendedor**: pedidos, itens,
receita, taxa de atraso, nota média e quantidade de avaliações. O prompt chega a **proibir** a
comparação ("você só recebeu os dados dele"). Resultado: a IA só consegue dizer "taxa 12%, nota
3,9", sem saber se isso é bom ou ruim. É o mesmo problema que o capítulo 12 resolveu nas
entregas.

O banco tem o que falta. Medido no dataset completo:

| Fato                                 | Número                                                                 |
| ------------------------------------ | ---------------------------------------------------------------------- |
| Avaliações no banco                  | 99.224, das quais 41% com comentário                                   |
| Distribuição das notas               | 57,8% nota 5 · 19,3% nota 4 · 8,2% nota 3 · 3,2% nota 2 · 11,5% nota 1 |
| Nota média em pedidos **atrasados**  | **2,57** (7.701 avaliações)                                            |
| Nota média em pedidos **no prazo**   | **4,29**                                                               |
| Vendedores com 30 ou mais avaliações | 630                                                                    |

Duas conclusões orientam o desenho: a distribuição das notas tem forma de "U" (a média esconde
muito), e o prazo explica boa parte da nota (por isso cruzar os dois vale mais que olhar cada
um sozinho).

A divisão de trabalho continua a do projeto:

| Quem       | Faz                                                                                   |
| ---------- | ------------------------------------------------------------------------------------- |
| **Código** | compara com os outros vendedores, monta distribuição, cruzamento e tendência; confere |
| **LLM**    | interpreta as comparações, prioriza e recomenda, citando só números recebidos         |

## 1. Objetivo

Fazer a análise de vendedor responder, com evidência numérica e sem afirmar causa:

1. **Contexto:** como o vendedor está **em relação aos outros** (atraso e nota)?
2. **Satisfação:** a nota média esconde uma polarização? Quantos clientes deram nota 1 ou 2?
3. **Prazo × nota:** a nota cai nos pedidos atrasados? Quanto?
4. **Tendência:** está melhorando ou piorando ao longo do tempo?

Fora desta etapa (fica para a Etapa 2, no fim): **texto dos comentários** dos clientes e qualquer
laço de investigação em que o modelo escolhe consultas.

## 2. Entradas

Nenhuma nova. O corpo de `POST /api/ai/seller-analysis` continua `{ sellerId, from?, to? }`.

Constantes de regra, em `rules/`, sem configuração por usuário:

| Constante                      | Valor | Motivo                                                                                                  |
| ------------------------------ | ----- | ------------------------------------------------------------------------------------------------------- |
| `MIN_PEER_ELIGIBLE_ORDERS`     | 30    | um par entra na base da taxa de atraso com pelo menos 30 pedidos elegíveis (mesmo corte da suficiência) |
| `MIN_PEER_REVIEWS`             | 10    | um par entra na base da nota com pelo menos 10 avaliações (mesmo corte da suficiência)                  |
| `MIN_PEERS`                    | 30    | com menos de 30 pares a mediana e os percentis não dizem nada: a comparação é omitida                   |
| `MIN_GROUP_REVIEWS`            | 10    | média de nota de um grupo (no prazo / atrasado) só aparece com 10 avaliações                            |
| `MIN_QUARTER_ELIGIBLE_ORDERS`  | 10    | taxa de atraso de um trimestre só aparece com 10 pedidos elegíveis                                      |
| `MIN_QUARTER_REVIEWS`          | 5     | nota de um trimestre só aparece com 5 avaliações                                                        |
| `TREND_WINDOW_QUARTERS`        | 8     | no máximo os 8 trimestres mais recentes do período                                                      |
| `TREND_RECENT_QUARTERS`        | 2     | "recente" = os 2 últimos trimestres com pedidos; "anterior" = todos os que vêm antes                    |
| `TREND_MIN_SIDE_ELIGIBLE`      | 30    | cada lado da tendência de atraso precisa de 30 pedidos elegíveis                                        |
| `TREND_MIN_SIDE_REVIEWS`       | 10    | cada lado da tendência de nota precisa de 10 avaliações                                                 |
| `TREND_LATE_RATE_THRESHOLD_PP` | 5     | variação de atraso abaixo de 5 p.p. é "estável"                                                         |
| `TREND_SCORE_THRESHOLD`        | 0,3   | variação de nota abaixo de 0,3 ponto é "estável"                                                        |

Os limiares são cortes práticos, não cálculos estatísticos, e aparecem nas `limitations`.

## 3. Saídas

`SellerAnalysisReport` ganha o campo `insights`, **irmão** de `metrics` (não dentro dele, pelo mesmo
motivo do capítulo 12: `metrics` é o item oficial da listagem de vendedores e não muda):

```ts
interface PeerComparison {
  peerCount: number; // pares com amostra suficiente, sem contar o próprio vendedor
  peerMedian: number;
  peerP25: number;
  peerP75: number;
  differenceVsMedian: number; // valor do vendedor - mediana (p.p. para atraso, pontos para nota)
  betterThanPeersPercent: number; // % dos pares com valor estritamente pior que o do vendedor
}

interface SellerBenchmark {
  lateDeliveryRate: PeerComparison | null; // menor é melhor
  averageReviewScore: PeerComparison | null; // maior é melhor
}

interface ScoreDistribution {
  totalReviews: number;
  counts: Record<'1' | '2' | '3' | '4' | '5', number>;
  negativeShare: number | null; // notas 1 e 2, em %
  neutralShare: number | null; // nota 3
  positiveShare: number | null; // notas 4 e 5
}

interface ScoreByPunctuality {
  onTime: { reviewCount: number; averageScore: number | null };
  late: { reviewCount: number; averageScore: number | null };
  gap: number | null; // média no prazo - média com atraso (pontos de nota)
}

interface QuarterPoint {
  quarter: string; // "2018-T1"
  eligibleDeliveredOrders: number;
  lateDeliveredOrders: number;
  lateDeliveryRate: number | null; // null abaixo de MIN_QUARTER_ELIGIBLE_ORDERS
  reviewCount: number;
  averageReviewScore: number | null; // null abaixo de MIN_QUARTER_REVIEWS
}

type TrendDirection = 'improving' | 'worsening' | 'stable' | 'insufficient';

interface SellerTrend {
  quarters: QuarterPoint[]; // cronológico, só trimestres com pedidos
  lateDeliveryRate: { direction: TrendDirection; changePp: number | null };
  averageReviewScore: { direction: TrendDirection; change: number | null };
}

interface SellerInsights {
  benchmark: SellerBenchmark;
  scoreDistribution: ScoreDistribution;
  scoreByPunctuality: ScoreByPunctuality;
  trend: SellerTrend;
  limitations: string[]; // determinísticas, geradas pela regra
}
```

`insights` é `null` no caminho de amostra insuficiente (o nó nem roda). Quando o modelo falha,
`insights` **continua** na resposta, como os recortes do capítulo 12: a tela mostra os gráficos
mesmo com a IA degradada.

O schema de saída do LLM (`SellerAnalysisSchema`) **não muda**.

## 4. State

Um campo novo:

| Campo      | Tipo                     | Quem preenche             |
| ---------- | ------------------------ | ------------------------- |
| `insights` | `SellerInsights \| null` | `collect_seller_insights` |

Status ganha `insights_collected` (sem novo status final).

## 5. Nós

Um nó novo, com uma responsabilidade (consultar e resumir). Nada de IA nele.

| Nó                                | Responsabilidade                                                          | Muda?    |
| --------------------------------- | ------------------------------------------------------------------------- | -------- |
| `collect_seller_metrics`          | indicadores oficiais do vendedor                                          | não      |
| `check_seller_data_sufficiency`   | veredito da amostra do vendedor                                           | não      |
| `collect_seller_insights`         | consulta pares e pedidos do vendedor; monta comparação, notas e tendência | **novo** |
| `analyze_seller_metrics`          | envia indicadores **e** `insights` ao modelo; valida os percentuais       | sim      |
| `insufficient_seller_data_report` | relatório sem IA                                                          | não      |

Por que um nó separado: o caminho sem IA (vendedor com menos de 10 pedidos) **não precisa** das
consultas extras. A base de pares varre todos os vendedores do período, então vale não pagar por
ela quando o resultado não será usado.

### Lógica pura (testável sem banco)

Em `rules/seller-insights.ts`, uma função por pergunta, mais a que as junta:

- `buildPeerComparison(value, peerValues)`: mediana, P25, P75 (interpolação linear, 2 casas),
  diferença para a mediana e `betterThanPeersPercent`. Empate **não** conta como melhor.
- `buildScoreDistribution(scores)`: contagens e participações; `null` nas participações sem avaliação.
- `buildScoreByPunctuality(orderRows)`: média de nota por grupo, só com `MIN_GROUP_REVIEWS`.
- `buildSellerTrend(orderRows)`: agrupa por trimestre (UTC), aplica os mínimos e compara
  recente × anterior ponderando por volume.
- `buildSellerInsights(metrics, peerRows, orderRows)`: junta tudo e gera as `limitations`.

### Consulta

Uma porta nova, `SellerInsightsRepository` (Interface Segregation: o nó não precisa de listagem
nem de ordenação, e `SellersRepository` não precisa conhecer comparação), com dois métodos
tipados e parametrizados, **sem SQL livre**:

- `getPeerRows(period)`: **uma linha por vendedor** com pedidos no período, só contagens
  (`eligibleDeliveredOrders`, `lateDeliveredOrders`, `reviewCount`, `scoreSum`). Mediana e
  percentis saem do código, como no capítulo 12: nada de `PERCENTILE_CONT` nem ranking no SQL. São
  cerca de 3 mil linhas pequenas.
- `getSellerOrderRows({ sellerId, period })`: **uma linha por par (pedido, avaliação)** do
  vendedor (data de compra, elegível, atrasado, nota ou `null`). Um vendedor grande tem poucos
  milhares de linhas. Distribuição, cruzamento prazo × nota e trimestres saem do código.

Os dois métodos rodam em paralelo (`Promise.all`).

Definições (as mesmas do restante do projeto):

- Pedido elegível: tem data real e estimada de entrega; atraso = real > estimada.
- Período: data de compra, `from` inclusivo e `to` exclusivo, em UTC.
- A avaliação pertence ao **pedido**: em pedido com vários vendedores, a mesma avaliação conta
  para cada um (limitação que já existe e continua visível).
- `reviewCount` e a nota média do vendedor usam o mesmo critério da listagem
  (`filtered_seller_orders` ligado a `reviews`), então a distribuição **soma** o `reviewCount`.
- O grupo de pares é o conjunto de vendedores com amostra suficiente **no mesmo período**, sem o
  próprio vendedor.

## 6. Arestas e decisões

Nenhuma decisão nova. A aresta condicional existente continua a única e apenas muda o destino do
ramo que segue para a IA:

```text
START
  -> collect_seller_metrics
  -> check_seller_data_sufficiency --(condicional)--+
                                                    |
  sufficient ou limited -> collect_seller_insights -> analyze_seller_metrics -> END
  insufficient          -> insufficient_seller_data_report -> END   (sem consultas extras e sem IA)
```

A chave do roteador passa de `analyze` para `continue`, pelo mesmo motivo do capítulo 12.

## 7. Prompt e conferência pós-resposta

**Prompt.** Seção nova `SELLER INSIGHTS`, com o JSON compacto de `insights`, e três mudanças de regra:

- A restrição "não compare o vendedor com outros vendedores" **deixa de valer**: o modelo pode
  comparar **somente** com os números de `benchmark`. Continua proibido citar vendedor específico.
- Linguagem de associação, nunca de causa: "a nota é menor nos pedidos atrasados", jamais "o atraso
  causa a nota baixa" nem "o vendedor causa o atraso". A avaliação pertence ao pedido e o atraso
  pode vir de transportadora ou região.
- Comparação nula ou tendência `insufficient` significa "sem base para comparar", e **não** "está
  na média". O modelo é instruído a dizer isso nas limitações.

**Conferência.** Hoje o grafo de vendedor **não tem** a conferência de percentuais que o de
entregas já tem. Esta etapa corrige isso, extraindo a regra para um utilitário compartilhado
(`findUnsupportedPercentagesInTexts`) usado pelos dois grafos. Percentuais permitidos:

- a taxa de atraso do vendedor;
- mediana, P25, P75 e |diferença| da taxa de atraso dos pares, e `betterThanPeersPercent` das duas comparações;
- `negativeShare`, `neutralShare` e `positiveShare`;
- a taxa de atraso de cada trimestre e |`changePp`| da tendência.

Percentual fora dessa lista é saída inválida e entra no retry (máximo de 2 tentativas, como hoje).
Notas (de 1 a 5) não são percentuais e não entram na conferência, como a quantidade de pedidos.

## 8. Falhas e fallback

| Situação                                                | Comportamento                                                                              |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Menos de 10 pedidos do vendedor                         | caminho sem IA: `insights = null`, sem consultas extras                                    |
| Poucos pares (`< MIN_PEERS`)                            | `benchmark` com `null` nas comparações e uma limitação explícita; o restante segue         |
| Vendedor sem avaliação                                  | distribuição com contagens zero e participações `null`; nota por prazo `null`              |
| Grupo (no prazo ou atrasado) com menos de 10 avaliações | média `null` daquele grupo e `gap` `null`, com limitação                                   |
| Menos de 2 trimestres comparáveis                       | tendência `insufficient`; o gráfico mostra o que existe e avisa                            |
| Banco indisponível na nova coleta                       | erro controlado da aplicação, como na coleta de métricas (não vira "amostra insuficiente") |
| Modelo fora do ar ou saída inválida                     | resultado degradado, **com** `insights` e métricas                                         |

## 9. Tela

Os gráficos são calculados pela aplicação e aparecem **mesmo com a IA degradada**, antes da
interpretação. Cada um usa uma só medida, cor com significado e rótulo direto (nada depende só
da cor). Todos têm "Ver como tabela".

| Seção                        | Forma                                                                                          |
| ---------------------------- | ---------------------------------------------------------------------------------------------- |
| Comparação com os vendedores | gráfico de bala por indicador: faixa P25 a P75 dos pares, traço na mediana e ponto do vendedor |
| Distribuição das notas       | barras horizontais de 5 a 1, com contagem e %, vermelho (1-2), neutro (3), verde (4-5)         |
| Nota por prazo               | duas barras (no prazo × atrasado) numa escala fixa de 1 a 5, com a diferença em pontos         |
| Evolução por trimestre       | duas linhas pequenas lado a lado (atraso em %, nota de 1 a 5): duas medidas, dois gráficos     |

Mobile: os gráficos empilham. Trimestres sem amostra aparecem como lacuna na linha, nunca como zero.

## 10. Testes (antes de dar por pronto)

Regra pura (sem banco, é onde mora a lógica):

- `buildPeerComparison`: mediana de quantidade par e ímpar, percentis, empate não conta como melhor, vendedor fora da base.
- Corte de pares abaixo de `MIN_PEERS` e do próprio vendedor com amostra menor que o mínimo.
- Distribuição soma o total e trata zero avaliações sem dividir por zero.
- Nota por prazo: grupo pequeno vira `null`; só pedidos elegíveis entram.
- Tendência: melhora, piora, estável, lado sem amostra, um só trimestre; trimestre sem amostra vira `null`, nunca 0.

Integração, em PostgreSQL real:

- pares e linhas do vendedor respeitam período, contam o pedido uma vez com vários itens do mesmo
  vendedor e ligam avaliações ao pedido; `reviewCount` e a soma da distribuição batem com a listagem.

Grafo e API:

- o nó novo roda só no ramo `continue`; o ramo insuficiente não consulta (o fake registra zero chamadas).
- `insights` chega ao modelo e ao relatório; mantido quando a IA degrada; `null` no ramo insuficiente.
- percentual inventado (ex.: "42%" fora da lista) é barrado e retentado; percentual da lista passa.
- OpenAPI descreve `insights`; a rota devolve o campo.

Tela: gráficos com dados, estado sem pares, tendência insuficiente e relatório degradado com gráficos visíveis.

## 11. Passos de implementação (um commit por passo)

1. Regra pura `seller-insights` com testes, e `customerState`/avaliações no seed de teste.
2. Porta `SellerInsightsRepository` e implementação PostgreSQL, testada em banco real (e medida com `EXPLAIN ANALYZE`).
3. Nó `collect_seller_insights`, State, aresta, caso de uso e composição.
4. Prompt, utilitário compartilhado de percentuais e conferência no grafo de vendedor.
5. OpenAPI.
6. Tela (`SellerInsightsSection`) com os quatro gráficos.
7. Documentação final: desvios deste capítulo, exemplo real com o Ollama, README do módulo e roadmap.

## 12. Riscos

- **Contexto maior piora o modelo de 7B** (já aconteceu no capítulo 12). Mitigação: `insights`
  compacto (no máximo 8 trimestres e números já arredondados) e a janela de contexto de 8192 tokens que já existe.
- **Associação lida como causa.** Mitigação: regra de linguagem no prompt, `limitations` fixas
  vindas do código e a limitação existente de que a avaliação pertence ao pedido.
- **Base de pares custosa.** Mitigação: uma consulta agregada com só contagens, medida antes de
  fechar; roda só no ramo que usa IA. Se passar de 500 ms no histórico completo, o plano de
  contingência é materializar as contagens por vendedor, e isso exige nova decisão.
- **Mediana de pares com viés de amostra** (vendedores pequenos têm taxas extremas). Mitigação:
  só entram pares acima dos mínimos e o corte aparece nas `limitations`.

## Etapa 2 (não faz parte deste capítulo)

- **Texto dos comentários**: o modelo resume os temas das notas 1-2 (atraso, produto errado,
  embalagem) a partir de uma amostra pequena e determinística dos comentários mais recentes,
  truncados. É onde o LLM agrega mais, mas pede decisões que esta etapa evita: dado pessoal que
  pode aparecer no texto, contexto maior e um resumo que é interpretação e não número (precisa de
  rótulo próprio na tela e de uma regra para não inventar percentuais).
- Laço de investigação com limite de iterações, depois de medir esta etapa.

Voltar ao [índice](README.md).
