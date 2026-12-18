# 08 - API e interface

[← Índice](README.md) · Anterior: [07](07-workflows-de-ia.md) · Próximo: [09 - Segurança, testes e ambiente](09-seguranca-testes-e-ambiente.md)

Reúne as seções **10** (API) e **11** (interface) da especificação.

## 10. API: requisitos de interface

### 10.1 Endpoints sugeridos

| Método e rota                    | Finalidade                            | Acesso                      |
| -------------------------------- | ------------------------------------- | --------------------------- |
| `GET /health`                    | Saúde da aplicação e dependências.    | Público ou interno.         |
| `GET /api/dashboard/summary`     | Indicadores agregados com filtros.    | Leitura.                    |
| `GET /api/orders`                | Listagem paginada de pedidos.         | Leitura.                    |
| `GET /api/orders/:id`            | Detalhe de pedido.                    | Leitura.                    |
| `GET /api/products`              | Listagem e filtros de produtos.       | Leitura.                    |
| `GET /api/sellers`               | Listagem e indicadores de vendedores. | Leitura.                    |
| `GET /api/deliveries/metrics`    | Métricas históricas de entrega.       | Leitura.                    |
| `POST /api/ai/delivery-analysis` | Executar Delivery Intelligence.       | Execução de IA.             |
| `POST /api/ai/seller-analysis`   | Executar Seller Intelligence.         | Execução de IA.             |
| `POST /api/ai/demand-analysis`   | Executar Demand Intelligence.         | Execução de IA.             |
| `GET /api/ai/analyses`           | Listar histórico de análises.         | Leitura.                    |
| `GET /api/ai/analyses/:id`       | Consultar resultado de análise.       | Leitura.                    |
| `GET /docs`                      | Documentação OpenAPI/Swagger.         | Público em desenvolvimento. |

### 10.2 Padrão de resposta

Todas as rotas devem usar formato consistente para sucesso e erro. Listagens devem incluir paginação
e metadados. Erros devem possuir **código estável**, **mensagem segura** e `correlationId`. Não
retornar stack trace em produção.

### 10.3 Execução síncrona ou assíncrona

Na primeira versão, uma análise pode ser executada de forma **síncrona com timeout**. Se o tempo de
inferência local tornar a experiência inadequada, evoluir para execução assíncrona: `POST` retorna
`analysisId` e `GET` consulta o status/resultado. Não é necessário introduzir Redis ou fila
distribuída antes de haver essa necessidade.

## 11. Interface: páginas e comportamento

| Página      | Elementos e comportamento                                                                                             |
| ----------- | --------------------------------------------------------------------------------------------------------------------- |
| Dashboard   | Cards de KPI; gráficos por período; filtros globais; aviso de cobertura histórica do dataset.                         |
| Pedidos     | Tabela com paginação, busca por ID, status e datas; detalhe com itens, vendedor, valores e eventos/datas disponíveis. |
| Produtos    | Tabela, categoria, atributos e indicadores agregados quando aplicáveis.                                               |
| Vendedores  | Tabela de vendedores, filtros e métricas históricas; aviso sobre tamanho da amostra.                                  |
| Entregas    | Indicadores de prazo, atraso observado, distribuição por período e recortes geográficos disponíveis.                  |
| AI Insights | Seleção de workflow, formulário de filtros, progresso, resultado estruturado, evidências, limitações e histórico.     |

### 11.1 Estados de interface obrigatórios

- **Loading:** indicar carregamento e impedir submissões duplicadas.
- **Empty:** explicar quando não existem dados para o filtro selecionado.
- **Error:** apresentar mensagem acionável sem detalhes internos.
- **Success:** mostrar resultado e filtros usados.
- **Degraded:** mostrar métricas disponíveis quando a IA falhar.
- **Responsive:** permitir uso em desktop e telas menores, priorizando desktop para tabelas analíticas.
