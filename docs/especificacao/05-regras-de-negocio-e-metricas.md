# 05 - Regras de negócio e métricas

[← Índice](README.md) · Anterior: [04](04-requisitos-nao-funcionais.md) · Próximo: [06 - Arquitetura](06-arquitetura.md)

## 6. Regras de negócio e definições de métricas

### 6.1 Regras gerais

- A IA é **assistiva**: não altera pedidos, pagamentos, vendedores ou dados originais.
- Toda análise deve informar o **período**, os **filtros** e as **métricas consultadas**.
- **Ausência de dado não deve ser interpretada automaticamente como valor zero.**
- Amostras pequenas devem ser sinalizadas e não devem sustentar ranking definitivo.
- Pedidos cancelados, indisponíveis ou sem datas relevantes devem ser tratados conforme a definição de
  cada indicador.
- Uma avaliação não deve ser tratada como avaliação do vendedor sem explicitar que está associada a um
  pedido que pode conter múltiplos vendedores.

### 6.2 Definições iniciais de indicadores

| Indicador                      | Definição proposta                                                                   | Cuidados                                                         |
| ------------------------------ | ------------------------------------------------------------------------------------ | ---------------------------------------------------------------- |
| Total de pedidos               | Contagem distinta de `order_id` no período e filtros aplicados.                      | Evitar duplicação por joins com itens, pagamentos ou avaliações. |
| Receita de itens               | Soma de preço dos itens dos pedidos incluídos no recorte.                            | Não confundir com GMV total incluindo frete.                     |
| Valor de frete                 | Soma dos valores de frete dos itens incluídos.                                       | Um pedido pode ter vários itens.                                 |
| Atraso observado               | Pedido entregue com `delivered_customer_date` posterior a `estimated_delivery_date`. | Comparar timestamps com regra de fuso definida.                  |
| Taxa de atraso entre entregues | Pedidos entregues após a estimativa / pedidos entregues com ambas as datas válidas.  | Excluir não entregues do denominador e reportar quantidade.      |
| Tempo de entrega               | Diferença entre `purchase_timestamp` e `delivered_customer_date`.                    | Exibir unidade e considerar somente entregues com datas válidas. |
| Nota média                     | Média de `review_score` no recorte definido.                                         | Informar quantidade de avaliações e tratar duplicidades.         |
| Volume por categoria           | Contagem de itens ou pedidos associados à categoria.                                 | Declarar se a unidade é item ou pedido distinto.                 |

> **Importante:** as definições acima são **propostas iniciais**. Devem ser formalizadas em consultas
> e testes automatizados antes de serem exibidas como indicadores oficiais do sistema.
