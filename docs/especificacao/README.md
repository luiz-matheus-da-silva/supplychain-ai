# Especificação de Software: SupplyChain AI

> Plataforma de inteligência logística e análise operacional para e-commerce.

|               |                                                                           |
| ------------- | ------------------------------------------------------------------------- |
| **Documento** | Especificação de requisitos, arquitetura funcional e critérios de entrega |
| **Versão**    | 1.0                                                                       |
| **Status**    | Base inicial para desenvolvimento                                         |
| **Idioma**    | Português (Brasil)                                                        |

Esta pasta é a conversão em Markdown do documento
[`SupplyChain_AI_Especificacao_Requisitos_Checklist.pdf`](../SupplyChain_AI_Especificacao_Requisitos_Checklist.pdf),
dividido por tema para facilitar a leitura e o acompanhamento. O conteúdo foi mantido fiel ao
original, incluindo os identificadores dos requisitos.

## Objetivo do projeto

Construir uma aplicação demonstrativa que utiliza dados públicos do _Brazilian E-Commerce Public
Dataset by Olist_, consultas analíticas em PostgreSQL e workflows de IA orquestrados com LangGraph
para produzir diagnósticos e recomendações sobre entregas, desempenho de vendedores e demanda.

## Princípio de implementação

O sistema deve ser executável localmente, sem dependência de APIs pagas. O modelo de linguagem será
executado localmente via Ollama. Os dados transacionais virão do dataset Olist; qualquer dado
adicional deverá ser identificado como sintético ou derivado.

**Stack principal:** TypeScript · Node.js · Fastify · React · shadcn/ui · PostgreSQL · Drizzle ORM ·
LangChain.js · LangGraph · Ollama · Docker Compose · Vitest

## Controle do documento

| Campo                | Descrição                                                                                      |
| -------------------- | ---------------------------------------------------------------------------------------------- |
| Produto              | SupplyChain AI                                                                                 |
| Tipo                 | Projeto didático e de portfólio; não destinado inicialmente a operação logística real.         |
| Público-alvo         | Desenvolvedor, recrutador técnico e avaliadores do portfólio.                                  |
| Versão do documento  | 1.0                                                                                            |
| Escopo desta versão  | Análise de pedidos, entregas, vendedores, avaliações e categorias de produtos com apoio de IA. |
| Premissa de execução | Ambiente local com Docker e Ollama; sem custos obrigatórios de serviços externos.              |

## Como interpretar os requisitos

Cada requisito possui um **identificador único**. **Requisitos funcionais** (RF) descrevem
comportamentos que o sistema deve oferecer. **Requisitos não funcionais** (RNF) definem atributos de
qualidade e restrições. **Critérios de aceitação** permitem verificar objetivamente se uma entrega
atende ao requisito.

**Prioridade:**

- **Must**: obrigatório para a primeira versão.
- **Should**: importante, mas pode entrar após o núcleo.
- **Could**: evolução opcional.

## Índice

| Arquivo                                                                 | Conteúdo                                                | Seções do PDF |
| ----------------------------------------------------------------------- | ------------------------------------------------------- | ------------- |
| [01 - Visão geral e escopo](01-visao-geral-e-escopo.md)                 | Problema, solução, objetivos, papéis, escopo            | 1 e 2         |
| [02 - Dados e importação](02-dados-e-importacao.md)                     | Fontes, regras de importação, modelo de dados           | 3 e 9         |
| [03 - Requisitos funcionais](03-requisitos-funcionais.md)               | RF-001 a RF-025                                         | 4             |
| [04 - Requisitos não funcionais](04-requisitos-nao-funcionais.md)       | RNF-001 a RNF-020                                       | 5             |
| [05 - Regras de negócio e métricas](05-regras-de-negocio-e-metricas.md) | Regras gerais e definição dos indicadores               | 6             |
| [06 - Arquitetura](06-arquitetura.md)                                   | Componentes, organização do repositório, dependências   | 7             |
| [07 - Workflows de IA](07-workflows-de-ia.md)                           | Delivery, Seller e Demand Intelligence; estado e regras | 8             |
| [08 - API e interface](08-api-e-interface.md)                           | Endpoints, padrão de resposta, páginas e estados de UI  | 10 e 11       |
| [09 - Segurança, testes e ambiente](09-seguranca-testes-e-ambiente.md)  | Segurança, estratégia de testes, execução local         | 12, 13 e 14   |
| [10 - Aceite, checklist e roadmap](10-aceite-checklist-e-roadmap.md)    | Critérios de aceite, checklist final, roadmap, decisões | 15 a 19       |

## Relação com o restante da documentação

- [`README.md`](../../README.md) da raiz: visão do que **está implementado hoje**, como executar e a API.
- [`docs/langgraph/`](../langgraph/README.md): tutorial didático de LangChain e LangGraph.

Esta especificação descreve o que o produto **deve** fazer. Ela não registra, por si só, o que já foi
concluído: o acompanhamento é feito marcando o [checklist final](10-aceite-checklist-e-roadmap.md#16-checklist-final-de-entrega).
