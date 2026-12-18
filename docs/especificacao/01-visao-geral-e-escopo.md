# 01 - Visão geral e escopo

[← Índice](README.md) · Próximo: [02 - Dados e importação](02-dados-e-importacao.md)

## 1. Visão geral do produto

### 1.1 Problema

Operações de e-commerce precisam acompanhar pedidos, prazos de entrega, vendedores, avaliações e
comportamento de vendas. A leitura isolada de tabelas dificulta identificar padrões, priorizar
investigações e transformar indicadores em explicações úteis para uma pessoa responsável pela
operação.

### 1.2 Solução

O SupplyChain AI consolida o dataset Olist em um banco relacional, disponibiliza indicadores e
consultas operacionais por uma API e oferece workflows LangGraph capazes de consultar dados
autorizados, analisar resultados e produzir relatórios estruturados com evidências numéricas.

### 1.3 Objetivos

- Importar e relacionar os arquivos públicos do dataset Olist sem cadastro manual registro a registro.
- Disponibilizar consulta de pedidos, produtos, vendedores, avaliações e informações de entrega.
- Apresentar indicadores operacionais em um dashboard.
- Executar análises assistidas por IA com escopo e dados controlados.
- Demonstrar uso de State, Nodes, Edges, Conditional Edges, fallback, persistência e testes no LangGraph.
- Manter o projeto reproduzível em ambiente local e documentado para avaliação técnica.

### 1.4 Usuários e papéis

| Papel                                | Responsabilidades                                                                 | Permissões previstas                     |
| ------------------------------------ | --------------------------------------------------------------------------------- | ---------------------------------------- |
| Administrador                        | Configurar ambiente, importar dataset, consultar execução e administrar usuários. | Acesso administrativo.                   |
| Analista operacional                 | Consultar indicadores, investigar pedidos e executar análises de IA.              | Leitura de dados e execução de análises. |
| Visitante de demonstração (opcional) | Explorar dados de demonstração.                                                   | Acesso somente leitura.                  |

## 2. Escopo do produto

### 2.1 Incluído na primeira versão

- Importação do dataset Olist a partir dos arquivos CSV oficiais obtidos pelo desenvolvedor.
- Persistência em PostgreSQL com tabelas de staging e modelo de consulta da aplicação.
- Dashboard com métricas de pedidos, faturamento, atrasos, avaliações e desempenho de vendedores.
- Listagem e detalhamento de pedidos, produtos, vendedores e entregas.
- Workflow **Delivery Intelligence** para analisar padrões de entrega.
- Workflow **Seller Intelligence** para analisar indicadores de vendedores.
- Workflow **Demand Intelligence** para analisar volume e variações de vendas por período e categoria.
- Registro das análises e resultados gerados pela IA.
- Fallback para falhas de modelo, dados insuficientes ou saída inválida.
- Testes unitários, de integração e de API para os principais caminhos.

### 2.2 Fora do escopo inicial

- Realizar compras, contratar transportadoras, alterar pedidos ou executar ações em sistemas reais.
- Prever estoque ou reposição com base em histórico de estoque, pois o dataset Olist não contém uma
  série histórica de inventário.
- Rastrear entregas em tempo real ou consultar APIs de transportadoras.
- Treinar ou fazer fine-tuning de modelos de linguagem.
- Disponibilizar uma plataforma multiempresa ou SaaS comercial.
- Tomar decisões comerciais automaticamente com base apenas na resposta de um LLM.
- Prometer previsões estatísticas futuras sem implementar e avaliar um modelo específico.

> **Nota de escopo:** o dataset Olist é histórico e anonimizado. O sistema deve apresentar os
> resultados como análise do período coberto pelos dados, e não como situação atual do mercado ou
> rastreamento em tempo real.
