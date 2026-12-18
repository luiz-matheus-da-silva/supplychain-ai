# Dados: origem e procedimento de carga

O projeto usa o dataset público **Brazilian E-Commerce Public Dataset by Olist**
(pedidos reais de 2016 a 2018, anonimizados). Os dados são históricos: o sistema não
representa operação em tempo real.

## Origem

- Fonte: Kaggle, "Brazilian E-Commerce Public Dataset by Olist".
- Licença: CC BY-NC-SA 4.0 (uso não comercial, com atribuição e mesma licença).
- Os CSVs **não** são versionados (pasta `data/olist/raw/` está no `.gitignore`).
  Cada pessoa baixa e coloca os arquivos nessa pasta, ou aponta outra com `DATASET_PATH`.

Arquivos esperados:

| Arquivo                                 | Tabela                 | Chave                             |
| --------------------------------------- | ---------------------- | --------------------------------- |
| `olist_customers_dataset.csv`           | `customers`            | `customer_id`                     |
| `olist_sellers_dataset.csv`             | `sellers`              | `seller_id`                       |
| `olist_products_dataset.csv`            | `products`             | `product_id`                      |
| `product_category_name_translation.csv` | `category_translation` | nome da categoria                 |
| `olist_orders_dataset.csv`              | `orders`               | `order_id`                        |
| `olist_order_items_dataset.csv`         | `order_items`          | `order_id` + `order_item_id`      |
| `olist_order_payments_dataset.csv`      | `payments`             | `order_id` + `payment_sequential` |
| `olist_order_reviews_dataset.csv`       | `reviews`              | `review_id` + `order_id`          |
| `olist_geolocation_dataset.csv`         | `geolocation`          | sem chave natural (recarga total) |

## Procedimento de carga

Com o PostgreSQL de pé (`docker compose up -d`) e as migrations aplicadas
(`npm run db:migrate`), dentro de `apps/api`:

```bash
npm run validate:dataset     # 1. arquivos existem e têm as colunas esperadas
npm run validate:records     # 2. cada linha passa nos schemas Zod
npm run validate:integrity   # 3. relacionamentos entre os CSVs fazem sentido
npm run import:dataset       # 4. importa para o PostgreSQL
npm run validate:imported-counts   # 5. contagens do banco batem com os CSVs
npm run validate:foreign-keys      # 6. não há registros órfãos no banco
```

A importação pode ser repetida sem medo (veja abaixo).

## Como a importação funciona

```text
CSV -> mapper (valida e converte a linha) -> lote de 1.000 -> INSERT ... ON CONFLICT DO NOTHING
```

**Idempotência.** Cada tabela tem chave primária e a gravação usa
`onConflictDoNothing`. Reexecutar não duplica nada: o que já existe é contado como
`ignored`. A exceção é `geolocation`, que não tem chave natural (o mesmo CEP se repete);
ela é esvaziada e recarregada dentro de **uma transação**, então uma falha desfaz tudo.

**Inconsistências contabilizadas.** Para cada arquivo valem as contas:

```text
read = inserted + ignored + rejected
```

- `inserted`: gravadas agora.
- `ignored`: já existiam.
- `rejected`: descartadas por inconsistência. Uma linha com campo inválido (ex.: data
  impossível) ou um registro **órfão** (um item de pedido que aponta para um pedido
  inexistente) é contada e a importação continua com as demais linhas.

Falhas reais (arquivo ausente, banco fora do ar) interrompem a importação e o erro sobe
para quem chamou.

**Histórico.** Cada execução grava uma linha em `dataset_imports` com início, fim,
status (`running`, `completed` ou `failed`), contagens por arquivo e, quando houve
rejeições, uma amostra das causas com o número da linha em `error_summary`.

```sql
SELECT started_at, status, counts FROM dataset_imports ORDER BY started_at DESC LIMIT 5;
```

## Decisão: sem tabelas de staging

O roadmap cita "tabelas de staging". Optamos por **não** criar uma camada física de
staging, e a razão é o objetivo dela, não o nome:

- A função do staging é "validar antes de transformar e registrar rejeições". Aqui isso
  é feito em memória e em streaming: o `mapper` valida cada linha e as rejeitadas são
  contadas e amostradas no histórico.
- O dataset já chega em formato próximo ao relacional (um CSV por entidade), então não
  há uma etapa de transformação pesada que justifique gravar uma cópia crua no banco.
- Uma cópia crua dobraria o armazenamento (a geolocalização sozinha tem 1 milhão de
  linhas) e a complexidade, sem ganho para um projeto didático.

Se no futuro surgir uma fonte suja, que precise ser inspecionada no banco antes de
limpar, a mudança é localizada: basta um novo passo na lista `csvSteps` de
[`import-olist.ts`](../../apps/api/src/infrastructure/dataset/olist/importers/import-olist.ts)
gravando numa tabela `stg_*`.

## Testes

[`import-olist.test.ts`](../../apps/api/tests/integration/infrastructure/import-olist.test.ts)
roda a importação de verdade num banco `*_test` com um dataset minúsculo e cobre:
importação com relacionamentos, idempotência, histórico, linha inválida, registro
órfão e falha por arquivo ausente. Os testes **nunca** tocam o banco de desenvolvimento
(o nome do banco de teste termina em `_test` e há uma trava que recusa o contrário).
