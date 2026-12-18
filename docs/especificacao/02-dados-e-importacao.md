# 02 - Dados e importação

[← Índice](README.md) · Anterior: [01](01-visao-geral-e-escopo.md) · Próximo: [03 - Requisitos funcionais](03-requisitos-funcionais.md)

Reúne as seções **3** (fontes de dados) e **9** (modelo de dados) da especificação.

## 3. Fontes de dados e premissas

### 3.1 Dataset principal

**Fonte:** _Brazilian E-Commerce Public Dataset by Olist_, disponibilizado publicamente no Kaggle.
O conjunto contém arquivos CSV relacionados a pedidos, itens, clientes, vendedores, produtos,
pagamentos, avaliações, geolocalização e tradução de categorias.

**Link de referência:** <https://www.kaggle.com/datasets/olistbr/brazilian-ecommerce>

### 3.2 Arquivos e entidades esperadas

| Arquivo / entidade                  | Uso no sistema                                                      | Observações                                           |
| ----------------------------------- | ------------------------------------------------------------------- | ----------------------------------------------------- |
| `olist_orders_dataset`              | Pedidos e datas de compra, aprovação, postagem, entrega e previsão. | Base para status e cálculo de atraso.                 |
| `olist_order_items_dataset`         | Itens, vendedor, produto, preço e frete por pedido.                 | Um pedido pode conter vários itens.                   |
| `olist_customers_dataset`           | Identificação anonimizada e localização aproximada do cliente.      | Não tentar reidentificar pessoas.                     |
| `olist_sellers_dataset`             | Cadastro anonimizado de vendedores.                                 | Usado em indicadores de desempenho.                   |
| `olist_products_dataset`            | Atributos e categoria de produtos.                                  | Alguns atributos podem estar ausentes.                |
| `olist_order_payments_dataset`      | Meio, parcelas e valor de pagamento.                                | Um pedido pode ter registros de pagamento múltiplos.  |
| `olist_order_reviews_dataset`       | Nota e comentário de avaliação.                                     | Pode haver mais de uma avaliação associada ao pedido. |
| `olist_geolocation_dataset`         | Coordenadas e CEPs aproximados.                                     | Dados podem conter múltiplas linhas por CEP.          |
| `product_category_name_translation` | Tradução de categorias para inglês.                                 | Usar quando disponível; preservar categoria original. |

### 3.3 Regras de importação

- O processo deve aceitar os CSVs oficiais sem exigir digitação manual dos registros.
- Os arquivos originais devem ser preservados em diretório de dados local e **não versionados** se
  forem grandes ou sujeitos a restrições de redistribuição.
- A importação deve ser **idempotente**: executar novamente não pode duplicar registros.
- O processo deve validar arquivos obrigatórios, colunas esperadas, tipos, chaves e quantidade de
  linhas importadas.
- Registros inválidos devem ser contabilizados e registrados em relatório; a aplicação **não deve
  descartá-los silenciosamente**.
- A versão do dataset, data da importação, nome dos arquivos, contagens e erros devem ser registrados.
- Dados sintéticos adicionados para demonstração devem possuir origem marcada como `synthetic` e não
  ser confundidos com dados Olist.

### 3.4 Limitações conhecidas

- Não há tabela de estoque histórico nem disponibilidade de estoque por data.
- Não há eventos de rastreamento detalhados em tempo real.
- Não há cadastro de transportadoras com indicadores operacionais completos.
- A localização é aproximada e anonimizada.
- Datas, status e registros ausentes exigem tratamento explícito.
- O dataset cobre um recorte histórico; métricas dependem do intervalo efetivamente importado.

## 9. Modelo de dados

### 9.1 Entidades importadas

| Entidade               | Chave / relacionamento                                  | Uso                               |
| ---------------------- | ------------------------------------------------------- | --------------------------------- |
| `customers`            | `customer_id`; `customer_unique_id`                     | Dimensão anonimizada de clientes. |
| `orders`               | `order_id`; `customer_id`                               | Pedido, status e datas do ciclo.  |
| `order_items`          | `order_id` + `order_item_id`; `product_id`; `seller_id` | Itens, preço, frete e vendedor.   |
| `products`             | `product_id`                                            | Atributos e categoria.            |
| `sellers`              | `seller_id`                                             | Dimensão de vendedores.           |
| `payments`             | `order_id` + `payment_sequential`                       | Informações de pagamento.         |
| `reviews`              | `review_id`; `order_id`                                 | Notas e comentários.              |
| `geolocation`          | CEP prefixado / dados geográficos                       | Localização aproximada.           |
| `category_translation` | `product_category_name`                                 | Tradução de categorias.           |

### 9.2 Entidades próprias da aplicação

| Tabela                 | Campos essenciais sugeridos                                                                                        | Finalidade                                               |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------- |
| `users`                | `id`, `email`, `password_hash`, `role`, `created_at`                                                               | Usuários da aplicação, se autenticação for implementada. |
| `dataset_imports`      | `id`, `source`, `version`, `status`, `started_at`, `finished_at`, `counts`, `error_summary`                        | Auditoria das cargas.                                    |
| `ai_analyses`          | `id`, `workflow`, `requested_by`, `input_json`, `status`, `started_at`, `finished_at`, `result_json`, `error_code` | Histórico das análises.                                  |
| `workflow_executions`  | `id`, `analysis_id`, `graph_name`, `execution_id`, `status`, `duration_ms`, `metadata_json`                        | Rastreabilidade da execução.                             |
| `workflow_checkpoints` | Conforme schema do checkpointer escolhido                                                                          | Retomada de execução, se habilitada.                     |

### 9.3 Persistência e integridade

- Definir _primary keys_ e _foreign keys_ para relacionamentos importados.
- Criar índices para datas de pedidos, status, `seller_id`, `product_id`, `order_id` e filtros mais frequentes.
- Usar transações para cada fase da importação.
- Evitar joins que multipliquem pedidos ao agregar itens, pagamentos ou avaliações.
- Documentar estratégia de _staging_, _upsert_ e tratamento de registros órfãos.
- Manter dados originais e dados derivados claramente identificados.
