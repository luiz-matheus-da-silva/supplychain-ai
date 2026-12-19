# 14 - Demand Intelligence: comparação de demanda entre dois períodos

> **Estado: implementado.** O capítulo nasceu como plano (roteiro "como pensar antes de criar um
> grafo": objetivo, entradas, saídas, State, nós, decisões, falhas, testes) e foi seguido, com os
> desvios, as medições e a execução real registrados em
> [Como ficou](#como-ficou-e-o-que-mudou-em-relação-ao-plano), no fim do capítulo.
>
> Requisito de origem: **RF-014** (Should) e a seção 8.3 da especificação
> ([07 - Workflows de IA](../especificacao/07-workflows-de-ia.md)).

## Por que fazer

É o terceiro workflow e o único que ainda não existe. A diferença para os outros dois é que aqui
a pergunta é **comparativa por natureza**: "o volume de vendas mudou entre o período A e o período
B, e em quais categorias?". Um número isolado não responde nada, então a comparação é o produto,
não um enfeite.

A divisão de trabalho é a do projeto, e aqui ela é mais importante que nos outros fluxos, porque o
risco de o modelo **inventar previsão** é alto:

| Quem       | Faz                                                                                                  |
| ---------- | ---------------------------------------------------------------------------------------------------- |
| **Código** | totaliza os dois períodos, calcula toda variação, ranqueia categorias, mede cobertura e sazonalidade |
| **LLM**    | interpreta o que já foi calculado e sugere onde investigar, **sem prever** e sem afirmar causa       |

### O que o banco tem (medido no dataset completo)

| Fato                                         | Número                                                                              |
| -------------------------------------------- | ----------------------------------------------------------------------------------- |
| Intervalo das compras                        | 2016-09-05 a 2018-10-17                                                             |
| Pedidos com itens por mês, 2017-02 a 2018-08 | de 1.710 (fev/2017) a 7.405 (nov/2017); cobertura de **todos os dias** do mês       |
| 2016                                         | quase vazio: 2 pedidos em set, 290 em out, **nenhum em nov**, 1 em dez              |
| 2018-09 e 2018-10                            | truncados: 1 pedido não cancelado em setembro; nenhum em outubro                    |
| Crescimento                                  | forte: jan/2017 com 784 pedidos, jan/2018 com 7.159 (9 vezes)                       |
| Pico                                         | nov/2017, 7.405 pedidos (Black Friday)                                              |
| Categorias distintas                         | 73; 54 delas com 100 itens ou mais                                                  |
| Itens de produto sem categoria               | 1.603 de 112.650 (**1,42%**)                                                        |
| Pedidos cancelados + indisponíveis           | 1.234 de 99.441 (1,2%)                                                              |
| Custo de uma consulta de totais              | ~35 ms no histórico completo (varredura de `orders`/`order_items`, sem índice novo) |

Quatro consequências orientam o desenho, e todas viram regra em código:

1. **Sazonalidade e crescimento confundem a comparação.** Comparar dez/2017 com nov/2017 mostra
   "queda" ou "alta" que é só calendário. O código detecta quando os dois períodos **não** são
   a mesma época do ano e avisa; o modelo não pode explicar a variação por "sazonalidade" se o
   aviso não veio nos dados.
2. **Períodos sem dados existem** (2016, set/2018 em diante). Variação sobre uma base quase vazia
   (2 pedidos para 290) é matematicamente correta e analiticamente inútil. O código mede a
   **cobertura** (dias com pedido ÷ dias do período) e bloqueia ou ressalva.
3. **Percentual sobre base pequena explode.** Categoria que foi de 3 para 12 itens "cresceu 300%".
   O ranking usa **variação absoluta de itens**; o percentual só aparece com base mínima.
4. **Duração diferente distorce.** 31 dias contra 28 dias não são comparáveis em total. O código
   calcula também a **média por dia** e o fluxo trata a duração como dado.

## 1. Objetivo

Responder, com evidência numérica, calculada em código e sem prever o futuro:

1. **Panorama:** pedidos, itens e receita mudaram quanto entre os dois períodos?
2. **Onde:** quais categorias mais **ganharam** e mais **perderam** volume, e quanto da mudança
   total cada uma explica?
3. **Composição:** o mix mudou (alguma categoria ganhou ou perdeu participação no total)?
4. **Confiança:** a comparação é justa (mesma época do ano, mesma duração, sem lacunas de dados)?

Fora desta etapa (ver "Etapa 2"): previsão, drill-down por produto, mais de dois períodos,
comparação por vendedor ou região.

## 2. Entradas

Novo endpoint `POST /api/ai/demand-analysis`. **Os dois períodos são obrigatórios e explícitos**
(o requisito diz "período atual e período de comparação"; nada de "período anterior" adivinhado
pelo servidor):

```jsonc
{
  "current": { "from": "2018-01-01", "to": "2018-06-30" },
  "comparison": { "from": "2017-01-01", "to": "2017-06-30" },
  "category": "cama_mesa_banho", // opcional: nome original da categoria
}
```

A convenção de datas é a dos demais endpoints: `from` e `to` são **dias inclusivos** (UTC); o
mapper converte `to` para o início do dia seguinte, exclusivo, como em `analytics-filter.mapper`.

A tela ajuda sem tirar a explicitude: dois botões preenchem os campos ("mesmo período do ano
anterior" e "período imediatamente anterior"), mas o que viaja para a API são sempre as quatro
datas.

### Validação (HTTP, antes do grafo; erro 400)

| Regra                                                     | Motivo                                                   |
| --------------------------------------------------------- | -------------------------------------------------------- |
| `from <= to` em cada período                              | intervalo válido                                         |
| os períodos **não se sobrepõem**                          | comparar um período com ele mesmo infla a "estabilidade" |
| cada período tem de `MIN_PERIOD_DAYS` a `MAX_PERIOD_DAYS` | uma semana é o mínimo útil; limita o custo               |
| `category`, se vier, existe em `products`                 | 404 `CATEGORY_NOT_FOUND`, não uma análise vazia          |

### Constantes de regra (em `rules/`, sem configuração por usuário)

| Constante                  | Valor | Motivo                                                                                        |
| -------------------------- | ----- | --------------------------------------------------------------------------------------------- |
| `MIN_PERIOD_DAYS`          | 7     | menos que uma semana não captura o ciclo semanal de compras                                   |
| `MAX_PERIOD_DAYS`          | 1096  | três anos: o dataset todo cabe, e a consulta continua barata                                  |
| `MIN_PERIOD_ITEMS`         | 100   | cada período precisa de 100 itens vendidos, senão a análise é "amostra insuficiente"          |
| `MIN_PERIOD_ORDERS`        | 50    | idem para pedidos                                                                             |
| `MIN_ACTIVE_DAY_RATIO`     | 0,9   | abaixo de 90% dos dias com pedido, o período tem lacuna de dados e entra como ressalva        |
| `MIN_CATEGORY_ITEMS`       | 30    | variação percentual de categoria só aparece se a base (período de comparação) tem 30 itens    |
| `TOP_MOVERS`               | 5     | até 5 categorias que mais ganharam e 5 que mais perderam (por variação absoluta de itens)     |
| `STABLE_THRESHOLD_PERCENT` | 5     | variação total de até 5% (em módulo) é "estável"                                              |
| `DURATION_MISMATCH_RATIO`  | 0,10  | durações que diferem mais de 10% ativam o aviso e a leitura pela média por dia                |
| `SEASON_TOLERANCE_DAYS`    | 7     | "mesma época do ano" = o período de comparação, deslocado 12 meses, cai a até 7 dias do atual |

Os limiares são cortes práticos, não cálculos estatísticos, e aparecem nas `limitations`.

## 3. Definições (o que é "demanda" aqui)

- **Demanda** = itens vendidos e pedidos, por **data da compra** (`order_purchase_timestamp`), a
  mesma definição da listagem `GET /api/categories`. Assim o número da IA bate com o da tela de
  categorias.
- Conta **todos os status**, como as outras telas. Cancelados e indisponíveis são 1,2% e entram
  como **limitação textual** fixa. (Alternativa considerada: excluí-los. Descartada porque
  quebraria a conferência com as telas existentes; reavaliar se alguém pedir "vendas
  concretizadas".)
- Um pedido com itens de duas categorias conta **uma vez em cada** (igual a `/api/categories`);
  por isso a soma de pedidos por categoria passa do total. Está nas limitações.
- Itens sem categoria (1,42%) entram nos totais gerais e **ficam fora** do ranking de categorias.
  O relatório informa quantos foram.
- **Receita** = soma de `price` dos itens (sem frete), como no resto do sistema.
- **Ticket médio** = receita ÷ pedidos (calculado em código).

## 4. Saídas

`DemandAnalysisReport` segue o molde dos outros dois relatórios (`metrics`/`insights` irmãos, mais
`sufficiency`, `analysis` e `degraded`):

```ts
interface PeriodTotals {
  from: string; // dia inclusivo, "2018-01-01"
  to: string;
  days: number;
  activeDays: number; // dias com ao menos um pedido
  activeDayRatio: number; // activeDays / days
  orders: number;
  items: number;
  revenue: number;
  averageTicket: number | null; // null sem pedidos
  itemsPerDay: number;
  ordersPerDay: number;
}

interface Variation {
  current: number;
  comparison: number;
  change: number; // current - comparison
  changePercent: number | null; // null se comparison = 0
}

interface OverallVariation {
  orders: Variation;
  items: Variation;
  revenue: Variation;
  averageTicket: Variation | null;
  itemsPerDay: Variation; // leitura justa quando as durações diferem
  direction: 'growth' | 'decline' | 'stable'; // sobre itens (ou itens/dia se a duração difere)
}

interface CategoryMove {
  category: string; // nome original (ex.: "cama_mesa_banho")
  categoryEnglish: string | null;
  currentItems: number;
  comparisonItems: number;
  change: number; // em itens
  changePercent: number | null; // null abaixo de MIN_CATEGORY_ITEMS na base
  shareOfTotalChange: number | null; // % da variação total de itens que esta categoria explica
  currentShare: number; // % dos itens categorizados do período atual
  comparisonShare: number;
  shareChangePp: number; // currentShare - comparisonShare
  status: 'new' | 'gone' | 'regular'; // new: 0 na base; gone: 0 no atual
}

interface DemandSeriesPoint {
  month: string; // "2018-01"
  orders: number;
  items: number;
  revenue: number;
  partial: boolean; // o mês não está inteiro dentro do período
}

interface DemandVariations {
  current: PeriodTotals;
  comparison: PeriodTotals;
  overall: OverallVariation;
  categories: {
    topGainers: CategoryMove[]; // até TOP_MOVERS, maior ganho absoluto primeiro
    topLosers: CategoryMove[]; // até TOP_MOVERS, maior perda absoluta primeiro
    top3ShareOfMovement: number | null; // % do movimento bruto concentrado nas 3 maiores
    uncategorizedItems: { current: number; comparison: number };
    analyzedCategories: number; // categorias que entraram no ranking
  } | null; // null quando a análise é de uma categoria só
  series: { current: DemandSeriesPoint[]; comparison: DemandSeriesPoint[] };
  context: {
    sameSeason: boolean; // períodos na mesma época do ano
    durationMismatch: boolean;
    thinCoverage: boolean; // algum período abaixo de MIN_ACTIVE_DAY_RATIO
  };
  limitations: string[]; // determinísticas, geradas pela regra
}
```

`variations` é `null` no caminho de amostra insuficiente (a regra não roda). Quando o modelo
falha, `variations` **continua** na resposta, como os recortes do capítulo 12: a tela mostra os
números e gráficos mesmo com a IA degradada.

Esquema de saída do LLM (`DemandAnalysisSchema`), no mesmo molde dos outros fluxos:

```ts
{
  summary: string;
  findings: { title: string; description: string; evidence: string }[]; // 2 a 6
  recommendations: { action: string; rationale: string; priority: 'high' | 'medium' | 'low' }[]; // 1 a 4
  limitations: string[];
}
```

A **direção geral** (`growth`/`decline`/`stable`) **não** é campo do LLM: vem de `overall.direction`,
calculada em código. O modelo só a descreve.

## 5. State

```ts
DemandAnalysisState = {
  filters: { current: Period; comparison: Period; category?: string };
  totals: { current: PeriodTotals; comparison: PeriodTotals } | null; // collect_demand_totals
  sufficiency: DemandSufficiency | null; // check_demand_sufficiency
  breakdown: CategoryPeriodRow[] | null; // collect_category_breakdown
  variations: DemandVariations | null; // compute_demand_variations
  analysis: DemandAnalysis | null; // analyze_demand_variations
  status: 'collected' | 'sufficient' | 'insufficient' | 'breakdown_collected'
        | 'computed' | 'analyzed' | 'failed';
  attempt: number;
  error: string | null;
}
```

Reducers: `Annotation` com último valor vence, como nos outros grafos. Nenhum campo recebe o
resultado bruto de uma consulta que o modelo possa ver além de `variations`.

## 6. Nós e arestas

```text
START
  │
  ▼
collect_demand_totals          totais, dias ativos e série mensal dos dois períodos (1 consulta)
  │
  ▼
check_demand_sufficiency       regra pura: itens, pedidos e cobertura mínimos
  │
  ├─ insufficient ─────────────────────────────► insufficient_data_report ──► END
  │
  └─ continue
        │
        ▼
     collect_category_breakdown   só sem filtro de categoria: itens por categoria nos 2 períodos
        │
        ▼
     compute_demand_variations    regra pura: variações, ranking, mix, contexto, limitações
        │
        ▼
     analyze_demand_variations    LLM + saída estruturada + validações
        │
        ├─ inválida e attempt < 2 ─► (volta a analyze_demand_variations)
        │
        └─ válida, ou esgotou tentativas ─► END   (esgotou = relatório degradado)
```

Responsabilidade única de cada nó:

| Nó                           | Faz                                                           | Não faz                       |
| ---------------------------- | ------------------------------------------------------------- | ----------------------------- |
| `collect_demand_totals`      | pergunta ao repositório os totais e a série dos dois períodos | decidir se basta              |
| `check_demand_sufficiency`   | aplica `MIN_PERIOD_*` e devolve motivos legíveis              | consultar o banco             |
| `collect_category_breakdown` | uma consulta agregada por categoria, com `FILTER` por período | calcular variação             |
| `compute_demand_variations`  | **todo** o cálculo; sem I/O, sem LLM                          | falar com o banco ou o modelo |
| `analyze_demand_variations`  | monta o prompt, chama o modelo, valida, conta tentativas      | recalcular número             |
| `insufficient_data_report`   | monta o relatório sem IA, com motivos                         | chamar o modelo               |

Roteamento: `routeByDemandSufficiency` devolve `'continue' | 'insufficient'` (mesmo padrão do
`routeBySellerSufficiency`). Com `category` informada, `collect_category_breakdown` **não roda**
(a aresta pula direto para `compute_demand_variations`) e `categories` sai `null`: não há ranking
de categorias dentro de uma categoria só.

A validação dos períodos (sobreposição, tamanho, categoria existente) acontece **antes** do
grafo, na borda HTTP e no caso de uso, porque entrada inválida é erro do cliente (400/404), não
resultado de análise.

## 7. Decisões e alternativas

| Decisão                                                 | Alternativa descartada                   | Motivo                                                                                             |
| ------------------------------------------------------- | ---------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Dois períodos **explícitos** na API                     | "período anterior" calculado no servidor | requisito pede períodos explícitos; evita comparação silenciosa errada; a tela oferece atalhos     |
| Ranking por **variação absoluta de itens**              | ranking por percentual                   | percentual sobre base pequena explode e esconde o que pesa de verdade                              |
| `shareOfTotalChange` por categoria                      | só o percentual da categoria             | mostra quanto do movimento total cada categoria explica ("60% da queda vem de 3 categorias")       |
| Média por dia ao lado do total                          | exigir períodos de mesma duração         | mês de 28 e de 31 dias é comparação legítima; o código normaliza e avisa em vez de recusar         |
| Cobertura por **dias com pedido**, medida nos dados     | datas fixas "confiáveis" no código       | continua certo se o dataset for trocado; nada de data mágica                                       |
| Sazonalidade detectada por **deslocamento de 12 meses** | calendário de feriados                   | simples, determinístico, sem dado externo; cobre o caso real (mesmo semestre de anos diferentes)   |
| Totais primeiro, categorias depois, em dois nós         | uma consulta só, ou as duas em paralelo  | a primeira consulta decide se a segunda vale; a economia (~35 ms) é pequena mas o fluxo fica claro |
| Direção geral calculada em código                       | pedir ao modelo para classificar         | número e rótulo saem da mesma fonte; o modelo não pode contradizer                                 |
| Todos os status, por data de compra                     | excluir cancelados                       | bate com `/api/categories`; 1,2% fica como limitação                                               |
| Sem previsão nesta etapa                                | projeção linear simples                  | RF-014 proíbe afirmar previsão sem modelo validado; não há modelo validado                         |

## 8. Prompt e validação da resposta

O prompt (em `infrastructure/ai/prompts/demand-analysis.prompt.ts`) recebe `{variations}` em JSON
compacto e `{filters}`. Regras, na linguagem dos prompts anteriores:

- Use **só** os números e categorias do JSON recebido; copie percentuais **exatamente**.
- Descreva **o que mudou entre os dois períodos**, no passado. **Nunca** diga o que vai acontecer.
- Variação é **associação com o período**, nunca causa. Só mencione sazonalidade se
  `context.sameSeason` for `false`; só mencione cobertura se `context.thinCoverage` for `true`.
- Se `context.durationMismatch` for `true`, compare pela média por dia (`itemsPerDay`).
- Se `changePercent` for `null`, **não** invente percentual: use a variação absoluta em itens.
- `status: "new"` ou `"gone"` significa categoria que apareceu ou sumiu; descreva assim, sem
  percentual.
- Recomendações são **onde investigar** (categoria, período), nunca "aumente o estoque em X%".
- Escreva "taxa", "itens", "categoria" em português natural; nomes de campo só em `evidence`.

Depois da resposta o código **confere** (falha vira nova tentativa, como nos outros fluxos):

| Conferência                | Como                                                                                                                                                                                                                                               |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Percentuais inventados     | util compartilhado `findUnsupportedPercentagesInTexts`; permitidos: toda `changePercent`, `shareOfTotalChange`, `currentShare`/`comparisonShare`, \|`shareChangePp`\|, `top3ShareOfMovement`, `activeDayRatio` em %, e a mesma tolerância de 0,005 |
| Categoria inexistente      | todo token `snake_case` no texto precisa estar no conjunto de categorias recebidas                                                                                                                                                                 |
| **Tom de previsão** (novo) | `FORECAST_PATTERNS`: `vai                                                                                                                                                                                                                          | irá | irão | vão`seguidos de verbo de variação,`previs*`, `projeç*`/`projet*`, `próximos? (mês | meses | trimestre | ano)`, `tendência futura`; achado em `summary`, `findings`ou`recommendations` rejeita a resposta |

O terceiro item é específico deste fluxo e é o que garante o critério de aceite "não apresentadas
como previsão". As `limitations` do modelo ficam de fora dessa conferência (podem dizer "não é
uma previsão"); as `limitations` determinísticas vêm da regra e já trazem essa frase.

`limitations` geradas em código (sempre presentes ou condicionais):

- sempre: "Análise histórica descreve o que aconteceu; não é previsão de demanda futura."
- sempre: contagem por data de compra, todos os status (cancelados e indisponíveis são ~1,2%);
  pedido com itens de duas categorias conta em cada uma.
- `uncategorizedItems > 0`: quantos itens ficaram fora do ranking.
- `!sameSeason`: "Os períodos são de épocas diferentes do ano; parte da variação pode ser
  sazonal (ex.: novembro concentra mais vendas)."
- `durationMismatch`: durações e a leitura pela média por dia.
- `thinCoverage`: dias com pedido ÷ dias do período, por período.
- ranking com poucas categorias: `analyzedCategories < 2 × TOP_MOVERS`.

## 9. Falhas e o que o usuário vê

| Situação                                                           | Comportamento                                                                                     |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| Períodos sobrepostos, fora do tamanho, datas inválidas             | HTTP 400 com a regra violada                                                                      |
| `category` inexistente                                             | HTTP 404 `CATEGORY_NOT_FOUND`                                                                     |
| Período com menos que o mínimo de itens ou pedidos                 | HTTP 200, `sufficiency.status = 'insufficient'`, motivos, `variations: null`, **sem chamar a IA** |
| Cobertura baixa mas volume suficiente                              | segue, com `thinCoverage` e a ressalva no texto e na tela                                         |
| Ollama indisponível, timeout ou saída inválida (2x)                | HTTP 200, `degraded`, `analysis: null`, **`variations` mantido**; sem recomendação inventada      |
| Saída com percentual inventado, categoria falsa ou tom de previsão | conta como saída inválida: nova tentativa, depois degrada                                         |
| Banco indisponível                                                 | HTTP 5xx (não é degradação de IA; igual aos outros fluxos)                                        |

Política de fallback: a do [capítulo 11](11-politica-de-fallback.md), sem mudanças.

## 10. Tela (aba Demand Intelligence em AI Insights)

A aba deixa de mostrar "Planejado". Segue os princípios de dataviz já adotados (uma medida por
gráfico, rótulo só nos extremos, lacuna e não zero, tabela alternativa "Ver como tabela", cor
sempre com rótulo ou ícone) e a **paleta azul + cinza escuro** do sistema, com as cores
convencionais reservadas a alertas.

Formulário: **Período atual** e **Período de comparação** (dois seletores de intervalo, os
componentes shadcn existentes), atalhos "mesmo período do ano anterior" e "período imediatamente
anterior", e um `Select` opcional de categoria. O filtro de período global da página não vale
nesta aba (a tela diz isso).

Resultado, na ordem do capítulo 12 (primeiro o que a aplicação calculou, depois o que o modelo
interpretou):

1. **Selo de contexto**: "mesma época do ano" / "épocas diferentes" / "cobertura incompleta".
2. **KPIs com variação**: pedidos, itens, receita, ticket médio; cada um com o valor atual, o
   valor da comparação e a variação com **seta e sinal** (alta e queda não são "bom" e "ruim": a
   demanda subir não é, por si, um alerta; a seta é azul para alta e cinza para queda, sempre com
   texto).
3. **Série mensal dos dois períodos**: duas linhas (atual e comparação) alinhadas pelo mês de
   início de cada um, não por data; mês parcial em traço. Uma medida (itens) com alternância para
   pedidos e receita.
4. **Maiores ganhos e maiores perdas por categoria**: barras divergentes, em itens absolutos,
   ordenadas, com a participação na variação total; categoria nova ou que sumiu marcada com
   rótulo.
5. **Mudança de mix**: tabela (categoria, participação antes, depois, diferença em p.p.).
6. **Interpretação do modelo**: resultado, achados, recomendações, limitações, nos mesmos
   componentes das outras abas. Visível mesmo quando degradada: os blocos 1 a 5 continuam.

Com categoria filtrada, os blocos 4 e 5 somem e a tela diz que a análise é de uma só categoria.

## 11. Testes

| Camada                | O que prova                                                                                                                                                                                                                                                                                                                                |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Regra pura            | variação (base zero → `null`), média por dia, direção com limiar de 5%, ranking por variação absoluta e desempate estável, `new`/`gone`, `shareOfTotalChange` soma coerente, mix em p.p., `sameSeason` (mesmo semestre de anos diferentes sim; nov×dez não), `durationMismatch`, cobertura por dias ativos, fronteiras exatas dos limiares |
| Validação de entrada  | sobreposição, tamanho mínimo e máximo, `from > to`, datas inválidas                                                                                                                                                                                                                                                                        |
| Repositório (PG real) | totais e série batem com `SELECT` conferido à mão em dados semeados; `to` inclusivo; categoria sem itens; item sem categoria; mês parcial; **pedido com duas categorias conta uma vez em cada**                                                                                                                                            |
| Grafo                 | caminho insuficiente não chama o modelo nem a consulta por categoria; categoria filtrada pula o nó de breakdown; retry; degradação mantém `variations`                                                                                                                                                                                     |
| Validadores           | percentual inventado, categoria falsa e cada padrão de previsão são rejeitados; frase limpa passa; `limitations` do modelo não disparam a conferência de previsão                                                                                                                                                                          |
| Caso de uso e rota    | 400, 404, 200 insuficiente, 200 degradado, 200 completo; formato idêntico ao OpenAPI                                                                                                                                                                                                                                                       |
| OpenAPI               | schemas novos presentes e coerentes com a resposta real                                                                                                                                                                                                                                                                                    |
| Web                   | formulário envia as quatro datas e a categoria; atalhos preenchem; KPIs com sinal; estados insuficiente, degradado e categoria única; tabela alternativa                                                                                                                                                                                   |
| Execução real         | uma análise com o Ollama (`qwen2.5vl:7b`, contexto 8192): completa sem truncar? degrada? documentar o resultado, inclusive se degradar                                                                                                                                                                                                     |

Os fakes seguem o padrão `FakeDemandInsightsRepository`; o modelo é sempre simulado nos testes
automáticos.

## 12. Arquitetura e arquivos previstos

Camadas e portas como nos outros fluxos (ISP: a porta de demanda não é a de categorias):

```text
application/demand/models/demand.types.ts
application/demand/ports/demand-insights.repository.ts       getPeriodTotals, getCategoryBreakdown
application/ai/demand-analysis/
  demand-analysis.graph.ts
  demand-analysis.state.ts
  nodes/  collect-demand-totals · check-demand-sufficiency · collect-category-breakdown ·
          compute-demand-variations · analyze-demand-variations · insufficient-data-report
  rules/  demand-variations.ts · demand-periods.ts (validação) · demand-analysis-numbers.ts
          (percentuais, categorias, previsão)
  schemas/demand-analysis.schema.ts
application/ai/use-cases/run-demand-analysis.ts
application/ai/ports/demand-analysis-chain.port.ts
infrastructure/demand/repositories/postgres-demand-insights.repository.ts
infrastructure/ai/prompts/demand-analysis.prompt.ts
presentation/http/  rota, schema (Zod) e mapper; OpenAPI
composition/demand-analysis.composition.ts
```

O grafo também é registrado no LangGraph Studio ([capítulo 9](09-langgraph-studio.md)) para
inspeção, como os outros dois.

### Desempenho

- **Duas consultas agregadas**, ambas na ordem de dezenas de milissegundos no histórico completo
  (medido: ~35 ms para totais de um semestre). Nenhuma linha por pedido sobe para a aplicação: só
  contagens e somas.
- O breakdown agrega por categoria com `COUNT(*) FILTER (WHERE ...)` por período, **uma passada**
  nas duas janelas em vez de duas consultas.
- Meta: as duas consultas somadas abaixo de 300 ms no histórico completo. Se o planner escolher
  JIT por estimativa alta (como no capítulo 13), aplicar `SET LOCAL jit = off` na transação, com
  a mesma justificativa e a medição registrada aqui.
- Sem índice novo planejado. Se a medição real passar da meta, o candidato é um índice em
  `orders (order_purchase_timestamp)`; só se medir.
- O custo dominante é o modelo (dezenas de segundos), não o banco; por isso o prompt recebe só
  `TOP_MOVERS` por lado, e não as 73 categorias.

## 13. Passos de implementação (um commit por passo)

1. **Regra pura** `demand-variations` + `demand-periods` + tipos, com testes de unidade.
2. **Repositório** `PostgresDemandInsightsRepository` e teste de integração em PostgreSQL real
   (incluindo a medição de tempo e a decisão sobre JIT).
3. **Grafo, state, nós, caso de uso, composição, rota** e testes (fakes, retry, insuficiente,
   categoria única).
4. **Prompt e validadores** (percentuais, categorias, previsão) e seus testes.
5. **OpenAPI** dos schemas novos, com teste.
6. **Web**: formulário, KPIs, gráficos, estados e testes; conferência visual em 1280 e 390 px,
   nos dois temas.
7. **Documentação final e execução real com o Ollama**: este capítulo vira "implementado" com os
   desvios e medições, `docs/roadmap` marcado, READMEs do fluxo e de `docs/api` atualizados.

## 14. Riscos

| Risco                                                               | Mitigação                                                                                                    |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Modelo 7B local escreve tom de previsão mesmo com a regra no prompt | validador de previsão (item 8) + retry; se esgotar, degrada com `variations` visível                         |
| Modelo explica variação por "Black Friday" sem base                 | regra no prompt condicionada a `sameSeason`; dado de contexto explícito                                      |
| Usuário compara 2016 (quase vazio) com 2017                         | `MIN_PERIOD_*` e `thinCoverage` bloqueiam ou ressalvam, com o número real na mensagem                        |
| Percentual enganoso em categoria pequena                            | ranking por valor absoluto; percentual só com base de 30 itens                                               |
| Contexto do modelo estourar (73 categorias)                         | só `TOP_MOVERS` por lado vai ao prompt; contexto já em 8192                                                  |
| Divergência com a tela de categorias                                | mesma definição de demanda (seção 3) e teste de integração que confere contra `PostgresCategoriesRepository` |
| Leitor entender "queda" como erro                                   | selo de contexto e texto neutro: variação de demanda não é alerta                                            |

## Como ficou e o que mudou em relação ao plano

Os sete passos foram feitos nesta ordem, um commit por passo (mais correções vindas da execução
real e o validador de quantidades, descritos abaixo). Tudo o que o plano chamava de "código" ficou em código: o modelo
só recebe `variations` pronto e nenhuma variação sai dele.

### Desvios do plano

| Plano                                     | Como ficou                                                                                                                                  | Por quê                                                                                                                                           |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Duas consultas: totais e breakdown        | totais **por mês** (`getMonthRows`, que também alimenta a série do gráfico) e breakdown por categoria (`getCategoryRows`)                   | a série mensal sai de graça da consulta de totais; os totais do período são somados em código a partir das linhas por mês                         |
| Ranking só com ganhos e perdas            | `topShareShifts` (maiores mudanças de participação) também é calculado, e o prompt o recebe                                                 | a tabela "Mudança de mix" da tela e o passo 3 da tarefa do modelo precisam dele                                                                   |
| Validação dos períodos só na borda HTTP   | `validateDemandPeriods` é uma função pura usada **pelo schema HTTP e pelo schema da aplicação**; a tela repete as regras (`periodProblems`) | as três camadas nunca divergem e o botão fica desabilitado antes de a API recusar com 400                                                         |
| Seletor de categoria                      | `SelectFilter` alimentado por `GET /api/categories?limit=100&sortBy=categoryName` (os 73 nomes cabem numa página)                           | reaproveita o endpoint existente, sem rota nova só para a lista                                                                                   |
| Mês parcial "em traço" no gráfico         | mês parcial aparece com o **ponto vazado** e "(mês parcial)" no tooltip e na tabela alternativa                                             | o Recharts não tem traço por segmento sem desenhar uma linha à parte; o ponto vazado diz a mesma coisa sem custo de complexidade                  |
| Conferir percentual, categoria e previsão | os percentuais das **ressalvas que a aplicação entregou** ao modelo também são aceitos, e categoria é comparada **sem acento**              | achados da execução real (ver abaixo): o modelo copiou "1,2%" de uma ressalva e escreveu "beleza_saúde"; ambos eram falsos positivos do validador |

### Desempenho (histórico completo, 99 mil pedidos)

- `getMonthRows` (dois semestres): **~90 ms**. `getCategoryRows`: **~45 ms**. Somadas, ~135 ms,
  abaixo da meta de 300 ms; **nenhum índice novo** e **nenhum `jit = off`** foi necessário (o
  planner não estimou custo que ligasse o JIT, ao contrário do capítulo 13).
- Só contagens e somas saem do banco; variação, ranking, participação, mix, contexto e série são
  código puro.
- O custo dominante é o modelo (de 40 s a mais de 2 min), não o banco.

### Testes

- Regra pura: variação (base zero → `null`), direção com limiar, ranking e desempate, `new`/`gone`,
  `shareOfTotalChange`, mix, `sameSeason`, `durationMismatch`, cobertura e os períodos.
- Repositório em PostgreSQL real, incluindo pedido com duas categorias (conta uma vez em cada).
- Grafo: insuficiente não chama o modelo nem a consulta por categoria; categoria filtrada pula o
  breakdown; retry e degradação por percentual inventado, categoria falsa e tom de previsão.
- Validadores: cada padrão de previsão, negações legítimas, nomes de categoria com acento.
- Caso de uso e rota: 400 (sete formas de corpo inválido), 404 `CATEGORY_NOT_FOUND`, 503, 200
  completo, 200 degradado, 500; OpenAPI conferido contra a resposta.
- Web: atalhos dos períodos, sobreposição bloqueando o botão, KPIs com sinal, selos de contexto,
  categoria nova, estados insuficiente, degradado e categoria única, tabela alternativa.
- Suítes ao fim do trabalho: API 401 testes e web 74, com `tsc` limpo nos dois.

### Execução real com o Ollama (`qwen2.5vl:7b`, contexto 8192)

1º semestre de 2018 contra o de 2017, todas as categorias (181 dias cada):

| Indicador    | Atual (2018)    | Comparação (2017) | Variação                   |
| ------------ | --------------- | ----------------- | -------------------------- |
| Pedidos      | 41.029          | 14.425            | +184,43%                   |
| Itens        | 47.050          | 16.302            | +188,61%                   |
| Receita      | R$ 5.633.166,20 | R$ 2.040.460,34   | +176,07%                   |
| Ticket médio | R$ 137,30       | R$ 141,45         | −2,93%                     |
| Cobertura    | 100% dos dias   | 97,79% dos dias   | `sameSeason`, sem mismatch |

57 categorias entraram no ranking; as 3 maiores concentram 29,49% do movimento. Maiores ganhos:
`relogios_presentes` (+470,25%), `informatica_acessorios` (+275,68%), `beleza_saude` (+259,5%).

Três execuções analisadas (houve uma anterior, de 111 s, que também degradou, mas cujo log não foi
capturado), e o que cada uma ensinou:

1. **Degradou (128 s)**: o validador reprovou duas vezes. `1,2%` era um percentual escrito pela
   própria aplicação numa ressalva e copiado pelo modelo; `beleza_sa` e `tica_acessorios` eram
   `beleza_saúde` e `informática_acessorios` (categorias reais, com acento) cortados por um `\b`
   ASCII. Corrigido: ressalvas entregues entram nos percentuais aceitos, e a categoria é lida inteira
   e comparada sem acento.
2. **Degradou (152 s)**: o modelo entrou num **laço de repetição** no `summary` ("itens por receita
   por pedido por pedido…") até estourar o limite de tokens, e o JSON saiu truncado. O fallback
   funcionou como projetado: HTTP 200, `degraded`, `analysis: null` e `variations` mantido, com a
   tela mostrando todos os números e gráficos. Mitigação no prompt: resumo de até 3 frases, sem
   indicadores derivados e com "se estiver repetindo, pare".
3. **Completou (42 s)**, sem degradar, com a direção (`growth`), os percentuais e as categorias
   corretos, e sem tom de previsão.

**Limitação encontrada e depois tratada:** nessa execução completa, dois achados traziam
**quantidades inventadas** ("aumento de 4314 pedidos", "R$ 431.400 na receita" por categoria, que a
aplicação nunca calculou). O plano deixava quantidades fora da conferência. Depois da execução real
isso mudou: `findUnsupportedQuantities` confere **pedidos e itens** colados à unidade ("4.314
pedidos") e **valores em reais** ("R$ 431.400", "R$ 5,6 milhões", com tolerância de arredondamento),
contra receita, ticket, contagens e itens por categoria calculados (e os inteiros que a própria
aplicação escreveu nas ressalvas). O prompt também diz que pedidos e receita existem só no total
de cada período; por categoria o modelo recebe apenas itens.

4. **Completou (65 s) com o validador de quantidades ativo**: variação de itens 30.748, de 16.302
   para 47.050; pedidos 26.604, de 14.425 para 41.029; receita de R$ 2.040.460,34 para
   R$ 5.633.166,20 (+R$ 3.592.705,86). Todas as quantidades do texto são as calculadas, e os itens
   por categoria (3.114 em `beleza_saude`, 3.071 em `cama_mesa_banho`) também. A execução foi gravada
   no histórico e reaberta pela aba **Histórico**.

O que o validador continua **sem** pegar é o **sentido** de uma frase com números certos (o mesmo
limite do capítulo 13), e números sem unidade colada ("de 30748 para 47050").

Também confirmado: categoria inexistente devolve `404 CATEGORY_NOT_FOUND`; períodos sobrepostos ou
curtos demais devolvem `400 INVALID_BODY`; amostra insuficiente não chama o modelo e traz
`variations: null`.

### Conferência visual

Feita com Playwright (Chromium) em **1280 e 390 px, nos temas claro e escuro**, abrindo a análise
real pelo Histórico: sem rolagem horizontal em nenhuma das quatro combinações. Dois ajustes saíram
daí: o resumo da tabela do histórico não quebrava linha (e cortava o botão "Abrir"), e no celular o
título do gráfico ficava espremido ao lado dos botões de medida. Capturas em
[`docs/screenshots`](../screenshots/).

### Pendências assumidas

- Um validador de **sentido** (não só de existência do número) e de números sem unidade colada
  ficam para a Etapa 2, só se o erro aparecer na prática ou com um modelo mais forte.

## Etapa 2 (só depois, fora deste plano)

- Drill-down por **produto** dentro de uma categoria.
- Comparação de **mais de dois períodos** e sazonalidade com vários anos (o dataset só tem dois
  janeiros e dois agostos completos, então qualquer padrão sazonal seria fraco).
- Recortes por **estado** e por **vendedor** (reaproveitando os recortes do capítulo 12).
- **Previsão**: só com um modelo estatístico validado em código (com erro medido contra dados
  retidos), nunca pelo LLM. Até lá, o requisito RF-014 proíbe afirmar previsão.
- Laço de investigação em que o modelo escolhe qual categoria detalhar (junto com a Etapa 2 do
  capítulo 13).
