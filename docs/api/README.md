# API: convenções, métricas e documentação

Documentação interativa (OpenAPI 3 / Swagger UI): `http://localhost:3000/docs`.
O JSON bruto está em `/docs/json`.

Os **parâmetros** e o **corpo** do OpenAPI são gerados a partir dos mesmos schemas Zod que
validam as requisições, então a documentação não diverge da validação. Um teste
([`openapi.test.ts`](../../apps/api/tests/integration/presentation/http/openapi.test.ts))
falha se uma rota existir e não estiver documentada, ou o contrário.

## Formato de erro (igual em toda rota)

```json
{
  "error": {
    "code": "INVALID_QUERY",
    "message": "Parâmetros de consulta inválidos.",
    "details": [{ "field": "limit", "message": "Too big: expected number to be <=100" }],
    "requestId": "0b7f0c0e-9c11-4c7e-9d3e-1f2a5d6b7c8d"
  }
}
```

| Status | `code`                                              | Quando                                              |
| ------ | --------------------------------------------------- | --------------------------------------------------- |
| 400    | `INVALID_QUERY`, `INVALID_BODY`, `INVALID_ORDER_ID` | Entrada inválida. `details` lista campo e mensagem. |
| 400    | `BAD_REQUEST`                                       | Requisição malformada (ex.: JSON quebrado).         |
| 404    | `ORDER_NOT_FOUND`, `ROUTE_NOT_FOUND`                | Recurso ou rota inexistente.                        |
| 500    | `INTERNAL_ERROR`                                    | Falha inesperada. Mensagem sempre genérica.         |
| 503    | `AI_NOT_CONFIGURED`                                 | Modelo de IA não configurado.                       |

**Segurança.** Em erros 500 o cliente nunca recebe a mensagem original, nem stack trace, nem
detalhes de infraestrutura (host, senha...). Tudo isso vai só para o log, junto do
`requestId`.

### Como isso está organizado (SOLID)

| Peça                                                                                   | Responsabilidade                                         |
| -------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| [`http-errors.ts`](../../apps/api/src/presentation/http/errors/http-errors.ts)         | Tipos de erro (`ValidationError`, `NotFoundError`...).   |
| [`error-handler.ts`](../../apps/api/src/presentation/http/errors/error-handler.ts)     | Único lugar que decide o formato da resposta de erro.    |
| [`parse-request.ts`](../../apps/api/src/presentation/http/validation/parse-request.ts) | Valida com Zod e lança `ValidationError`.                |
| `routes/*.routes.ts`                                                                   | Só orquestram: validar, chamar o caso de uso, responder. |

As rotas **lançam** erros em vez de montar a resposta. Para um erro novo, crie uma classe
e o handler já sabe responder (aberto para extensão, fechado para modificação).

## Correlation ID (`x-request-id`)

- Se o cliente envia `x-request-id` (apenas `A-Z a-z 0-9 . _ -`, até 64 caracteres), a API
  reaproveita. Senão, gera um UUID. Valores suspeitos são descartados, para ninguém
  injetar texto nos logs.
- O id volta no cabeçalho `x-request-id` de **toda** resposta e no campo `requestId` dos erros.
- Cada linha de log é um JSON com `reqId`, então dá para achar tudo o que aconteceu numa
  requisição: `grep '"reqId":"<id>"'`.
- Em teste os logs ficam desligados; em dev/produção o nível é `info` e cabeçalhos
  `authorization` e `cookie` são mascarados.

## Paginação, filtros e ordenação

- `page` (padrão 1) e `limit` (padrão 20, máximo 100). A resposta traz
  `pagination: { page, limit, totalItems, totalPages }`.
- `from` e `to` no formato `YYYY-MM-DD`, ambos **inclusivos** (por dia de compra). Datas
  impossíveis (`2018-02-31`) e período invertido dão 400.
- `sortBy` e `sortOrder` (`asc` ou `desc`):

| Rota              | `sortBy` aceitos                                                                        | Padrão                   |
| ----------------- | --------------------------------------------------------------------------------------- | ------------------------ |
| `/api/orders`     | `purchaseTimestamp`, `totalItemValue`, `totalFreight`                                   | compra, mais recente     |
| `/api/products`   | `productId`, `categoryName`, `weightG`, `photosQuantity`                                | `productId` crescente    |
| `/api/sellers`    | `sellerId`, `totalOrders`, `totalItemRevenue`, `lateDeliveryRate`, `averageReviewScore` | `sellerId` crescente     |
| `/api/categories` | `categoryName`, `productCount`, `totalOrders`, `totalItemRevenue`, `lateDeliveryRate`   | `categoryName` crescente |

A ordenação usa uma **lista fixa** (whitelist): a entrada do usuário só escolhe uma chave
da lista, nunca vira texto de SQL. Valores nulos (ex.: vendedor sem taxa de atraso) ficam
sempre no fim.

Todo SQL é parametrizado (`$1`, `$2`...). A classe
[`SqlParams`](../../apps/api/src/infrastructure/database/sql-params.ts) cuida dos marcadores.

## Métricas oficiais (definições)

Calculadas **no banco**, e testadas contra um cenário controlado
([`metrics-scenario.ts`](../../apps/api/tests/support/database/metrics-scenario.ts)).

| Métrica               | Definição                                                                                                    |
| --------------------- | ------------------------------------------------------------------------------------------------------------ |
| `totalOrders`         | Pedidos distintos comprados no período.                                                                      |
| `totalItemRevenue`    | Soma de `price` dos itens. Não inclui frete.                                                                 |
| `totalFreight`        | Soma de `freight_value` dos itens.                                                                           |
| `averageOrderValue`   | `totalItemRevenue / totalOrders`.                                                                            |
| `lateDeliveryRate`    | Entregues após a data estimada ÷ entregues com as duas datas, em %. Não entregues ficam fora do denominador. |
| `onTimeDeliveryRate`  | Entregues no prazo ÷ entregues com as duas datas, em %. Calculado em código para a IA; `null` sem entregas.  |
| `averageDeliveryDays` | Média de (entrega ao cliente − compra) em dias, só entregas depois da compra. `null` sem dados.              |
| `averageReviewScore`  | Média de `review_score` das avaliações do período.                                                           |

Regra geral: **ausência de dado é `null`, nunca zero**. "0% de atraso" e "sem pedidos
entregues" são coisas diferentes.

### Cuidado com JOINs

Juntar pedidos com itens e avaliações multiplica linhas (um pedido com 2 itens e 2
avaliações vira 4). Por isso as consultas agregam cada entidade em separado (CTEs) e só
depois combinam. Os testes têm um pedido com 2 itens e outro com 2 avaliações justamente
para pegar esse erro.

## Fuso horário

As colunas de data do dataset são `timestamp` **sem fuso** (um relógio de parede). Os
limites do filtro são enviados ao banco em UTC (`toUtcTimestamp`), senão o fuso do
servidor deslocaria a fronteira do período. Foi um bug real: no Brasil (UTC-3), o pedido
de 31/12 às 23h entrava em janeiro e o de 31/01 às 23h saía. Os testes colocam pedidos
exatamente nessas bordas.
